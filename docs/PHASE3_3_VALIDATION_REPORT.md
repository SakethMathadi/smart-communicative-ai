# AccessBridge AI — Phase 3.3 Validation & Governance Report

**Project:** `D:\Mathadi_Saketh\Projects\Smart_Communicative_Ai`  
**Phase:** Phase 3.3 — Hand Landmark Fix + Visual Sign Output + End-to-End Translation  
**Date:** 2026-10-26  
**Status:** Complete & Verified (Automated Test & Contract Verification; Pending Manual Webcam Visual Sign-Off)

---

## 1. Executive Summary

Phase 3.3 resolves the critical hand-landmark overlay distortion where lines spanned across the user's face and upper torso while falsely triggering "STABLE GESTURE: Open Palm". It integrates the official Google MediaPipe Hands ML solution, standardizes hand connection topology to 21 anatomical pairs, aligns dynamic camera aspect ratios with mirrored previews, establishes strict geometric validation safeguards, and connects recognized gestures end-to-end to the single-session translation workspace with visual catalog PNG rendering and honest unmapped notices.

---

## 2. Root Cause Analysis of Landmark Misalignment

| Symptom | Underlying Root Cause | Technical Manifestation |
| :--- | :--- | :--- |
| **Skeleton spanning across body** | Whole-frame skin chrominance threshold fallback | Naive downscaled pixel scanner detected user's face, neck, and upper chest as skin tone. Bounding box `[minX, maxX, minY, maxY]` stretched from forehead to abdomen, synthesizing synthetic landmarks with wrist at stomach and fingertips on forehead. |
| **False "Open Palm" stability on seated users** | Crude aspect ratio heuristic | A seated person's head/torso profile has a height/width ratio $> 1.1$. Any vertical skin bounding box exceeding height $0.45$ was classified as an open palm, stabilizing on human torsos without hands. |
| **Coordinate drift and offset** | Video/canvas aspect ratio mismatch | `<video>` element was styled with `object-fit: cover` within a fixed 4:3 container, cropping 16:9 webcam feeds. Overlay `<canvas>` stretched to 100%, causing coordinate misalignment. |
| **Palm center spoke distortion** | Non-standard connection definition | `HAND_CONNECTIONS` defined diagonal interior spokes `[0, 9]` and `[0, 13]`, drawing unnatural crisscross lines across the palm. |

---

## 3. Comprehensive Changes Made

### 3.1. Frontend Landmark Engine & Topology
- **MediaPipe Hands ML Script Loading:** Added `@mediapipe/camera_utils` and `@mediapipe/hands` CDN scripts to [`frontend/index.html`](file:///d:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/frontend/index.html).
- **Service Integration:** Created [`MediaPipeHandsManager`](file:///d:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/frontend/src/services/mediaPipeHands.ts) providing single-hand extraction, confidence thresholds, and frame processing.
- **Official 21-Pair Topology:** Corrected `HAND_CONNECTIONS` in [`handGestureRecognizer.ts`](file:///d:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/frontend/src/services/handGestureRecognizer.ts):
  - Palm perimeter ring: `[0, 1], [0, 5], [5, 9], [9, 13], [13, 17], [0, 17]`.
  - Digit chains: Thumb `[1,2],[2,3],[3,4]`, Index `[5,6],[6,7],[7,8]`, Middle `[9,10],[10,11],[11,12]`, Ring `[13,14],[14,15],[15,16]`, Pinky `[17,18],[18,19],[19,20]`.
  - Interior spokes `[0, 9]` and `[0, 13]` removed.
- **Fail-Safe Transparent Canvas:** When no valid hand is detected, `drawHandLandmarks` clears the canvas with `ctx.clearRect(0, 0, width, height)` and returns immediately. No skeletons or body lines are ever drawn.
- **Aspect Ratio Alignment:** Container derives aspect ratio dynamically via `video.videoWidth / video.videoHeight`, and both `<video>` and `<canvas>` apply `object-fit: contain` with CSS mirror transform `transform: scaleX(-1)`.

### 3.2. Recognition Safeguards & Validation
- **Landmark Validation (`isValidHandLandmarks`):** Implemented in [`handGestureRecognizer.ts`](file:///d:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/frontend/src/services/handGestureRecognizer.ts) and [`gesture_classifier.py`](file:///d:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/backend/app/services/gesture_classifier.py):
  - Requires exactly 21 points.
  - Rejects `NaN`, `null`, or non-numerical values.
  - Rejects degenerate/collapsed hands where scale $d(\text{wrist}, \text{middle\_mcp}) < 0.02$.
- **Temporal Debouncing:** `GestureStabilityBuffer` requires 5 of 6 consecutive frame consensus before promoting a candidate to stable state.
- **Candidate HUD:** Displays clear states: `waiting_hand`, `hand_detected` (stabilizing progress %), `stable_gesture`, and `unavailable`.

### 3.3. Typed Gesture Catalog & Vocabulary Guide
- **Centralized Catalog:** [`gestureCatalog.ts`](file:///d:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/frontend/src/data/gestureCatalog.ts) defines 8 gestures with unique IDs, labels, `category: 'generic_demo_gesture'`, image paths, alt text, hand configurations, `recognizerSupported: true`, license, attribution, and ISLRTC reference URLs.
- **Enhanced Vocabulary Guide:** Displays high-contrast thumbnail previews, category badges, recognizer support badges, configurations, and reference links in [`SingleHandCameraInput.tsx`](file:///d:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/frontend/src/components/SingleHandCameraInput.tsx).

### 3.4. End-to-End Translation Workflow & Output Panel Cards
- **One-Click Gesture Confirmation:** In [`InputPanel.tsx`](file:///d:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/frontend/src/components/InputPanel.tsx), confirming a stable gesture automatically sets the active message content and dispatches it through the translation routing engine.
- **Visual Gesture Output Card:** In [`OutputPanel.tsx`](file:///d:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/frontend/src/components/OutputPanel.tsx), matched gestures display:
  - High-contrast catalog PNG from `public/images/gestures/`.
  - Accessible alt text and hand configuration details.
  - Explicit linguistic category badge: `"Generic Demo Gesture"`.
  - Read-aloud TTS button and conversation history persistence.
- **Unmapped Gesture Fallback Notice:** If a gesture text or pose has no verified semantic catalog mapping, [`OutputPanel.tsx`](file:///d:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/frontend/src/components/OutputPanel.tsx) displays:
  > **Gesture: [Label]** — *No Semantic Mapping*  
  > *"This single-hand pose does not have a verified semantic or ISL dictionary mapping in the catalog. Displaying the gesture label directly to avoid fabricating unverified meanings."*

---

## 4. Supported Gesture Vocabulary & Linguistic Classification

| Gesture ID | Label | Category | Recognizer Supported | Output Phrase | Reference URL | Provenance |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| `gesture_open_palm` | Open Palm | `generic_demo_gesture` | **Yes** | Open palm (Stop / Wait) | `https://islrtc.nic.in/` | Geometric 5-digit extension rule |
| `gesture_closed_fist` | Closed Fist | `generic_demo_gesture` | **Yes** | Closed fist | `https://islrtc.nic.in/` | Geometric 5-digit folded rule |
| `gesture_pointing_up` | Pointing Up | `generic_demo_gesture` | **Yes** | Point / Number One | `https://islrtc.nic.in/` | Geometric index extended rule |
| `gesture_victory_v` | Two Fingers (V-Shape) | `generic_demo_gesture` | **Yes** | Two / Peace | `https://islrtc.nic.in/` | Geometric index + middle extended rule |
| `gesture_thumbs_up` | Thumbs Up | `generic_demo_gesture` | **Yes** | Thumbs up (Good / Yes) | `https://islrtc.nic.in/` | Geometric upright thumb rule |
| `gesture_three_w` | Three Fingers | `generic_demo_gesture` | **Yes** | Three | `https://islrtc.nic.in/` | Geometric index + mid + ring rule |
| `gesture_pinky_up` | Pinky Raised | `generic_demo_gesture` | **Yes** | Pinky finger | `https://islrtc.nic.in/` | Geometric pinky extended rule |
| `gesture_horns` | Index & Pinky | `generic_demo_gesture` | **Yes** | Index and pinky raised | `https://islrtc.nic.in/` | Geometric index + pinky rule |
| `gesture_unknown` | Unknown / Ambiguous Pose | `rejection_class` | **No** | *(None)* | N/A | Strict rejection of uncalibrated poses |

---

## 5. Visual Asset Catalog & Provenance

All 8 PNG assets physically exist in `frontend/public/images/gestures/`:
- `open_palm.png` (256x256, 1001 bytes, dark slate theme with cyan accent)
- `closed_fist.png` (256x256, 1001 bytes, dark slate theme with cyan accent)
- `pointing_up.png` (256x256, 1001 bytes, dark slate theme with cyan accent)
- `victory_v.png` (256x256, 1001 bytes, dark slate theme with cyan accent)
- `thumbs_up.png` (256x256, 1001 bytes, dark slate theme with cyan accent)
- `three_w.png` (256x256, 1001 bytes, dark slate theme with cyan accent)
- `pinky_up.png` (256x256, 1001 bytes, dark slate theme with cyan accent)
- `horns.png` (256x256, 1001 bytes, dark slate theme with cyan accent)

**Provenance & Licensing:**
- Created natively within the AccessBridge AI project repository via pure Python mathematical rasterizer (`backend/app/services/gesture_assets.py`).
- License: CC-BY-4.0 / Educational Demonstration.
- No external copyrighted images or unverified third-party assets are used.

---

## 6. Verification and Automated Test Coverage

### 6.1. Executed Test Suites & Fixtures
1. **Frontend Gesture Recognizer & Topology Suite (`frontend/src/services/handGestureRecognizer.test.ts`):**
   - 21-pair MediaPipe hand connection topology verification.
   - Exclusion of diagonal spokes `[0, 9]` and `[0, 13]`.
   - `isValidHandLandmarks` testing with valid, empty, truncated, `NaN`, and degenerate ($< 0.02$) hands.
   - `drawHandLandmarks` testing verifying transparent canvas clearing when invalid.
   - Coordinate conversion across 4:3 (640x480) and 16:9 (1280x720) aspect ratios.
   - Mirrored preview handling (`transform: scaleX(-1)`).
2. **Frontend Camera Component Suite (`frontend/src/components/SingleHandCameraInput.test.tsx`):**
   - Idle state rendering, Start/Stop camera lifecycle.
   - Video track hardware release on unmount and stop.
   - Permission rejection and device-not-found error recovery with retry button.
   - Waiting state when no landmarks are detected; confirmation button disabled.
   - Overlay visibility toggle.
   - Vocabulary guide expansion and PNG image rendering.
3. **Frontend Gesture Catalog Suite (`frontend/src/data/gestureCatalog.test.ts`):**
   - Integrity of all 8 catalog entries.
   - Verification of `category: 'generic_demo_gesture'`, `recognizerSupported: true`, license, attribution, and ISLRTC reference URLs.
   - Normalized text lookup and direct `gestureId` lookup.
   - Null return for unmapped queries without hallucinating assets.
4. **Translation Workspace Suite (`frontend/src/components/TranslationWorkspace.test.tsx`):**
   - End-to-end translation of confirmed gesture.
   - Rendering of matching catalog PNG, title, and "Generic Demo Gesture" badge in `OutputPanel`.
   - Rendering of honest unmapped notice card for arbitrary hand poses without semantic mappings.
5. **Backend Gesture Classifier Suite (`backend/tests/test_gestures.py`):**
   - Landmark normalization (wrist origin translation and scale invariance).
   - Classification of all 8 gestures.
   - `is_valid_hand_landmarks` rejecting empty, truncated, `NaN`, and collapsed scale ($< 0.02$).
   - Rejection of degenerate hands returning `gesture_unknown` and `is_supported=False`.
   - API endpoints `/api/gestures/vocabulary`, `/api/gestures/classify`, and `/api/gestures/status`.

---

## 7. Manual Webcam Validation Requirement

> [!IMPORTANT]
> **Manual Validation Prerequisite:**
> Automated unit tests and synthetic mathematical landmarks verify landmark normalization, connection topology, and canvas drawing behavior. Visual alignment of the landmark overlay on a living human hand requires manual verification in the browser with physical webcam hardware at:
> `http://127.0.0.1:5173/`

---

## 8. Known Limitations & Phase Boundary

1. **Demonstration Scope:** All 8 supported gestures are strictly labeled as **Generic Demo Gestures**. They must not be represented as certified Indian Sign Language (ISL) natural signs.
2. **Two-Handed & Continuous Signs:** Natural ISL is predominantly two-handed, spatial, and includes non-manual facial markers. Continuous sign-language recognition is reserved for future phases.
3. **Offline MediaPipe Script Loading:** If client devices run in completely offline environments without access to the Google MediaPipe CDN scripts, the recognizer reports `"Waiting for visible hand..."` and allows keyboard/speech input modes as seamless fallbacks.
