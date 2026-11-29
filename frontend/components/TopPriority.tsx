import type { Task } from "../task";
import { getTopPriorityTasks, getUrgencyClass, renderTaskImportance } from "../utils";

type Props = {
  tasks: Task[];
};

function TopPriority({ tasks }: Props) {
  const topTasks = getTopPriorityTasks(tasks);

  return (
    <div id="top-priority-display">
      <h2>最優先タスク</h2>
      <div id="top-priority-list">
        {topTasks.map((task) => (
          <div key={task.id} className={`top-priority-task ${getUrgencyClass(task)}`}>
            {task.title} {task.deadline} {renderTaskImportance(task.importance)}
          </div>
        ))}
      </div>
    </div>
  );
}

export default TopPriority;