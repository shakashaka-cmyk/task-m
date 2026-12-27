// VAPID 鍵(Web Push で使う、サーバーの身分証明)を作るコマンド
// 使い方: go run ./cmd/vapidkeys
// 鍵を変えると、登録済みのプッシュの宛先は使えなくなるので、作るのは環境ごとに1回だけ
package main

import (
	"fmt"
	"log"

	webpush "github.com/SherClockHolmes/webpush-go"
)

func main() {
	privateKey, publicKey, err := webpush.GenerateVAPIDKeys()
	if err != nil {
		log.Fatal(err)
	}

	fmt.Println("VAPID_PUBLIC_KEY=" + publicKey)
	fmt.Println("VAPID_PRIVATE_KEY=" + privateKey)
}
