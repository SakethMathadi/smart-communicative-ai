"""Health and readiness check endpoints."""
from fastapi import APIRouter, Response, status
from fastapi.responses import JSONResponse
from app.config import settings
from app.schemas.health import HealthResponse, ReadinessResponse
from app.database import check_db_readiness

router = APIRouter(prefix="/api", tags=["System"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Application Health / Liveness Check",
    description="Returns 200 OK when the FastAPI application process is alive and responsive.",
)
async def get_health() -> HealthResponse:
    return HealthResponse(
        status="healthy",
        app=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
    )


@router.get(
    "/ready",
    response_model=ReadinessResponse,
    summary="Application Readiness Check",
    description="Actively verifies SQLite database connectivity and schema readiness.",
    responses={
        200: {"description": "Application and database are ready to serve requests."},
        503: {"description": "Database is unreachable or uninitialized."},
    },
)
async def get_readiness():
    is_ready, details = await check_db_readiness()
    if is_ready:
        return ReadinessResponse(
            status="ready",
            database="connected",
            details=details,
        )
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content=ReadinessResponse(
            status="unready",
            database="disconnected",
            details=details,
        ).model_dump(mode="json"),
    )
