from typing import Literal
from urllib.parse import urlsplit
import asyncio
from fastapi import WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from base import app, init, serve, rows, tx
from journal import append, snapshot

peers = set()
writes = asyncio.Lock()


class Move(BaseModel, extra="forbid"):
    task: int | None = None
    version: int = 0
    title: str = Field(default="", max_length=80)
    owner: Literal["Аня", "Марк", "Лев", "Соня"] = "Аня"
    stage: int = Field(ge=0, le=2, strict=True)


@app.get("/api/tasks")
def current():
    return snapshot()


@app.get("/api/history/{task}")
def history(task: int):
    with tx() as db:
        return rows(db, "SELECT * FROM events WHERE task=? ORDER BY version", (task,))


async def push(ws, data):
    try:
        await asyncio.wait_for(ws.send_json(data), timeout=1)
    except (TimeoutError, RuntimeError, WebSocketDisconnect, OSError):
        peers.discard(ws)


@app.post("/api/events", status_code=201)
async def change(body: Move):
    async with writes:
        data = await asyncio.to_thread(append, body)
        await asyncio.gather(*(push(ws, data) for ws in tuple(peers)))
        return data


@app.websocket("/ws")
async def subscribe(ws: WebSocket):
    origin = ws.headers.get("origin")
    if origin and urlsplit(origin).netloc != ws.headers["host"]:
        await ws.close(code=1008)
        return
    await ws.accept()
    async with writes:
        peers.add(ws)
        await push(ws, await asyncio.to_thread(snapshot))
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        peers.discard(ws)


if __name__ == "__main__":
    init()
    serve()
