"""Regression tests for Settings parsing, .env loading, and CORS configuration."""
import pytest
from httpx import AsyncClient, ASGITransport
from app.config import Settings
from app.main import app


def test_settings_default_instantiation():
    """Verify Settings instantiates with defaults and parses active .env cleanly."""
    settings = Settings()
    assert isinstance(settings.cors_origins, list)
    assert len(settings.cors_origins) >= 2
    assert "http://localhost:5173" in settings.cors_origins
    assert "http://127.0.0.1:5173" in settings.cors_origins


def test_settings_json_array_string_parsing():
    """Verify cors_origins parses valid JSON array string."""
    json_val = '["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"]'
    settings = Settings(cors_origins=json_val)
    assert isinstance(settings.cors_origins, list)
    assert settings.cors_origins == [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ]


def test_settings_comma_separated_string_parsing():
    """Verify cors_origins parses legacy or plain comma-separated strings without throwing SettingsError."""
    comma_val = "http://localhost:5173, http://127.0.0.1:5173, http://127.0.0.1:5174"
    settings = Settings(cors_origins=comma_val)
    assert isinstance(settings.cors_origins, list)
    assert settings.cors_origins == [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
    ]


def test_settings_python_list_input():
    """Verify cors_origins preserves native list inputs."""
    list_val = ["http://localhost:5173", "http://127.0.0.1:5173"]
    settings = Settings(cors_origins=list_val)
    assert isinstance(settings.cors_origins, list)
    assert settings.cors_origins == list_val


def test_settings_empty_string_input():
    """Verify cors_origins handles empty or whitespace-only strings gracefully."""
    settings = Settings(cors_origins="   ")
    assert isinstance(settings.cors_origins, list)
    assert len(settings.cors_origins) == 0


@pytest.mark.asyncio
async def test_cors_headers_on_api_request():
    """Verify FastAPI returns appropriate CORS headers for allowed development origins."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Preflight OPTIONS request from http://127.0.0.1:5173
        res = await client.options(
            "/api/health",
            headers={
                "Origin": "http://127.0.0.1:5173",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        assert res.status_code == 200
        assert res.headers.get("access-control-allow-origin") == "http://127.0.0.1:5173"
        assert res.headers.get("access-control-allow-credentials") == "true"

        # GET request with Origin header
        get_res = await client.get(
            "/api/health",
            headers={"Origin": "http://localhost:5173"},
        )
        assert get_res.status_code == 200
        assert get_res.headers.get("access-control-allow-origin") == "http://localhost:5173"
