"""Session request and response schemas."""
from typing import List, Optional
from datetime import datetime, timezone
from pydantic import BaseModel, Field, field_validator
from app.schemas.profiles import ParticipantCreateRequest, ParticipantResponse, ParticipantPreferences, RoleProfile
from app.schemas.messages import RoutingOutput


class SessionCreateRequest(BaseModel):
    title: Optional[str] = Field(
        default="AccessBridge Communication Session",
        max_length=100,
        description="Optional session title or label",
    )
    initial_participant: ParticipantCreateRequest = Field(
        ...,
        description="The participant creating and initially joining this session",
    )

    @field_validator("title")
    @classmethod
    def clean_title(cls, v: Optional[str]) -> str:
        if not v or not v.strip():
            return "AccessBridge Communication Session"
        return v.strip()


class SessionJoinRequest(BaseModel):
    display_name: str = Field(..., min_length=1, max_length=60)
    role_profile: RoleProfile = Field(default=RoleProfile.CUSTOM)
    preferences: Optional[ParticipantPreferences] = None

    @field_validator("display_name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Display name cannot be empty")
        return cleaned


class SessionResponse(BaseModel):
    session_id: str
    title: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = True
    participants: List[ParticipantResponse] = Field(default_factory=list)


class RoutingPreviewRequest(BaseModel):
    text_content: str = Field(..., min_length=1, max_length=2000)
    sender_name: str = Field(default="Sender")
    sender_role: RoleProfile = Field(default=RoleProfile.CUSTOM)
    recipient_name: str = Field(default="Recipient")
    recipient_role: RoleProfile = Field(default=RoleProfile.CUSTOM)
    recipient_preferences: Optional[ParticipantPreferences] = None


class RoutingPreviewResponse(BaseModel):
    original_text: str
    routing: RoutingOutput
