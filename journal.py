from fastapi import HTTPException
from base import rows, tx


def snapshot():
    with tx() as db:
        return rows(db, "SELECT * FROM board ORDER BY task")


def append(command):
    with tx(True) as db:
        if command.task is None:
            task = db.execute("SELECT COALESCE(MAX(task),0)+1 FROM events").fetchone()[0]
            title, owner, version, kind = command.title.strip(), command.owner, 1, "created"
            if not title or command.stage != 0:
                raise HTTPException(422, "Новая задача должна иметь название и попасть в план")
        else:
            task = command.task
            old = db.execute("SELECT * FROM board WHERE task=?", (task,)).fetchone()
            if not old:
                raise HTTPException(404, "Задача не найдена")
            if old["version"] != command.version:
                raise HTTPException(409, "Карточка уже изменилась. Доска обновлена")
            if old["stage"] == command.stage:
                raise HTTPException(409, "Уже в этой колонке")
            title, owner, version, kind = old["title"], old["owner"], old["version"] + 1, "moved"
        db.execute("""INSERT INTO events(task,version,kind,title,owner,stage)
                      VALUES (?,?,?,?,?,?)""", (task, version, kind, title, owner, command.stage))
        return rows(db, "SELECT * FROM board ORDER BY task")
