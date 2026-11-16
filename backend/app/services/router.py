"""Central Communication Engine and Message Router for AccessBridge AI."""
from typing import List, Optional
from app.schemas.profiles import (
    ParticipantResponse,
    ParticipantPreferences,
    OutputModality,
    InputModality,
    RoleProfile,
)
from app.schemas.messages import RoutingOutput
from app.services.catalog import lookup_sign_media


class MessageRouter:
    """
    Universal Modality Routing Engine.
    Converts sender input into appropriate output representations tailored
    to each recipient's explicit communication preferences.
    """

    @classmethod
    def route_for_recipient(
        cls,
        text_content: str,
        sender_name: str,
        sender_modality: InputModality,
        recipient_id: str,
        recipient_name: str,
        recipient_prefs: ParticipantPreferences,
    ) -> RoutingOutput:
        """
        Calculate the exact output modality representation for a single recipient.
        """
        deliver_as_text = True
        deliver_as_speech = False
        deliver_as_captions = False
        deliver_as_sign_media = False
        sign_catalog_id = None
        speech_text = None
        caption_text = None
        is_supported = True
        unsupported_reason = None

        # 1. Text delivery: Standard accessible readable text
        # (Always enabled unless recipient strictly requests only audio/speech)
        if recipient_prefs.preferred_output == OutputModality.TEXT:
            deliver_as_text = True
        else:
            deliver_as_text = True  # Always retain text fallback for accessibility

        # 2. Speech delivery: Enabled if recipient preferred_output is SPEECH or read_aloud_enabled
        if (
            recipient_prefs.preferred_output == OutputModality.SPEECH
            or recipient_prefs.read_aloud_enabled
        ):
            deliver_as_speech = True
            speech_text = text_content

        # 3. Live Captions: Enabled if recipient has captions_enabled
        if recipient_prefs.captions_enabled:
            deliver_as_captions = True
            caption_text = f"[{sender_name}]: {text_content}"

        # 4. Sign-Media Output: Evaluated if recipient requested SIGN_MEDIA
        if recipient_prefs.preferred_output == OutputModality.SIGN_MEDIA:
            catalog_match = lookup_sign_media(text_content)
            if catalog_match:
                deliver_as_sign_media = True
                sign_catalog_id = catalog_match.catalog_id
            else:
                deliver_as_sign_media = False
                is_supported = False
                unsupported_reason = (
                    f"No curated ISL sign video catalog entry found for phrase '{text_content}'. "
                    "Delivering as accessible text and live captions fallback."
                )

        # 5. Screen Reader Text: Structured, clean semantic announcement
        screen_reader_text = f"{sender_name} says: {text_content}"

        return RoutingOutput(
            recipient_id=recipient_id,
            recipient_name=recipient_name,
            deliver_as_text=deliver_as_text,
            deliver_as_speech=deliver_as_speech,
            deliver_as_captions=deliver_as_captions,
            deliver_as_sign_media=deliver_as_sign_media,
            sign_catalog_id=sign_catalog_id,
            speech_text=speech_text,
            caption_text=caption_text,
            screen_reader_text=screen_reader_text,
            is_supported=is_supported,
            unsupported_reason=unsupported_reason,
        )

    @classmethod
    def route_to_all_recipients(
        cls,
        text_content: str,
        sender_id: str,
        sender_name: str,
        sender_modality: InputModality,
        participants: List[ParticipantResponse],
    ) -> List[RoutingOutput]:
        """
        Route message to all participants in the session except the sender.
        """
        routings = []
        for p in participants:
            # Skip sending routing back to sender as a separate recipient
            if p.participant_id == sender_id:
                continue

            routing = cls.route_for_recipient(
                text_content=text_content,
                sender_name=sender_name,
                sender_modality=sender_modality,
                recipient_id=p.participant_id,
                recipient_name=p.display_name,
                recipient_prefs=p.preferences,
            )
            routings.append(routing)

        return routings
