package main

import (
	"database/sql"
	"encoding/json"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

// 使えない入力と、重複したユーザー名を断ることを確かめる
func TestRegisterUser(t *testing.T) {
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
	_, err = db.Exec(`
		CREATE TABLE users (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			username TEXT NOT NULL UNIQUE,
			password_hash TEXT NOT NULL
		)
	`)
	if err != nil {
		t.Fatal(err)
	}

	steps := []struct {
		name      string
		username  string
		password  string
		wantCode  int
		wantBody  string
		wantUsers int // その時点で登録されている人数
	}{
		{"ユーザー名が空", "", "password", 400, "username is required", 0},
		{"ユーザー名が空白だけ", " \u3000", "password", 400, "username is required", 0},
		{"パスワードが空", "taro", "", 400, "password is required", 0},
		{"パスワードが7文字", "taro", "1234567", 400, "password is too short", 0},
		{"日本語で7文字(21バイト)", "taro", "あいうえおかき", 400, "password is too short", 0},
		{"パスワードが長すぎる", "taro", strings.Repeat("a", 73), 400, "password is too long", 0},
		{"登録できる", "taro", strings.Repeat("a", 72), 200, "registered", 1},
		{"同じユーザー名", "taro", "other-password", 409, "username is already taken", 1},
		{"8文字ちょうど", "hanako", "12345678", 200, "registered", 2},
	}
	for _, step := range steps {
		body, err := json.Marshal(map[string]string{"username": step.username, "password": step.password})
		if err != nil {
			t.Fatal(err)
		}
		w := httptest.NewRecorder()
		registerUser(w, httptest.NewRequest("POST", "/register", strings.NewReader(string(body))))

		if got := strings.TrimSpace(w.Body.String()); w.Code != step.wantCode || got != step.wantBody {
			t.Errorf("%s: 返事 = %d %q, 期待は %d %q", step.name, w.Code, got, step.wantCode, step.wantBody)
		}
		var users int
		if err := db.QueryRow(`SELECT COUNT(*) FROM users`).Scan(&users); err != nil {
			t.Fatal(err)
		}
		if users != step.wantUsers {
			t.Errorf("%s: 登録された人数 = %d, 期待は %d", step.name, users, step.wantUsers)
		}
	}
}
