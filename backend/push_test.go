package main

import (
	"crypto/ecdh"
	"crypto/rand"
	"database/sql"
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	webpush "github.com/SherClockHolmes/webpush-go"
	"github.com/golang-jwt/jwt/v5"
)

// テスト用の鍵と DB を用意して、宛先を登録する関数を返す
func setupPushTest(t *testing.T, serverURL string) func(userID int, path string) {
	t.Helper()

	privateKey, publicKey, err := webpush.GenerateVAPIDKeys()
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("VAPID_PUBLIC_KEY", publicKey)
	t.Setenv("VAPID_PRIVATE_KEY", privateKey)
	t.Setenv("VAPID_SUBJECT", "test@example.com")

	// 本物の app.db を触らないように、テスト用の DB に差し替える
	oldDB := db
	testDB, err := sql.Open("sqlite3", filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	db = testDB
	t.Cleanup(func() {
		testDB.Close()
		db = oldDB
	})
	if err := createPushSubscriptionsTable(); err != nil {
		t.Fatal(err)
	}

	// ブラウザが作る鍵の代わり
	key, err := ecdh.P256().GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	p256dh := base64.RawURLEncoding.EncodeToString(key.PublicKey().Bytes())
	auth := base64.RawURLEncoding.EncodeToString(make([]byte, 16))

	return func(userID int, path string) {
		t.Helper()
		_, err := db.Exec(`
			INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
			VALUES (?, ?, ?, ?)
		`, userID, serverURL+path, p256dh, auth)
		if err != nil {
			t.Fatal(err)
		}
	}
}

// 偽のプッシュサービスに送って、次の3つを確かめる
// ・1台で失敗しても、残りの端末に送ること
// ・使えなくなった宛先(410)だけを消すこと
// ・他のユーザーの端末には送らないこと
func TestSendPushToUser(t *testing.T) {
	received := map[string]int{}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		received[r.URL.Path]++
		if r.Header.Get("Authorization") == "" {
			t.Error("VAPID の署名が付いていない")
		}
		switch r.URL.Path {
		case "/gone":
			w.WriteHeader(http.StatusGone)
		case "/error":
			w.WriteHeader(http.StatusInternalServerError)
		default:
			w.WriteHeader(http.StatusCreated)
		}
	}))
	defer server.Close()

	add := setupPushTest(t, server.URL)
	add(1, "/gone")
	add(1, "/error")
	add(1, "/ok")
	add(2, "/other")

	if err := sendPushToUser(1, []byte(`{"count":3}`)); err == nil {
		t.Error("/error の失敗が返ってこない")
	}

	for path, want := range map[string]int{"/gone": 1, "/error": 1, "/ok": 1, "/other": 0} {
		if received[path] != want {
			t.Errorf("%s に届いた回数 = %d, 期待は %d", path, received[path], want)
		}
	}

	left, err := findPushSubscriptions(1)
	if err != nil {
		t.Fatal(err)
	}
	if len(left) != 2 {
		t.Errorf("残った宛先 = %d件, 期待は 2件", len(left))
	}
	for _, s := range left {
		if s.Endpoint == server.URL+"/gone" {
			t.Error("使えなくなった宛先が消えていない")
		}
	}
}

// 自分の宛先だけを消せて、他のユーザーの宛先は消せないことを確かめる
func TestDeletePushSubscription(t *testing.T) {
	const serverURL = "https://push.example.com"
	add := setupPushTest(t, serverURL)
	add(1, "/pc")
	add(1, "/phone")

	oldSecret := jwtSecret
	jwtSecret = "test-secret"
	t.Cleanup(func() { jwtSecret = oldSecret })

	// userID が 0 なら、ログインしていない状態で呼ぶ
	remove := func(userID int, path string) int {
		t.Helper()
		r := httptest.NewRequest("DELETE", "/me/push-subscriptions",
			strings.NewReader(`{"endpoint":"`+serverURL+path+`"}`))
		if userID != 0 {
			token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
				"user_id": userID,
			}).SignedString([]byte(jwtSecret))
			if err != nil {
				t.Fatal(err)
			}
			r.Header.Set("Authorization", "Bearer "+token)
		}
		w := httptest.NewRecorder()
		deletePushSubscription(w, r)
		return w.Code
	}

	steps := []struct {
		name     string
		userID   int
		wantCode int
		wantLeft int // ユーザー1に残っている宛先の数
	}{
		{"ログインしていない", 0, 401, 2},
		{"他のユーザー", 2, 200, 2},
		{"本人", 1, 200, 1},
		{"もう一度", 1, 200, 1},
	}
	for _, step := range steps {
		if code := remove(step.userID, "/phone"); code != step.wantCode {
			t.Errorf("%s: ステータス = %d, 期待は %d", step.name, code, step.wantCode)
		}
		left, err := findPushSubscriptions(1)
		if err != nil {
			t.Fatal(err)
		}
		if len(left) != step.wantLeft {
			t.Errorf("%s: 残った宛先 = %d件, 期待は %d件", step.name, len(left), step.wantLeft)
		}
	}
}
