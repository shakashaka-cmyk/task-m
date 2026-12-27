import type { Task } from "./task";
import { toDateString } from "./utils";

// アプリのアイコンに出す数字を更新する。0 なら数字を消す
async function setBadge(count: number): Promise<void> {
  // 対応していないブラウザでは何もしない
  if (!("setAppBadge" in navigator)) {
    return;
  }

  try {
    if (count > 0) {
      await navigator.setAppBadge(count);
    } else {
      await navigator.clearAppBadge();
    }
  } catch (error) {
    // 数字が出せなくても、アプリ本体はそのまま使えるようにする
    console.error("バッジの更新に失敗:", error);
  }
}

// 残っている「今日の課題」の通知を、今の件数に合わせる。0件なら閉じる
// Android のアイコンの赤丸は、通知が残っている間ずっと付くので、閉じないと消えない
async function syncNotification(count: number): Promise<void> {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.getRegistration();
    // 文や tag は、通知を出す public/sw.js とそろえる
    const notifications = await registration?.getNotifications({ tag: "today-tasks" });
    if (!registration || !notifications || notifications.length === 0) {
      return; // 通知が残っていなければ、新しく出すことはしない
    }

    if (count === 0) {
      notifications.forEach((n) => n.close());
      return;
    }

    const body = `今日が期限の課題が ${count}件 あります`;
    if (notifications.some((n) => n.body !== body)) {
      // 同じ tag で出し直すと、増えずに置き換わる
      await registration.showNotification("Task-m", {
        body,
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-96.png",
        tag: "today-tasks",
        silent: true, // 自分で完了しただけなので、音は鳴らさない
      });
    }
  } catch (error) {
    console.error("通知の更新に失敗:", error);
  }
}

// 今日が期限の、未完了の課題の数を出す
// 数え方は、プッシュを送る Go の countTodayTasks とそろえる
export async function updateBadge(tasks: Task[]): Promise<void> {
  const today = toDateString(new Date());
  const count = tasks.filter((t) => !t.completed && t.deadline === today).length;
  await setBadge(count);
  await syncNotification(count);
}

export async function clearBadge(): Promise<void> {
  await setBadge(0);
  await syncNotification(0);
}
