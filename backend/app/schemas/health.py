"""Pydantic schemas for health and readiness endpoints."""
from datetime import datetime
from typing import Dict, Any, Optional
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str = Field(..., description="Overall liveness status", examples=["healthy"])
    app: str = Field(..., description="Application name")
    version: str = Field(..., description="Software version")
    environment: str = Field(..., description="Active runtime environment")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="UTC response timestamp")


class ReadinessResponse(BaseModel):
    status: str = Field(..., description="Readiness status ('ready' or 'unready')", examples=["ready"])
    database: str = Field(..., description="Database status ('connected' or 'disconnected')")
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    details: Dict[str, Any] = Field(default_factory=dict, description="Diagnostic readiness details")
