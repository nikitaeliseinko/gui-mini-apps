// Процесс рендерера: логика интерфейса — обычный браузерный JavaScript.
// В отличие от WinForms здесь нет «долгоживущих» контролов: список —
// HTML-фрагмент, который перестраивается из данных при каждом изменении.

const input = document.getElementById('task-input');
const addButton = document.getElementById('add-button');
const list = document.getElementById('task-list');
const query = document.getElementById('query');
const filter = document.getElementById('filter');
const progress = document.getElementById('progress');
const empty = document.getElementById('empty');
const summary = document.getElementById('status');

let tasks = []; // [{ title, done }, ...] — состояние приложения

// Единственный способ достучаться до файловой системы — «мост» из preload.js.
const loadTasks = () => window.tasksApi.load();
const saveTasks = () => window.tasksApi.save(tasks).catch(console.error);

function render() {
  const visible = selectTasks(tasks, query.value, filter.value);
  list.replaceChildren(
    ...visible.map((task) => {
      const li = document.createElement('li');
      if (task.done) li.classList.add('done');

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = task.done;
      checkbox.setAttribute('aria-label', task.title);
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
      remove.setAttribute('aria-label', 'Удалить: ' + task.title);
      remove.textContent = 'Удалить';
      remove.addEventListener('click', () => {
        tasks.splice(tasks.indexOf(task), 1);
        render();
        saveTasks();
      });

      li.append(checkbox, title, remove);
      return li;
    })
  );

  const done = tasks.filter((task) => task.done).length;
  empty.hidden = visible.length > 0;
  empty.textContent = tasks.length ? 'По заданным условиям задач нет.' : 'Добавьте первую задачу.';
  progress.max = tasks.length || 1;
  progress.value = done;
  summary.textContent = `Показано: ${visible.length} из ${tasks.length} · Выполнено: ${done} · Осталось: ${tasks.length - done}`;
}

function addTask() {
  const title = input.value.trim();
  if (!title) return;

  tasks.push({ title, done: false });
  query.value = '';
  filter.value = 'all';
  input.value = '';
  input.focus();
  render();
  saveTasks();
}

query.addEventListener('input', render);
filter.addEventListener('change', render);
addButton.addEventListener('click', addTask);
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') addTask();
});

// Начальная загрузка: читаем список в главном процессе и рисуем его.
loadTasks().then((saved) => {
  tasks = Array.isArray(saved) ? saved : [];
  render();
});
