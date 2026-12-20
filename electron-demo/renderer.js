// Процесс рендерера: логика интерфейса — обычный браузерный JavaScript.
// В отличие от WinForms здесь нет «долгоживущих» контролов: список —
// HTML-фрагмент, который перестраивается из данных при каждом изменении.

const input = document.getElementById('task-input');
const addButton = document.getElementById('add-button');
const searchInput = document.getElementById('search-input');
const filterButtons = Array.from(document.querySelectorAll('.filter-btn'));
const clearDoneButton = document.getElementById('clear-done-button');
const themeToggle = document.getElementById('theme-toggle');
const list = document.getElementById('task-list');
const status = document.getElementById('status');

let tasks = []; // [{ title, done, createdAt? }, ...] — состояние приложения
let currentFilter = 'all'; // 'all' | 'active' | 'done'
let searchQuery = '';
let editingTask = null;

// Единственный способ достучаться до файловой системы — «мост» из preload.js.
const loadTasks = () => window.tasksApi.load();
const saveTasks = () => window.tasksApi.save(tasks).catch(console.error);

function formatDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getVisibleTasks() {
  const query = searchQuery.trim().toLowerCase();
  return tasks.filter((task) => {
    if (currentFilter === 'active' && task.done) return false;
    if (currentFilter === 'done' && !task.done) return false;
    if (query && !task.title.toLowerCase().includes(query)) return false;
    return true;
  });
}

function applyTheme(isDark) {
  document.body.classList.toggle('dark', isDark);
  themeToggle.textContent = isDark ? 'Светлая тема' : 'Тёмная тема';
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
}

function render() {
  const visible = getVisibleTasks();

  if (visible.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = tasks.length === 0
      ? 'Список задач пуст — добавьте первую задачу.'
      : 'По текущему фильтру задач не найдено.';
    list.replaceChildren(empty);
  } else {
    list.replaceChildren(
      ...visible.map((task) => {
        const li = document.createElement('li');
        if (task.done) li.classList.add('done');

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = Boolean(task.done);
        checkbox.addEventListener('change', () => {
          task.done = checkbox.checked;
          render();
          saveTasks();
        });

        const content = document.createElement('div');
        content.className = 'task-content';

        if (editingTask === task) {
          const editInput = document.createElement('input');
          editInput.type = 'text';
          editInput.className = 'edit-input';
          editInput.value = task.title;

          let finished = false;
          const finishEdit = (save) => {
            if (finished) return;
            finished = true;
            if (save) {
              const nextTitle = editInput.value.trim();
              if (nextTitle) {
                task.title = nextTitle;
                saveTasks();
              }
            }
            editingTask = null;
            render();
          };

          editInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') finishEdit(true);
            if (event.key === 'Escape') finishEdit(false);
          });
          editInput.addEventListener('blur', () => finishEdit(true));

          content.append(editInput);
          queueMicrotask(() => {
            editInput.focus();
            editInput.select();
          });
        } else {
          const title = document.createElement('span');
          title.className = 'title';
          title.textContent = task.title;
          title.title = 'Двойной клик для редактирования';
          title.addEventListener('dblclick', () => {
            editingTask = task;
            render();
          });
          content.append(title);
        }

        const formattedDate = formatDate(task.createdAt);
        if (formattedDate) {
          const meta = document.createElement('span');
          meta.className = 'meta';
          meta.textContent = `Создано: ${formattedDate}`;
          content.append(meta);
        }

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'delete-btn';
        remove.textContent = 'Удалить';
        remove.addEventListener('click', () => {
          const index = tasks.indexOf(task);
          if (index !== -1) tasks.splice(index, 1);
          if (editingTask === task) editingTask = null;
          render();
          saveTasks();
        });

        li.append(checkbox, content, remove);
        return li;
      })
    );
  }

  for (const btn of filterButtons) {
    btn.classList.toggle('active', btn.dataset.filter === currentFilter);
  }

  const doneCount = tasks.filter((task) => task.done).length;
  status.textContent =
    `Всего задач: ${tasks.length} · Выполнено: ${doneCount} · Показано: ${visible.length}`;
  clearDoneButton.disabled = doneCount === 0;
}

function addTask() {
  const title = input.value.trim();
  if (!title) return;

  tasks.push({
    title,
    done: false,
    createdAt: new Date().toISOString(),
  });
  input.value = '';
  input.focus();
  render();
  saveTasks();
}

addButton.addEventListener('click', addTask);
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') addTask();
});

searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value;
  render();
});

for (const btn of filterButtons) {
  btn.addEventListener('click', () => {
    currentFilter = btn.dataset.filter;
    render();
  });
}

clearDoneButton.addEventListener('click', () => {
  tasks = tasks.filter((task) => !task.done);
  render();
  saveTasks();
});

themeToggle.addEventListener('click', () => {
  applyTheme(!document.body.classList.contains('dark'));
});

// Инициализация темы: сначала сохранённый выбор, иначе системная настройка.
const savedTheme = localStorage.getItem('theme');
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
applyTheme(savedTheme ? savedTheme === 'dark' : prefersDark);

// Начальная загрузка: читаем список в главном процессе и рисуем его.
loadTasks().then((saved) => {
  tasks = Array.isArray(saved) ? saved : [];
  render();
});