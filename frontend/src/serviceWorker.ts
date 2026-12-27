// public/sw.js を、ブラウザに登録する
export async function registerServiceWorker(): Promise<void> {
  // 対応していないブラウザや、HTTPS でないページでは使えない
  if (!("serviceWorker" in navigator)) {
    return;
  }

  try {
    await navigator.serviceWorker.register("/sw.js");
  } catch (error) {
    // 失敗しても、アプリ本体はそのまま使えるようにする
    console.error("Service Worker の登録に失敗:", error);
  }
}
