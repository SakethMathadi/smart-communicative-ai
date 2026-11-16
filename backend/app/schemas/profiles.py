"""Communication profile and accessibility preference schemas."""
from enum import Enum
from typing import Optional
from datetime import datetime, timezone
from pydantic import BaseModel, Field, field_validator


class RoleProfile(str, Enum):
    DEAF = "deaf"
    BLIND = "blind"
    NON_SPEAKING = "non_speaking"
    HEARING = "hearing"
    CUSTOM = "custom"


class InputModality(str, Enum):
    TEXT = "text"
    SPEECH = "speech"
    SIGN = "sign"


class OutputModality(str, Enum):
    TEXT = "text"
    SPEECH = "speech"
    SIGN_MEDIA = "sign_media"


class TextSize(str, Enum):
    STANDARD = "standard"
    LARGE = "large"
    XLARGE = "xlarge"


class ParticipantPreferences(BaseModel):
    preferred_input: InputModality = Field(
        default=InputModality.TEXT,
        description="Sender's preferred input method (text, speech, sign)",
    )
    preferred_output: OutputModality = Field(
        default=OutputModality.TEXT,
        description="Receiver's preferred output method (text, speech, sign_media)",
    )
    captions_enabled: bool = Field(
        default=True,
        description="Whether on-screen live captions are enabled for incoming speech",
    )
    read_aloud_enabled: bool = Field(
        default=False,
        description="Whether incoming text messages should be automatically read aloud via TTS",
    )
    text_size: TextSize = Field(
        default=TextSize.STANDARD,
        description="Visual display text scale preference",
    )


def get_default_preferences(role: RoleProfile) -> ParticipantPreferences:
    """
    Returns sensible accessibility defaults for a given participant profile.
    Preferences remain fully customizable by the user.
    """
    if role == RoleProfile.DEAF:
        return ParticipantPreferences(
            preferred_input=InputModality.TEXT,
            preferred_output=OutputModality.TEXT,
            captions_enabled=True,
            read_aloud_enabled=False,
            text_size=TextSize.STANDARD,
        )
    elif role == RoleProfile.BLIND:
        return ParticipantPreferences(
            preferred_input=InputModality.SPEECH,
            preferred_output=OutputModality.SPEECH,
            captions_enabled=False,
            read_aloud_enabled=True,
            text_size=TextSize.XLARGE,
        )
    elif role == RoleProfile.NON_SPEAKING:
        return ParticipantPreferences(
            preferred_input=InputModality.TEXT,
            preferred_output=OutputModality.TEXT,
            captions_enabled=True,
            read_aloud_enabled=False,
            text_size=TextSize.STANDARD,
        )
    elif role == RoleProfile.HEARING:
        return ParticipantPreferences(
            preferred_input=InputModality.SPEECH,
            preferred_output=OutputModality.SPEECH,
            captions_enabled=False,
            read_aloud_enabled=True,
            text_size=TextSize.STANDARD,
        )
    else:  # CUSTOM
        return ParticipantPreferences(
            preferred_input=InputModality.TEXT,
            preferred_output=OutputModality.TEXT,
            captions_enabled=True,
            read_aloud_enabled=False,
            text_size=TextSize.STANDARD,
        )


class ParticipantCreateRequest(BaseModel):
    display_name: str = Field(
        ...,
        min_length=1,
        max_length=60,
        description="Human-readable participant name or screen handle",
    )
    role_profile: RoleProfile = Field(
        default=RoleProfile.CUSTOM,
        description="Primary communication accessibility profile",
    )
    preferences: Optional[ParticipantPreferences] = Field(
        default=None,
        description="Explicit preferences; if omitted, role defaults will be applied",
    )

    @field_validator("display_name")
    @classmethod
    def sanitize_display_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Display name cannot be empty or pure whitespace")
        return cleaned


class ParticipantUpdateRequest(BaseModel):
    display_name: Optional[str] = Field(None, min_length=1, max_length=60)
    role_profile: Optional[RoleProfile] = None
    preferences: Optional[ParticipantPreferences] = None

    @field_validator("display_name")
    @classmethod
    def sanitize_optional_name(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            cleaned = v.strip()
            if not cleaned:
                raise ValueError("Display name cannot be empty or pure whitespace")
            return cleaned
        return v


class ParticipantResponse(BaseModel):
    participant_id: str
    session_id: str
    display_name: str
    role_profile: RoleProfile
    preferences: ParticipantPreferences
    joined_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
