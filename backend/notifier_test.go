package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

// 時刻を渡して、次のことを確かめる
// ・通知の時刻になるまでは送らないこと
// ・メールが未登録でも、登録した全部の端末に送ること
// ・同じ日には1回だけ送り、次の日はまた送ること(1台が失敗していても同じ)
// ・今日の未完了の課題が無い人には送らないこと
func TestCheckAndPush(t *testing.T) {
	received := map[string]int{}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		received[r.URL.Path]++
		if r.URL.Path == "/error" {
			w.WriteHeader(http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusCreated)
	}))
	defer server.Close()

	add := setupPushTest(t, server.URL)

	exec := func(query string) {
		t.Helper()
		if _, err := db.Exec(query); err != nil {
			t.Fatal(err)
		}
	}
	exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT)`)
	exec(`CREATE TABLE tasks (title TEXT, deadline TEXT, importance INTEGER, completed BOOLEAN, user_id INTEGER)`)
	if err := migrateUsersForNotification(); err != nil {
		t.Fatal(err)
	}

	// 通知の時刻は、最初の値の 08:00 のまま
	exec(`INSERT INTO users (id, username) VALUES (1, 'a'), (2, 'b')`)
	exec(`INSERT INTO tasks (title, deadline, importance, completed, user_id) VALUES
		('今日1', '2026-12-27', 1, 0, 1),
		('今日2', '2026-12-27', 1, 0, 1),
		('今日の完了済み', '2026-12-27', 1, 1, 1),
		('明日', '2026-12-28', 1, 0, 1),
		('完了済みだけの人', '2026-12-27', 1, 1, 2)`)
	add(1, "/ok")
	add(1, "/error")
	add(2, "/none")

	count, err := countTodayTasks(1, "2026-12-27")
	if err != nil {
		t.Fatal(err)
	}
	if count != 2 {
		t.Errorf("今日の未完了 = %d件, 期待は 2件", count)
	}

	steps := []struct {
		name string
		now  time.Time
		want int // その時点までに、/ok と /error に届いた回数
	}{
		{"時刻の前", time.Date(2026, 12, 27, 7, 59, 0, 0, jst), 0},
		{"時刻になった", time.Date(2026, 12, 27, 8, 0, 0, 0, jst), 1},
		{"1分後", time.Date(2026, 12, 27, 8, 1, 0, 0, jst), 1},
		{"次の日", time.Date(2026, 12, 28, 8, 0, 0, 0, jst), 2},
	}
	for _, step := range steps {
		checkAndPush(step.now)
		for path, want := range map[string]int{"/ok": step.want, "/error": step.want, "/none": 0} {
			if received[path] != want {
				t.Errorf("%s: %s に届いた回数 = %d, 期待は %d", step.name, path, received[path], want)
			}
		}
	}
}
