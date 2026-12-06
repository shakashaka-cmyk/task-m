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
    <div id="add-task-display">
      <label>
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
        <>
        <div id="add-task-text">
          <p className="assignment-p">|課題名</p>
          <p className="deadline-p">|締め切り</p>
          <p className="importance-p">|優先度</p>
        </div>
        <TaskForm
          submitLabel="追加"
          onSubmit={async (values) => {
            await createTask({ ...values, completed: false });
            onAdded();
          }}
          onCancel={onCancel}
        />
      </>
      )}
    </div>
  );
}

export default AddTaskForm;