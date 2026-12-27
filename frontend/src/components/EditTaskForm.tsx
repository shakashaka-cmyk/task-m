import { useState } from "react";
import type { Task } from "../task";
import { deleteTask, updateTask } from "../api";
import TaskForm from "./TaskForm";

type Props = {
  task: Task;
  seriesTasks: Task[];
  onChanged: () => void;
  onCancel: () => void;
};

function EditTaskForm({ task, seriesTasks, onChanged, onCancel }: Props) {
  const [applyToSeries, setApplyToSeries] = useState(false);
  const hasSeries = seriesTasks.length > 1;

  const handleToggleComplete = async () => {
    try {
      await updateTask({ ...task, completed: !task.completed });
      onChanged();
    } catch (error) {
      console.error(error);
      alert("更新に失敗しました");
    }
  };

  const handleDelete = async () => {
    if (!confirm(`「${task.title}」を削除してもよろしいですか？`)) return;

    try {
      await deleteTask(task.id);
      onChanged();
    } catch (error) {
      console.error(error);
      alert("削除に失敗しました");
    }
  };

 const handleDeleteSeries = async () => {
    if (!confirm(`「${task.title}」のシリーズ全て(${seriesTasks.length}件)を削除してもよろしいですか?`)) return;
    try {
      for (const t of seriesTasks) {
        await deleteTask(t.id);
      }
      onChanged();
    } catch (error) {
      console.error(error);
      alert("削除に失敗しました");
    }
  };

  return (
    <div id="edit-task-display" className="form-screen">
      <h2>課題を編集</h2>
      <TaskForm
        initialValues={task}
        submitLabel="編集を確定"
        onSubmit={async (values) => {
          if (applyToSeries) {
            if (values.deadline !== task.deadline) {
              alert("シリーズ全体の編集では日付は変更できません");
              return;
            }
            for (const t of seriesTasks) {
              await updateTask({
                ...t,
                title: values.title,
                importance: values.importance,
              });
            }
          } else {
            await updateTask({ ...task, ...values });
          }
          onChanged();
        }}
        onCancel={onCancel}
      >
        {hasSeries && (
          <label className="form-check">
            <input
              type="checkbox"
              checked={applyToSeries}
              onChange={(e) => setApplyToSeries(e.target.checked)}
            />
            シリーズ全体に適用({seriesTasks.length}件)
          </label>
        )}
      </TaskForm>

      {/* 押し間違えないように、保存のボタンとは離しておく */}
      <div className="form-extra">
        <button type="button" className="form-button" onClick={handleToggleComplete}>
          {task.completed ? "未完了に戻す" : "完了にする"}
        </button>
        <button type="button" className="form-button form-button-danger" onClick={handleDelete}>
          削除
        </button>
        {hasSeries && (
          <button type="button" className="form-button form-button-danger" onClick={handleDeleteSeries}>
            シリーズ全て削除({seriesTasks.length}件)
          </button>
        )}
      </div>
    </div>
  );
}
export default EditTaskForm;