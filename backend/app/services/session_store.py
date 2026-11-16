"""Session and conversation persistence service using SQLite."""
import uuid
import aiosqlite
from datetime import datetime, timezone
from typing import Optional, List, Tuple
from app.database import get_database_path
from app.schemas.profiles import (
    ParticipantCreateRequest,
    ParticipantUpdateRequest,
    ParticipantResponse,
    ParticipantPreferences,
    RoleProfile,
    InputModality,
    OutputModality,
    TextSize,
    get_default_preferences,
)
from app.schemas.messages import (
    MessageResponse,
    RoutingOutput,
    ProcessingStatus,
    DeliveryStatus,
)
from app.schemas.sessions import SessionResponse, SessionJoinRequest


def generate_short_id(prefix: str) -> str:
    """Generate a clean, readable identifier."""
    token = uuid.uuid4().hex[:8].upper()
    return f"{prefix}-{token}"


def parse_datetime(iso_str: str) -> datetime:
    """Safely parse ISO datetime string or fallback to current UTC."""
    try:
        dt = datetime.fromisoformat(iso_str)
        if dt.tzinfo is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception:
        return datetime.now(timezone.utc)


class SessionStore:
    """Data access layer for communication sessions, participants, and messages."""

    @classmethod
    async def create_session(
        cls,
        title: str,
        initial_participant: ParticipantCreateRequest,
    ) -> SessionResponse:
        db_path = get_database_path()
        session_id = generate_short_id("SESS")
        participant_id = generate_short_id("USR")
        now_dt = datetime.now(timezone.utc)
        now_str = now_dt.isoformat()

        # Apply role defaults if preferences not explicitly specified
        prefs = initial_participant.preferences or get_default_preferences(
            initial_participant.role_profile
        )

        async with aiosqlite.connect(db_path) as db:
            await db.execute("PRAGMA foreign_keys = ON;")
            await db.execute(
                """
                INSERT INTO sessions (session_id, title, created_at, is_active)
                VALUES (?, ?, ?, 1);
                """,
                (session_id, title, now_str),
            )
            await db.execute(
                """
                INSERT INTO participants (
                    participant_id, session_id, display_name, role_profile,
                    preferred_input, preferred_output, captions_enabled,
                    read_aloud_enabled, text_size, joined_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    participant_id,
                    session_id,
                    initial_participant.display_name,
                    initial_participant.role_profile.value,
                    prefs.preferred_input.value,
                    prefs.preferred_output.value,
                    1 if prefs.captions_enabled else 0,
                    1 if prefs.read_aloud_enabled else 0,
                    prefs.text_size.value,
                    now_str,
                ),
            )
            await db.commit()

        initial_p = ParticipantResponse(
            participant_id=participant_id,
            session_id=session_id,
            display_name=initial_participant.display_name,
            role_profile=initial_participant.role_profile,
            preferences=prefs,
            joined_at=now_dt,
        )

        return SessionResponse(
            session_id=session_id,
            title=title,
            created_at=now_dt,
            is_active=True,
            participants=[initial_p],
        )

    @classmethod
    async def join_session(
        cls,
        session_id: str,
        join_req: SessionJoinRequest,
    ) -> Tuple[Optional[SessionResponse], Optional[ParticipantResponse], Optional[str]]:
        db_path = get_database_path()

        async with aiosqlite.connect(db_path) as db:
            await db.execute("PRAGMA foreign_keys = ON;")
            # 1. Check if session exists and is active
            async with db.execute(
                "SELECT title, created_at, is_active FROM sessions WHERE session_id = ?;",
                (session_id,),
            ) as cursor:
                session_row = await cursor.fetchone()
                if not session_row:
                    return None, None, f"Session '{session_id}' not found."
                if not session_row[2]:
                    return None, None, f"Session '{session_id}' is closed."

            title = session_row[0]
            session_created_at = parse_datetime(session_row[1])

            # 2. Insert new participant
            participant_id = generate_short_id("USR")
            now_dt = datetime.now(timezone.utc)
            now_str = now_dt.isoformat()

            prefs = join_req.preferences or get_default_preferences(join_req.role_profile)

            await db.execute(
                """
                INSERT INTO participants (
                    participant_id, session_id, display_name, role_profile,
                    preferred_input, preferred_output, captions_enabled,
                    read_aloud_enabled, text_size, joined_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    participant_id,
                    session_id,
                    join_req.display_name,
                    join_req.role_profile.value,
                    prefs.preferred_input.value,
                    prefs.preferred_output.value,
                    1 if prefs.captions_enabled else 0,
                    1 if prefs.read_aloud_enabled else 0,
                    prefs.text_size.value,
                    now_str,
                ),
            )
            await db.commit()

        new_participant = ParticipantResponse(
            participant_id=participant_id,
            session_id=session_id,
            display_name=join_req.display_name,
            role_profile=join_req.role_profile,
            preferences=prefs,
            joined_at=now_dt,
        )

        full_session = await cls.get_session(session_id)
        return full_session, new_participant, None

    @classmethod
    async def get_session(cls, session_id: str) -> Optional[SessionResponse]:
        db_path = get_database_path()

        async with aiosqlite.connect(db_path) as db:
            async with db.execute(
                "SELECT session_id, title, created_at, is_active FROM sessions WHERE session_id = ?;",
                (session_id,),
            ) as cursor:
                row = await cursor.fetchone()
                if not row:
                    return None

            title = row[1]
            created_at = parse_datetime(row[2])
            is_active = bool(row[3])

            participants = await cls.get_participants(session_id)

            return SessionResponse(
                session_id=session_id,
                title=title,
                created_at=created_at,
                is_active=is_active,
                participants=participants,
            )

    @classmethod
    async def get_participants(cls, session_id: str) -> List[ParticipantResponse]:
        db_path = get_database_path()
        participants = []

        async with aiosqlite.connect(db_path) as db:
            async with db.execute(
                """
                SELECT participant_id, session_id, display_name, role_profile,
                       preferred_input, preferred_output, captions_enabled,
                       read_aloud_enabled, text_size, joined_at
                FROM participants
                WHERE session_id = ?
                ORDER BY joined_at ASC;
                """,
                (session_id,),
            ) as cursor:
                rows = await cursor.fetchall()
                for r in rows:
                    prefs = ParticipantPreferences(
                        preferred_input=InputModality(r[4]),
                        preferred_output=OutputModality(r[5]),
                        captions_enabled=bool(r[6]),
                        read_aloud_enabled=bool(r[7]),
                        text_size=TextSize(r[8]),
                    )
                    p = ParticipantResponse(
                        participant_id=r[0],
                        session_id=r[1],
                        display_name=r[2],
                        role_profile=RoleProfile(r[3]),
                        preferences=prefs,
                        joined_at=parse_datetime(r[9]),
                    )
                    participants.append(p)

        return participants

    @classmethod
    async def get_participant(
        cls, session_id: str, participant_id: str
    ) -> Optional[ParticipantResponse]:
        db_path = get_database_path()

        async with aiosqlite.connect(db_path) as db:
            async with db.execute(
                """
                SELECT participant_id, session_id, display_name, role_profile,
                       preferred_input, preferred_output, captions_enabled,
                       read_aloud_enabled, text_size, joined_at
                FROM participants
                WHERE session_id = ? AND participant_id = ?;
                """,
                (session_id, participant_id),
            ) as cursor:
                r = await cursor.fetchone()
                if not r:
                    return None

                prefs = ParticipantPreferences(
                    preferred_input=InputModality(r[4]),
                    preferred_output=OutputModality(r[5]),
                    captions_enabled=bool(r[6]),
                    read_aloud_enabled=bool(r[7]),
                    text_size=TextSize(r[8]),
                )
                return ParticipantResponse(
                    participant_id=r[0],
                    session_id=r[1],
                    display_name=r[2],
                    role_profile=RoleProfile(r[3]),
                    preferences=prefs,
                    joined_at=parse_datetime(r[9]),
                )

    @classmethod
    async def update_participant_preferences(
        cls,
        session_id: str,
        participant_id: str,
        update_req: ParticipantUpdateRequest,
    ) -> Optional[ParticipantResponse]:
        current = await cls.get_participant(session_id, participant_id)
        if not current:
            return None

        new_name = update_req.display_name if update_req.display_name else current.display_name
        new_role = update_req.role_profile if update_req.role_profile else current.role_profile
        new_prefs = update_req.preferences if update_req.preferences else current.preferences

        db_path = get_database_path()
        async with aiosqlite.connect(db_path) as db:
            await db.execute(
                """
                UPDATE participants
                SET display_name = ?,
                    role_profile = ?,
                    preferred_input = ?,
                    preferred_output = ?,
                    captions_enabled = ?,
                    read_aloud_enabled = ?,
                    text_size = ?
                WHERE session_id = ? AND participant_id = ?;
                """,
                (
                    new_name,
                    new_role.value,
                    new_prefs.preferred_input.value,
                    new_prefs.preferred_output.value,
                    1 if new_prefs.captions_enabled else 0,
                    1 if new_prefs.read_aloud_enabled else 0,
                    new_prefs.text_size.value,
                    session_id,
                    participant_id,
                ),
            )
            await db.commit()

        return await cls.get_participant(session_id, participant_id)

    @classmethod
    async def save_message_and_routings(
        cls,
        session_id: str,
        sender_id: str,
        sender_name: str,
        text_content: str,
        input_modality: InputModality,
        routings: List[RoutingOutput],
    ) -> MessageResponse:
        db_path = get_database_path()
        message_id = generate_short_id("MSG")
        now_dt = datetime.now(timezone.utc)
        now_str = now_dt.isoformat()

        async with aiosqlite.connect(db_path) as db:
            await db.execute("PRAGMA foreign_keys = ON;")
            await db.execute(
                """
                INSERT INTO messages (
                    message_id, session_id, sender_id, sender_name,
                    text_content, input_modality, created_at,
                    processing_status, delivery_status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    message_id,
                    session_id,
                    sender_id,
                    sender_name,
                    text_content,
                    input_modality.value,
                    now_str,
                    ProcessingStatus.COMPLETED.value,
                    DeliveryStatus.DELIVERED.value,
                ),
            )

            for routing in routings:
                routing_id = generate_short_id("ROUT")
                await db.execute(
                    """
                    INSERT INTO message_routings (
                        routing_id, message_id, recipient_id, recipient_name,
                        deliver_as_text, deliver_as_speech, deliver_as_captions,
                        deliver_as_sign_media, sign_catalog_id, speech_text,
                        caption_text, screen_reader_text, is_supported,
                        unsupported_reason
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                    """,
                    (
                        routing_id,
                        message_id,
                        routing.recipient_id,
                        routing.recipient_name,
                        1 if routing.deliver_as_text else 0,
                        1 if routing.deliver_as_speech else 0,
                        1 if routing.deliver_as_captions else 0,
                        1 if routing.deliver_as_sign_media else 0,
                        routing.sign_catalog_id,
                        routing.speech_text,
                        routing.caption_text,
                        routing.screen_reader_text,
                        1 if routing.is_supported else 0,
                        routing.unsupported_reason,
                    ),
                )

            await db.commit()

        return MessageResponse(
            message_id=message_id,
            session_id=session_id,
            sender_id=sender_id,
            sender_name=sender_name,
            text_content=text_content,
            input_modality=input_modality,
            created_at=now_dt,
            processing_status=ProcessingStatus.COMPLETED,
            delivery_status=DeliveryStatus.DELIVERED,
            routings=routings,
        )

    @classmethod
    async def get_messages(cls, session_id: str, limit: int = 100) -> List[MessageResponse]:
        db_path = get_database_path()
        messages = []

        async with aiosqlite.connect(db_path) as db:
            async with db.execute(
                """
                SELECT message_id, session_id, sender_id, sender_name,
                       text_content, input_modality, created_at,
                       processing_status, delivery_status
                FROM messages
                WHERE session_id = ?
                ORDER BY created_at ASC
                LIMIT ?;
                """,
                (session_id, limit),
            ) as cursor:
                message_rows = await cursor.fetchall()

            for m_row in message_rows:
                msg_id = m_row[0]
                # Fetch routings for this message
                async with db.execute(
                    """
                    SELECT recipient_id, recipient_name, deliver_as_text,
                           deliver_as_speech, deliver_as_captions,
                           deliver_as_sign_media, sign_catalog_id, speech_text,
                           caption_text, screen_reader_text, is_supported,
                           unsupported_reason
                    FROM message_routings
                    WHERE message_id = ?;
                    """,
                    (msg_id,),
                ) as r_cursor:
                    r_rows = await r_cursor.fetchall()
                    routings = []
                    for r in r_rows:
                        routings.append(
                            RoutingOutput(
                                recipient_id=r[0],
                                recipient_name=r[1],
                                deliver_as_text=bool(r[2]),
                                deliver_as_speech=bool(r[3]),
                                deliver_as_captions=bool(r[4]),
                                deliver_as_sign_media=bool(r[5]),
                                sign_catalog_id=r[6],
                                speech_text=r[7],
                                caption_text=r[8],
                                screen_reader_text=r[9],
                                is_supported=bool(r[10]),
                                unsupported_reason=r[11],
                            )
                        )

                messages.append(
                    MessageResponse(
                        message_id=m_row[0],
                        session_id=m_row[1],
                        sender_id=m_row[2],
                        sender_name=m_row[3],
                        text_content=m_row[4],
                        input_modality=InputModality(m_row[5]),
                        created_at=parse_datetime(m_row[6]),
                        processing_status=ProcessingStatus(m_row[7]),
                        delivery_status=DeliveryStatus(m_row[8]),
                        routings=routings,
                    )
                )

        return messages

    @classmethod
    async def clear_messages(cls, session_id: str) -> int:
        """Clear all messages for a session from SQLite."""
        db_path = get_database_path()
        async with aiosqlite.connect(db_path) as db:
            await db.execute("PRAGMA foreign_keys = ON;")
            cursor = await db.execute("DELETE FROM messages WHERE session_id = ?;", (session_id,))
            await db.commit()
            return cursor.rowcount

    # Router compatibility alias
    get_session_messages = get_messages

