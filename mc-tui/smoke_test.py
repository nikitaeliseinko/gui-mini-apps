"""Headless-смоук-тест приложения (без внешних зависимостей, кроме textual).

Запуск из каталога проекта:
    python smoke_test.py

Проверяет: навигацию (Enter/Backspace/Tab), фильтрацию (/), скрытые файлы
(Ctrl+H) и операции F3/F4/F5/F6/F7/F8 через реальные нажатия клавиш и
настоящие модальные диалоги.
"""

import asyncio
import tempfile
from pathlib import Path

from textual.widgets import Input, TextArea

from mc import EditScreen, FilterBar, FilterInput, MCApp, ViewScreen


async def settle(pilot, rounds: int = 30) -> None:
    """Дать воркерам и перерисовке время: пауза сообщений + чуть-чуть времени."""
    for _ in range(rounds):
        await pilot.pause()
        await asyncio.sleep(0.02)


def select(app: MCApp, name: str) -> None:
    """Выделить элемент по имени в активной (левой) панели."""
    panel = app.panels[0]
    index = [e.name for e in panel.list_view.entries].index(name)
    panel.list_view.index = index


async def run_test() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "docs").mkdir()
        (root / "readme.md").write_text("# readme", encoding="utf-8")
        (root / "data.txt").write_text("hello", encoding="utf-8")
        (root / ".hidden_note").write_text("secret", encoding="utf-8")
        copy_dir = root / "copy_dir"
        copy_dir.mkdir()

        app = MCApp(root, root)
        async with app.run_test(size=(120, 40)) as pilot:
            await settle(pilot)

            left = app.panels[0]
            names = [e.name for e in left.list_view.entries]
            assert names == ["..", "copy_dir", "docs", ".hidden_note", "data.txt", "readme.md"], names
            print("1/12 список каталога")

            # Ctrl+H — скрыть и снова показать скрытые файлы
            await pilot.press("ctrl+h")
            await settle(pilot)
            names_no_hidden = [e.name for e in left.list_view.entries]
            assert ".hidden_note" not in names_no_hidden, names_no_hidden
            await pilot.press("ctrl+h")
            await settle(pilot)
            assert ".hidden_note" in [e.name for e in left.list_view.entries]
            print("2/12 переключение скрытых файлов (Ctrl+H)")

            # / — живой фильтр файлов по имени и сброс по Esc
            await pilot.press("slash")
            await settle(pilot, 10)
            bar = app.query_one(FilterBar)
            assert bar.has_class("visible")
            app.query_one("#filter-input", FilterInput).value = "copy"
            await settle(pilot)
            assert [e.name for e in left.list_view.entries] == ["..", "copy_dir"]
            await pilot.press("enter")
            await settle(pilot, 10)
            assert not bar.has_class("visible")
            assert [e.name for e in left.list_view.entries] == ["..", "copy_dir"]
            await pilot.press("escape")
            await settle(pilot)
            assert ".hidden_note" in [e.name for e in left.list_view.entries]
            print("3/12 фильтрация списка (/) и сброс (Esc)")

            # Enter по каталогу — заходим внутрь
            select(app, "docs")
            await pilot.press("enter")
            await settle(pilot)
            assert left.path == root / "docs", left.path
            print("4/12 вход в каталог (Enter)")

            # Backspace — наверх, с выделением папки, из которой вышли
            await pilot.press("backspace")
            await settle(pilot)
            assert left.path == root, left.path
            current = left.list_view.current_entry
            assert current is not None and current.name == "docs"
            print("5/12 наверх (Backspace)")

            # Tab — переключение активной панели
            await pilot.press("tab")
            await settle(pilot, 5)
            assert app._active_index == 1
            await pilot.press("tab")
            await settle(pilot, 5)
            assert app._active_index == 0
            print("6/12 переключение панелей (Tab)")

            # F3 — просмотр файла
            select(app, "data.txt")
            await pilot.press("f3")
            await settle(pilot)
            assert isinstance(app.screen, ViewScreen), app.screen
            await pilot.press("escape")
            await settle(pilot)
            assert not isinstance(app.screen, ViewScreen)
            print("7/12 просмотр файла (F3)")

            # F4 — редактирование и сохранение файла (Ctrl+S)
            select(app, "data.txt")
            await pilot.press("f4")
            await settle(pilot)
            assert isinstance(app.screen, EditScreen), app.screen
            app.screen.query_one("#editor", TextArea).text = "hello edited"
            await pilot.press("ctrl+s")
            await settle(pilot)
            assert not isinstance(app.screen, EditScreen)
            assert (root / "data.txt").read_text(encoding="utf-8") == "hello edited"
            print("8/12 редактирование файла (F4 + Ctrl+S)")

            # F5 — копирование data.txt в copy_dir
            select(app, "data.txt")
            await pilot.press("f5")
            await settle(pilot)
            app.screen_stack[-1].query_one(Input).value = str(copy_dir)
            await pilot.press("enter")
            await settle(pilot)
            assert (copy_dir / "data.txt").read_text(encoding="utf-8") == "hello edited"
            print("9/12 копирование (F5)")

            # F6 — переместить с переименованием (вводим полный новый путь)
            select(app, "data.txt")
            await pilot.press("f6")
            await settle(pilot)
            app.screen_stack[-1].query_one(Input).value = str(copy_dir / "moved.txt")
            await pilot.press("enter")
            await settle(pilot)
            assert (copy_dir / "moved.txt").exists()
            assert not (root / "data.txt").exists()
            print("10/12 перемещение/переименование (F6)")

            # F7 — создать каталог через диалог
            await pilot.press("f7")
            await settle(pilot)
            app.screen_stack[-1].query_one(Input).value = "new_dir"
            await pilot.press("enter")
            await settle(pilot)
            assert (root / "new_dir").is_dir()
            print("11/12 создание каталога (F7)")

            # F8 — удалить readme.md с подтверждением по Y
            select(app, "readme.md")
            await pilot.press("f8")
            await settle(pilot)
            await pilot.press("y")
            await settle(pilot)
            assert not (root / "readme.md").exists()
            print("12/12 удаление с подтверждением (F8)")

    print("\nSMOKE TEST OK")


if __name__ == "__main__":
    asyncio.run(run_test())