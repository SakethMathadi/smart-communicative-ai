"""Automated tests for health, readiness, and routing endpoints."""
import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.database import init_db


@pytest.fixture(autouse=True)
async def setup_test_db():
    """Ensure database is initialized before running tests."""
    await init_db()


@pytest.mark.asyncio
async def test_health_check_returns_200():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/health")

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["app"] == "AccessBridge AI"
    assert data["version"] == "1.0.0"
    assert "environment" in data
    assert "timestamp" in data


@pytest.mark.asyncio
async def test_readiness_check_verifies_sqlite():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/ready")

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ready"
    assert data["database"] == "connected"
    assert "details" in data
    assert data["details"]["schema_version"] == "1.0.0"


@pytest.mark.asyncio
async def test_root_endpoint_returns_welcome():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/")

    assert response.status_code == 200
    data = response.json()
    assert "AccessBridge AI" in data["message"]


@pytest.mark.asyncio
async def test_non_existent_route_returns_404():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/does-not-exist")

    assert response.status_code == 404
