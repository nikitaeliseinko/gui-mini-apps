// Процесс рендерера: логика интерфейса — обычный браузерный JavaScript.
// В отличие от WinForms здесь нет «долгоживущих» контролов: список —
// HTML-фрагмент, который перестраивается из данных при каждом изменении.

const input = document.getElementById('task-input');
const addButton = document.getElementById('add-button');
const list = document.getElementById('task-list');
const status = document.getElementById('status');
const filter = document.getElementById('task-filter');

let tasks = []; // [{ title, done }, ...] — состояние приложения

// Единственный способ достучаться до файловой системы — «мост» из preload.js.
const loadTasks = () => window.tasksApi.load();
const saveTasks = () => window.tasksApi.save(tasks).catch(console.error);

function render() {
  const visibleTasks = Array.from(tasks.entries()).filter(([, task]) =>
    filter.value === 'all' || (filter.value === 'completed' ? task.done : !task.done)
  );
  list.replaceChildren(
    ...visibleTasks.map(([index, task]) => {
      const li = document.createElement('li');
      if (task.done) li.classList.add('done');

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = task.done;
      checkbox.setAttribute('aria-label', `Выполнено: ${task.title}`);
      checkbox.addEventListener('change', () => {
        task.done = checkbox.checked;
        render();
        saveTasks();
      });

      const title = document.createElement('span');
      title.className = 'title';
      title.textContent = task.title;

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Удалить';
      remove.addEventListener('click', () => {
        tasks.splice(index, 1);
        render();
        saveTasks();
      });

      li.append(checkbox, title, remove);
      return li;
    })
  );

  const done = tasks.filter((task) => task.done).length;
  status.textContent = `Всего задач: ${tasks.length}    Выполнено: ${done}    Показано: ${visibleTasks.length}`;
}

function addTask() {
  const title = input.value.trim();
  if (!title) return;

  tasks.push({ title, done: false });
  input.value = '';
  input.focus();
  render();
  saveTasks();
}

addButton.addEventListener('click', addTask);
filter.addEventListener('change', render);
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') addTask();
});

// Начальная загрузка: читаем список в главном процессе и рисуем его.
loadTasks().then((saved) => {
  tasks = Array.isArray(saved) ? saved : [];
  render();
});
