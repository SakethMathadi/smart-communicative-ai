# AccessBridge AI — Single-Session Translation Workspace

**Document Version:** 1.0.0  
**Date:** 2026-10-26  
**Engineering Phase:** Phase 3 — Single-Session Translation Workspace & Modality Engine  
**Project Path:** `D:\Mathadi_Saketh\Projects\Smart_Communicative_Ai`  

---

## 1. Executive Summary & Design Transformation

AccessBridge AI was originally structured around an explicit room setup barrier (Communication Session Setup) that required users to enter their name, choose session parameters, and click "Start Communication Session" or enter a session code before being able to communicate. When the backend service was offline or undergoing startup, this screen surfaced an unhelpful `Failed to fetch` error that blocked user interaction entirely.

### The New User Experience

AccessBridge AI now functions directly as a **communication translator**:
```
+---------------------------------------------------------------------------------------------------------+
|                                    ACCESSBRIDGE AI TRANSLATOR                                           |
+---------------------------------------------------------------------------------------------------------+
|  [Left Input Panel]            ----->   [Central Translation Engine]   ----->  [Right Output Panel]     |
|  - Sender Profile                       - Normalization                        - Recipient Profile      |
|  - Modality: Text / Speech / Sign       - Modality Router                      - Text Scaling: Aa..Aa++ |
|  - Quick Phrases & Chips                - ISL Catalog Lookup                   - Read-Aloud (TTS)       |
|  - Input Validation & Shortcuts         - Real Status Display                  - Live Closed Captions   |
|  - Permission Status & Fallback         - No Fake Animations                   - Curated ISL Video Card |
|                                                                                - Copy / Clear Output    |
+---------------------------------------------------------------------------------------------------------+
|  CONVERSATION HISTORY: Inspect Past Routes | Copy Outputs | Confirmed Database Clear                    |
+---------------------------------------------------------------------------------------------------------+
```

The setup-first experience has been replaced:
1. When opening the application, users **immediately** see the Input and Output panels.
2. A persistent local workspace session is initialized automatically (`accessbridge_workspace_session_id`) and cached in `localStorage` without generating duplicate records on every render.
3. If the FastAPI backend is running, messages synchronize and persist to the SQLite database (`accessbridge.db`).
4. If the backend is unreachable or offline, the interface displays an informative `Standalone Mode (Local Memory)` banner with a `Retry Backend` action, while **never blocking translations**. Translation routing operates seamlessly in browser memory.
5. The existing multi-user room connection manager (`SessionManager`) remains fully preserved and accessible under a secondary tab (`Multi-Device Rooms`) for users who explicitly need to join remote rooms via code.

---

## 2. Interface Architecture & Component Breakdown

### 2.1. Left Panel — Input (`InputPanel.tsx`)
The sender's control center:
* **Sender Profile Selector:** Independent dropdown for `Deaf`, `Blind`, `Non-speaking`, `Hearing`, or `Custom`.
* **Input Modality Selector:**
  * **⌨️ Typed Text:** Active and functional. Includes auto-grow textarea, character counter (0 to 2000), and `Ctrl+Enter` shortcut.
  * **🎙️ Speech Audio:** Integrates browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`). Requests permission only upon explicit click. Shows real status pills (`Microphone Ready`, `Listening for voice...`, or error/unsupported notices).
  * **📹 Camera Sign:** Real AI transparency. An isolated neural model weights file is not yet deployed for wild continuous ISL video recognition; hence, this modality is visibly marked as `⚠️ Model Not Configured (Camera ISL Inference Unavailable)` and directs the user to Typed Text or AAC chips as the active fallback.
* **Quick Phrase Chips:** High-frequency communication concepts (`+ Hello`, `+ Thank you`, `+ Please help`, `+ Yes`, `+ No`, `+ Water`, `+ Doctor`, `+ Food`, `+ Pain`, `+ Stop`).
* **Action Buttons:** `Clear Input` and `Translate ➔`.

### 2.2. Center Section — Translation Engine (`TranslationEngineStatus.tsx`)
A transparent, non-fictitious visual bridge showing the translation lifecycle:
* **Processing States:**
  1. `⚡ Ready`: Awaiting input.
  2. `⏳ Processing...`: Normalizing text, checking ISL catalog keywords, and evaluating recipient modality preferences.
  3. `✓ Routed`: Successfully converted and tailored to recipient output channels.
  4. `⚠️ Partial Fallback`: Out-of-vocabulary or unconfigured modality fallback (e.g., requested sign clip not in approved catalog).
  5. `✕ Error`: Input validation failure (empty message, > 2000 chars) or processing fault.
* **Integrity Guarantee:** Zero simulated or fake AI progress spinners when no translation computation is taking place.

### 2.3. Right Panel — Output (`OutputPanel.tsx`)
Displays the transformed message tailored to the receiver:
* **Recipient Profile Selector:** Independent dropdown for `Blind`, `Deaf`, `Non-speaking`, `Hearing`, or `Custom`.
* **Format Controls:**
  * **Text Scaling:** Toggle between Standard (`1rem`), Large (`1.25rem`), and Extra Large (`1.5rem`).
  * **Captions Toggle:** Enables high-contrast yellow-on-black closed caption ribbon.
  * **Read-Aloud Toggle:** Enables spoken TTS audio.
  * **ISL Video Toggle:** Requests curated sign video demonstration.
* **Output Card:** Large readable text display formatted to chosen text scale with timestamp and sender attribution.
* **High-Contrast Captions Display:** WCAG 2.1 AAA high-contrast black box with `#FFD700` yellow text.
* **Approved ISL Video Card:** When an approved catalog sign is matched (e.g., `WATER`, `DOCTOR`, `HELLO`), renders the gloss name, sign description, and approved video asset link.
* **Missing Sign Fallback Notice:** If sign media was requested but the phrase is out-of-vocabulary, renders an honest disclaimer: *"No approved sign clip available. Delivering as accessible text and live captions fallback."*
* **Spoken Output (TTS):** Browser `window.speechSynthesis` controls (`🔊 Read Aloud` / `⏹ Stop Voice`). Never autoplays unexpectedly.
* **Action Controls:** `Clear Output` and `📋 Copy Output` (with confirmation feedback).

### 2.4. Conversation History (`ConversationHistory.tsx`)
* Compact chronological log of translated messages.
* **Inspect Pipeline:** Modal view detailing original input, normalized tokens, routed delivery channels, and screen reader announcements.
* **One-Click Copy:** Copy output text directly to clipboard.
* **Confirmed Clear:** Deletes message records from active session database (or browser memory) with an accessible confirmation dialog.

---

## 3. The Six Communication Scenarios (12 Bidirectional Pairings)

AccessBridge AI provides 1-click presets for all 6 core pairings, while allowing sender and recipient options to remain fully customizable independently:

| Preset Name | Sender Role & Input | Recipient Role & Output | Routing Behavior |
| :--- | :--- | :--- | :--- |
| **1a. Deaf → Blind** | Deaf (Typed text / Sign) | Blind (Speech & Large Text) | Text routed to spoken TTS audio and screen reader `aria-live` text |
| **1b. Blind → Deaf** | Blind (Speech audio / Text) | Deaf (Captions & ISL) | Speech converted to text, live captions, and approved ISL video clips |
| **2a. Blind → Non-speaking** | Blind (Speech audio) | Non-speaking (Readable text) | Voice recognized to clear text and closed captions |
| **2b. Non-speaking → Blind** | Non-speaking (Text / AAC chips) | Blind (Spoken TTS audio) | Typed text or AAC chips synthesized to spoken voice for blind partner |
| **3a. Non-speaking → Deaf** | Non-speaking (Text / AAC) | Deaf (Captions & ISL) | Text rendered as high-contrast captions and matched ISL sign videos |
| **3b. Deaf → Non-speaking** | Deaf (Typed text / Sign) | Non-speaking (Readable text) | Delivered as clear on-screen conversational text |
| **4a. Deaf → Hearing** | Deaf (Typed text / Sign) | Hearing (Spoken speech & Text) | Text spoken aloud via device speakers via TTS |
| **4b. Hearing → Deaf** | Hearing (Spoken speech) | Deaf (Live captions & ISL) | Voice converted to real-time closed captions and ISL video clips |
| **5a. Blind → Hearing** | Blind (Speech / Text) | Hearing (Audio voice & Text) | Audio voice dictation delivered as audible voice and text |
| **5b. Hearing → Blind** | Hearing (Spoken speech) | Blind (Spoken audio & Screen reader) | Voice delivered with screen-reader accessible notifications |
| **6a. Non-speaking → Hearing** | Non-speaking (Text / AAC) | Hearing (Spoken audio) | AAC phrases synthesized into audible voice output |
| **6b. Hearing → Non-speaking** | Hearing (Spoken speech) | Non-speaking (Captions & Text) | Natural voice transcribed into on-screen captions |

---

## 4. Diagnosis and Resolution of "Failed to fetch"

### 4.1. Root Cause Analysis
During audit and testing, the frontend displayed `Failed to fetch` under three primary conditions:
1. **Host & Port Discrepancies:** The frontend accessed the backend at `http://127.0.0.1:8000`, while the user opened Vite on `http://localhost:5173`. In modern browsers, `localhost` and `127.0.0.1` are treated as separate origins.
2. **Restrictive CORS Whitelist:** `backend/app/config.py` hardcoded only `http://localhost:5173` and `http://127.0.0.1:5173`. If Vite selected port 5174, 5175, or 3000 due to a port collision, all browser `fetch` requests were immediately rejected by CORS.
3. **Setup-First Crash on Backend Startup:** The original `SessionManager` attempted to hit `/api/sessions` on form submission. If the backend was not yet initialized, `fetch` threw a network exception that was surfaced directly to the user as an unhandled error.
4. **Backend Route Method Mismatch:** In `backend/app/routers/sessions.py` line 181, the endpoint invoked `SessionStore.get_session_messages(session_id, limit)`, but `SessionStore` defined `get_messages(...)`. This would result in an unhandled `AttributeError` on message history fetch.

### 4.2. Implemented Fixes
1. **Dynamic CORS Development Regex:** Updated `backend/app/main.py` and `backend/app/config.py` with `allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"` and expanded allowed origins to ports `5174`, `3000`. This permits local frontend development across ports without exposing unrestricted production wildcards.
2. **Router Alignment & Alias:** Added `get_session_messages = get_messages` in `SessionStore` and implemented a dedicated `clear_messages(session_id)` method mapped to `DELETE /api/sessions/{session_id}/messages`.
3. **Resilient Workspace Lifecycle:** Created `getOrCreateDefaultWorkspaceSession()` in `frontend/src/services/api.ts` that retrieves or creates a single workspace session once, caches the ID in `localStorage`, and prevents duplicate creation via a component initialization ref.
4. **Graceful Standalone Fallback:** If `checkBackendHealth()` fails, the workspace automatically falls back to `Standalone Mode (Local Memory)` and utilizes `routeLocally` so the user can continue translating without a blocking error screen.

---

## 5. Curated Indian Sign Language (ISL) Catalog

Located in `backend/app/services/catalog.py` and mirrored in `frontend/src/services/translationEngine.ts`:

| Catalog ID | Gloss | Keywords & Synonyms | Description |
| :--- | :--- | :--- | :--- |
| `isl_hello` | `HELLO` | hello, hi, hey, greetings, namaste | Open flat right hand moves outward from forehead in a saluting arc |
| `isl_thank_you` | `THANK-YOU` | thank you, thanks, thankyou, dhanyavaad | Fingertips touch chin and move forward and down toward partner |
| `isl_help` | `HELP` | help, please help, assist, emergency | Closed fist with thumb upright lifted on open flat supporting palm |
| `isl_yes` | `YES` | yes, yeah, yep, correct, haan | Closed fist nods up and down at wrist like a head nodding |
| `isl_no` | `NO` | no, nope, nahi, incorrect, disagree | Index and middle fingers snap down against thumb |
| `isl_water` | `WATER` | water, drink water, paani | W-handshape fingers tap gently against chin |
| `isl_doctor` | `DOCTOR` | doctor, hospital, clinic, medic | Fingertips tap inside of non-dominant wrist checking radial pulse |
| `isl_please` | `PLEASE` | please, kripya, request | Flat palm rubs in gentle circular motion over the chest |
| `isl_pain` | `PAIN` | pain, hurt, ache, dard | Two index fingers jab toward each other with tense facial grimace |
| `isl_food` | `FOOD` | food, eat, eating, hungry, meal, khana | Flattened O-hand brings food toward mouth twice |
| `isl_good_morning`| `GOOD-MORNING`| good morning, morning | Sign for GOOD followed by sun rising over horizontal arm |
| `isl_stop` | `STOP` | stop, halt, pause, wait | Open hand comes down sharply edge-first onto open flat palm |

---

## 6. Accessibility & UX Compliance (WCAG 2.1 AA/AAA)

1. **High Contrast Dark Theme:** Uses `#0b0f19` base, `#151d2f` surface, `#38bdf8` accent, with text-to-background contrast ratios exceeding 7:1 for normal text and 4.5:1 for large text.
2. **Mandatory Focus Rings:** Every interactive button, input, select, and textarea has a mandatory 3px solid focus ring (`*:focus-visible`) with 3px offset.
3. **Screen Reader Announcements (`aria-live`):**
   * Polite live region (`aria-live="polite"`) announces state transitions, translation completions, and scenario preset selections without interrupting speech.
   * Dedicated `sr-only` region for screen reader output representations.
4. **Keyboard Accessibility:**
   * Full tab order across presets, inputs, format controls, actions, and history.
   * `Ctrl + Enter` (or `Cmd + Enter`) hotkey triggers translation immediately.
5. **No Sudden Autoplay:** Spoken voice synthesis (`SpeechSynthesisService`) only activates upon explicit click of `🔊 Read Aloud` or toggle of user preferences.
6. **Permission Ephemerality:** Camera and microphone streams are never requested on page load; permissions are only prompted upon explicit button engagement.

---

## 7. Verification Steps & How to Run

### Step 1: Run Backend & Test Suites
```powershell
cd D:\Mathadi_Saketh\Projects\Smart_Communicative_Ai\backend
.\.venv\Scripts\Activate.ps1
pytest -v
```
All 20 backend integration and schema tests will execute, including `test_clear_session_messages` and the six scenario tests in `test_routing.py`.

### Step 2: Run Frontend Unit & Component Tests
```powershell
cd D:\Mathadi_Saketh\Projects\Smart_Communicative_Ai\frontend
npm run test
```
Vitest will execute 24 unit and component test cases across:
- `HealthStatus.test.tsx`
- `SessionManager.test.tsx`
- `translationEngine.test.ts` (all 6 scenarios bidirectional, ISL catalog lookup, out-of-vocabulary fallback)
- `TranslationWorkspace.test.tsx` (rendering, session initialization, local fallback, camera sign notice, ISL match, history)

### Step 3: Run Full Development Environment
From the project root:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\dev.ps1
```
Or start each service independently:
* **Backend:** `cd backend; .\.venv\Scripts\Activate.ps1; uvicorn app.main:app --reload --host 127.0.0.1 --port 8000`
* **Frontend:** `cd frontend; npm run dev`

Open your browser to: **[http://127.0.0.1:5173/](http://127.0.0.1:5173/)**
The application will immediately load into the **Single-Session Translation Workspace**.
