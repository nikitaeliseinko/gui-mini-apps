// Фильтрация сохраняет ссылки на задачи, в том числе при одинаковых названиях.
function selectTasks(tasks, query, filter) {
  const part = query.trim().toLowerCase();
  return tasks.filter(task =>
    (filter === 'all' || (task.done ? 'done' : 'open') === filter) &&
    task.title.toLowerCase().includes(part));
}

if (typeof module !== 'undefined') module.exports = selectTasks;
