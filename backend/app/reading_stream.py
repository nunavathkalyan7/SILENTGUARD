import asyncio
from collections import defaultdict
from time import time

from fastapi import HTTPException, WebSocket, WebSocketDisconnect
from starlette.concurrency import run_in_threadpool

from app.auth.current_user import get_current_user
from app.auth.jwt_handler import decode_access_token
from app.database import SessionLocal
from app.models.sensor import Sensor


subscriptions: dict[int, set[asyncio.Queue]] = defaultdict(set)


async def publish_reading(reading: dict) -> None:
    for queue in subscriptions.get(reading["sensor_id"], ()):
        if queue.full():
            # Reconnect and reload history if the client falls behind.
            while not queue.empty():
                queue.get_nowait()
            queue.put_nowait(None)
        else:
            queue.put_nowait(reading)


def authorize_subscription(token: str, sensor_id: int) -> float:
    with SessionLocal() as db:
        get_current_user(token=token, db=db)
        if db.get(Sensor, sensor_id) is None:
            raise HTTPException(status_code=404)
    payload = decode_access_token(token)
    if not payload or "exp" not in payload:
        raise HTTPException(status_code=401)
    return float(payload["exp"])


async def stream_readings(socket: WebSocket, sensor_id: int) -> None:
    await socket.accept()
    try:
        token = await asyncio.wait_for(socket.receive_text(), timeout=5)
        expires_at = await run_in_threadpool(authorize_subscription, token, sensor_id)
    except WebSocketDisconnect:
        return
    except (TimeoutError, KeyError, HTTPException) as error:
        code = 4404 if isinstance(error, HTTPException) and error.status_code == 404 else 4401
        await socket.close(code=code)
        return

    queue = asyncio.Queue(maxsize=100)
    subscriptions[sensor_id].add(queue)
    tasks = []

    async def send_readings():
        # The browser loads history after subscription, then merges live events by ID.
        await socket.send_json({"type": "ready"})
        while True:
            reading = await queue.get()
            if reading is None:
                await socket.close(code=1013)
                return
            await socket.send_json({"type": "reading", "reading": reading})

    try:
        tasks = [
            asyncio.create_task(send_readings()),
            asyncio.create_task(socket.receive()),
        ]
        finished, _ = await asyncio.wait(
            tasks,
            timeout=max(0, expires_at - time()),
            return_when=asyncio.FIRST_COMPLETED,
        )
        if not finished:
            tasks[0].cancel()
            await asyncio.gather(tasks[0], return_exceptions=True)
            await socket.close(code=4401)
        elif tasks[1] in finished and tasks[1].result()["type"] == "websocket.receive":
            await socket.close(code=1008)
    except (WebSocketDisconnect, OSError):
        pass
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        subscriptions[sensor_id].discard(queue)
        if not subscriptions[sensor_id]:
            del subscriptions[sensor_id]
