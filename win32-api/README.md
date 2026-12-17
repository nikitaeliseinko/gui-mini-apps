# Win32 API — интерактивный холст на C

Небольшое учебное Windows-приложение на чистом C без GUI-фреймворков. Оно создаёт главное окно, поддерживает интерактивное рисование геометрических фигур мышью через GDI с двойной буферизацией, строку состояния, расширенное меню с отметками выбора и модальный диалог About.

## Что демонстрируется

- Регистрация класса окна и создание окна через Win32 API.
- Цикл сообщений и оконная процедура (`WndProc`): обработка `WM_CREATE`, `WM_COMMAND`, `WM_PAINT`, `WM_ERASEBKGND`, `WM_LBUTTONDOWN`, `WM_MOUSEMOVE`, `WM_LBUTTONUP`, `WM_RBUTTONUP`, `WM_CAPTURECHANGED` и `WM_DESTROY`.
- Двойная буферизация GDI (`CreateCompatibleDC`, `CreateCompatibleBitmap`, `BitBlt`) для перерисовки без мерцания.
- Рисование фигур (`Rectangle`, `Ellipse`, `Polygon`) и координатной сетки с корректным освобождением всех объектов GDI.
- Ресурсы Windows в `app.rc`: меню (`File`, `Shape`, `Color`, `View`, `Help`), радио-отметки в меню (`CheckMenuRadioItem`, `CheckMenuItem`), горячие клавиши и диалог About.

## Управление

- **ЛКМ (перетаскивание)** — нарисовать выбранную фигуру с пунктирным предпросмотром.
- **ПКМ** или **`Ctrl+Z`** — отменить последнюю фигуру (`Undo`).
- **`Ctrl+L`** или **`Delete`** — очистить холст (`Clear Canvas`).
- **`1` / `2` / `3`** — выбрать фигуру: `Rectangle`, `Ellipse` или `Diamond`.
- **`G`** — включить/выключить фоновую сетку.
- **`F1`** — открыть диалог About, **`Ctrl+Q`** — выйти.

## Сборка

### Вариант 1: Visual Studio (MSVC)

Выполняйте команды в **Developer Command Prompt for Visual Studio** из каталога проекта:

```bat
rc app.rc
cl /W4 main.c app.res user32.lib gdi32.lib /link /SUBSYSTEM:WINDOWS /OUT:win32demo.exe
```

### Вариант 2: MinGW-w64 (`gcc` + `windres`)

```bat
windres app.rc -O coff -o app.res
gcc -Wall -Wextra -Wpedantic main.c app.res -o win32demo.exe -mwindows -lgdi32 -luser32
```

Запустите собранное приложение:

```bat
win32demo.exe
```
