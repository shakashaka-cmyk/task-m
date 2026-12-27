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

// 今日が期限の、未完了の課題の数を出す
// 数え方は、プッシュを送る Go の countTodayTasks とそろえる
export function updateBadge(tasks: Task[]): Promise<void> {
  const today = toDateString(new Date());
  const count = tasks.filter((t) => !t.completed && t.deadline === today).length;
  return setBadge(count);
}

export function clearBadge(): Promise<void> {
  return setBadge(0);
}
