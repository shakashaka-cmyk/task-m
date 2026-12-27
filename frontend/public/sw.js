// Service Worker: ページとは別に、ブラウザが裏で動かすスクリプト
// 今は土台だけ。プッシュを受け取る処理は 5-6 で足す

// 新しい sw.js が見つかったとき。古いものの終了を待たずに、すぐ切り替える
self.addEventListener("install", () => {
  self.skipWaiting();
});

// 有効になったとき。すでに開いているページも、すぐ担当する
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
