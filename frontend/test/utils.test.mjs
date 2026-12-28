import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import {
  getRemainingDays,
  getTopPriorityTasks,
  sortByNewestDeadline,
  sortByUrgency,
} from "../src/utils.ts";

// GitHub のサーバーは世界標準時なので、日本時間に固定する
process.env.TZ = "Asia/Tokyo";

const setNow = (time) => mock.timers.setTime(new Date(time).getTime());

beforeEach(() => {
  mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-27T12:00:00+09:00") });
});
afterEach(() => mock.timers.reset());

const task = (title, deadline, importance, completed = false) => ({
  id: 1, title, deadline, importance, completed,
});
const titles = (tasks) => tasks.map((t) => t.title);

test("残り日数は、何時に開いても同じになる", () => {
  for (const time of ["00:00", "08:59", "09:01", "23:59"]) {
    setNow(`2026-12-27T${time}:00+09:00`);
    assert.equal(getRemainingDays("2026-12-26"), -1, `${time} 昨日`);
    assert.equal(getRemainingDays("2026-12-27"), 0, `${time} 今日`);
    assert.equal(getRemainingDays("2026-12-28"), 1, `${time} 明日`);
    assert.equal(getRemainingDays("2027-01-03"), 7, `${time} 7日後`);
  }
});

test("緊急度の高い順に並び、同じなら締め切りが早いほうが上になる", () => {
  const tasks = [
    task("来週・高", "2027-01-03", 3),
    task("今日・中", "2026-12-27", 2),
    task("昨日・中", "2026-12-26", 2),
    task("明日・高", "2026-12-28", 3),
    task("今日・高", "2026-12-27", 3),
  ];
  const before = titles(tasks);

  assert.deepEqual(titles(sortByUrgency(tasks)), [
    "今日・高", "昨日・中", "今日・中", "明日・高", "来週・高",
  ]);
  assert.deepEqual(titles(tasks), before, "元の配列は変わらない");
});

test("最優先タスクは、未完了の上から3件になる", () => {
  const tasks = [
    task("完了済み", "2026-12-27", 3, true),
    task("来週", "2027-01-03", 3),
    task("今日", "2026-12-27", 3),
    task("明日", "2026-12-28", 3),
    task("来月", "2027-01-27", 1),
  ];
  assert.deepEqual(titles(getTopPriorityTasks(tasks)), ["今日", "明日", "来週"]);
});

test("達成済は、締め切り日の新しい順に並ぶ", () => {
  const tasks = [
    task("古い", "2026-11-30", 1, true),
    task("新しい", "2027-01-03", 1, true),
    task("中間", "2026-12-27", 1, true),
  ];
  assert.deepEqual(titles(sortByNewestDeadline(tasks)), ["新しい", "中間", "古い"]);
});
