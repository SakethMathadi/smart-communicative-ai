"""Automated integration tests for session management, membership, messaging, and preferences."""
import pytest
import os
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.database import init_db


@pytest.fixture(autouse=True)
async def setup_test_db():
    await init_db()


@pytest.mark.asyncio
async def test_session_creation_and_retrieval():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Create a session
        create_payload = {
            "title": "Study Group Discussion",
            "initial_participant": {
                "display_name": "Kavita",
                "role_profile": "deaf",
            },
        }
        res = await client.post("/api/sessions", json=create_payload)
        assert res.status_code == 201
        data = res.json()
        assert "session_id" in data
        assert data["title"] == "Study Group Discussion"
        assert len(data["participants"]) == 1
        assert data["participants"][0]["display_name"] == "Kavita"
        assert data["participants"][0]["role_profile"] == "deaf"
        assert data["participants"][0]["preferences"]["captions_enabled"] is True

        session_id = data["session_id"]
        initial_participant_id = data["participants"][0]["participant_id"]

        # 2. Retrieve session details
        get_res = await client.get(f"/api/sessions/{session_id}")
        assert get_res.status_code == 200
        get_data = get_res.json()
        assert get_data["session_id"] == session_id
        assert len(get_data["participants"]) == 1

        # 3. Join session as second participant
        join_payload = {
            "display_name": "Rohan",
            "role_profile": "blind",
        }
        join_res = await client.post(f"/api/sessions/{session_id}/join", json=join_payload)
        assert join_res.status_code == 200
        join_data = join_res.json()
        assert len(join_data["participants"]) == 2
        rohan_p = next(p for p in join_data["participants"] if p["display_name"] == "Rohan")
        assert rohan_p["role_profile"] == "blind"
        assert rohan_p["preferences"]["read_aloud_enabled"] is True

        # 4. Send a message from Kavita (Deaf) to Rohan (Blind)
        msg_payload = {
            "sender_id": initial_participant_id,
            "text_content": "Welcome to our study group",
            "input_modality": "text",
        }
        send_res = await client.post(f"/api/sessions/{session_id}/messages", json=msg_payload)
        assert send_res.status_code == 201
        msg_data = send_res.json()
        assert msg_data["text_content"] == "Welcome to our study group"
        assert len(msg_data["routings"]) == 1
        rohan_routing = msg_data["routings"][0]
        assert rohan_routing["recipient_name"] == "Rohan"
        assert rohan_routing["deliver_as_speech"] is True
        assert rohan_routing["speech_text"] == "Welcome to our study group"

        # 5. Retrieve conversation history
        history_res = await client.get(f"/api/sessions/{session_id}/messages")
        assert history_res.status_code == 200
        history = history_res.json()
        assert len(history) == 1
        assert history[0]["text_content"] == "Welcome to our study group"


@pytest.mark.asyncio
async def test_session_membership_enforcement():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Create a valid session
        create_payload = {
            "title": "Private Team Sync",
            "initial_participant": {
                "display_name": "Alice",
                "role_profile": "hearing",
            },
        }
        res = await client.post("/api/sessions", json=create_payload)
        assert res.status_code == 201
        session_id = res.json()["session_id"]

        # Attempt to post a message with an unauthorized rogue sender ID
        rogue_msg_payload = {
            "sender_id": "USR-UNAUTHORIZED-999",
            "text_content": "Intruding on this channel",
            "input_modality": "text",
        }
        bad_send_res = await client.post(
            f"/api/sessions/{session_id}/messages", json=rogue_msg_payload
        )
        assert bad_send_res.status_code == 403
        assert "not an authorized participant" in bad_send_res.json()["detail"]


@pytest.mark.asyncio
async def test_non_existent_session_returns_404():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Get details for bogus session
        res = await client.get("/api/sessions/SESS-DOES-NOT-EXIST")
        assert res.status_code == 404

        # Join bogus session
        join_res = await client.post(
            "/api/sessions/SESS-DOES-NOT-EXIST/join",
            json={"display_name": "Ghost", "role_profile": "hearing"},
        )
        assert join_res.status_code == 404

        # Send message to bogus session
        msg_res = await client.post(
            "/api/sessions/SESS-DOES-NOT-EXIST/messages",
            json={"sender_id": "USR-1", "text_content": "Hello", "input_modality": "text"},
        )
        assert msg_res.status_code == 404


@pytest.mark.asyncio
async def test_participant_preference_update():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Create session
        res = await client.post(
            "/api/sessions",
            json={
                "title": "Config Session",
                "initial_participant": {"display_name": "Vikram", "role_profile": "custom"},
            },
        )
        data = res.json()
        session_id = data["session_id"]
        participant_id = data["participants"][0]["participant_id"]

        # Update preferences
        update_payload = {
            "display_name": "Vikram Senior",
            "preferences": {
                "preferred_input": "speech",
                "preferred_output": "speech",
                "captions_enabled": False,
                "read_aloud_enabled": True,
                "text_size": "xlarge",
            },
        }
        put_res = await client.put(
            f"/api/sessions/{session_id}/participants/{participant_id}/preferences",
            json=update_payload,
        )
        assert put_res.status_code == 200
        updated = put_res.json()
        assert updated["display_name"] == "Vikram Senior"
        assert updated["preferences"]["read_aloud_enabled"] is True
        assert updated["preferences"]["text_size"] == "xlarge"


@pytest.mark.asyncio
async def test_routing_preview_endpoint():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        preview_payload = {
            "text_content": "Help",
            "sender_name": "SenderUser",
            "sender_role": "hearing",
            "recipient_name": "DeafUser",
            "recipient_role": "deaf",
            "recipient_preferences": {
                "preferred_input": "text",
                "preferred_output": "sign_media",
                "captions_enabled": True,
            },
        }
        res = await client.post("/api/routing/preview", json=preview_payload)
        assert res.status_code == 200
        data = res.json()
        assert data["original_text"] == "Help"
        assert data["routing"]["deliver_as_sign_media"] is True
        assert data["routing"]["sign_catalog_id"] == "isl_help"
        assert data["routing"]["is_supported"] is True


@pytest.mark.asyncio
async def test_clear_session_messages():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Create session with sender
        res = await client.post(
            "/api/sessions",
            json={
                "title": "Clearable Session",
                "initial_participant": {"display_name": "Pooja", "role_profile": "deaf"},
            },
        )
        session_id = res.json()["session_id"]
        sender_id = res.json()["participants"][0]["participant_id"]

        # Send a message
        await client.post(
            f"/api/sessions/{session_id}/messages",
            json={"sender_id": sender_id, "text_content": "Temporary message", "input_modality": "text"},
        )

        # Verify message exists
        messages_res = await client.get(f"/api/sessions/{session_id}/messages")
        assert len(messages_res.json()) == 1

        # Clear messages
        del_res = await client.delete(f"/api/sessions/{session_id}/messages")
        assert del_res.status_code == 200
        assert del_res.json()["deleted_count"] == 1

        # Verify messages are now empty
        empty_res = await client.get(f"/api/sessions/{session_id}/messages")
        assert len(empty_res.json()) == 0
