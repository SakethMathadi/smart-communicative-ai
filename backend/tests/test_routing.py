"""Automated tests for MessageRouter covering all 6 communication scenarios in both directions."""
import pytest
from app.schemas.profiles import (
    ParticipantResponse,
    ParticipantPreferences,
    RoleProfile,
    InputModality,
    OutputModality,
    TextSize,
    get_default_preferences,
)
from app.services.router import MessageRouter
from app.services.catalog import lookup_sign_media


def make_participant(
    participant_id: str,
    name: str,
    role: RoleProfile,
    prefs: ParticipantPreferences = None,
) -> ParticipantResponse:
    return ParticipantResponse(
        participant_id=participant_id,
        session_id="SESS-TEST-01",
        display_name=name,
        role_profile=role,
        preferences=prefs or get_default_preferences(role),
    )


def test_text_to_text_routing():
    deaf_p = make_participant("P1", "Aarav", RoleProfile.DEAF)
    non_speaking_p = make_participant("P2", "Bhavna", RoleProfile.NON_SPEAKING)

    routing = MessageRouter.route_for_recipient(
        text_content="Good morning everyone",
        sender_name=deaf_p.display_name,
        sender_modality=InputModality.TEXT,
        recipient_id=non_speaking_p.participant_id,
        recipient_name=non_speaking_p.display_name,
        recipient_prefs=non_speaking_p.preferences,
    )

    assert routing.deliver_as_text is True
    assert routing.screen_reader_text == "Aarav says: Good morning everyone"
    assert routing.deliver_as_captions is True  # Non-speaking default has captions enabled


def test_read_aloud_enabled_routing():
    sender = make_participant("P1", "Sender", RoleProfile.CUSTOM)
    blind_p = make_participant("P2", "Dev", RoleProfile.BLIND)

    routing = MessageRouter.route_for_recipient(
        text_content="Please take a seat",
        sender_name=sender.display_name,
        sender_modality=InputModality.TEXT,
        recipient_id=blind_p.participant_id,
        recipient_name=blind_p.display_name,
        recipient_prefs=blind_p.preferences,
    )

    assert routing.deliver_as_speech is True
    assert routing.speech_text == "Please take a seat"
    assert "Dev" == routing.recipient_name


def test_sign_catalog_match_and_unsupported_fallback():
    # Recipient requests sign media
    sign_prefs = ParticipantPreferences(
        preferred_input=InputModality.TEXT,
        preferred_output=OutputModality.SIGN_MEDIA,
        captions_enabled=True,
    )
    recipient = make_participant("P_SIGN", "Isha", RoleProfile.DEAF, prefs=sign_prefs)

    # 1. Supported sign phrase
    matched = MessageRouter.route_for_recipient(
        text_content="Hello",
        sender_name="Partner",
        sender_modality=InputModality.TEXT,
        recipient_id=recipient.participant_id,
        recipient_name=recipient.display_name,
        recipient_prefs=recipient.preferences,
    )
    assert matched.deliver_as_sign_media is True
    assert matched.sign_catalog_id == "isl_hello"
    assert matched.is_supported is True
    assert matched.unsupported_reason is None

    # 2. Unsupported sign phrase (e.g. arbitrary long sentence)
    unmatched = MessageRouter.route_for_recipient(
        text_content="The weather report predicts rain tomorrow afternoon",
        sender_name="Partner",
        sender_modality=InputModality.TEXT,
        recipient_id=recipient.participant_id,
        recipient_name=recipient.display_name,
        recipient_prefs=recipient.preferences,
    )
    assert unmatched.deliver_as_sign_media is False
    assert unmatched.is_supported is False
    assert "No curated ISL sign video catalog entry found" in unmatched.unsupported_reason
    assert unmatched.deliver_as_text is True  # Accessible text fallback is preserved
    assert unmatched.deliver_as_captions is True


# =========================================================================
# The Six Communication Scenarios (Bidirectional Verification)
# =========================================================================

def test_scenario_1_deaf_and_blind_bidirectional():
    deaf_p = make_participant("P_DEAF", "DeafUser", RoleProfile.DEAF)
    blind_p = make_participant("P_BLIND", "BlindUser", RoleProfile.BLIND)

    # Direction A: Deaf -> Blind (Text/Sign input -> Speech & Screen Reader output)
    route_to_blind = MessageRouter.route_for_recipient(
        text_content="I am ready to start",
        sender_name=deaf_p.display_name,
        sender_modality=InputModality.TEXT,
        recipient_id=blind_p.participant_id,
        recipient_name=blind_p.display_name,
        recipient_prefs=blind_p.preferences,
    )
    assert route_to_blind.deliver_as_speech is True
    assert route_to_blind.speech_text == "I am ready to start"
    assert route_to_blind.screen_reader_text == "DeafUser says: I am ready to start"

    # Direction B: Blind -> Deaf (Speech input -> Live Captions & Visual Text output)
    route_to_deaf = MessageRouter.route_for_recipient(
        text_content="Nice to meet you",
        sender_name=blind_p.display_name,
        sender_modality=InputModality.SPEECH,
        recipient_id=deaf_p.participant_id,
        recipient_name=deaf_p.display_name,
        recipient_prefs=deaf_p.preferences,
    )
    assert route_to_deaf.deliver_as_text is True
    assert route_to_deaf.deliver_as_captions is True
    assert route_to_deaf.caption_text == "[BlindUser]: Nice to meet you"
    assert route_to_deaf.deliver_as_speech is False


def test_scenario_2_blind_and_non_speaking_bidirectional():
    blind_p = make_participant("P_BLIND", "BlindUser", RoleProfile.BLIND)
    ns_p = make_participant("P_NS", "NonSpeakingUser", RoleProfile.NON_SPEAKING)

    # Direction A: Blind -> Non-speaking (Speech input -> Captions & Visual text)
    to_ns = MessageRouter.route_for_recipient(
        text_content="How can I help you today?",
        sender_name=blind_p.display_name,
        sender_modality=InputModality.SPEECH,
        recipient_id=ns_p.participant_id,
        recipient_name=ns_p.display_name,
        recipient_prefs=ns_p.preferences,
    )
    assert to_ns.deliver_as_text is True
    assert to_ns.deliver_as_captions is True
    assert to_ns.caption_text == "[BlindUser]: How can I help you today?"

    # Direction B: Non-speaking -> Blind (Text/AAC input -> Speech output)
    to_blind = MessageRouter.route_for_recipient(
        text_content="I need water please",
        sender_name=ns_p.display_name,
        sender_modality=InputModality.TEXT,
        recipient_id=blind_p.participant_id,
        recipient_name=blind_p.display_name,
        recipient_prefs=blind_p.preferences,
    )
    assert to_blind.deliver_as_speech is True
    assert to_blind.speech_text == "I need water please"


def test_scenario_3_non_speaking_and_deaf_bidirectional():
    ns_p = make_participant("P_NS", "NonSpeakingUser", RoleProfile.NON_SPEAKING)
    deaf_p = make_participant("P_DEAF", "DeafUser", RoleProfile.DEAF)

    # Direction A: Non-speaking -> Deaf
    to_deaf = MessageRouter.route_for_recipient(
        text_content="Thank you",
        sender_name=ns_p.display_name,
        sender_modality=InputModality.TEXT,
        recipient_id=deaf_p.participant_id,
        recipient_name=deaf_p.display_name,
        recipient_prefs=deaf_p.preferences,
    )
    assert to_deaf.deliver_as_text is True
    assert to_deaf.deliver_as_captions is True

    # Direction B: Deaf -> Non-speaking
    to_ns = MessageRouter.route_for_recipient(
        text_content="You are welcome",
        sender_name=deaf_p.display_name,
        sender_modality=InputModality.TEXT,
        recipient_id=ns_p.participant_id,
        recipient_name=ns_p.display_name,
        recipient_prefs=ns_p.preferences,
    )
    assert to_ns.deliver_as_text is True
    assert to_ns.deliver_as_captions is True


def test_scenario_4_deaf_and_hearing_bidirectional():
    deaf_p = make_participant("P_DEAF", "DeafUser", RoleProfile.DEAF)
    hearing_p = make_participant("P_HEAR", "HearingUser", RoleProfile.HEARING)

    # Direction A: Deaf -> Hearing (Text/Sign -> Audio speech)
    to_hearing = MessageRouter.route_for_recipient(
        text_content="Please call the doctor",
        sender_name=deaf_p.display_name,
        sender_modality=InputModality.TEXT,
        recipient_id=hearing_p.participant_id,
        recipient_name=hearing_p.display_name,
        recipient_prefs=hearing_p.preferences,
    )
    assert to_hearing.deliver_as_speech is True
    assert to_hearing.speech_text == "Please call the doctor"

    # Direction B: Hearing -> Deaf (Speech -> Captions & Visual text)
    to_deaf = MessageRouter.route_for_recipient(
        text_content="The doctor is on the way",
        sender_name=hearing_p.display_name,
        sender_modality=InputModality.SPEECH,
        recipient_id=deaf_p.participant_id,
        recipient_name=deaf_p.display_name,
        recipient_prefs=deaf_p.preferences,
    )
    assert to_deaf.deliver_as_captions is True
    assert to_deaf.caption_text == "[HearingUser]: The doctor is on the way"


def test_scenario_5_blind_and_hearing_bidirectional():
    blind_p = make_participant("P_BLIND", "BlindUser", RoleProfile.BLIND)
    hearing_p = make_participant("P_HEAR", "HearingUser", RoleProfile.HEARING)

    # Direction A: Blind -> Hearing
    to_hearing = MessageRouter.route_for_recipient(
        text_content="Can you hear me clearly?",
        sender_name=blind_p.display_name,
        sender_modality=InputModality.SPEECH,
        recipient_id=hearing_p.participant_id,
        recipient_name=hearing_p.display_name,
        recipient_prefs=hearing_p.preferences,
    )
    assert to_hearing.deliver_as_speech is True

    # Direction B: Hearing -> Blind
    to_blind = MessageRouter.route_for_recipient(
        text_content="Yes, loud and clear",
        sender_name=hearing_p.display_name,
        sender_modality=InputModality.SPEECH,
        recipient_id=blind_p.participant_id,
        recipient_name=blind_p.display_name,
        recipient_prefs=blind_p.preferences,
    )
    assert to_blind.deliver_as_speech is True
    assert to_blind.screen_reader_text == "HearingUser says: Yes, loud and clear"


def test_scenario_6_non_speaking_and_hearing_bidirectional():
    ns_p = make_participant("P_NS", "NonSpeakingUser", RoleProfile.NON_SPEAKING)
    hearing_p = make_participant("P_HEAR", "HearingUser", RoleProfile.HEARING)

    # Direction A: Non-speaking -> Hearing (AAC text -> Voice speech)
    to_hearing = MessageRouter.route_for_recipient(
        text_content="I would like to order food",
        sender_name=ns_p.display_name,
        sender_modality=InputModality.TEXT,
        recipient_id=hearing_p.participant_id,
        recipient_name=hearing_p.display_name,
        recipient_prefs=hearing_p.preferences,
    )
    assert to_hearing.deliver_as_speech is True
    assert to_hearing.speech_text == "I would like to order food"

    # Direction B: Hearing -> Non-speaking (Spoken audio -> Visual text & captions)
    to_ns = MessageRouter.route_for_recipient(
        text_content="Sure, here is the menu",
        sender_name=hearing_p.display_name,
        sender_modality=InputModality.SPEECH,
        recipient_id=ns_p.participant_id,
        recipient_name=ns_p.display_name,
        recipient_prefs=ns_p.preferences,
    )
    assert to_ns.deliver_as_text is True
    assert to_ns.deliver_as_captions is True
    assert to_ns.caption_text == "[HearingUser]: Sure, here is the menu"
