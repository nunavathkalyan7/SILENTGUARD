import asyncio
import json
import os
import tempfile
import unittest
from pathlib import Path
from urllib.parse import urlencode


class WorkflowTest(unittest.IsolatedAsyncioTestCase):
    async def test_sensor_and_account_workflow(self):
        with tempfile.TemporaryDirectory() as temporary:
            self.database_url = f"sqlite:///{(Path(temporary) / 'test.db').as_posix()}"
            original = os.environ.get("DATABASE_URL")
            original_registration = os.environ.get("ALLOW_REGISTRATION")
            os.environ["DATABASE_URL"] = self.database_url
            os.environ["ALLOW_REGISTRATION"] = "true"
            try:
                from app.main import app

                self.app = app
                async with app.router.lifespan_context(app):
                    await self.check_workflow()
            finally:
                if original is None:
                    os.environ.pop("DATABASE_URL", None)
                else:
                    os.environ["DATABASE_URL"] = original
                if original_registration is None:
                    os.environ.pop("ALLOW_REGISTRATION", None)
                else:
                    os.environ["ALLOW_REGISTRATION"] = original_registration

    async def check_workflow(self):
        await self.request("GET", "/", 200)
        await self.request("GET", "/health", 200)
        await self.request("GET", "/auth/registration", 200)
        await self.request("GET", "/sensors/", 401)
        await self.request("POST", "/auth/register", 201, {
            "name": "QA Operator", "email": "qa@example.com", "password": "test-password",
        })
        token = (await self.request("POST", "/auth/login", 200, {
            "username": "qa@example.com", "password": "test-password",
        }, form=True))["access_token"]
        profile = await self.request("PUT", "/auth/profile", 200, {"name": "Updated Operator"}, token)
        self.assertEqual(profile["name"], "Updated Operator")
        await self.request("PUT", "/auth/password", 200, {
            "current_password": "test-password", "password": "new-test-password",
        }, token)
        await self.request("POST", "/auth/login", 401, {
            "username": "qa@example.com", "password": "test-password",
        }, form=True)
        details = {"name": "QA sensor", "location": "Test room", "latitude": 25, "longitude": 82, "noise_threshold": 88}
        await self.request("POST", "/sensors/", 403, details, token)
        from sqlalchemy import select
        from app.database import SessionLocal
        from app.models.user import User
        with SessionLocal.begin() as db:
            db.scalar(select(User).where(User.email == "qa@example.com")).role = "operator"
        token = (await self.request("POST", "/auth/login", 200, {
            "username": "qa@example.com", "password": "new-test-password",
        }, form=True))["access_token"]
        await self.request("POST", "/sensors/", 422, {**details, "latitude": 91}, token)
        disposable = await self.request("POST", "/sensors/", 201, details, token)
        await self.request("DELETE", f"/sensors/{disposable['id']}", 200, token=token)
        sensor = await self.request("POST", "/sensors/", 201, details, token)
        updated = await self.request("PUT", f"/sensors/{sensor['id']}", 200, {
            **details, "name": "Updated sensor",
        }, token)
        self.assertEqual(updated["noise_threshold"], 88)
        self.assertEqual(updated["name"], "Updated sensor")
        sensor_id = sensor["id"]
        await self.request("GET", f"/sensors/{sensor_id}", 200, token=token)
        reading = await self.check_live_reading(sensor_id, token)
        self.assertEqual((await self.request("GET", f"/readings/{sensor_id}", 200, token=token))[0], reading)
        alerts = await self.request("GET", "/alerts/", 200, token=token)
        self.assertEqual(len(alerts), 1)
        self.assertEqual(alerts[0]["sensor_id"], sensor_id)
        self.assertEqual(alerts[0]["threshold"], 88)
        self.assertTrue(reading["recorded_at"].endswith("Z"))
        alert = await self.request("PATCH", f"/alerts/{alerts[0]['id']}/resolve", 200, token=token)
        self.assertEqual(alert["status"], "Resolved")
        await self.request("DELETE", f"/sensors/{sensor_id}", 409, token=token)

    async def check_live_reading(self, sensor_id, token):
        incoming, outgoing = asyncio.Queue(), asyncio.Queue()
        path = f"/readings/ws/{sensor_id}"
        scope = {
            "type": "websocket", "asgi": {"version": "3.0"}, "http_version": "1.1",
            "path": path, "root_path": "", "scheme": "ws", "subprotocols": [],
            "query_string": b"", "headers": [],
        }
        await incoming.put({"type": "websocket.connect"})
        await incoming.put({"type": "websocket.receive", "text": token})
        task = asyncio.create_task(self.app(scope, incoming.get, outgoing.put))
        try:
            self.assertEqual((await asyncio.wait_for(outgoing.get(), 5))["type"], "websocket.accept")
            self.assertEqual(json.loads((await asyncio.wait_for(outgoing.get(), 5))["text"])["type"], "ready")
            reading = await self.request("POST", "/readings/", 201, {
                "sensor_id": sensor_id, "noise_level": 90,
            }, token)
            event = json.loads((await asyncio.wait_for(outgoing.get(), 5))["text"])
            self.assertEqual(event, {"type": "reading", "reading": reading})
            return reading
        finally:
            await incoming.put({"type": "websocket.disconnect", "code": 1000})
            await asyncio.wait_for(task, 5)

    async def request(self, method, path, status, data=None, token=None, form=False):
        headers = []
        body = b""
        if data is not None:
            body = (urlencode(data) if form else json.dumps(data)).encode()
            headers.append((b"content-type", b"application/x-www-form-urlencoded" if form else b"application/json"))
        if token:
            headers.append((b"authorization", f"Bearer {token}".encode()))
        scope = {
            "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
            "method": method, "path": path, "root_path": "", "scheme": "http",
            "query_string": b"", "headers": headers,
        }
        messages = []

        async def receive():
            return {"type": "http.request", "body": body, "more_body": False}

        async def send(message):
            messages.append(message)

        await self.app(scope, receive, send)
        response = json.loads(b"".join(message.get("body", b"") for message in messages[1:]))
        self.assertEqual(messages[0]["status"], status, f"{method} {path}: {response}")
        return response
