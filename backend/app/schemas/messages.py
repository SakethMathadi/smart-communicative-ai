"""Message and message routing schemas."""
from enum import Enum
from typing import List, Optional
from datetime import datetime, timezone
from pydantic import BaseModel, Field, field_validator
from app.schemas.profiles import InputModality, OutputModality


class ProcessingStatus(str, Enum):
    COMPLETED = "completed"
    PENDING = "pending"
    FAILED = "failed"


class DeliveryStatus(str, Enum):
    DELIVERED = "delivered"
    PENDING = "pending"


class RoutingOutput(BaseModel):
    recipient_id: str
    recipient_name: str
    deliver_as_text: bool = True
    deliver_as_speech: bool = False
    deliver_as_captions: bool = False
    deliver_as_sign_media: bool = False
    sign_catalog_id: Optional[str] = None
    speech_text: Optional[str] = None
    caption_text: Optional[str] = None
    screen_reader_text: str
    is_supported: bool = True
    unsupported_reason: Optional[str] = None


class MessageCreateRequest(BaseModel):
    sender_id: str = Field(..., description="ID of the participant authoring the message")
    text_content: str = Field(
        ...,
        min_length=1,
        max_length=2000,
        description="Message content in plain text. Max 2000 characters.",
    )
    input_modality: InputModality = Field(
        default=InputModality.TEXT,
        description="Source modality used by sender (text, speech, sign)",
    )

    @field_validator("text_content")
    @classmethod
    def validate_text_content(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty or pure whitespace.")
        if len(cleaned) > 2000:
            raise ValueError("Message exceeds maximum length of 2000 characters.")
        # Ensure text is clean plain text
        return cleaned


class MessageResponse(BaseModel):
    message_id: str
    session_id: str
    sender_id: str
    sender_name: str
    text_content: str
    input_modality: InputModality
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    processing_status: ProcessingStatus = ProcessingStatus.COMPLETED
    delivery_status: DeliveryStatus = DeliveryStatus.DELIVERED
    routings: List[RoutingOutput] = Field(default_factory=list)
