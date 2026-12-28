import {
  deletePushSubscription,
  getPushPublicKey,
  savePushSubscription,
} from "./api";

// この端末のブラウザが、プッシュ通知に対応しているか
// iPhone では、ホーム画面に追加したアプリから開いたときだけ true になる
export function isPushSupported(): boolean {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

// この端末でプッシュ通知を受け取れるようにする
export async function enablePush(): Promise<void> {
  // ① 許可を聞く。iPhone ではボタンを押した直後でないと聞けないので、最初にやる
  const permission = await Notification.requestPermission();
  if (permission === "denied") {
    throw new Error("通知が拒否されています。ブラウザか端末の設定から許可してください");
  }
  if (permission !== "granted") {
    throw new Error("通知が許可されませんでした");
  }

  // ② Go から公開鍵をもらう
  const publicKey = await getPushPublicKey();

  // ③ 公開鍵を渡して、ブラウザに宛先を作ってもらう(登録済みなら同じ宛先が返る)
  const registration = await navigator.serviceWorker.ready;
  let subscription: PushSubscription;
  try {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true, // 受け取ったら必ず通知を表示する、という約束
      applicationServerKey: publicKey,
    });
  } catch (error) {
    // Brave のように、プッシュ通知が最初はオフになっているブラウザもある
    console.error(error);
    throw new Error("登録できませんでした。ブラウザのプッシュ通知の設定を確認してください");
  }

  // ④ 宛先を Go に送って、DB に保存してもらう
  try {
    await savePushSubscription(subscription);
  } catch (error) {
    // ブラウザにだけ残ると「登録済み」に見えてしまうので、元に戻す
    await subscription.unsubscribe().catch(console.error);
    throw error;
  }
}

// この端末の宛先。登録していなければ null
async function getCurrentSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) {
    return null;
  }
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function isPushEnabled(): Promise<boolean> {
  return (await getCurrentSubscription()) !== null;
}

// この端末でプッシュ通知を受け取るのをやめる
export async function disablePush(): Promise<void> {
  const subscription = await getCurrentSubscription();
  if (!subscription) {
    return;
  }

  // ブラウザと DB の、どちらか片方が消えれば通知は届かなくなる
  // (ブラウザだけ消えたときは、次に送った Go が 410 を受け取って DB からも消す)
  const [browser, server] = await Promise.allSettled([
    subscription.unsubscribe(),
    deletePushSubscription(subscription.endpoint),
  ]);
  const browserDone = browser.status === "fulfilled" && browser.value;
  if (!browserDone && server.status === "rejected") {
    throw new Error("通知を止められませんでした。もう一度試してください");
  }
}
