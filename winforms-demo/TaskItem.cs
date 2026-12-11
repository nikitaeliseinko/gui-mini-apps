using System.ComponentModel;

namespace WinFormsDemo;

/// <summary>
/// Модель одной задачи. INotifyPropertyChanged уведомляет механизм
/// привязки данных WinForms об изменении свойства IsDone.
/// </summary>
public sealed class TaskItem : INotifyPropertyChanged
{
    private bool _isDone;

    public TaskItem(string title) => Title = title;

    public string Title { get; }

    public DateTime CreatedAt { get; init; } = DateTime.Now;

    public bool IsDone
    {
        get => _isDone;
        set
        {
            if (_isDone == value)
                return;

            _isDone = value;
            PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(nameof(IsDone)));
        }
    }

    public event PropertyChangedEventHandler? PropertyChanged;
}
