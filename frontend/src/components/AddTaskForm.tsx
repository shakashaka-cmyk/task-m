import { useState } from "react";
import { createTask } from "../api";
import TaskForm from "./TaskForm";
import RegularTaskForm from "./RegularTaskForm";

type Props = {
  onAdded: () => void;
  onCancel: () => void;
};

function AddTaskForm({ onAdded, onCancel }: Props) {
  const [isRegular, setIsRegular] = useState(false);

  return (
    <div id="add-task-display" className="form-screen">
      <h2>課題を追加</h2>
      <label className="form-check">
        <input
          id="regular-task-add"
          type="checkbox"
          checked={isRegular}
          onChange={(e) => setIsRegular(e.target.checked)}
        />
        定期タスクにする
      </label>

      {isRegular ? (
        <RegularTaskForm onAdded={onAdded} onCancel={onCancel} />
      ) : (
        <TaskForm
          submitLabel="追加"
          onSubmit={async (values) => {
            await createTask({ ...values, completed: false });
            onAdded();
          }}
          onCancel={onCancel}
        />
      )}
    </div>
  );
}

export default AddTaskForm;