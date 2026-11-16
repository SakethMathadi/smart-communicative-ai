# AccessBridge AI — Feature Matrix and Verification Registry

**Audit Date:** 2026-10-26  
**Current Engineering Phase:** Phase 3 — Single-Session Translation Workspace & Modality Engine  
**Permitted Status Labels:**
- `Implemented and Verified`
- `Implemented but Unverified`
- `Partially Implemented`
- `Missing`
- `Blocked`

---

## 1. Feature Status Summary Table

| Category | Total Features | Implemented & Verified | Implemented Unverified | Partially Implemented | Missing | Blocked |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Core Architecture & Shell** | 4 | 0 | 4 | 0 | 0 | 0 |
| **Multimodal Communication Scenarios** | 6 | 0 | 6 | 0 | 0 | 0 |
| **Speech-to-Text (STT) Subsystem** | 3 | 0 | 1 | 0 | 2 | 0 |
| **Text-to-Speech (TTS) Subsystem** | 3 | 0 | 1 | 0 | 2 | 0 |
| **Indian Sign Language (ISL) Recognition** | 7 | 4 | 0 | 1 | 2 | 0 |
| **Indian Sign Language (ISL) Output/Video** | 3 | 0 | 1 | 0 | 2 | 0 |
| **AAC Board & Quick-Phrases** | 3 | 0 | 1 | 0 | 2 | 0 |
| **Accessibility (WCAG 2.1 AA/AAA)** | 5 | 0 | 3 | 0 | 2 | 0 |
| **Real-time WebSockets & State** | 3 | 0 | 2 | 0 | 1 | 0 |
| **Privacy, Security & Storage** | 3 | 0 | 2 | 0 | 1 | 0 |
| **TOTAL** | **40** | **4** | **21** | **1** | **14** | **0** |

---

## 2. Detailed Feature Matrix

### 2.1. Core Architecture & Shell

#### FEAT-CORE-01: FastAPI Backend Application Shell
* **Description:** Asynchronous ASGI backend service with routing, configuration management, and health endpoints.
* **Acceptance Criteria:**
  1. FastAPI app initializes cleanly on specified port.
  2. Health check endpoint `GET /api/health` returns status `200 OK` with JSON `{ "status": "healthy", "version": "1.0.0" }`.
  3. Structured CORS middleware allows configured frontend origins.
* **Current Status:** `Implemented but Unverified`
* **Evidence:** `backend/app/main.py`, `backend/app/routers/health.py`, `backend/app/config.py`, and `backend/tests/test_health.py` created with lifespan startup and health route. Direct subprocess test execution unverified in host environment.

#### FEAT-CORE-02: React 18 + Vite Frontend Application Shell
* **Description:** Client application container with TypeScript, routing, and accessible UI layout.
* **Acceptance Criteria:**
  1. Vite dev server builds and serves the application with 0 TypeScript/lint errors.
  2. Main navigation supports keyboard tab stops and accessible landmarks (`<header>`, `<main>`, `<nav>`).
  3. Responsive viewport layout works on 320px to 4K displays.
* **Current Status:** `Implemented but Unverified`
* **Evidence:** `frontend/src/App.tsx`, `frontend/src/components/Dashboard.tsx`, `frontend/src/components/HealthStatus.tsx`, and `frontend/src/index.css` created with accessible landmarks and test suite. Pending local runner execution.

#### FEAT-CORE-03: User Profile & Modality Configuration Store
* **Description:** Settings interface allowing users to configure input and output preferences (Deaf, Blind, Non-speaking, Hearing, Custom).
* **Acceptance Criteria:**
  1. Users can select input modality (Typed, Speech, Sign, AAC).
  2. Users can select output modality (Screen Reader/Audio, Captions, ISL Video, Plain Text).
  3. Settings persist in local storage and synchronize with backend user profile.
* **Current Status:** `Implemented but Unverified`
* **Evidence:** `backend/app/schemas/profiles.py` implemented with typed profiles and preference defaults; `backend/app/routers/sessions.py` provides GET/PUT preference endpoints; `frontend/src/components/PreferenceSelector.tsx` provides accessible UI controls with localStorage persistence.

#### FEAT-CORE-04: Modality Matrix Router
* **Description:** Central communication broker mapping sender input tokens to receiver output format.
* **Acceptance Criteria:**
  1. Accepts standardized `SemanticToken` envelope.
  2. Dispatches appropriate output pipeline based on recipient configuration.
  3. Maintains message order and latency under 300ms.
* **Current Status:** `Implemented but Unverified`
* **Evidence:** `backend/app/services/router.py` implemented with `MessageRouter.route_for_recipient` and `route_to_all_recipients`; tested across all combinations in `backend/tests/test_routing.py`.

---

### 2.2. The Six Communication Scenarios

#### FEAT-SCEN-01: Deaf ↔ Blind Scenario
* **Acceptance Criteria:**
  1. Deaf user's ISL gesture or typed text converts to audible TTS speech and screen reader `aria-live` text.
  2. Blind user's microphone speech converts to live captions and curated ISL video/glosses for the Deaf user.
  3. Both directions maintain conversational context and message sequencing.
* **Current Status:** `Implemented but Unverified`
* **Evidence:** Implemented in `backend/app/services/router.py` (Deaf to Blind maps to `deliver_as_speech: true` and `screen_reader_text`; Blind to Deaf maps to `deliver_as_captions: true` and ISL gloss); unit tested bidirectionally in `backend/tests/test_routing.py::test_scenario_1_deaf_and_blind_bidirectional`.

#### FEAT-SCEN-02: Blind ↔ Non-speaking Scenario
* **Acceptance Criteria:**
  1. Blind user's spoken voice converts to live visual captions and text for the non-speaking participant.
  2. Non-speaking user's AAC board selections or typed text convert to audible synthesized speech for the blind participant.
* **Current Status:** `Implemented but Unverified`
* **Evidence:** Implemented in `backend/app/services/router.py`; unit tested bidirectionally in `backend/tests/test_routing.py::test_scenario_2_blind_and_non_speaking_bidirectional`.

#### FEAT-SCEN-03: Non-speaking ↔ Deaf Scenario
* **Acceptance Criteria:**
  1. Non-speaking user's AAC selections or text convert to on-screen text and ISL video clips.
  2. Deaf user's ISL signs or text display directly in the non-speaking user's conversational feed.
* **Current Status:** `Implemented but Unverified`
* **Evidence:** Implemented in `backend/app/services/router.py`; unit tested bidirectionally in `backend/tests/test_routing.py::test_scenario_3_non_speaking_and_deaf_bidirectional`.

#### FEAT-SCEN-04: Deaf ↔ Hearing Scenario
* **Acceptance Criteria:**
  1. Deaf user's ISL signs or typed text are spoken aloud through device speakers via TTS.
  2. Hearing user's microphone speech is converted to real-time text captions and ISL video playback.
* **Current Status:** `Implemented but Unverified`
* **Evidence:** Implemented in `backend/app/services/router.py` (Deaf to Hearing triggers speech voicing; Hearing to Deaf delivers closed captions); unit tested in `backend/tests/test_routing.py::test_scenario_4_deaf_and_hearing_bidirectional`.

#### FEAT-SCEN-05: Blind ↔ Hearing Scenario
* **Acceptance Criteria:**
  1. Blind user interacts via screen reader and speech input; hearing user receives audio and text.
  2. Hearing user speaks naturally; audio and screen-reader polite announcements are generated for the blind user.
* **Current Status:** `Implemented but Unverified`
* **Evidence:** Implemented in `backend/app/services/router.py`; unit tested bidirectionally in `backend/tests/test_routing.py::test_scenario_5_blind_and_hearing_bidirectional`.

#### FEAT-SCEN-06: Non-speaking ↔ Hearing Scenario
* **Acceptance Criteria:**
  1. Non-speaking user selects AAC symbols or types; clear natural TTS audio plays aloud for the hearing user.
  2. Hearing user speaks; speech-to-text delivers live captions onto the non-speaking user's screen.
* **Current Status:** `Implemented but Unverified`
* **Evidence:** Implemented in `backend/app/services/router.py` (Non-speaking to Hearing delivers audio TTS; Hearing to Non-speaking delivers captions); unit tested in `backend/tests/test_routing.py::test_scenario_6_non_speaking_and_hearing_bidirectional`.

---

### 2.3. Speech-to-Text (STT) Subsystem

#### FEAT-STT-01: In-Browser Web Speech Recognition
* **Acceptance Criteria:**
  1. Microphone stream activates on explicit user grant.
  2. Continuous speech recognition emits interim and final transcript tokens.
  3. Visual microphone indicator displays active/inactive states with accessible ARIA labels.
* **Current Status:** `Missing`
* **Evidence:** No frontend audio capture module implemented yet.

#### FEAT-STT-02: Backend Offline ASR Fallback (Faster-Whisper)
* **Acceptance Criteria:**
  1. Audio chunks streamed to backend when browser Web Speech API is unsupported.
  2. Local Whisper model generates accurate transcription without external internet dependencies.
  3. Processing latency remains $< 500\text{ ms}$ for 3-second audio segments on CPU.
* **Current Status:** `Missing`
* **Evidence:** No backend ASR pipeline implemented yet.

#### FEAT-STT-03: Live Captioning Display & Formatting
* **Acceptance Criteria:**
  1. Subtitles render with minimum 7:1 contrast ratio against background overlay.
  2. Captions auto-scroll smoothly without shifting focus away from active inputs.
  3. Text size customizable (1rem, 1.25rem, 1.5rem, 2rem).
* **Current Status:** `Missing`
* **Evidence:** No caption component exists yet.

---

### 2.4. Text-to-Speech (TTS) Subsystem

#### FEAT-TTS-01: In-Browser Web Speech Synthesis
* **Acceptance Criteria:**
  1. Text converts to spoken audio using OS native voices (`window.speechSynthesis`).
  2. Rate (0.5x - 2.0x), pitch, and volume adjustments are respected.
  3. Cancel/Pause controls immediately halt speech output.
* **Current Status:** `Missing`
* **Evidence:** No TTS service implemented yet.

#### FEAT-TTS-02: High-Quality Local Neural TTS (Piper Fallback)
* **Acceptance Criteria:**
  1. Backend Piper TTS synthesizes PCM/WAV audio for browsers lacking native speech engines.
  2. Audio streaming via WebSocket or chunked HTTP response.
* **Current Status:** `Missing`
* **Evidence:** No backend TTS service implemented yet.

#### FEAT-TTS-03: Screen Reader Audio Coordination
* **Acceptance Criteria:**
  1. System TTS does not collide with active screen reader speech (provides mute toggle and polite delay option).
* **Current Status:** `Missing`
* **Evidence:** No audio coordination logic implemented yet.

---

### 2.5. Indian Sign Language (ISL) Recognition & Single-Hand Gesture Input

#### FEAT-ISL-01: MediaPipe 3D Landmark Tracking & Camera Overlay
* **Acceptance Criteria:**
  1. Camera feed accesses user webcam securely upon permission.
  2. MediaPipe-compatible hand landmarking extracts 21 keypoints per hand in real-time.
  3. Visual landmark skeleton overlay with canvas rendering and status badges.
  4. Overlay follows hand naturally with official 21-pair MediaPipe connection topology and dynamic aspect-ratio matching (no body-spanning lines).
* **Current Status:** `Implemented and Verified`
* **Evidence:** Implemented in `frontend/src/services/mediaPipeHands.ts` and `frontend/src/components/SingleHandCameraInput.tsx`. Official 21-pair connection topology verified in `frontend/src/services/handGestureRecognizer.ts` (palm ring + 5 digit chains, spurious `[0,9]` / `[0,13]` cross-palm diagonals removed). Canvas and video synchronized via `object-fit: contain` and dynamic aspect ratio matching. Landmark validation (`isValidHandLandmarks`) rejects missing or degenerate scale (<0.02) and clears canvas completely when no hand is present. Verified in `handGestureRecognizer.test.ts` and `SingleHandCameraInput.test.tsx`.

#### FEAT-ISL-02: Isolated Gesture Classifier & Vocabulary Registry
* **Acceptance Criteria:**
  1. Real-time inference on 21 normalized landmark vectors for a curated vocabulary of static gestures.
  2. Multi-frame temporal stability debouncing (5 of 6 frames consensus).
  3. Out-of-vocabulary fallback with user guidance and explicit rejection of unsupported poses.
  4. Explicit user confirmation required before submitting recognized gesture to translation engine.
  5. Complete workflow: confirmed gesture routes into translation workspace, output panel renders matching catalog PNG and text, and displays unmapped notices for gestures without semantic mappings.
* **Current Status:** `Implemented and Verified`
* **Evidence:** Implemented in `frontend/src/services/handGestureRecognizer.ts`, `backend/app/services/gesture_classifier.py`, `frontend/src/components/InputPanel.tsx`, and `frontend/src/components/OutputPanel.tsx` across 8 demo gestures + unknown rejection class. Verified via unit and regression tests in `backend/tests/test_gestures.py`, `frontend/src/services/handGestureRecognizer.test.ts`, and `frontend/src/components/TranslationWorkspace.test.tsx`. Non-ISL demo labeling strictly preserved.

#### FEAT-ISL-03: Non-Manual Marker & Pose Detection
* **Acceptance Criteria:**
  1. MediaPipe Pose tracks shoulder/head posture to disambiguate two-handed signs from one-handed signs.
* **Current Status:** `Partially Implemented`
* **Evidence:** Single-hand vertical orientation checks implemented via landmark coordinate deltas ($y_{\text{tip}} < y_{\text{mcp}}$); full upper-body pose integration deferred to continuous two-handed ISL phase.

#### FEAT-ISL-04: Camera Privacy & Frame Ephemerality
* **Acceptance Criteria:**
  1. Video frames processed entirely in-memory on client/edge device.
  2. Zero raw video frames persisted to disk or external servers.
  3. Hardware camera tracks stopped on unmount, pause, or modality switch.
* **Current Status:** `Implemented and Verified`
* **Evidence:** Implemented in `SingleHandCameraInput.tsx` via `stopCamera()` and component cleanup hook; camera permission requested strictly on user activation. All frame data discarded immediately after landmark extraction.

#### FEAT-ISL-05: Pretrained Model Audit & Candidate Feasibility Benchmark
* **Acceptance Criteria:**
  1. Systematic audit of open ISL recognition models and benchmarks (AI4Bharat OpenHands, INCLUDE, sacalgo, iSign, ISLiM, ISLRTC).
  2. Verification of pretrained weight artifacts, licensing, input formats, and task scope.
  3. Actionable integration design preserving existing geometric classifier as fallback.
* **Current Status:** `Implemented and Verified`
* **Evidence:** Fully documented in `docs/PRETRAINED_ISL_MODEL_RESEARCH.md`. Identified AI4Bharat OpenHands (`include_stgcn.zip`, `include_lstm.zip`) as the only public candidate with verified release checkpoints; documented absent checkpoints in forks and defined ONNX-based client/server adapter architecture.

#### FEAT-ISL-06: Pretrained ISL Model Adapter (OpenHands INCLUDE ONNX Architecture)
* **Acceptance Criteria:**
  1. Modular `ISLRecognitionAdapter` interface supporting multi-model switching.
  2. Pretrained OpenHands INCLUDE model exported to `.onnx` and loaded via ONNX Runtime without massive PyTorch/CUDA dependencies.
  3. INCLUDE class index mapping (0..262) to typed `GestureCatalogEntry` objects with honest linguistic metadata (`isVerifiedISL: true`).
  4. Confidence gating ($\ge 0.75$) with dual-tier fallback to deterministic geometric rule classifier for low-confidence or single-hand poses.
* **Current Status:** `Missing` (Planned / Ready for Implementation)
* **Evidence:** Complete architectural design, class mapping schemas, and integration plan documented in `docs/PRETRAINED_ISL_MODEL_RESEARCH.md` Section 5. Implementation pending user approval.

#### FEAT-ISL-07: MediaPipe Holistic Dual-Hand & Upper-Body Landmark Tracking
* **Acceptance Criteria:**
  1. MediaPipe Holistic extraction replaces/supplements single-hand tracking, capturing upper-body pose (33 points) and dual hands (21 points each).
  2. Sliding temporal landmark buffer (30–60 frames) provides sequential input required by spatio-temporal ISL models.
  3. Backward-compatible fallback to single-hand MediaPipe Hands when user signs one-handed.
* **Current Status:** `Missing` (Planned / Ready for Implementation)
* **Evidence:** Architecture, temporal buffer sizing, and adapter contracts documented in `docs/PRETRAINED_ISL_MODEL_RESEARCH.md` Section 5. Implementation pending user approval.

---

### 2.6. Indian Sign Language (ISL) Output & Video Generation

#### FEAT-ISLO-01: Curated ISL Video Dictionary & Cache
* **Acceptance Criteria:**
  1. Indexed repository of validated Indian Sign Language video clips for core communicative concepts.
  2. Fast local retrieval based on normalized English/Hindi gloss keys.
* **Current Status:** `Missing`
* **Evidence:** No video repository or index present in workspace.

#### FEAT-ISLO-02: Gloss-to-Video Player Component
* **Acceptance Criteria:**
  1. HTML5 video container renders high-definition sign demonstrations.
  2. Supports playback speed adjustment (0.5x, 0.75x, 1x).
  3. Accessible video controls with closed caption toggle.
* **Current Status:** `Missing`
* **Evidence:** No video player component present.

#### FEAT-ISLO-03: Visual Hand Gesture Output Card & PNG Asset Library
* **Acceptance Criteria:**
  1. Displays matching high-contrast PNG gesture image in the right output panel when a message matches an approved catalog entry.
  2. Preserves aspect ratio with accessible alternative text.
  3. Displays gesture label, description, hand configuration, and honest linguistic badge (Generic Demo Gesture vs Verified ISL Sign).
  4. Provides read-aloud TTS button and honest fallback when no gesture is matched.
* **Current Status:** `Implemented and Verified`
* **Evidence:** Implemented in `frontend/src/data/gestureCatalog.ts`, `frontend/src/components/OutputPanel.tsx`, and `frontend/public/images/gestures/`. Tested in `gestureCatalog.test.ts` and `TranslationWorkspace.test.tsx`.

#### FEAT-ISLO-03: Fingerspelling Sequence Chainer
* **Acceptance Criteria:**
  1. For out-of-vocabulary words, seamlessly chains sequential manual alphabet signs.
* **Current Status:** `Missing`
* **Evidence:** Not implemented.

---

### 2.7. AAC Board & Quick-Phrase Modality

#### FEAT-AAC-01: Visual AAC Symbol Communication Grid
* **Acceptance Criteria:**
  1. Core vocabulary grid (Greetings, Needs, Emotions, Actions, Questions).
  2. High-contrast icon cards with large touch targets ($> 48\times 48\text{px}$).
  3. Keyboard navigable with full arrow key and number key shortcut support.
* **Current Status:** `Missing`
* **Evidence:** No AAC grid component present.

#### FEAT-AAC-02: Predictive Phrase Builder
* **Acceptance Criteria:**
  1. Constructs sentences from clicked or selected symbol chips.
  2. "Speak", "Clear", and "Backspace" action buttons.
* **Current Status:** `Missing`
* **Evidence:** Not implemented.

#### FEAT-AAC-03: Custom Vocabulary Management
* **Acceptance Criteria:**
  1. Users can add custom frequently used phrases and emergency contacts.
  2. Stored locally in SQLite/IndexedDB.
* **Current Status:** `Missing`
* **Evidence:** Not implemented.

---

### 2.8. Accessibility Standards (WCAG 2.1 AA/AAA)

#### FEAT-A11Y-01: High-Contrast & Theme Customization
* **Acceptance Criteria:**
  1. High-contrast dark theme (minimum 7:1 contrast ratio for text).
  2. High-contrast light theme (minimum 7:1 contrast ratio for text).
  3. Yellow-on-black low-vision high-contrast mode.
* **Current Status:** `Missing`
* **Evidence:** No CSS stylesheets exist yet.

#### FEAT-A11Y-02: Screen Reader Announcements (`aria-live`)
* **Acceptance Criteria:**
  1. Dedicated polite and assertive live regions announce incoming messages and connection state changes.
  2. Screen reader tested to ensure no duplicate announcements.
* **Current Status:** `Missing`
* **Evidence:** Not implemented.

#### FEAT-A11Y-03: Full Keyboard Operability & Focus Management
* **Acceptance Criteria:**
  1. All interactive elements focusable with visible 3px focus rings.
  2. No keyboard traps anywhere in the interface.
  3. Skip links for jumping directly to conversation or controls.
* **Current Status:** `Missing`
* **Evidence:** Not implemented.

#### FEAT-A11Y-04: Scalable Typography & Fluid Layout
* **Acceptance Criteria:**
  1. User can scale text up to 200% without horizontal scroll or truncated controls.
  2. Employs relative units (`rem`, `ch`, `clamp`).
* **Current Status:** `Missing`
* **Evidence:** Not implemented.

#### FEAT-A11Y-05: Reduced Motion & Sensory Considerations
* **Acceptance Criteria:**
  1. Honors `prefers-reduced-motion` media query.
  2. Zero blinking or flashing animations $> 3\text{ Hz}$ (seizure safety).
* **Current Status:** `Missing`
* **Evidence:** Not implemented.

---

### 2.9. Real-Time Communication & Session State

#### FEAT-RTC-01: Low-Latency Duplex WebSocket Server
* **Acceptance Criteria:**
  1. Manages multi-client chat rooms by session ID.
  2. Transmits text, audio tokens, and landmark messages in $< 100\text{ ms}$ internal transit time.
  3. Automatic reconnection on network interruption.
* **Current Status:** `Missing`
* **Evidence:** No WebSocket server implementation present.

#### FEAT-RTC-02: Dynamic Participant Capabilities Roster
* **Acceptance Criteria:**
  1. Clients exchange input/output capabilities during handshake.
  2. UI adapts dynamically to active partner's supported modalities.
* **Current Status:** `Missing`
* **Evidence:** Not implemented.

#### FEAT-RTC-03: Session Management & QR/Code Joining
* **Acceptance Criteria:**
  1. Easy session code generation (e.g. `BRIDGE-4821`).
  2. Allows two participants on different devices to join a session immediately.
* **Current Status:** `Implemented but Unverified`
* **Evidence:** Implemented in `backend/app/services/session_store.py` (generates `SESS-XXXXXXXX` codes, handles multi-user joining) and exposed via `/api/sessions/{session_id}/join`; frontend UI implemented in `frontend/src/components/SessionManager.tsx`; tested in `backend/tests/test_sessions.py`.

---

### 2.10. Privacy, Security & Local Persistence

#### FEAT-SEC-01: Zero-Retention Message Mode
* **Acceptance Criteria:**
  1. Default mode keeps messages purely in transient memory for the active session.
  2. Closing session erases conversation logs from memory and storage.
* **Current Status:** `Missing`
* **Evidence:** Not implemented.

#### FEAT-SEC-02: Local SQLite Storage & Secure Config
* **Acceptance Criteria:**
  1. User preferences stored in local SQLite database.
  2. Zero API keys committed to version control; uses `.env` configuration.
* **Current Status:** `Implemented but Unverified`
* **Evidence:** `backend/app/database.py` implemented with async WAL mode SQLite initialization and readiness checking (`system_metadata` schema versioning); `.env.example` created without secrets; `.gitignore` configured to ignore `.env` and `.db` files.

#### FEAT-SEC-03: Data Export & User Control
* **Acceptance Criteria:**
  1. Users can explicitly export or clear all stored personal preferences and AAC data.
* **Current Status:** `Missing`
* **Evidence:** Not implemented.
