"""SQLite database configuration, initialization, and connectivity verification."""
import os
import aiosqlite
from typing import Tuple, Dict, Any
from app.config import settings


def get_database_path() -> str:
    """Resolve database path relative to backend root if not absolute."""
    path = settings.database_path
    if not os.path.isabs(path):
        # Anchor relative to backend root
        backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        return os.path.normpath(os.path.join(backend_dir, path))
    return path


async def init_db() -> None:
    """
    Initialize SQLite database schema predictably.
    Creates system_metadata table to track initialization and readiness.
    """
    db_path = get_database_path()
    os.makedirs(os.path.dirname(os.path.abspath(db_path)), exist_ok=True)

    async with aiosqlite.connect(db_path) as db:
        await db.execute("PRAGMA journal_mode = WAL;")
        await db.execute("PRAGMA foreign_keys = ON;")
        await db.execute(
            """
            CREATE TABLE IF NOT EXISTS system_metadata (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        await db.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                session_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL,
                is_active INTEGER DEFAULT 1
            );
            """
        )
        await db.execute(
            """
            CREATE TABLE IF NOT EXISTS participants (
                participant_id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                display_name TEXT NOT NULL,
                role_profile TEXT NOT NULL,
                preferred_input TEXT NOT NULL,
                preferred_output TEXT NOT NULL,
                captions_enabled INTEGER DEFAULT 1,
                read_aloud_enabled INTEGER DEFAULT 0,
                text_size TEXT DEFAULT 'standard',
                joined_at TIMESTAMP NOT NULL,
                FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE
            );
            """
        )
        await db.execute(
            """
            CREATE TABLE IF NOT EXISTS messages (
                message_id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                sender_id TEXT NOT NULL,
                sender_name TEXT NOT NULL,
                text_content TEXT NOT NULL,
                input_modality TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL,
                processing_status TEXT NOT NULL,
                delivery_status TEXT NOT NULL,
                FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE
            );
            """
        )
        await db.execute(
            """
            CREATE TABLE IF NOT EXISTS message_routings (
                routing_id TEXT PRIMARY KEY,
                message_id TEXT NOT NULL,
                recipient_id TEXT NOT NULL,
                recipient_name TEXT NOT NULL,
                deliver_as_text INTEGER DEFAULT 1,
                deliver_as_speech INTEGER DEFAULT 0,
                deliver_as_captions INTEGER DEFAULT 0,
                deliver_as_sign_media INTEGER DEFAULT 0,
                sign_catalog_id TEXT,
                speech_text TEXT,
                caption_text TEXT,
                screen_reader_text TEXT NOT NULL,
                is_supported INTEGER DEFAULT 1,
                unsupported_reason TEXT,
                FOREIGN KEY (message_id) REFERENCES messages(message_id) ON DELETE CASCADE
            );
            """
        )
        await db.execute(
            """
            INSERT OR REPLACE INTO system_metadata (key, value)
            VALUES ('schema_version', '1.1.0'),
                   ('app_name', 'AccessBridge AI'),
                   ('initialized', 'true');
            """
        )
        await db.commit()


async def check_db_readiness() -> Tuple[bool, Dict[str, Any]]:
    """
    Verify real SQLite database connectivity and schema readiness.
    Returns (is_ready, details_dict).
    """
    db_path = get_database_path()
    try:
        if not os.path.exists(db_path):
            return False, {
                "error": "Database file does not exist yet",
                "database_file": os.path.basename(db_path),
            }

        async with aiosqlite.connect(db_path) as db:
            async with db.execute("SELECT sqlite_version();") as cursor:
                row = await cursor.fetchone()
                sqlite_version = row[0] if row else "unknown"

            async with db.execute("SELECT value FROM system_metadata WHERE key = 'schema_version';") as cursor:
                meta_row = await cursor.fetchone()
                schema_version = meta_row[0] if meta_row else "uninitialized"

            return True, {
                "sqlite_version": sqlite_version,
                "schema_version": schema_version,
                "database_file": os.path.basename(db_path),
            }
    except Exception as exc:
        return False, {
            "error": "Database connection error",
            "database_file": os.path.basename(db_path),
        }
