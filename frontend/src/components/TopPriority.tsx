import type { Task } from "../task";
import { getTopPriorityTasks, getUrgencyClass, renderTaskImportance } from "../utils";

type Props = {
  tasks: Task[];
  onEdit: (task: Task) => void;
};

function TopPriority({ tasks, onEdit }: Props) {
  const topTasks = getTopPriorityTasks(tasks);

  return (
    <div id="top-priority-display">
      <h2>最優先タスク</h2>
      <div id="top-priority-list">
        {topTasks.map((task) => (
          <button
            key={task.id}
            type="button"
            className={`top-priority-task ${getUrgencyClass(task)}`}
            onClick={() => onEdit(task)}
          >
            {task.title} {task.deadline} {renderTaskImportance(task.importance)}
          </button>
        ))}
      </div>
    </div>
  );
}

export default TopPriority;