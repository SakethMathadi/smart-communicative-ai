"""AccessBridge AI backend FastAPI application entry point."""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import init_db
from app.routers import health, sessions, gestures
from app.services.gesture_assets import ensure_gesture_assets


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup and shutdown lifespan handler."""
    # Predictable database initialization on startup
    await init_db()
    # Guarantee gesture library PNG assets exist in frontend/public/images/gestures
    try:
        ensure_gesture_assets()
    except Exception as e:
        print(f"Warning: gesture asset initialization: {e}")
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Accessible AI-assisted multimodal communication platform backend.",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS Middleware configuration
cors_origins_list = (
    list(settings.cors_origins)
    if isinstance(settings.cors_origins, (list, tuple, set))
    else [str(settings.cors_origins)]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins_list,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Mount Routers
app.include_router(health.router)
app.include_router(sessions.router)
app.include_router(gestures.router)


@app.get("/", include_in_schema=False)
async def root():
    return {
        "message": f"Welcome to {settings.app_name} API",
        "docs": "/docs",
        "health": "/api/health",
        "readiness": "/api/ready",
    }
