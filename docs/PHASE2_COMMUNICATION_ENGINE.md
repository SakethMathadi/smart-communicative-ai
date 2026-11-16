# AccessBridge AI — Phase 2: Core Communication Engine Specification & Implementation

**Engineering Phase:** Phase 2: Core Communication Engine  
**Status:** Completed Implementation  
**Workspace:** `D:\Mathadi_Saketh\Projects\Smart_Communicative_Ai`  

---

## 1. Overview and Core Accomplishments

Phase 2 introduces the foundational, genuinely functional communication engine for AccessBridge AI. The platform delivers:
1. **Decoupled Modality Matrix Routing:** Transforms sender inputs into customized recipient representations based on individual accessibility preferences.
2. **Participant Profiles & Preferences:** Sensible, non-restrictive defaults for **Deaf**, **Blind**, **Non-speaking**, and **Hearing** participants with full customizability.
3. **Session Management & Membership Authorization:** Multi-user sessions with unique IDs (`SESS-XXXXXXXX`), participant registration, membership validation, and conversational history.
4. **Curated ISL Sign Media Catalog:** Verified Indian Sign Language gloss lookup matching high-frequency communicative concepts with explicit unsupported fallback handling.
5. **Full-Featured Frontend Interface:** React 18 + TypeScript UI enabling two browser tabs or devices to create/join sessions, customize modalities, view live captions, trigger text-to-speech read-aloud, and compose messages.

---

## 2. API Endpoints Reference

All endpoints are hosted at `/api` and documentable via Swagger UI at `/docs`:

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Application process liveness check. |
| `GET` | `/api/ready` | SQLite database connectivity and schema readiness check. |
| `POST` | `/api/sessions` | Create a new communication session with an initial participant. |
| `GET` | `/api/sessions/{session_id}` | Retrieve session details, status, and participant roster. |
| `POST` | `/api/sessions/{session_id}/join` | Join an existing session using its session ID. |
| `GET` | `/api/sessions/{session_id}/participants/{participant_id}/preferences` | Retrieve communication preferences for a participant. |
| `PUT` | `/api/sessions/{session_id}/participants/{participant_id}/preferences` | Update participant preferences (input/output modality, captions, read-aloud, text size). |
| `POST` | `/api/sessions/{session_id}/messages` | Send a message to the session. Enforces membership, computes recipient routings, and persists outputs. |
| `GET` | `/api/sessions/{session_id}/messages` | Retrieve conversation history for a session ordered chronologically. |
| `POST` | `/api/routing/preview` | Preview routing transformations for arbitrary text and preferences without sending. |

---

## 3. Data Models and SQLite Schema

### 3.1. Database Tables (WAL Mode SQLite)
1. **`sessions`:**
   * `session_id TEXT PRIMARY KEY`
   * `title TEXT NOT NULL`
   * `created_at TIMESTAMP NOT NULL`
   * `is_active INTEGER DEFAULT 1`
2. **`participants`:**
   * `participant_id TEXT PRIMARY KEY`
   * `session_id TEXT NOT NULL REFERENCES sessions(session_id)`
   * `display_name TEXT NOT NULL`
   * `role_profile TEXT NOT NULL` (deaf, blind, non_speaking, hearing, custom)
   * `preferred_input TEXT NOT NULL` (text, speech, sign)
   * `preferred_output TEXT NOT NULL` (text, speech, sign_media)
   * `captions_enabled INTEGER DEFAULT 1`
   * `read_aloud_enabled INTEGER DEFAULT 0`
   * `text_size TEXT DEFAULT 'standard'`
   * `joined_at TIMESTAMP NOT NULL`
3. **`messages`:**
   * `message_id TEXT PRIMARY KEY`
   * `session_id TEXT NOT NULL REFERENCES sessions(session_id)`
   * `sender_id TEXT NOT NULL REFERENCES participants(participant_id)`
   * `sender_name TEXT NOT NULL`
   * `text_content TEXT NOT NULL`
   * `input_modality TEXT NOT NULL`
   * `created_at TIMESTAMP NOT NULL`
   * `processing_status TEXT NOT NULL`
   * `delivery_status TEXT NOT NULL`
4. **`message_routings`:**
   * `routing_id TEXT PRIMARY KEY`
   * `message_id TEXT NOT NULL REFERENCES messages(message_id)`
   * `recipient_id TEXT NOT NULL`
   * `recipient_name TEXT NOT NULL`
   * `deliver_as_text INTEGER DEFAULT 1`
   * `deliver_as_speech INTEGER DEFAULT 0`
   * `deliver_as_captions INTEGER DEFAULT 0`
   * `deliver_as_sign_media INTEGER DEFAULT 0`
   * `sign_catalog_id TEXT`
   * `speech_text TEXT`
   * `caption_text TEXT`
   * `screen_reader_text TEXT NOT NULL`
   * `is_supported INTEGER DEFAULT 1`
   * `unsupported_reason TEXT`

---

## 4. Central Message Routing Engine (`MessageRouter`)

The router computes recipient-specific representations based on sender input and recipient preferences:

```python
# Routing Rule Logic Summary
deliver_as_text = True  # Always enabled as an accessible fallback

if recipient_prefs.preferred_output == OutputModality.SPEECH or recipient_prefs.read_aloud_enabled:
    deliver_as_speech = True
    speech_text = text_content

if recipient_prefs.captions_enabled:
    deliver_as_captions = True
    caption_text = f"[{sender_name}]: {text_content}"

if recipient_prefs.preferred_output == OutputModality.SIGN_MEDIA:
    catalog_entry = lookup_sign_media(text_content)
    if catalog_entry:
        deliver_as_sign_media = True
        sign_catalog_id = catalog_entry.catalog_id
    else:
        deliver_as_sign_media = False
        is_supported = False
        unsupported_reason = "No curated ISL sign video catalog entry found for this phrase."

screen_reader_text = f"{sender_name} says: {text_content}"
```

### Verification Across All Six Scenarios

| Scenario | Direction | Input Modality | Recipient Output Delivery |
| :--- | :--- | :--- | :--- |
| **1. Deaf ↔ Blind** | Deaf $\rightarrow$ Blind | Text / Sign | `deliver_as_speech: true`, `screen_reader_text` formatted |
| | Blind $\rightarrow$ Deaf | Speech | `deliver_as_captions: true`, `deliver_as_text: true` |
| **2. Blind ↔ Non-speaking** | Blind $\rightarrow$ Non-speaking | Speech | `deliver_as_captions: true`, `deliver_as_text: true` |
| | Non-speaking $\rightarrow$ Blind | Text / AAC | `deliver_as_speech: true`, `screen_reader_text` formatted |
| **3. Non-speaking ↔ Deaf** | Non-speaking $\rightarrow$ Deaf | Text / AAC | `deliver_as_captions: true`, `deliver_as_text: true` |
| | Deaf $\rightarrow$ Non-speaking | Text / Sign | `deliver_as_captions: true`, `deliver_as_text: true` |
| **4. Deaf ↔ Hearing** | Deaf $\rightarrow$ Hearing | Text / Sign | `deliver_as_speech: true` (voiced aloud to hearing user) |
| | Hearing $\rightarrow$ Deaf | Speech | `deliver_as_captions: true`, `deliver_as_text: true` |
| **5. Blind ↔ Hearing** | Blind $\rightarrow$ Hearing | Speech / Text | `deliver_as_speech: true`, `deliver_as_text: true` |
| | Hearing $\rightarrow$ Blind | Speech | `deliver_as_speech: true`, `screen_reader_text` formatted |
| **6. Non-speaking ↔ Hearing**| Non-speaking $\rightarrow$ Hearing | Text / AAC | `deliver_as_speech: true` (spoken via TTS) |
| | Hearing $\rightarrow$ Non-speaking | Speech | `deliver_as_captions: true`, `deliver_as_text: true` |

---

## 5. Frontend Architecture & Multi-User Exchange

* **Components Created:**
  - `PreferenceSelector.tsx`: Interactive accessible preference form with fieldsets, role switches, and text size scaling.
  - `SessionManager.tsx`: Tabbed interface to Create or Join sessions, copy session codes, view active participants, and toggle preference editing.
  - `MessageFeed.tsx`: Auto-scrolling conversation transcript polling the backend every 2.5 seconds, with visual captions ribbons, speech synthesis buttons, sign catalog demonstration cards, and screen-reader live announcements.
  - `MessageComposer.tsx`: Message input with character limits (max 2000), quick communication phrase buttons, input modality switcher, and `Ctrl + Enter` sending.
* **Two-User Workflow:**
  - Tab A creates a session (e.g. as Aarav, Deaf) $\rightarrow$ receives session ID `SESS-XXXX-XXXX`.
  - Tab B joins `SESS-XXXX-XXXX` (e.g. as Rohan, Blind).
  - Messages sent from Tab A appear in Tab B within 2.5 seconds, formatted with speech read-aloud buttons and screen reader text.

---

## 6. Automated Tests Authored

* [`backend/tests/test_routing.py`](file:///D:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/backend/tests/test_routing.py) — 8 test functions thoroughly verifying routing rules, sign catalog matches vs unsupported fallbacks, and all six scenarios in both directions.
* [`backend/tests/test_messages.py`](file:///D:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/backend/tests/test_messages.py) — 6 test functions verifying text validation, empty/whitespace rejections, and max 2000 character boundaries.
* [`backend/tests/test_sessions.py`](file:///D:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/backend/tests/test_sessions.py) — 5 integration tests verifying session creation, joining, 403 membership authorization, 404 handling, and preference updates.
* [`frontend/src/components/SessionManager.test.tsx`](file:///D:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/frontend/src/components/SessionManager.test.tsx) — 4 component tests verifying tab switching, create/join workflows, and active session views.

---

## 7. Known Scope Limitations for Phase 2

* **Text Communication Focus:** Messages are currently inputted via keyboard or quick-phrase chips. Hardware microphone speech streaming and live camera MediaPipe landmark extraction will be integrated in subsequent phases.
* **Polling Transport:** Real-time updates utilize lightweight HTTP polling at 2.5-second intervals. Full WebSockets will be activated when live landmark streaming is introduced.
