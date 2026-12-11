using System.Text.Json;

namespace WinFormsDemo;

/// <summary>Хранение списка задач в JSON-файле в %AppData%.</summary>
internal static class TaskStorage
{
    private static readonly string FilePath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "WinFormsDemo", "tasks.json");

    public static List<TaskItem> Load()
    {
        if (!File.Exists(FilePath))
            return new();

        try
        {
            return JsonSerializer.Deserialize<List<TaskItem>>(File.ReadAllText(FilePath)) ?? new();
        }
        catch (JsonException)
        {
            // Сохраняем копию повреждённого файла, прежде чем он будет перезаписан.
            File.Copy(FilePath, FilePath + ".bak", overwrite: true);
            throw;
        }
    }

    public static void Save(IEnumerable<TaskItem> tasks)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(FilePath)!);
        File.WriteAllText(FilePath, JsonSerializer.Serialize(tasks));
    }
}
