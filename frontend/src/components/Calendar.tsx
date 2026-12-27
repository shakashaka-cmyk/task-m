import { useState } from "react";
import * as holiday_jp from "@holiday-jp/holiday_jp";
import type { Task } from "../task";
import { getUrgencyClass, toDateString } from "../utils";

type Props = {
  tasks: Task[];
  onEdit: (task: Task) => void;
};

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const IMPORTANCE_CLASS = { 3: "high", 2: "middle", 1: "low" } as const;

function Calendar({ tasks, onEdit }: Props) {
  const [viewMonth, setViewMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();

  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();

  const blanks = Array.from({ length: firstDayOfWeek }, (_, i) => i);
  const dates = Array.from({ length: lastDate }, (_, i) => new Date(year, month, i + 1));

  const moveMonth = (diff: number) => {
    setViewMonth((current) => new Date(current.getFullYear(), current.getMonth() + diff, 1));
  };

  return (
    <div id="calendar-display">
      <div id="calendar-text-display">
        <button type="button"  id="prev-month" onClick={() => moveMonth(-1)}>←</button>
        <button type="button" id="next-month" onClick={() => moveMonth(1)}>→</button>
        <div id="date">{year}年{month + 1}月</div>
      </div>

      <div id="calendar-header">
        {WEEKDAYS.map((label, i) => (
          <div key={label} className={i === 0 ? "sun" : i === 6 ? "sat" : undefined}>
            {label}
          </div>
        ))}
      </div>

      <div id="calendar">
        {blanks.map((i) => (
          <div key={`blank-${i}`} className="day" />
        ))}

        {dates.map((date) => {
          const dateString = toDateString(date);
          const dayOfWeek = date.getDay();
          const dayTasks = tasks
            .filter((task) => task.deadline === dateString && !task.completed)
            .sort((a, b) => b.importance - a.importance);

          // スマホのマスには2行しか入らない。3件以上なら「1件 +残り」にする(隠すのは CSS)
          const mobileCount = dayTasks.length > 2 ? 1 : 2;
          const hiddenCount = dayTasks.length - mobileCount;

          const classNames = ["day"];
          if (dayOfWeek === 0) classNames.push("sun");
          if (dayOfWeek === 6) classNames.push("sat");
          if (holiday_jp.isHoliday(date)) classNames.push("holiday");

          return (
            <div key={dateString} className={classNames.join(" ")}>
              <div>{date.getDate()}</div>
              {dayTasks.map((task, i) => (
                <div
                  key={task.id}
                  className={`calendar-task ${i >= mobileCount ? "calendar-task-extra" : ""} ${getUrgencyClass(task)} ${IMPORTANCE_CLASS[task.importance]}`}
                  onClick={() => onEdit(task)}
                >
                  {task.title}
                </div>
              ))}
              {hiddenCount > 0 && <div className="calendar-more">+{hiddenCount}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default Calendar;