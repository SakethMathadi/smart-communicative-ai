# Smart Communicative AI (AccessBridge AI)

An accessible, AI-assisted multimodal communication platform designed to empower barrier-free, dignified, and bidirectional communication across **Deaf**, **blind**, **non-speaking**, and **hearing** individuals.

---

## 1. Problem Addressed

Traditional communication tools assume shared sensory and speech modalities (e.g., text for literate sighted users, spoken voice for hearing speakers). When individuals with complementary communication profiles interact—such as a Deaf signer and a blind individual, or a non-speaking individual and a hearing partner—communication typically breaks down or requires human interpreters.

**Smart Communicative AI** addresses this challenge through a **Decoupled Modality Matrix**:
Rather than implementing dozens of brittle point-to-point translation links, all sender inputs are normalized into a **Semantic Intermediate Representation (SIR)**, which is dynamically rendered into the recipient's preferred modality:
* **Deaf ↔ Blind** (Sign/Text ↔ Spoken Audio & Screen Reader)
* **Blind ↔ Non-speaking** (Voice ↔ Visual Text & AAC)
* **Non-speaking ↔ Deaf** (AAC/Text ↔ Live Captions & Visual Signs)
* **Deaf ↔ Hearing** (Sign/Text ↔ Spoken Audio)
* **Blind ↔ Hearing** (Voice/Audio ↔ Spoken Audio & Screen Reader)
* **Non-speaking ↔ Hearing** (AAC/Text ↔ Spoken Audio)

---

## 2. Verified Working Features

- [x] **Immediate Single-Session Workspace:** Landing interface with instant translation without setup hurdles (`INPUT ON THE LEFT → TRANSLATION ENGINE (CENTER) → OUTPUT ON THE RIGHT`).
- [x] **The Six Communication Scenarios:** 1-click presets for all 6 core pairings (12 bidirectional combinations) that configure sender and recipient modalities automatically.
- [x] **Single-Hand Camera Gesture Recognition:** Real camera-based hand landmark detection and geometric gesture classifier powered by Google MediaPipe Hands with live mirrored video, official 21-pair MediaPipe skeleton overlay, multi-frame stability debouncing (5/6 consensus), and explicit user confirmation.
- [x] **Linguistic Honesty & Ethics:** 8 supported static hand poses (Open Palm, Closed Fist, Pointing Up, Victory V, Thumbs Up, Three Fingers, Pinky Raised, Horns) are explicitly categorized as Generic Demo Gestures, preserving the integrity of Indian Sign Language (ISL) natural language until certified models are integrated.
- [x] **Visual Gesture PNG Output:** High-contrast gesture illustrations in `frontend/public/images/gestures/` dynamically display in the right output panel when a matching gesture is translated.
- [x] **Curated ISL Video Dictionary Lookup:** Curated high-frequency concept directory (12 verified entries including Hello, Thank You, Help, Yes, No, Water, Doctor, Please, Pain, Food, Good Morning, Stop) with graceful text fallbacks for unmapped phrases.
- [x] **Web Speech Audio Dictation (STT):** Microphone speech dictation with visual status indicators and error resilience using the browser Web Speech API.
- [x] **Speech Synthesis Read-Aloud (TTS):** Browser text-to-speech audio rendering with dedicated speak, stop, and status indicators.
- [x] **Accessible UI Controls:** Visual text scaling (`Aa`, `Aa+`, `Aa++`), high-contrast closed caption ribbon, screen-reader live announcement channels (`aria-live`), and skip links.
- [x] **Dual Persistence / Standalone Resilience:** Automatically syncs with FastAPI SQLite backend when available; seamlessly falls back to high-speed Standalone Local Mode when backend is offline.
- [x] **Multi-Device Rooms:** Secondary connection manager (`SessionManager`) supporting room codes and remote participant joining over REST.

---

## 3. Technology Stack

* **Backend:** Python 3.10+, FastAPI, Uvicorn, Pydantic v2, Pydantic Settings, aiosqlite, Pytest, HTTPX.
* **Frontend:** React 18, TypeScript, Vite, Vitest, Testing Library, JSDOM.
* **Computer Vision / Multimodal:** Google MediaPipe Hands (client-side WASM/CDN), custom scale-invariant geometric landmark classifier, Web Speech API (`SpeechRecognition`, `SpeechSynthesis`).
* **Database:** Embedded asynchronous SQLite (`accessbridge.db`) with Write-Ahead Logging (WAL) and foreign key constraints.

---

## 4. Architecture Overview

```
+-----------------------------------------------------------------------------------+
|                         SMART COMMUNICATIVE AI ARCHITECTURE                       |
+-----------------------------------------------------------------------------------+
| SENDER INPUT (Left Panel)                                                         |
| - Typed Text (2000 char limit, Ctrl+Enter shortcut)                              |
| - Web Speech Audio Dictation (Microphone API)                                     |
| - Single-Hand Camera Sign Recognition (MediaPipe 21 Landmarks, 8 Demo Gestures)   |
| - Quick Phrases & AAC Chips                                                       |
|                                         |                                         |
|                                         v                                         |
| TRANSLATION ENGINE & BROKER (Center)                                              |
| - Semantic Intermediate Representation (SIR)                                      |
| - Central Message Router (backend/app/services/router.py)                         |
| - Standalone Client Router (frontend/src/services/translationEngine.ts)           |
| - Curated ISL Concept Catalog (backend/app/services/catalog.py)                   |
| - Transparent Status: Ready / Processing / Routed / Fallback / Error              |
|                                         |                                         |
|                                         v                                         |
| RECIPIENT OUTPUT (Right Panel)                                                    |
| - Large Accessible Screen Text (Aa / Aa+ / Aa++ text scaling)                     |
| - High-Contrast Closed Captions Ribbon (Yellow on Black)                          |
| - Web Speech Synthesis Audio Read-Aloud (with Stop Voice control)                 |
| - Curated ISL Video Demonstrations & Demo Gesture Illustration Cards              |
| - ARIA Live Screen Reader Polite Announcements                                    |
|                                         |                                         |
|                                         v                                         |
| PERSISTENT STORAGE & SYNC                                                         |
| - SQLite Backend (accessbridge.db): Sessions, Participants, Messages, Routings    |
| - Browser LocalStorage: Session ID caching and offline conversation history       |
+-----------------------------------------------------------------------------------+
```

---

## 5. Project Structure

```
Smart_Communicative_Ai/
├── .gitignore               # Excludes caches, venv, node_modules, .env, *.db
├── LICENSE                  # MIT License (Saketh Mathadi)
├── README.md                # Project documentation
├── package.json             # Root workspace npm scripts
├── command_run.txt          # Quick command reference
├── backend/                 # FastAPI asynchronous backend
│   ├── .env.example         # Backend environment variables template
│   ├── main.py              # Entrypoint alias
│   ├── pytest.ini           # Pytest configuration
│   ├── requirements.txt     # Python backend dependencies
│   ├── app/
│   │   ├── config.py        # Pydantic Settings and CORS configuration
│   │   ├── database.py      # SQLite connection, tables, and readiness checks
│   │   ├── main.py          # FastAPI application factory and lifespan handler
│   │   ├── routers/         # Health, Sessions, and Gestures endpoints
│   │   ├── schemas/         # Pydantic data models for profiles, messages, gestures
│   │   └── services/        # Message router, gesture classifier, ISL catalog, session store
│   └── tests/               # Backend unit and integration test suite
├── frontend/                # React 18 + Vite frontend
│   ├── index.html           # HTML entry point with MediaPipe CDN scripts
│   ├── package.json         # Frontend npm manifest
│   ├── tsconfig.json        # TypeScript configuration
│   ├── vite.config.ts       # Vite and Vitest configuration
│   ├── public/images/       # 8 high-contrast demo gesture PNG illustrations
│   └── src/
│       ├── App.tsx          # Main view container and tab navigation
│       ├── config.ts        # Runtime API base URL resolution
│       ├── components/      # Workspace, Input, Output, Camera, History components
│       ├── data/            # Typed gesture catalog registry
│       └── services/        # API client, gesture recognizer, translation engine
├── docs/                    # Architecture, privacy, model research, and validation docs
└── scripts/                 # PowerShell developer runners (dev.ps1, test.ps1)
```

---

## 6. Installation & Prerequisites

### Prerequisites
* **Python 3.10+** (tested on 3.10–3.13)
* **Node.js 18+** (LTS recommended)
* **PowerShell 5.1+ or PowerShell 7+** (Windows) or standard bash/zsh (Linux/macOS)

### 1. Backend Setup
```powershell
cd backend

# Create virtual environment
python -m venv .venv

# Activate virtual environment
# Windows:
.\.venv\Scripts\Activate.ps1
# Linux/macOS:
# source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start backend server
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
Backend API will be accessible at:
* Swagger UI Docs: `http://127.0.0.1:8000/docs`
* Health Check: `http://127.0.0.1:8000/api/health`
* Database Readiness: `http://127.0.0.1:8000/api/ready`

### 2. Frontend Setup
In a separate terminal:
```powershell
cd frontend

# Install dependencies
npm install

# Start Vite dev server
npm run dev
```
Frontend web UI will be accessible at `http://127.0.0.1:5173/`.

### 3. One-Command Development Runner (Windows)
From the project root:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\dev.ps1
```

---

## 7. Testing Instructions

### Backend Unit Tests
```powershell
cd backend
python -m pytest -v
```

### Frontend Tests
```powershell
cd frontend
npm run test
```

---

## 8. Current Limitations

1. **Demonstration Gesture Lexicon:** The camera recognition engine evaluates 8 static demonstration hand poses. Continuous natural sentence signing in Indian Sign Language (ISL) is an active area of research and is not yet supported.
2. **Curated Video Catalog Size:** The sign demonstration dictionary currently indexes 12 high-frequency concept entries; phrases outside the catalog fall back to clear text and closed captions.
3. **Browser Speech API Variability:** Web Speech API behavior depends on browser implementation (Google Chrome and Microsoft Edge provide full STT and TTS support).

---

## 9. Development Status

* **Status:** Under active development but currently working.
* **Core Functionality:** Single-session translation workspace, 6 communication scenario presets, 8-gesture camera recognition, live captioning, and speech synthesis are fully functional.

---

## 10. Future Roadmap

1. **Pretrained ISL Model Integration:** Deploy the AI4Bharat OpenHands INCLUDE spatio-temporal sign model via ONNX Runtime as designed in `docs/PRETRAINED_ISL_MODEL_RESEARCH.md`.
2. **Continuous & Upper-Body Landmark Tracking:** Extend MediaPipe Hands to MediaPipe Holistic (tracking 33 upper-body pose points and two hands) for continuous two-handed signing.
3. **Offline Neural STT/TTS:** Integrate local `faster-whisper` and `piper-tts` engines for environments without internet access.
4. **Duplex WebSockets:** Transition multi-device room sessions to low-latency real-time WebSockets.

---

## 11. Author & License

* **Author:** Saketh Mathadi
* **License:** MIT License — see [LICENSE](./LICENSE) for details.
