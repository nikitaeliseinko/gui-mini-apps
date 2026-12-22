const input = document.getElementById('task-input');
const addButton = document.getElementById('add-button');
const list = document.getElementById('task-list');
const status = document.getElementById('status');
const emptyMessage = document.getElementById('empty-message');
const sortSelect = document.getElementById('sort-select');
const themeButton = document.getElementById('theme-button');
const clearCompletedButton = document.getElementById('clear-completed');
const filterButtons = document.querySelectorAll('.filter-button');

let tasks = [];
let currentFilter = 'all';

const loadTasks = () => window.tasksApi.load();

const saveTasks = () => {
  window.tasksApi.save(tasks).catch(console.error);
};

function getVisibleTasks() {
  const visibleTasks = tasks.filter((task) => {
    if (currentFilter === 'active') return !task.done;
    if (currentFilter === 'done') return task.done;
    return true;
  });

  const sortMode = sortSelect.value;

  if (sortMode === 'active') {
    visibleTasks.sort((a, b) => Number(a.done) - Number(b.done));
  } else if (sortMode === 'done') {
    visibleTasks.sort((a, b) => Number(b.done) - Number(a.done));
  } else if (sortMode === 'alphabet') {
    visibleTasks.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  }

  return visibleTasks;
}

function updateStatus() {
  const done = tasks.filter((task) => task.done).length;
  const active = tasks.length - done;

  status.textContent = `Всего: ${tasks.length} · Активных: ${active} · Выполнено: ${done}`;
}

function editTask(task, li) {
  const title = li.querySelector('.title');
  if (!title) return;

  const editInput = document.createElement('input');
  editInput.className = 'edit-input';
  editInput.value = task.title;
  editInput.maxLength = 200;

  title.replaceWith(editInput);
  editInput.focus();
  editInput.select();

  let finished = false;

  function finishEditing(save) {
    if (finished) return;
    finished = true;

    const newTitle = editInput.value.trim();

    if (save && newTitle) {
      task.title = newTitle;
      saveTasks();
    }

    render();
  }

  editInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') finishEditing(true);
    if (event.key === 'Escape') finishEditing(false);
  });

  editInput.addEventListener('blur', () => finishEditing(true));
}

function render() {
  const visibleTasks = getVisibleTasks();

  list.replaceChildren();

  visibleTasks.forEach((task) => {
    const li = document.createElement('li');

    if (task.done) li.classList.add('done');

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = Boolean(task.done);
    checkbox.setAttribute('aria-label', 'Отметить выполнение');

    checkbox.addEventListener('change', () => {
      task.done = checkbox.checked;
      render();
      saveTasks();
    });

    const title = document.createElement('span');
    title.className = 'title';
    title.textContent = task.title;
    title.title = 'Двойной клик для редактирования';

    title.addEventListener('dblclick', () => editTask(task, li));

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'edit-button';
    editButton.textContent = 'Изменить';
    editButton.addEventListener('click', () => editTask(task, li));

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'remove-button';
    removeButton.textContent = 'Удалить';

    removeButton.addEventListener('click', () => {
      tasks.splice(tasks.indexOf(task), 1);
      render();
      saveTasks();
    });

    li.append(checkbox, title, editButton, removeButton);
    list.append(li);
  });

  emptyMessage.hidden = visibleTasks.length > 0;

  if (tasks.length === 0) {
    emptyMessage.textContent = 'Пока здесь нет задач. Добавь первую!';
  } else if (visibleTasks.length === 0) {
    emptyMessage.textContent = 'В этой категории пока нет задач.';
  }

  updateStatus();
}

function addTask() {
  const title = input.value.trim();

  if (!title) {
    input.focus();
    return;
  }

  tasks.push({ title, done: false });

  input.value = '';
  currentFilter = 'all';

  filterButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.filter === 'all');
  });

  render();
  saveTasks();
  input.focus();
}

function setFilter(filter) {
  currentFilter = filter;

  filterButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.filter === currentFilter);
  });

  render();
}

function setTheme(dark) {
  document.body.classList.toggle('dark', dark);
  themeButton.textContent = dark ? '☀️ Светлая тема' : '🌙 Тёмная тема';
  localStorage.setItem('taskflow-theme', dark ? 'dark' : 'light');
}

addButton.addEventListener('click', addTask);

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') addTask();
});

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    setFilter(button.dataset.filter);
  });
});

sortSelect.addEventListener('change', render);

themeButton.addEventListener('click', () => {
  setTheme(!document.body.classList.contains('dark'));
});

clearCompletedButton.addEventListener('click', () => {
  tasks = tasks.filter((task) => !task.done);
  render();
  saveTasks();
});

const savedTheme = localStorage.getItem('taskflow-theme');
setTheme(savedTheme === 'dark');

loadTasks()
  .then((saved) => {
    tasks = Array.isArray(saved) ? saved : [];
    render();
  })
  .catch((error) => {
    console.error('Не удалось загрузить задачи:', error);
    tasks = [];
    render();
    emptyMessage.textContent = 'Не удалось загрузить список задач.';
  });
