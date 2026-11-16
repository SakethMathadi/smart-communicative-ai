# AccessBridge AI — Engineering Implementation Plan

**Version:** 1.0.0  
**Phase:** Engineering Roadmap & Prioritized Execution Plan  
**Target Completion:** Phased Modular Delivery  

---

## 1. Roadmap Overview & Phasing Strategy

To deliver an accessible, reliable, and testable system without accumulating technical debt, AccessBridge AI is planned across seven distinct, incremental engineering phases.

```
[ Phase 1: Foundation & Scaffold ]
             |
             v
[ Phase 2: Accessible Design System & Modality Router ]
             |
             v
[ Phase 3: Speech & Audio Subsystems (STT & TTS) ]
             |
             v
[ Phase 4: Non-Speaking AAC & Phrase Subsystem ]
             |
             v
[ Phase 5: Indian Sign Language (ISL) Vision & Video Subsystems ]
             |
             v
[ Phase 6: Bidirectional 6-Scenario Integration ]
             |
             v
[ Phase 7: Automated Testing, A11y Audits & Hardening ]
```

---

## 2. Detailed Phase Specifications

### Phase 1: Foundation & Scaffold
* **Objective:** Establish the clean, robust monorepo structure with FastAPI backend, Vite React TypeScript frontend, and SQLite database.
* **Deliverables:**
  1. `backend/`: FastAPI application with CORS, async configuration, Pydantic v2 schemas, and health check endpoint (`/api/health`).
  2. `backend/database/`: SQLite engine with SQLAlchemy 2.0 / `aiosqlite` initialization and migration readiness.
  3. `backend/ws/`: WebSocket connection manager supporting room-based session routing.
  4. `frontend/`: Vite + React + TypeScript scaffold configured with strict type-checking and accessibility linter rules.
  5. Scripts: Root-level development runner script to start backend and frontend concurrently.
* **Acceptance Criteria:**
  - `GET /api/health` returns `200 OK`.
  - Frontend launches with 0 console errors and clean DOM structure.
  - Client can connect to `/ws/session/test` and exchange echo packets.

---

### Phase 2: Accessible Design System & Modality Router
* **Objective:** Build the core user experience foundation with WCAG 2.1 AAA compliance and the decoupled Modality Matrix router.
* **Deliverables:**
  1. `frontend/src/styles/`: Accessible design tokens (contrast ratios $\ge 7:1$, fluid typography using `rem`, 3px high-visibility focus indicators, zero reliance on color alone).
  2. Themes: Standard Dark, Standard Light, High-Contrast Black & Yellow (low vision).
  3. `UserPreferenceContext`: Persistent state for user role (Deaf, Blind, Non-speaking, Hearing, Custom) and preferred I/O modalities.
  4. `ModalityRouter`: Core logic engine that converts incoming `SemanticToken` structures into recipient-tailored views.
  5. Screen Reader Live Region Manager (`AriaLiveAnnouncer`) managing polite and assertive notification channels.
* **Acceptance Criteria:**
  - Zero accessibility violations on automated `axe-core` scan of the layout shell.
  - 100% keyboard navigable with logical tab indices and no focus trapping.
  - Modality router successfully tests routing from arbitrary input type to all four output formats.

---

### Phase 3: Speech & Audio Subsystems (STT & TTS)
* **Objective:** Implement real-time speech-to-text and text-to-speech pipelines with client-side zero-latency processing and reliable offline fallbacks.
* **Deliverables:**
  1. `SpeechRecognitionService`: Web Speech API implementation with live interim transcription, continuous listening, and microphone toggle.
  2. `LiveCaptionDisplay`: Accessible, auto-scrolling live caption container with customizable font sizes (1x to 2.5x) and high-contrast text backing.
  3. `TextToSpeechService`: Web Speech Synthesis controller with speed, pitch, and voice controls, plus mute and replay buttons.
  4. Backend STT/TTS fallback endpoints for environments without browser speech support (using local Faster-Whisper and Piper TTS).
* **Acceptance Criteria:**
  - Spoken sentences appear on screen as live captions within 250ms of utterance.
  - Text entered into the system is spoken aloud clearly with configurable playback controls.
  - Audio output can be immediately halted via keyboard shortcut (`Escape` or `Space`).

---

### Phase 4: Non-Speaking AAC & Quick-Phrase Subsystem
* **Objective:** Empower non-speaking users with an intuitive, efficient Augmentative and Alternative Communication (AAC) board.
* **Deliverables:**
  1. `AACGrid`: Visual, high-contrast grid of core communication cards (Greetings, Needs, Feelings, Common Responses, Emergency).
  2. `PhraseBuilder`: Dynamic ribbon displaying selected cards with one-click "Speak Aloud" and "Send" actions.
  3. Keyboard Navigation: Number row shortcuts (1-9) and arrow key navigation for rapid symbol activation without a mouse.
  4. Local AAC Customizer: Interface to add, edit, or reorder custom personal phrases.
* **Acceptance Criteria:**
  - Clicking/activating an AAC symbol appends it to the sentence buffer.
  - Triggering "Speak" immediately dispatches the sentence to the TTS engine and active communication session.
  - Target touch/click size is $\ge 48\times 48\text{px}$ across all device viewports.

---

### Phase 5: Indian Sign Language (ISL) Recognition & Video Subsystems
* **Objective:** Implement real-time ISL recognition via webcam landmarks and curated ISL video playback.
* **Deliverables:**
  1. `CameraLandmarkService`: Client-side MediaPipe Hands and Pose keypoint tracking running at 25+ fps.
  2. `ISLClassifier`: Lightweight neural classifier operating on normalized 3D landmark arrays for a curated vocabulary of high-frequency ISL signs and manual alphabet (A-Z, numbers, basic greetings and needs).
  3. Confidence Threshold Guard: Only signs with $\ge 82\%$ model confidence emit tokens; ambiguous gestures display visual suggestions or fallback to typing.
  4. `ISLVideoPlayer`: Video dictionary component that renders high-definition sign demonstrations for incoming messages.
  5. Privacy Guard: In-memory frame processing with zero disk writes of camera streams.
* **Acceptance Criteria:**
  - Performing a supported ISL sign in front of the camera produces the correct semantic token and text caption.
  - Incoming text messages trigger matching ISL dictionary video playback when the receiver's preference is set to ISL.
  - Video player provides speed controls (0.5x, 0.75x, 1x) and replay functionality.

---

### Phase 6: Bidirectional 6-Scenario Integration & End-to-End Verification
* **Objective:** Connect both communication endpoints and systematically verify all six bidirectional interaction scenarios.
* **Deliverables:**
  1. `SessionRoom`: Dual-pane interface enabling two participants (locally or over network) to communicate in real time.
  2. Scenario 1: Deaf ↔ Blind verified (Sign/Text → TTS; Speech → Captions/ISL).
  3. Scenario 2: Blind ↔ Non-speaking verified (Speech → Captions/Text; AAC → TTS).
  4. Scenario 3: Non-speaking ↔ Deaf verified (AAC → Captions/ISL; Sign/Text → AAC Screen).
  5. Scenario 4: Deaf ↔ Hearing verified (Sign/Text → Audio; Speech → Captions/ISL).
  6. Scenario 5: Blind ↔ Hearing verified (Speech/Screen Reader ↔ Speech/Audio).
  7. Scenario 6: Non-speaking ↔ Hearing verified (AAC → Audio; Speech → Captions).
* **Acceptance Criteria:**
  - Complete end-to-end conversation flows executed in both directions for each of the six scenarios without errors or data loss.

---

### Phase 7: Automated Testing, A11y Audits & Hardening
* **Objective:** Comprehensive automated testing, accessibility certification, and documentation finalization.
* **Deliverables:**
  1. Backend Pytest suite: Unit tests for routers, models, WebSocket handlers, and landmark sanitizers.
  2. Frontend Vitest suite: Component unit tests for AAC grid, caption box, video player, and modality router.
  3. Automated A11y Test: Playwright + `axe-core` suite verifying zero WCAG 2.1 AA/AAA violations.
  4. Manual Screen Reader Validation: Protocol runs on NVDA (Windows) and VoiceOver.
  5. Final documentation update reflecting verified feature status in `docs/FEATURE_MATRIX.md`.

---

## 3. Dependency and Technical Risk Analysis

| Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **ISL Recognition Overpromising** | High | Explicitly scope initial vision model to isolated high-frequency ISL words and manual alphabet fingerspelling; maintain robust text/AAC fallback. |
| **Browser Speech API Inconsistencies** | Medium | Implement local backend fallback (Faster-Whisper for STT, Piper for TTS) when Web Speech API is absent or restricted. |
| **Webcam Latency / Frame Drops** | Medium | Perform landmark extraction on-device via WebAssembly/MediaPipe; transmit only compact 3D landmark coordinate arrays, not heavy video streams. |
| **Screen Reader / TTS Audio Collisions** | Medium | Separate TTS output channel from screen reader `aria-live` announcements; provide prominent audio mute toggle. |
| **Local Environment Execution Limitations** | Low | Design build scripts with standard Node.js and Python commands compatible with Windows environment. |

---

## 4. Immediate Next Steps

1. Complete the accompanying audit documents (`docs/MODEL_CARDS.md`, `docs/DATA_AND_LICENSE_AUDIT.md`, `docs/PRIVACY.md`, `docs/ACCESSIBILITY_TESTING.md`).
2. Initialize Phase 1 scaffold:
   * Setup backend Python project directory (`backend/`) with `requirements.txt` and FastAPI application.
   * Setup frontend React TypeScript project directory (`frontend/`) with Vite and package dependencies.
3. Verify local build and test execution.
