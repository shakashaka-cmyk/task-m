// Service Worker: ページとは別に、ブラウザが裏で動かすスクリプト
// アプリを閉じていても、プッシュ通知を受け取れる

// 新しい sw.js が見つかったとき。古いものの終了を待たずに、すぐ切り替える
self.addEventListener("install", () => {
  self.skipWaiting();
});

// 有効になったとき。すでに開いているページも、すぐ担当する
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// プッシュが届いたとき。中身は Go の checkAndPush が作った {"count": 3}
self.addEventListener("push", (event) => {
  // 処理が終わるまで、ブラウザに Service Worker を止めないでもらう
  event.waitUntil(handlePush(event.data));
});

async function handlePush(data) {
  let count = 0;
  try {
    count = data.json().count;
  } catch (error) {
    console.error("プッシュの中身を読めませんでした:", error);
  }

  // アイコンの数字を更新する。対応していないブラウザでは何もしない
  if (count > 0 && "setAppBadge" in self.navigator) {
    try {
      await self.navigator.setAppBadge(count);
    } catch (error) {
      console.error("バッジの更新に失敗:", error);
    }
  }

  // 受け取ったら必ず表示する約束なので、上で失敗していても通知は出す
  // 文や tag を変えるときは、件数を書き換える src/badge.ts もそろえる
  await self.registration.showNotification("Task-m", {
    body: count > 0 ? `今日が期限の課題が ${count}件 あります` : "課題を確認しましょう",
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png", // Android の画面上部に出る、白いアイコン
    tag: "today-tasks", // 同じ tag の古い通知は、新しいものに置き換わる
  });
}

// 通知を押したとき。開いている画面があれば前に出し、なければ新しく開く
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openApp());
});

async function openApp() {
  const windows = await self.clients.matchAll({ type: "window" });
  if (windows.length > 0) {
    await windows[0].focus();
  } else {
    await self.clients.openWindow("/");
  }
}
