package main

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
