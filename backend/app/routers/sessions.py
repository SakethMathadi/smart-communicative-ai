"""Sessions, participants, messaging, and routing API endpoints."""
from typing import List, Optional
from fastapi import APIRouter, HTTPException, status, Query
from app.schemas.sessions import (
    SessionCreateRequest,
    SessionJoinRequest,
    SessionResponse,
    RoutingPreviewRequest,
    RoutingPreviewResponse,
)
from app.schemas.profiles import (
    ParticipantResponse,
    ParticipantUpdateRequest,
    ParticipantPreferences,
    get_default_preferences,
)
from app.schemas.messages import MessageCreateRequest, MessageResponse
from app.services.session_store import SessionStore
from app.services.router import MessageRouter

router = APIRouter(prefix="/api", tags=["Communication Engine"])


@router.post(
    "/sessions",
    response_model=SessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new communication session",
    description="Initializes a new session in SQLite and registers the initial participant.",
)
async def create_session(request: SessionCreateRequest) -> SessionResponse:
    session = await SessionStore.create_session(
        title=request.title or "AccessBridge Communication Session",
        initial_participant=request.initial_participant,
    )
    return session


@router.get(
    "/sessions/{session_id}",
    response_model=SessionResponse,
    summary="Get session details and active participants",
)
async def get_session(session_id: str) -> SessionResponse:
    session = await SessionStore.get_session(session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Communication session '{session_id}' not found.",
        )
    return session


@router.post(
    "/sessions/{session_id}/join",
    response_model=SessionResponse,
    status_code=status.HTTP_200_OK,
    summary="Join an existing communication session",
    description="Registers a new participant into an active session with customized or role-default preferences.",
)
async def join_session(session_id: str, request: SessionJoinRequest) -> SessionResponse:
    session, new_participant, error = await SessionStore.join_session(session_id, request)
    if error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND if "not found" in error else status.HTTP_400_BAD_REQUEST,
            detail=error,
        )
    return session


@router.get(
    "/sessions/{session_id}/participants/{participant_id}/preferences",
    response_model=ParticipantPreferences,
    summary="Get a participant's communication preferences",
)
async def get_participant_preferences(
    session_id: str, participant_id: str
) -> ParticipantPreferences:
    participant = await SessionStore.get_participant(session_id, participant_id)
    if not participant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Participant '{participant_id}' in session '{session_id}' not found.",
        )
    return participant.preferences


@router.put(
    "/sessions/{session_id}/participants/{participant_id}/preferences",
    response_model=ParticipantResponse,
    summary="Update a participant's preferences or profile",
)
async def update_participant_preferences(
    session_id: str,
    participant_id: str,
    request: ParticipantUpdateRequest,
) -> ParticipantResponse:
    updated = await SessionStore.update_participant_preferences(
        session_id=session_id,
        participant_id=participant_id,
        update_req=request,
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Participant '{participant_id}' in session '{session_id}' not found.",
        )
    return updated


@router.post(
    "/sessions/{session_id}/messages",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Send a message to a session",
    description="Enforces session membership, routes the message across all recipients' preferences, and persists the outputs.",
)
async def send_message(session_id: str, request: MessageCreateRequest) -> MessageResponse:
    # 1. Verify session exists
    session = await SessionStore.get_session(session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Session '{session_id}' not found.",
        )
    if not session.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Session '{session_id}' is no longer active.",
        )

    # 2. Enforce session membership authorization check
    sender = next(
        (p for p in session.participants if p.participant_id == request.sender_id),
        None,
    )
    if not sender:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Sender '{request.sender_id}' is not an authorized participant in session '{session_id}'.",
        )

    # 3. Apply Central Message Routing Engine to all recipients
    routings = MessageRouter.route_to_all_recipients(
        text_content=request.text_content,
        sender_id=sender.participant_id,
        sender_name=sender.display_name,
        sender_modality=request.input_modality,
        participants=session.participants,
    )

    # 4. Save message and calculated routings to database
    saved_message = await SessionStore.save_message_and_routings(
        session_id=session_id,
        sender_id=sender.participant_id,
        sender_name=sender.display_name,
        text_content=request.text_content,
        input_modality=request.input_modality,
        routings=routings,
    )

    return saved_message


@router.get(
    "/sessions/{session_id}/messages",
    response_model=List[MessageResponse],
    summary="Get conversation history for a session",
)
async def get_session_messages(
    session_id: str,
    limit: int = Query(default=100, ge=1, le=500),
) -> List[MessageResponse]:
    session = await SessionStore.get_session(session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Session '{session_id}' not found.",
        )

    messages = await SessionStore.get_session_messages(session_id=session_id, limit=limit)
    return messages


@router.delete(
    "/sessions/{session_id}/messages",
    status_code=status.HTTP_200_OK,
    summary="Clear conversation history for a session",
)
async def clear_session_messages(session_id: str):
    session = await SessionStore.get_session(session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Session '{session_id}' not found.",
        )
    deleted_count = await SessionStore.clear_messages(session_id)
    return {"message": "Conversation history cleared", "deleted_count": deleted_count}


@router.post(
    "/routing/preview",
    response_model=RoutingPreviewResponse,
    summary="Preview message routing transformation without sending",
    description="Tests routing logic for arbitrary text and sender/recipient preferences.",
)
async def preview_routing(request: RoutingPreviewRequest) -> RoutingPreviewResponse:
    recipient_prefs = request.recipient_preferences or get_default_preferences(
        request.recipient_role
    )

    routing = MessageRouter.route_for_recipient(
        text_content=request.text_content,
        sender_name=request.sender_name,
        sender_modality=request.sender_role,  # Used as reference
        recipient_id="preview-recipient",
        recipient_name=request.recipient_name,
        recipient_prefs=recipient_prefs,
    )

    return RoutingPreviewResponse(
        original_text=request.text_content,
        routing=routing,
    )
