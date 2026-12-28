import type { Task } from "./task";

// 残り日数取得。今日が期限なら 0、過ぎていればマイナスになる
export function getRemainingDays(deadline: string): number {
    // new Date("2026-12-27") は日本時間の朝9時になり、9時より前だと1日ずれる
    // 時刻が混ざらないように、どちらもその日の 0時 にそろえてから引く
    const [year = 0, month = 1, day = 1] = deadline.split("-").map(Number);
    const dueDate = new Date(year, month - 1, day);

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const diff = dueDate.getTime() - today.getTime();

    return Math.round(diff / (1000 * 60 * 60 * 24));
}

export function calculateUrgency(task: Task): number {

    const remainingDays =
    getRemainingDays(task.deadline);

    if  (remainingDays <= 0) {
        return task.importance * 10
    } else {
        return task.importance / remainingDays;
    }
}

export function getUrgencyClass(task: Task): string {

    const urgency =
    calculateUrgency(task);

    if (urgency >= 3) {
        return "urgency-max"
    } else if (urgency > 1) {
        return "urgency-high";
    } else if (urgency >= 0.5) {
        return "urgency-middle";
    } else {
        return "urgency-low";
    }
}

export function renderTaskImportance (importance: 3 | 2 | 1): string {
    switch (importance) {
        case 3:
            return "高";
        case 2:
            return "中";
        case 1:
            return "低";
    }
}

export function generateDates(start: Date, end: Date, days: number[]): string[] {
    const dates: string[] = [];
    const currentDate = new Date(start);

    while (currentDate <= end) {
        if (days.includes(currentDate.getDay())) {
            const year = currentDate.getFullYear();
            const month = String(currentDate.getMonth() + 1).padStart(2, "0");
            const date = String(currentDate.getDate()).padStart(2, "0");
            dates.push(`${year}-${month}-${date}`);
        }
        currentDate.setDate(currentDate.getDate() + 1);
    }

    return dates;
}

export function generateRegularDates(
  startDate: string,
  endDate: string,
  days: number[]
): string[] {
  const parseDate = (s: string): Date => {
    const [y = 0, m = 1, d = 1] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  };

  const current = parseDate(startDate);
  const end = parseDate(endDate);
  const result: string[] = [];

  while (current <= end) {
    if (days.includes(current.getDay())) {
      const y = current.getFullYear();
      const m = String(current.getMonth() + 1).padStart(2, "0");
      const d = String(current.getDate()).padStart(2, "0");
      result.push(`${y}-${m}-${d}`);
    }
    current.setDate(current.getDate() + 1);
  }
  return result;
}

// 緊急度の高い順に並べる。同じ緊急度なら、締め切りが早いほうを上にする
// [...tasks] でコピーしてから並べるので、元の配列は変わらない
export function sortByUrgency(tasks: Task[]): Task[] {
    return [...tasks].sort(
        (a, b) =>
            calculateUrgency(b) - calculateUrgency(a) ||
            a.deadline.localeCompare(b.deadline)
    );
}

// 締め切り日の新しい順に並べる
export function sortByNewestDeadline(tasks: Task[]): Task[] {
    return [...tasks].sort((a, b) => b.deadline.localeCompare(a.deadline));
}

export function getTopPriorityTasks(tasks: Task[], count = 3): Task[] {
    return sortByUrgency(tasks.filter((task) => !task.completed)).slice(0, count);
}

export function toDateString(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}