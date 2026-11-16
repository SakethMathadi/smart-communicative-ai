# AccessBridge AI — System Architecture Specification

**Version:** 1.0.0  
**Status:** Approved Architecture Blueprint  
**Target Platform:** Web / Desktop Progressive Web Application (PWA)  

---

## 1. System Vision and Objectives

**AccessBridge AI** is an inclusive, accessible communication hub engineered to bridge interpersonal communication barriers between individuals who are Deaf or hard-of-hearing, blind or low-vision, non-speaking or speech-impaired, and hearing/sighted individuals.

### Core Architecture Principle: Decoupled Modality Matrix
Rather than creating 30 separate point-to-point translation combinations, AccessBridge AI operates on a **Universal Decoupled Modality Matrix**. The system transforms any supported **Input Modality** into a standardized **Semantic Intermediate Representation (SIR)**, which is subsequently rendered into the receiver's preferred **Output Modality**.

```
+--------------------------------------------------------------------------------------------------+
|                                  MODALITY MATRIX ARCHITECTURE                                    |
+--------------------------------------------------------------------------------------------------+
|  SENDER INPUT MODALITIES                                              RECEIVER OUTPUT MODALITIES |
|                                                                                                  |
|  [Typed Text]               ---\                                /---> [Screen Reader / Braille]  |
|  [Microphone Speech]        ----+--> [ Semantic Intermediate ] +----> [High-Contrast Text / Captions]
|  [Camera Sign (ISL)]        ----+    [   Representation (SIR)  ] +----> [Synthesized Spoken Audio]|
|  [AAC Symbols / Phrases]    ---/                                \---> [Curated ISL Video Player] |
+--------------------------------------------------------------------------------------------------+
```

---

## 2. The Six Bidirectional Communication Scenarios

The architecture natively satisfies the six required communication scenarios in both directions:

```mermaid
flowchart LR
    subgraph Scenario 1: Deaf <--> Blind
        D1[Deaf User: Sign / Text] -->|Recognized to SIR| SIR1[Intermediate Text/Tokens]
        SIR1 -->|TTS / Screen Reader| B1[Blind User: Audio/Braille]
        B1_in[Blind User: Speech / Text] -->|STT to SIR| SIR1_ret[Intermediate Text]
        SIR1_ret -->|Captions / ISL Video| D1_out[Deaf User: Captions/ISL]
    end
```

### Scenario Breakdown

1. **Deaf ↔ Blind**
   * *Deaf → Blind:* Sign recognition via camera (or typed text) converted to SIR $\rightarrow$ rendered as Speech via TTS / Braille-friendly screen reader output.
   * *Blind → Deaf:* Spoken speech via microphone converted to SIR $\rightarrow$ rendered as real-time high-contrast live captions and curated ISL video/glosses.

2. **Blind ↔ Non-speaking**
   * *Blind → Non-speaking:* Microphone speech converted to SIR via STT $\rightarrow$ rendered as clear on-screen text and AAC visual symbols.
   * *Non-speaking → Blind:* AAC visual grid selection or typed text converted to SIR $\rightarrow$ rendered as spoken audio (TTS) and screen reader notifications.

3. **Non-speaking ↔ Deaf**
   * *Non-speaking → Deaf:* AAC symbol or predictive phrase converted to SIR $\rightarrow$ rendered as live captions and ISL video clips.
   * *Deaf → Non-speaking:* Camera ISL sign recognition or typed text converted to SIR $\rightarrow$ rendered as visual text on the AAC conversational panel.

4. **Deaf ↔ Hearing**
   * *Deaf → Hearing:* ISL camera sign recognition or typed text $\rightarrow$ rendered as audible synthesized speech via speaker.
   * *Hearing → Deaf:* Hearing participant's natural speech $\rightarrow$ rendered as real-time captions with speaker diarization tags and ISL video playback.

5. **Blind ↔ Hearing**
   * *Blind → Hearing:* Speech or screen-reader-assisted text input $\rightarrow$ delivered as clear spoken voice / screen display for the hearing user.
   * *Hearing → Blind:* Natural spoken speech $\rightarrow$ delivered as crystal-clear synthesized audio and screen-reader `aria-live` announcements.

6. **Non-speaking ↔ Hearing**
   * *Non-speaking → Hearing:* AAC board taps or typed text $\rightarrow$ spoken aloud via high-quality natural TTS audio.
   * *Hearing → Non-speaking:* Hearing speech captured via microphone $\rightarrow$ rendered as real-time text and AAC conversational chips.

---

## 3. System Topology: Modular Monolith

AccessBridge AI is designed as a **maintainable modular monolith** avoiding the operational overhead, network latency, and failure points of microservices.

```
+--------------------------------------------------------------------------------------------------+
|                                    ACCESSBRIDGE AI TOPOLOGY                                      |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|   +------------------------------------------------------------------------------------------+   |
|   | FRONTEND CLIENT (React 18 + Vite + TypeScript)                                           |   |
|   | - Accessible Design System (WCAG 2.1 AAA high-contrast themes, focus rings, rem scaling) |   |
|   | - Client Landmark Extractor (@mediapipe/camera_utils, @mediapipe/holistic)               |   |
|   | - Web Speech API Ingestion (Web Speech Recognition & Synthesis)                          |   |
|   | - AAC Symbol Grid & Word Prediction Engine                                               |   |
|   | - ARIA Live Announcer Manager (Screen Reader polite/assertive channels)                  |   |
|   | - ISL Video Lexicon Player (curated indexed video cache)                                 |   |
|   +------------------------------------------------------------------------------------------+   |
|                                           | Duplex WebSocket & HTTP REST                         |
|                                           v                                                      |
|   +------------------------------------------------------------------------------------------+   |
|   | BACKEND APPLICATION (Python 3.10+ FastAPI)                                               |   |
|   |                                                                                          |   |
|   |  [ API Router ]          [ WebSocket Hub ]         [ Session & Profile Manager ]         |   |
|   |  - REST endpoints        - Real-time rooms         - User preference persistence         |   |
|   |  - Health & Metrics      - Frame/Landmark stream   - Session state coordination          |   |
|   |                                                                                          |   |
|   |  +------------------------------------------------------------------------------------+  |   |
|   |  | PIPELINE PROCESSING ENGINE                                                         |  |   |
|   |  | - ISL Classifier: MediaPipe 3D Landmark feature extraction -> MLP/TFLite classifier|  |   |
|   |  | - STT Fallback Engine: Faster-Whisper (local offline ASR)                          |  |   |
|   |  | - TTS Engine: Piper TTS / Edge-TTS fallback                                        |  |   |
|   |  | - Semantic Intermediate Normalizer: punctuation, emoji, AAC gloss mapping         |  |   |
|   |  | - ISL Lexicon Dispatcher: Gloss-to-Video dictionary mapping                        |  |   |
|   |  +------------------------------------------------------------------------------------+  |   |
|   |                                                                                          |   |
|   |  [ Storage Layer: SQLite via aiosqlite / SQLAlchemy Core (Postgres Upgrade Path) ]       |   |
|   |  - User preferences, conversation sessions, custom AAC vocabularies, audit logs         |   |
|   +------------------------------------------------------------------------------------------+   |
|                                                                                                  |
+--------------------------------------------------------------------------------------------------+
```

---

## 4. Processing Pipeline Details

### 4.1. Indian Sign Language (ISL) Recognition Pipeline
1. **Camera Feed Capture:** Standard web camera at 30 fps (720p or 480p).
2. **Landmark Extraction:** On-device client-side MediaPipe Hands and Pose landmark extraction (generating 21 3D hand keypoints per hand + 33 upper body pose landmarks).
3. **Feature Normalization:** Landmark coordinates are centered relative to wrist/shoulder origins and normalized for distance/scale invariance.
4. **Classification:** Landmark vectors are processed by an isolated sign classifier (TensorFlow Lite / lightweight PyTorch MLP/LSTM) trained on verified ISL vocabulary.
5. **Confidence & Fallback:** Predictions with confidence $\ge 0.82$ are dispatched as semantic tokens; low-confidence outputs prompt the user or offer fingerspelling/typed text fallback.

### 4.2. ISL Generation / Output Pipeline
1. **Semantic Text Input:** English / Hindi transcript.
2. **Tokenization & Lemmatization:** Extraction of core semantic lemmas, removing grammatical articles and inflections to match ISL gloss syntax.
3. **Gloss Mapping:** Direct match against curated Indian Sign Language video library (standardized signs recorded with certified Deaf instructors).
4. **Playback Orchestration:** Seamless HTML5 video canvas playback with buffer preloading, adjustable playback speed (0.5x, 0.75x, 1x), and subtitles.

### 4.3. Speech-to-Text (STT) Pipeline
1. **Primary Layer:** In-browser Web Speech API (`webkitSpeechRecognition` / `SpeechRecognition`) for zero-latency, local device speech recognition.
2. **Local Fallback Layer:** Backend `faster-whisper` (base or small model running locally on CPU/CUDA) for environments lacking browser speech recognition or requiring offline privacy.
3. **Interim & Final Transcripts:** Streamed via WebSocket with latency $< 250\text{ ms}$.

### 4.4. Text-to-Speech (TTS) Pipeline
1. **Primary Layer:** Web Speech Synthesis API (`window.speechSynthesis`) leveraging operating system voices with configurable pitch, rate, and volume.
2. **High-Fidelity Fallback:** Backend `Piper TTS` (lightweight neural speech synthesis running locally in real time).

---

## 5. Data Models and Schemas (Pydantic v2)

```python
from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime

class ModalityType(str, Enum):
    TYPED_TEXT = "typed_text"
    SPEECH = "speech"
    SIGN_LANGUAGE = "sign_language"
    AAC_BOARD = "aac_board"
    SCREEN_READER = "screen_reader"
    AUDIO_TTS = "audio_tts"
    ISL_VIDEO = "isl_video"

class UserRole(str, Enum):
    DEAF = "deaf"
    BLIND = "blind"
    NON_SPEAKING = "non_speaking"
    HEARING = "hearing"
    CUSTOM = "custom"

class UserPreferences(BaseModel):
    user_id: str
    display_name: str
    primary_role: UserRole
    preferred_input: ModalityType
    preferred_output: ModalityType
    high_contrast_theme: bool = True
    font_size_scale: float = 1.0
    speech_rate: float = 1.0
    speech_pitch: float = 1.0
    isl_video_playback_speed: float = 1.0
    enable_haptic_feedback: bool = True
    screen_reader_verbosity: str = "polite"

class SemanticToken(BaseModel):
    text: str
    confidence: float = Field(ge=0.0, le=1.0, default=1.0)
    source_modality: ModalityType
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    isl_gloss: Optional[str] = None
    aac_symbol_id: Optional[str] = None

class ConversationMessage(BaseModel):
    message_id: str
    session_id: str
    sender_id: str
    recipient_id: Optional[str] = None  # None indicates broadcast
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    payload_text: str
    tokens: List[SemanticToken] = []
    is_interim: bool = False
    metadata: Dict[str, Any] = {}
```

---

## 6. Real-time WebSocket Protocol Specification

The WebSocket server operates at `/ws/session/{session_id}`.

### Protocol Message Envelope
All WebSocket frames are serialized JSON objects with a mandatory `event_type` header:

```json
{
  "event_type": "MESSAGE_TRANSMIT",
  "session_id": "sess_abc123",
  "sender_id": "usr_deaf_01",
  "timestamp": "2026-10-25T19:20:00Z",
  "data": {
    "source_modality": "sign_language",
    "text": "Hello, how are you?",
    "confidence": 0.94,
    "isl_gloss": "HELLO YOU HOW",
    "is_interim": false
  }
}
```

### Core Event Types
1. `SESSION_JOIN`: Client announces presence, user ID, role, and I/O preferences.
2. `SESSION_STATE`: Server broadcasts active participant roster and their capabilities.
3. `MESSAGE_TRANSMIT`: Client sends a recognized or typed message.
4. `MESSAGE_DISPATCH`: Server routes the converted message to the recipient's output pipeline.
5. `INTERIM_SPEECH`: Live streaming interim STT text for low-latency visual feedback.
6. `LANDMARK_PACKET`: (Optional) Client sends landmark vectors for server-side evaluation.
7. `HEARTBEAT_PING` / `HEARTBEAT_PONG`: Keeps duplex connection alive every 15 seconds.

---

## 7. Database Architecture: SQLite & Migration Path

AccessBridge AI uses an asynchronous SQLite database (`accessbridge.db` via `aiosqlite`) designed with WAL mode, foreign key enforcement, and clean schema isolation for easy migration to PostgreSQL.

### Core Tables (Implemented in Phase 2)
1. **`system_metadata`**: Schema versioning (`1.1.0`), initialization markers, and application diagnostics.
2. **`sessions`**: Active communication sessions (`session_id`, `title`, `created_at`, `is_active`).
3. **`participants`**: Multi-user participants (`participant_id`, `session_id`, `display_name`, `role_profile`, `preferred_input`, `preferred_output`, `captions_enabled`, `read_aloud_enabled`, `text_size`, `joined_at`).
4. **`messages`**: Verified conversation messages (`message_id`, `session_id`, `sender_id`, `sender_name`, `text_content`, `input_modality`, `created_at`, `processing_status`, `delivery_status`).
5. **`message_routings`**: Recipient-specific transformed representations (`routing_id`, `message_id`, `recipient_id`, `recipient_name`, `deliver_as_text`, `deliver_as_speech`, `deliver_as_captions`, `deliver_as_sign_media`, `sign_catalog_id`, `speech_text`, `caption_text`, `screen_reader_text`, `is_supported`, `unsupported_reason`).

### Migration Path to PostgreSQL
All SQL models follow standard ANSI SQL conventions with async parameters (`?` parameterized bindings). Moving to PostgreSQL involves configuring asyncpg and updating connection strings in `.env`.

---

## 8. Central Message Routing Engine (`MessageRouter`)

Implemented in `backend/app/services/router.py`:
- Calculates recipient representations dynamically based on sender modality and recipient preferences.
- Directly supports all six bidirectional communication scenarios:
  1. **Deaf ↔ Blind**: Text/Sign maps to speech read-aloud and screen reader announcements; speech maps to live captions and visual text.
  2. **Blind ↔ Non-speaking**: Speech maps to visual text and captions; AAC/Text maps to audible voice.
  3. **Non-speaking ↔ Deaf**: AAC/Text maps to captions and ISL video; signs/text map to visual text.
  4. **Deaf ↔ Hearing**: Text/Sign maps to audio speech; hearing speech maps to live captions.
  5. **Blind ↔ Hearing**: Speech/Text maps to audible audio; hearing speech maps to screen reader announcements.
  6. **Non-speaking ↔ Hearing**: AAC/Text maps to audible speech; hearing speech maps to text captions.
- Includes `backend/app/services/catalog.py` for curated ISL sign lookups with graceful fallback handling for unsupported concepts.

---

## 9. Single-Session Translation Workspace Architecture

Phase 3 introduces a persistent, single-session translation workspace that removes setup friction:
```
+--------------------------------------------------------------------------------------------------+
|                           SINGLE-SESSION TRANSLATION WORKSPACE                                    |
+--------------------------------------------------------------------------------------------------+
|  LEFT PANEL (INPUT)        |       CENTER ENGINE (BROKER)        |  RIGHT PANEL (OUTPUT)         |
|  - Sender Profile          |  INPUT ➔ TRANSLATION ➔ OUTPUT       |  - Recipient Profile          |
|  - Modality: Text / Speech |  - Ready / Processing / Delivered   |  - Format Controls: Text Scale|
|  - Quick Phrases & Chips   |  - Route Visualization              |    Captions / Speech / ISL    |
|  - Honest Camera Fallback  |  - Normalization & Catalog Match    |  - Large Accessible Text      |
|  - Keyboard: Ctrl+Enter    |  - Real Status (No fake animations) |  - Read Aloud / Stop Voice    |
|  - Clear & Translate Btns  |  - Offline / Standalone Resilience  |  - High-Contrast Captions     |
|                            |                                     |  - Approved ISL Video Card    |
|                            |                                     |  - Copy & Clear Output Btns   |
+--------------------------------------------------------------------------------------------------+
|  CONVERSATION HISTORY & LOGS                                                                     |
|  - Inspect Pipeline Details  |  Copy Past Messages  |  Clear Session History (SQLite Synced)     |
+--------------------------------------------------------------------------------------------------+
```

### Key Architectural Tenets:
1. **Persistent Workspace Session Lifecycle**: Automatically creates or resumes a unified session ID (`accessbridge_workspace_session_id`) on launch. No setup modal blocking communication.
2. **Offline / Standalone Resilience**: If FastAPI backend is unavailable or starting up, the client seamlessly falls back to local memory routing (`routeLocally` + `SIGN_CATALOG`). When backend is online, messages are synced and persisted to SQLite.
3. **Decoupled Senders and Receivers**: Sender and recipient profiles and modalities are configured independently. 12 scenario presets provide 1-click defaults for all 6 bidirectional pairs.
4. **Honest AI & Transparency**: Unsupported camera ISL model weights and missing sign video phrases display explicit, helpful fallback notes instead of simulated or fabricated outputs.
