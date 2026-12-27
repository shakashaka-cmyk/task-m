package main

import (
	"encoding/json"
	"net/http"
	"net/url"
	"os"
)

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
