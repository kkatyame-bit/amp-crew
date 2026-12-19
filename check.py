"""Интеграционная проверка на отдельных портах и временной SQLite."""
import os
import subprocess
import sys
import socket
import time
import tempfile
from pathlib import Path
import httpx
import sqlite3


def port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def verify(c, db):
    assert c.get("/").status_code == 200
    assert "data-live" in c.get("/").text
    assert c.get("/api/docs").status_code == 200
    from websockets.sync.client import connect
    with connect(str(c.base_url).replace("http:", "ws:").rstrip("/")+"/ws", proxy=None) as ws:
        import json
        assert len(json.loads(ws.recv(timeout=4))) == 5
        assert c.post("/api/events",json={"title":"Свет","stage":0}).status_code==201
        assert len(json.loads(ws.recv(timeout=4))) == 6
        m={"task":6,"version":1,"stage":2}
        assert c.post("/api/events", json=m).status_code==201
        assert json.loads(ws.recv(timeout=4))[-1]["version"] == 2
        assert c.post("/api/events", json=m).status_code == 409
        assert len(c.get("/api/history/6").json()) == 2
    assert not db.execute("PRAGMA foreign_key_check").fetchall()


def check():
    with tempfile.TemporaryDirectory() as work:
        addr = port()
        database = Path(work) / "test.db"
        env = dict(os.environ, PORT=str(addr), RPC_PORT=str(port()),
                   APP_DB=str(database), BIND="127.0.0.1")
        proc = subprocess.Popen([sys.executable, "-B", "run.py"], env=env)
        try:
            with httpx.Client(base_url=f"http://127.0.0.1:{addr}", trust_env=False) as c:
                for _ in range(120):
                    assert proc.poll() is None, "Ошибка при запуске"
                    try:
                        if c.get("/api/health").status_code == 200:
                            break
                    except httpx.RequestError:
                        pass
                    time.sleep(.15)
                else:
                    raise RuntimeError("Не дождались сервера")
                db = sqlite3.connect(database)
                try:
                    verify(c, db)
                finally:
                    db.close()
        finally:
            proc.terminate()
            proc.wait(timeout=10)
        print("OK amp-crew")


if __name__ == "__main__":
    check()
