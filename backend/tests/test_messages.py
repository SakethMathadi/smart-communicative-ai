"""Automated tests for message validation schemas."""
import pytest
from pydantic import ValidationError
from app.schemas.messages import MessageCreateRequest, InputModality


def test_valid_message_creation():
    req = MessageCreateRequest(
        sender_id="USR-1234",
        text_content="Hello, this is a clean test message.",
        input_modality=InputModality.TEXT,
    )
    assert req.text_content == "Hello, this is a clean test message."
    assert req.sender_id == "USR-1234"
    assert req.input_modality == InputModality.TEXT


def test_empty_message_rejected():
    with pytest.raises(ValidationError):
        MessageCreateRequest(
            sender_id="USR-1234",
            text_content="",
            input_modality=InputModality.TEXT,
        )


def test_pure_whitespace_message_rejected():
    with pytest.raises(ValidationError) as excinfo:
        MessageCreateRequest(
            sender_id="USR-1234",
            text_content="    \n\t   ",
            input_modality=InputModality.TEXT,
        )
    assert "Message cannot be empty or pure whitespace" in str(excinfo.value)


def test_oversized_message_rejected():
    oversized_text = "A" * 2001
    with pytest.raises(ValidationError):
        MessageCreateRequest(
            sender_id="USR-1234",
            text_content=oversized_text,
            input_modality=InputModality.TEXT,
        )


def test_boundary_max_size_message_accepted():
    max_text = "A" * 2000
    req = MessageCreateRequest(
        sender_id="USR-1234",
        text_content=max_text,
        input_modality=InputModality.TEXT,
    )
    assert len(req.text_content) == 2000


def test_text_content_trimmed():
    req = MessageCreateRequest(
        sender_id="USR-1234",
        text_content="   Padded message with surrounding spaces   ",
        input_modality=InputModality.TEXT,
    )
    assert req.text_content == "Padded message with surrounding spaces"
