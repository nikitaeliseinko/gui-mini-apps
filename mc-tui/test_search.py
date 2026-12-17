"""Проверка поиска без открытия терминала. Запуск: python test_search.py."""

import asyncio
from pathlib import Path
from tempfile import TemporaryDirectory

from textual.widgets import Input

from mc import MCApp, Prompt


async def check():
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "Отчёты").mkdir()
        (root / "Отчёты" / "май.txt").touch()
        (root / "отчёт.txt").touch()
        (root / "план.md").touch()
        app = MCApp(root, root)
        async with app.run_test(size=(110, 30)) as pilot:
            left, right = app.panels

            async def search(text):
                await pilot.press("f2")
                await pilot.pause()
                assert isinstance(app.screen, Prompt)
                app.screen.query_one(Input).value = text
                await pilot.press("enter")
                await pilot.pause()

            await search("ОТЧ")
            assert [e.name for e in left.list_view.entries] == ["..", "Отчёты", "отчёт.txt"]
            assert left.visible_count == 2 and right.visible_count == 3
            assert left.list_view.current_entry.name == "Отчёты"
            await pilot.press("f2", "escape")
            assert left.filter_text == "ОТЧ"
            await pilot.press("tab")
            await search("xyz")
            assert right.visible_count == 0 and left.visible_count == 2
            assert right.list_view.current_entry.name == ".."
            await pilot.press("escape")
            assert right.visible_count == 3
            await pilot.press("tab", "enter")
            await pilot.pause()
            assert left.path == root / "Отчёты"
            assert not left.filter_text and left.visible_count == 1
            await search(".TXT")
            await pilot.press("escape")
            assert left.list_view.current_entry.name == "май.txt"


if __name__ == "__main__":
    asyncio.run(check())
    print("Поиск: OK")
