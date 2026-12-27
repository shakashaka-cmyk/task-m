import { useState } from "react";
import type { SyntheticEvent } from "react";
import { createTask } from "../api";
import { generateRegularDates } from "../utils";

const DAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];

type Props = {
  onAdded: () => void;
  onCancel: () => void;
};

function RegularTaskForm({ onAdded, onCancel }: Props) {
  const [title, setTitle] = useState("");
  const [importance, setImportance] = useState<1 | 2 | 3>(2);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [days, setDays] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const toggleDay = (day: number) => {
    setDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const allSelected = days.length === 7;
  const toggleAll = () => setDays(allSelected ? [] : [0, 1, 2, 3, 4, 5, 6]);

  const handleSubmit = async (e: SyntheticEvent) => {
    e.preventDefault();

    if (!title) return alert("課題名を入力してください");
    if (days.length === 0) return alert("曜日を選択してください");
    if (!startDate || !endDate) return alert("開始日と終了日を入力してください");
    if (startDate > endDate) return alert("終了日は開始日より後にしてください");

    const dates = generateRegularDates(startDate, endDate, days);
    if (dates.length === 0) return alert("該当する日がありません");

    setSubmitting(true);
    try {
      for (const deadline of dates) {
        await createTask({ title, deadline, importance, completed: false });
      }
      onAdded();
    } catch (error) {
      console.error(error);
      alert("追加に失敗しました(途中まで追加されている可能性があります)");
      setSubmitting(false);
    }
  };

  return (
    <form id="regular-task-options" className="task-form" onSubmit={handleSubmit}>
      <label className="form-field">
        課題名
        <input
          id="regular-task-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>

      <label className="form-field">
        優先度
        <select
          id="regular-importance"
          value={importance}
          onChange={(e) => setImportance(Number(e.target.value) as 1 | 2 | 3)}
        >
          <option value={3}>高</option>
          <option value={2}>中</option>
          <option value={1}>低</option>
        </select>
      </label>

      <label className="form-field">
        開始日
        <input
          id="regular-start-date"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
      </label>

      <label className="form-field">
        終了日
        <input
          id="regular-end-date"
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
      </label>

      <fieldset className="day-picker">
        <legend>曜日</legend>
        <label className="form-check">
          <input
            id="select-all-days"
            type="checkbox"
            checked={allSelected}
            onChange={toggleAll}
          />
          全て選択
        </label>
        <div className="day-list">
          {DAY_LABELS.map((label, day) => (
            <label key={day} className="day-option">
              <input
                className="day-checkbox"
                type="checkbox"
                checked={days.includes(day)}
                onChange={() => toggleDay(day)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="form-actions">
        <button
          type="submit"
          id="regular-add-button"
          className="form-button form-button-main"
          disabled={submitting}
        >
          {submitting ? "追加中..." : "定期タスクを追加"}
        </button>
        <button type="button" className="form-button" onClick={onCancel}>
          キャンセル
        </button>
      </div>
    </form>
  );
}

export default RegularTaskForm;