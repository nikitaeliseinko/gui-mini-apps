using System.ComponentModel;
using System.Text.Json;

namespace WinFormsDemo;

/// <summary>
/// Мини-пример событийно-ориентированного GUI на Windows Forms.
/// Интерфейс создаётся кодом, без визуального Designer.
/// </summary>
public sealed class MainForm : Form
{
    private readonly BindingList<TaskItem> _tasks = new();
    private readonly TextBox _searchTextBox = new();
    private readonly ComboBox _filterBox = new();

    private readonly TextBox _taskTextBox = new();
    private readonly DataGridView _grid = new();
    private readonly ProgressBar _progressBar = new();
    private readonly ToolStripStatusLabel _statusLabel = new("Задач: 0");

    public MainForm()
    {
        Text = "WinForms Demo — список задач";
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(680, 440);
        Size = new Size(820, 540);

        BuildInterface();
        LoadTasks();
        RefreshView();
        UpdateSummary();

        _tasks.ListChanged += (_, e) =>
        {
            // Перестраиваем таблицу после того, как она закончит правку ячейки.
            if (e.ListChangedType == ListChangedType.ItemChanged)
                BeginInvoke(RefreshView);
            else
                RefreshView();

            UpdateSummary();
            SaveTasks();
        };
    }

    private void BuildInterface()
    {
        // Главное меню
        var menu = new MenuStrip();
        var fileMenu = new ToolStripMenuItem("Файл");
        var clearMenuItem = new ToolStripMenuItem("Удалить все задачи");
        var exitMenuItem = new ToolStripMenuItem("Выход");

        clearMenuItem.Click += (_, _) => ClearTasks();
        exitMenuItem.Click += (_, _) => Close();
        fileMenu.DropDownItems.Add(clearMenuItem);
        fileMenu.DropDownItems.Add(new ToolStripSeparator());
        fileMenu.DropDownItems.Add(exitMenuItem);
        menu.Items.Add(fileMenu);
        MainMenuStrip = menu;

        // Панель ввода
        var inputPanel = new Panel
        {
            Dock = DockStyle.Top,
            Height = 62,
            Padding = new Padding(12)
        };

        _taskTextBox.Dock = DockStyle.Fill;
        _taskTextBox.PlaceholderText = "Введите новую задачу...";
        _taskTextBox.KeyDown += (_, e) =>
        {
            if (e.KeyCode == Keys.Enter)
            {
                AddTask();
                e.SuppressKeyPress = true;
            }
        };

        var addButton = new Button
        {
            Text = "Добавить",
            Dock = DockStyle.Right,
            Width = 110
        };
        addButton.Click += (_, _) => AddTask();

        inputPanel.Controls.Add(_taskTextBox);
        inputPanel.Controls.Add(addButton);

        // Поиск и фильтр
        var filterPanel = new Panel
        {
            Dock = DockStyle.Top,
            Height = 40,
            Padding = new Padding(12, 0, 12, 8)
        };

        _searchTextBox.Dock = DockStyle.Fill;
        _searchTextBox.PlaceholderText = "Поиск по названию...";
        _searchTextBox.TextChanged += (_, _) => RefreshView();

        _filterBox.Dock = DockStyle.Right;
        _filterBox.Width = 150;
        _filterBox.DropDownStyle = ComboBoxStyle.DropDownList;
        _filterBox.Items.AddRange(new object[] { "Все", "Активные", "Выполненные" });
        _filterBox.SelectedIndex = 0;
        _filterBox.SelectedIndexChanged += (_, _) => RefreshView();

        filterPanel.Controls.Add(_searchTextBox);
        filterPanel.Controls.Add(_filterBox);

        // Таблица задач
        _grid.Dock = DockStyle.Fill;
        _grid.AutoGenerateColumns = false;
        _grid.AllowUserToAddRows = false;
        _grid.AllowUserToDeleteRows = false;
        _grid.MultiSelect = false;
        _grid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
        _grid.RowHeadersVisible = false;
        _grid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;

        _grid.Columns.Add(new DataGridViewCheckBoxColumn
        {
            DataPropertyName = nameof(TaskItem.IsDone),
            HeaderText = "Готово",
            FillWeight = 18
        });
        _grid.Columns.Add(new DataGridViewTextBoxColumn
        {
            DataPropertyName = nameof(TaskItem.Title),
            HeaderText = "Задача",
            ReadOnly = true,
            FillWeight = 60
        });
        _grid.Columns.Add(new DataGridViewTextBoxColumn
        {
            DataPropertyName = nameof(TaskItem.CreatedAt),
            HeaderText = "Создана",
            ReadOnly = true,
            FillWeight = 24,
            DefaultCellStyle = { Format = "dd.MM.yyyy HH:mm" }
        });

        // CheckBoxCell по умолчанию фиксирует изменение при потере фокуса.
        // CommitEdit позволяет обновить модель сразу после щелчка.
        _grid.CurrentCellDirtyStateChanged += (_, _) =>
        {
            if (_grid.IsCurrentCellDirty)
                _grid.CommitEdit(DataGridViewDataErrorContexts.Commit);
        };

        // Нижняя панель
        var bottomPanel = new Panel
        {
            Dock = DockStyle.Bottom,
            Height = 66,
            Padding = new Padding(12, 8, 12, 8)
        };

        _progressBar.Dock = DockStyle.Top;
        _progressBar.Height = 18;

        var buttonsPanel = new FlowLayoutPanel
        {
            Dock = DockStyle.Bottom,
            Height = 30,
            FlowDirection = FlowDirection.RightToLeft,
            WrapContents = false
        };

        var deleteButton = new Button { Text = "Удалить выбранную", AutoSize = true };
        deleteButton.Click += (_, _) => DeleteSelectedTask();

        var clearCompletedButton = new Button { Text = "Удалить выполненные", AutoSize = true };
        clearCompletedButton.Click += (_, _) => RemoveCompletedTasks();

        var completeAllButton = new Button { Text = "Выполнить все", AutoSize = true };
        completeAllButton.Click += (_, _) =>
        {
            foreach (var task in _tasks)
                task.IsDone = true;
        };

        buttonsPanel.Controls.Add(deleteButton);
        buttonsPanel.Controls.Add(clearCompletedButton);
        buttonsPanel.Controls.Add(completeAllButton);
        bottomPanel.Controls.Add(buttonsPanel);
        bottomPanel.Controls.Add(_progressBar);

        // Строка состояния
        var statusStrip = new StatusStrip();
        statusStrip.Items.Add(_statusLabel);

        Controls.Add(_grid);
        Controls.Add(bottomPanel);
        Controls.Add(filterPanel);
        Controls.Add(inputPanel);
        Controls.Add(menu);
        Controls.Add(statusStrip);
    }

    private void AddTask()
    {
        var title = _taskTextBox.Text.Trim();
        if (title.Length == 0)
        {
            MessageBox.Show(
                this,
                "Введите название задачи.",
                "Пустая задача",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information);
            _taskTextBox.Focus();
            return;
        }

        if (_tasks.Any(t => t.Title.Equals(title, StringComparison.CurrentCultureIgnoreCase)))
        {
            MessageBox.Show(this, "Такая задача уже есть.", "Дубликат",
                MessageBoxButtons.OK, MessageBoxIcon.Information);
            _taskTextBox.Focus();
            return;
        }

        _tasks.Add(new TaskItem(title));
        _taskTextBox.Clear();
        _taskTextBox.Focus();
    }

    private void DeleteSelectedTask()
    {
        if (_grid.CurrentRow?.DataBoundItem is TaskItem task)
            _tasks.Remove(task);
    }

    private void RemoveCompletedTasks()
    {
        // Удаляем с конца, чтобы индексы оставшихся элементов не смещались.
        for (int i = _tasks.Count - 1; i >= 0; i--)
        {
            if (_tasks[i].IsDone)
                _tasks.RemoveAt(i);
        }
    }

    private void ClearTasks()
    {
        if (_tasks.Count == 0)
            return;

        var answer = MessageBox.Show(
            this,
            "Удалить все задачи?",
            "Подтверждение",
            MessageBoxButtons.YesNo,
            MessageBoxIcon.Question);

        if (answer == DialogResult.Yes)
            _tasks.Clear();
    }

    private void UpdateSummary()
    {
        int total = _tasks.Count;
        int completed = _tasks.Count(task => task.IsDone);

        _statusLabel.Text = $"Всего задач: {total}    Выполнено: {completed}";

        _progressBar.Maximum = Math.Max(total, 1);
        _progressBar.Value = Math.Min(completed, _progressBar.Maximum);
    }

    private void RefreshView()
    {
        var query = _searchTextBox.Text.Trim();
        _grid.DataSource = _tasks
            .Where(t => _filterBox.SelectedIndex switch
            {
                1 => !t.IsDone,
                2 => t.IsDone,
                _ => true
            })
            .Where(t => t.Title.Contains(query, StringComparison.CurrentCultureIgnoreCase))
            .ToList();
    }

    private void LoadTasks()
    {
        try
        {
            foreach (var task in TaskStorage.Load())
                _tasks.Add(task);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException)
        {
            MessageBox.Show(this, $"Не удалось загрузить задачи: {ex.Message}", "Ошибка",
                MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    private void SaveTasks()
    {
        try
        {
            TaskStorage.Save(_tasks);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            _statusLabel.Text = $"Не удалось сохранить: {ex.Message}";
        }
    }
}
