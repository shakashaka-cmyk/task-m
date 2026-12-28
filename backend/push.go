package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"time"

	webpush "github.com/SherClockHolmes/webpush-go"
)

// 宛先がもう使えない(通知をオフにした、アプリを消したなど)ことを表すエラー
var errPushGone = errors.New("push subscription is gone")

// プッシュサービスの返事が遅くても、ずっと待ち続けないようにする
var pushClient = &http.Client{Timeout: 10 * time.Second}

// ブラウザがくれる、プッシュ通知の宛先。JSONの形は Web Push の規格で決まっている
type PushSubscription struct {
	Endpoint string `json:"endpoint"`
	Keys     struct {
		P256dh string `json:"p256dh"`
		Auth   string `json:"auth"`
	} `json:"keys"`
}

// プッシュ通知の宛先を保存するテーブルを作る
// 1人が PC とスマホの両方で登録できるように、users とは別のテーブルにする
func createPushSubscriptionsTable() error {
	_, err := db.Exec(`
		CREATE TABLE IF NOT EXISTS push_subscriptions (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id INTEGER NOT NULL,
			endpoint TEXT NOT NULL UNIQUE,
			p256dh TEXT NOT NULL,
			auth TEXT NOT NULL
		)
	`)
	return err
}

// フロントが通知を登録するときに使う、公開鍵を返す
func getPushPublicKey(w http.ResponseWriter, r *http.Request) {
	publicKey := os.Getenv("VAPID_PUBLIC_KEY")
	if publicKey == "" {
		http.Error(w, "push is not configured", 503)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"public_key": publicKey,
	})
}

// フロントから宛先を受け取り、DBに保存する
func savePushSubscription(w http.ResponseWriter, r *http.Request) {
	userID, err := getUserID(r)
	if err != nil {
		http.Error(w, "unauthorized", 401)
		return
	}

	var s PushSubscription
	err = json.NewDecoder(r.Body).Decode(&s)
	if err != nil {
		http.Error(w, err.Error(), 400)
		return
	}

	u, err := url.Parse(s.Endpoint)
	if err != nil || u.Scheme != "https" || u.Host == "" {
		http.Error(w, "invalid endpoint", 400)
		return
	}
	if s.Keys.P256dh == "" || s.Keys.Auth == "" {
		http.Error(w, "invalid keys", 400)
		return
	}

	// 登録済みの端末なら、持ち主と鍵を新しいものに更新する
	// (同じ端末で別のユーザーがログインしたとき、前の人の通知が届かないようにする)
	_, err = db.Exec(`
		INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
		VALUES (?, ?, ?, ?)
		ON CONFLICT(endpoint) DO UPDATE SET
			user_id = excluded.user_id,
			p256dh = excluded.p256dh,
			auth = excluded.auth
	`, userID, s.Endpoint, s.Keys.P256dh, s.Keys.Auth)

	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}

	w.Write([]byte("saved"))
}

// この端末の宛先を、DBから消す
func deletePushSubscription(w http.ResponseWriter, r *http.Request) {
	userID, err := getUserID(r)
	if err != nil {
		http.Error(w, "unauthorized", 401)
		return
	}

	var req struct {
		Endpoint string `json:"endpoint"`
	}
	err = json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		http.Error(w, err.Error(), 400)
		return
	}

	// user_id も条件に入れて、他の人の宛先は消せないようにする
	_, err = db.Exec(`
		DELETE FROM push_subscriptions
		WHERE endpoint = ?
		  AND user_id = ?
	`, req.Endpoint, userID)
	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}

	w.Write([]byte("deleted"))
}

// 1つの宛先に、プッシュ通知を送る
// 送り先は端末ではなく、Google や Apple のプッシュサービス。そこから端末に届く
func sendPush(s PushSubscription, message []byte) error {
	publicKey := os.Getenv("VAPID_PUBLIC_KEY")
	privateKey := os.Getenv("VAPID_PRIVATE_KEY")
	subject := os.Getenv("VAPID_SUBJECT") // 送信者の連絡先。メールアドレスか https の URL
	if publicKey == "" || privateKey == "" || subject == "" {
		return errors.New("VAPID_PUBLIC_KEY か VAPID_PRIVATE_KEY か VAPID_SUBJECT が設定されていません")
	}

	// 中身の暗号化と、VAPID 鍵での署名は、ライブラリがやってくれる
	res, err := webpush.SendNotification(message, &webpush.Subscription{
		Endpoint: s.Endpoint,
		Keys:     webpush.Keys{P256dh: s.Keys.P256dh, Auth: s.Keys.Auth},
	}, &webpush.Options{
		HTTPClient:      pushClient,
		Subscriber:      subject,
		VAPIDPublicKey:  publicKey,
		VAPIDPrivateKey: privateKey,
		TTL:             12 * 60 * 60, // 端末の電源が切れていたら、12時間まで預かってもらう(秒)
	})
	if err != nil {
		return err
	}
	defer res.Body.Close()

	if res.StatusCode == http.StatusNotFound || res.StatusCode == http.StatusGone {
		return errPushGone
	}
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return fmt.Errorf("プッシュサービスがエラーを返しました: %s", res.Status)
	}
	return nil
}

// そのユーザーが登録した宛先を、全部集める
func findPushSubscriptions(userID int) ([]PushSubscription, error) {
	rows, err := db.Query(`
		SELECT endpoint, p256dh, auth
		FROM push_subscriptions
		WHERE user_id = ?
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var subscriptions []PushSubscription
	for rows.Next() {
		var s PushSubscription
		if err := rows.Scan(&s.Endpoint, &s.Keys.P256dh, &s.Keys.Auth); err != nil {
			return nil, err
		}
		subscriptions = append(subscriptions, s)
	}
	return subscriptions, rows.Err()
}

// そのユーザーの全部の端末に、プッシュ通知を送る
// 1台で失敗しても、残りの端末には送る。失敗は最後にまとめて返す
func sendPushToUser(userID int, message []byte) error {
	subscriptions, err := findPushSubscriptions(userID)
	if err != nil {
		return err
	}

	var errs []error
	for _, s := range subscriptions {
		err := sendPush(s, message)
		if errors.Is(err, errPushGone) {
			// もう届かない宛先なので、次から送らないように消す
			_, err = db.Exec(`DELETE FROM push_subscriptions WHERE endpoint = ?`, s.Endpoint)
		}
		if err != nil {
			errs = append(errs, err)
		}
	}
	return errors.Join(errs...)
}
