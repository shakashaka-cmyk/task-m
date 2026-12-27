package main

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"net/mail"
	"time"
)

// 通知設定。JSONの項目名(json:"...")は、フロントとの約束事になる
type Settings struct {
	Email         string `json:"email"`
	NotifyEnabled bool   `json:"notify_enabled"`
	NotifyTime    string `json:"notify_time"` // "08:30" の形
}

// 列がまだ無いときだけ、列を追加する
func addColumnIfNotExists(table, column, definition string) error {
	rows, err := db.Query("PRAGMA table_info(" + table + ")")
	if err != nil {
		return err
	}
	defer rows.Close()

	for rows.Next() {
		var cid, notNull, pk int
		var name, colType string
		var defaultValue sql.NullString

		err := rows.Scan(&cid, &name, &colType, &notNull, &defaultValue, &pk)
		if err != nil {
			return err
		}
		if name == column {
			return nil
		}
	}
	if err := rows.Err(); err != nil {
		return err
	}
	rows.Close()

	_, err = db.Exec("ALTER TABLE " + table + " ADD COLUMN " + column + " " + definition)
	return err
}

func migrateUsersForNotification() error {
	columns := [][2]string{
		{"email", "TEXT NOT NULL DEFAULT ''"},
		{"notify_enabled", "INTEGER NOT NULL DEFAULT 0"},
		{"notify_time", "TEXT NOT NULL DEFAULT '08:00'"},
		{"last_notified_date", "TEXT NOT NULL DEFAULT ''"},
		{"last_pushed_date", "TEXT NOT NULL DEFAULT ''"}, // メールとは別に、プッシュを送った日を記録する
	}
	for _, c := range columns {
		if err := addColumnIfNotExists("users", c[0], c[1]); err != nil {
			return err
		}
	}
	return nil
}

func getSettings(w http.ResponseWriter, r *http.Request) {
	userID, err := getUserID(r)
	if err != nil {
		http.Error(w, "unauthorized", 401)
		return
	}

	var s Settings
	err = db.QueryRow(`
		SELECT email, notify_enabled, notify_time
		FROM users
		WHERE id = ?
	`, userID).Scan(&s.Email, &s.NotifyEnabled, &s.NotifyTime)

	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(s)
}

func updateSettings(w http.ResponseWriter, r *http.Request) {
	userID, err := getUserID(r)
	if err != nil {
		http.Error(w, "unauthorized", 401)
		return
	}

	var s Settings
	err = json.NewDecoder(r.Body).Decode(&s)
	if err != nil {
		http.Error(w, err.Error(), 400)
		return
	}

	// 時刻の検証と、"8:5" → "08:05" のような形への統一
	t, err := time.Parse("15:04", s.NotifyTime)
	if err != nil {
		http.Error(w, "invalid notify_time (HH:MM)", 400)
		return
	}
	s.NotifyTime = t.Format("15:04")

	// メールアドレスの検証
	if s.Email != "" {
		addr, err := mail.ParseAddress(s.Email)
		if err != nil || addr.Address != s.Email {
			http.Error(w, "invalid email", 400)
			return
		}
	}
	if s.NotifyEnabled && s.Email == "" {
		http.Error(w, "email is required to enable notification", 400)
		return
	}

	_, err = db.Exec(`
		UPDATE users
		SET email = ?, notify_enabled = ?, notify_time = ?
		WHERE id = ?
	`, s.Email, s.NotifyEnabled, s.NotifyTime, userID)

	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}

	w.Write([]byte("saved"))
}
