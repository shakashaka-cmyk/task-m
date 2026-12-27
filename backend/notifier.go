package main

import (
	"encoding/json"
	"fmt"
	"log"
	"strings"
	"time"
)

// 日本時間。サーバーが海外でも、日本の時刻で判定するために固定する
var jst = time.FixedZone("JST", 9*60*60)

type notifyTarget struct {
	userID int
	email  string
}

type notifyTask struct {
	title    string
	deadline string
}

// 1分ごとに、通知のチェックを繰り返す
func startNotifier() {
	ticker := time.NewTicker(1 * time.Minute)
	defer ticker.Stop()

	// 起動した直後にも、1回チェックする
	start := time.Now()
	checkAndNotify(start)
	checkAndPush(start)

	for now := range ticker.C {
		checkAndNotify(now)
		checkAndPush(now)
	}
}

// 通知の時間になっているユーザーを探す
func findTargets(today, nowTime string) ([]notifyTarget, error) {
	rows, err := db.Query(`
		SELECT id, email
		FROM users
		WHERE notify_enabled = 1
		  AND email != ''
		  AND notify_time <= ?
		  AND last_notified_date != ?
	`, nowTime, today)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var targets []notifyTarget
	for rows.Next() {
		var t notifyTarget
		if err := rows.Scan(&t.userID, &t.email); err != nil {
			return nil, err
		}
		targets = append(targets, t)
	}
	return targets, rows.Err()
}

// そのユーザーの、今日と明日が期限の、未完了の課題を集める
func findTasks(userID int, today, tomorrow string) ([]notifyTask, error) {
	rows, err := db.Query(`
		SELECT title, deadline
		FROM tasks
		WHERE user_id = ?
		  AND completed = 0
		  AND deadline >= ?
		  AND deadline <= ?
		ORDER BY deadline, importance DESC
	`, userID, today, tomorrow)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var tasks []notifyTask
	for rows.Next() {
		var t notifyTask
		if err := rows.Scan(&t.title, &t.deadline); err != nil {
			return nil, err
		}
		tasks = append(tasks, t)
	}
	return tasks, rows.Err()
}

// プッシュを送る時間になっているユーザーを探す
// メールの設定は見ない。端末を1台でも登録していれば対象になる
func findPushTargets(today, nowTime string) ([]int, error) {
	rows, err := db.Query(`
		SELECT id
		FROM users
		WHERE notify_time <= ?
		  AND last_pushed_date != ?
		  AND EXISTS (
			SELECT 1 FROM push_subscriptions WHERE user_id = users.id
		  )
	`, nowTime, today)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var userIDs []int
	for rows.Next() {
		var id int
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		userIDs = append(userIDs, id)
	}
	return userIDs, rows.Err()
}

// そのユーザーの、今日が期限の、未完了の課題を数える
func countTodayTasks(userID int, today string) (int, error) {
	var count int
	err := db.QueryRow(`
		SELECT COUNT(*)
		FROM tasks
		WHERE user_id = ?
		  AND completed = 0
		  AND deadline = ?
	`, userID, today).Scan(&count)
	return count, err
}

// メールの本文を作る
func buildMailBody(tasks []notifyTask, today string) string {
	var todayList, tomorrowList []string
	for _, t := range tasks {
		if t.deadline == today {
			todayList = append(todayList, "- "+t.title)
		} else {
			tomorrowList = append(tomorrowList, "- "+t.title)
		}
	}

	var b strings.Builder
	if len(todayList) > 0 {
		b.WriteString("■ 今日が期限\n")
		b.WriteString(strings.Join(todayList, "\n"))
		b.WriteString("\n\n")
	}
	if len(tomorrowList) > 0 {
		b.WriteString("■ 明日が期限\n")
		b.WriteString(strings.Join(tomorrowList, "\n"))
		b.WriteString("\n")
	}
	return b.String()
}

// メール通知の本体。1分ごとに呼ばれる
func checkAndNotify(now time.Time) {
	now = now.In(jst)
	today := now.Format("2006-01-02")
	tomorrow := now.AddDate(0, 0, 1).Format("2006-01-02")
	nowTime := now.Format("15:04")

	targets, err := findTargets(today, nowTime)
	if err != nil {
		log.Println("通知対象の取得に失敗:", err)
		return
	}

	for _, t := range targets {
		tasks, err := findTasks(t.userID, today, tomorrow)
		if err != nil {
			log.Println("課題の取得に失敗:", err)
			continue
		}

		if len(tasks) > 0 {
			subject := fmt.Sprintf("【Task-m】今日・明日が期限の課題 %d件", len(tasks))
			body := buildMailBody(tasks, today)

			if err := sendMail(t.email, subject, body); err != nil {
				log.Println("メール送信に失敗:", err)
				continue // 記録しない → 次の1分で、もう一度試す
			}
		}

		// 送った場合も、課題が0件で送らなかった場合も、今日の分は済み、と記録する
		_, err = db.Exec(`
			UPDATE users
			SET last_notified_date = ?
			WHERE id = ?
		`, today, t.userID)
		if err != nil {
			log.Println("送信済みの記録に失敗:", err)
		}
	}
}

// プッシュ通知の本体。1分ごとに呼ばれる
func checkAndPush(now time.Time) {
	now = now.In(jst)
	today := now.Format("2006-01-02")
	nowTime := now.Format("15:04")

	userIDs, err := findPushTargets(today, nowTime)
	if err != nil {
		log.Println("プッシュ対象の取得に失敗:", err)
		return
	}

	for _, userID := range userIDs {
		count, err := countTodayTasks(userID, today)
		if err != nil {
			log.Println("今日の課題を数えるのに失敗:", err)
			continue
		}

		if count > 0 {
			message, err := json.Marshal(map[string]int{"count": count})
			if err != nil {
				log.Println("プッシュの中身の作成に失敗:", err)
				continue
			}
			// 失敗しても、下で送信済みにする
			// やり直すと、成功した端末にも、もう一度届いてしまうため
			if err := sendPushToUser(userID, message); err != nil {
				log.Println("プッシュ送信に失敗:", err)
			}
		}

		_, err = db.Exec(`
			UPDATE users
			SET last_pushed_date = ?
			WHERE id = ?
		`, today, userID)
		if err != nil {
			log.Println("プッシュ送信済みの記録に失敗:", err)
		}
	}
}
