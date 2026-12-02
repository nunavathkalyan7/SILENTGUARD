from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import CORS_ORIGINS
from app.database import engine
from app.migrations import migrate
from app.routes import alerts, auth, home, noise_readings, sensors


@asynccontextmanager
async def lifespan(app: FastAPI):
    migrate()
    try:
        yield
    finally:
        engine.dispose()


app = FastAPI(title="SilentGuard API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

for routes in (home, auth, sensors, noise_readings, alerts):
    app.include_router(routes.router)
