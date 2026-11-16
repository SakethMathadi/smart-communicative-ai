# AccessBridge AI — Single-Hand Sign Language & Gesture Recognition

**Version:** 1.0.0 (Phase 3 Initial Release)  
**Module:** Single-Hand Vision & Geometric Landmark Recognition  
**Target Environment:** Local In-Browser Camera & FastAPI Landmark Classifier  

---

## 1. Executive Summary & Objective

The **Single-Hand Sign Input** feature enables camera-based gesture recognition within the AccessBridge AI translation workspace. The pipeline is designed to be:
- **Locally runnable and camera-driven:** Frames are captured in real-time from the user's webcam and processed strictly in-memory.
- **Landmark-based:** Operates on the 21 standard 3D hand landmarks rather than bounding boxes or opaque pixel embeddings.
- **Scale and position invariant:** Landmarks are normalized relative to the wrist origin and scaled by the wrist-to-middle-MCP distance.
- **Linguistically honest:** Explicitly distinguishes **Generic Demo Gestures** from **Verified Indian Sign Language (ISL) Signs**. No unverified pose is fabricated as an ISL translation.
- **Safe and controlled:** Incorporates temporal debouncing (multi-frame consensus) and requires **explicit user confirmation** before a recognized gesture is committed to the translation engine.

---

## 2. Processing Pipeline Architecture

```mermaid
graph TD
    A[Webcam Video Stream] -->|In-Memory Frame| B[Hand Landmark Extractor (21 3D Points)]
    B -->|Raw Coordinates| C[Landmark Normalization]
    C -->|Origin at Wrist, Scaled by MCP 9| D[Finger Extension Geometry Engine]
    D -->|Extension States: Thumb, Index, Middle, Ring, Pinky| E[Rule-Based Geometric Classifier]
    E -->|Gesture ID & Explanation| F[Temporal Stability Buffer (5 of 6 frames)]
    F -->|Stable Candidate| G[User Confirmation HUD in Input Panel]
    G -->|User Clicks 'Confirm Gesture'| H[Translation Workspace Input]
    H -->|Modality Matrix Router| I[Recipient Output: Speech / Captions / Text]
```

### 2.1. Processing Stages
1. **Camera Acquisition:** Requested only upon explicit user activation via "Start Camera". Media tracks are strictly stopped when the camera is paused, the mode is switched, or the component unmounts. No frames are stored or transmitted externally.
2. **21 Hand Landmarks:** Follows the standard hand landmark topology (Landmark 0 = Wrist, 1–4 = Thumb, 5–8 = Index, 9–12 = Middle, 13–16 = Ring, 17–20 = Pinky).
3. **Landmark Normalization:**
   - **Translation:** The wrist coordinate $(x_0, y_0, z_0)$ is subtracted from all 21 points, placing the wrist at $(0, 0, 0)$.
   - **Scale Invariance:** The Euclidean distance between Landmark 0 (wrist) and Landmark 9 (middle finger MCP) is computed:
     $$s = \sqrt{(x_9 - x_0)^2 + (y_9 - y_0)^2 + (z_9 - z_0)^2}$$
     If $s < 10^{-6}$, $s$ defaults to $1.0$. All translated coordinates are divided by $s$. This ensures that gesture classification is invariant to the user's distance from the camera.
4. **Finger Extension Geometry:**
   - **Four Fingers (Index, Middle, Ring, Pinky):** A finger is classified as `extended` if the Euclidean distance from the tip to the wrist exceeds $1.18\times$ the distance from PIP to wrist, and $1.25\times$ the distance from MCP to wrist. Otherwise, it is marked `folded`.
   - **Thumb:** Evaluated based on the distance from thumb tip to index MCP relative to IP joint distance, and thumb tip distance from wrist relative to thumb MCP.
5. **Classification:** Evaluates whether the set of 5 finger extension states matches a registered gesture rule. If no rule matches, the recognizer returns `gesture_unknown` with `isSupported: false`.
6. **Temporal Debouncing (Stability Buffer):** To eliminate transition flicker when moving between poses, the buffer maintains a sliding window of 6 frames. A gesture candidate is only promoted to "Stable" when at least 5 of the last 6 frames report identical classifications.
7. **Explicit User Confirmation:** A stable gesture does not automatically transmit to the recipient. The user must click **Confirm Gesture** (or press `Enter` / keyboard shortcut) to populate the input workspace.

---

## 3. Supported Gesture Vocabulary

All initial gestures are cataloged with strict linguistic metadata. Because authoritative one-handed static ISL verification requires institutional vetting, these entries are categorized as **Generic Demo Gestures** and must not be misrepresented as certified ISL signs.

| Unique Gesture ID | Display Label | Linguistic Status | Supported Hand Configuration | Classification Method | Reference Source | Confidence Handling | Recommended Output Text | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `gesture_open_palm` | Open Palm | Generic Demo Gesture | All 5 fingers extended outward | Geometric rule (5 extended) | Conversational demo | Deterministic rule match (stability-based) | `Open palm (Stop / Wait)` | Active |
| `gesture_closed_fist` | Closed Fist | Generic Demo Gesture | All 5 fingers folded tightly into fist | Geometric rule (5 folded) | Conversational demo | Deterministic rule match (stability-based) | `Closed fist` | Active |
| `gesture_pointing_up` | Pointing Up | Generic Demo Gesture | Index finger extended; others folded | Geometric rule (index only) | Conversational demo | Deterministic rule match (stability-based) | `Point / Number One` | Active |
| `gesture_victory_v` | Two Fingers (V-Shape) | Generic Demo Gesture | Index and middle extended; others folded | Geometric rule (index + middle) | Conversational demo | Deterministic rule match (stability-based) | `Two / Peace` | Active |
| `gesture_thumbs_up` | Thumbs Up | Generic Demo Gesture | Thumb upright; four fingers folded | Geometric rule (thumb extended + $y_{\text{tip}} < y_{\text{mcp}}$) | Conversational demo | Deterministic rule match (stability-based) | `Thumbs up (Good / Yes)` | Active |
| `gesture_three_w` | Three Fingers | Generic Demo Gesture | Index, middle, ring extended; pinky folded | Geometric rule (3 extended) | Conversational demo | Deterministic rule match (stability-based) | `Three` | Active |
| `gesture_pinky_up` | Pinky Raised | Generic Demo Gesture | Pinky extended; index, middle, ring folded | Geometric rule (pinky only) | Conversational demo | Deterministic rule match (stability-based) | `Pinky finger` | Active |
| `gesture_horns` | Index & Pinky | Generic Demo Gesture | Index and pinky extended; middle, ring folded | Geometric rule (index + pinky) | Conversational demo | Deterministic rule match (stability-based) | `Index and pinky raised` | Active |
| `gesture_unknown` | Unknown / Ambiguous Pose | Rejection Class | Any pose not matching above rules | Negative constraint rule | N/A | Reported as `isSupported: false`, no confidence | `(None)` | Active |

---

## 4. Linguistic Integrity: ISL vs. Demo Gestures

### 4.1. Core Rules
1. **No Pseudo-ISL Labeling:** Hand poses that resemble common Western gestures (e.g., thumbs-up, peace sign) or ASL alphabet handshapes must never be presented to users as "Indian Sign Language translations".
2. **Nature of Indian Sign Language:** Natural ISL is a full visual-spatial language:
   - Most core vocabulary is **two-handed** (e.g., *Namaste/Hello*, *Help*, *Doctor*, *Water*).
   - Facial expressions and head movements (**non-manual markers**) convey grammatical modality, negation, and questions.
   - Signs involve movement trajectories, location in signing space, and orientation.
3. **Migration Path to ISL:** When a validated ISL dataset (such as certified ISLRTC recordings) is incorporated, signs will be added under `isIslSign: true` with institutional citations and native signer verification.

---

## 5. Frontend User Experience & Accessibility

### 5.1. Controls in the Left Input Panel
When switching the modality toggle to **Single-Hand Sign Input**:
- **Start Camera:** Triggers browser camera permission prompt.
- **Stop Camera:** Halts video capture, releases hardware stream, and resets recognition HUD.
- **Live Preview:** Displays a mirrored video feed with an overlay `<canvas>` drawing 21 hand landmarks and connection lines.
- **Stability Indicator:** Progress bar displaying real-time frame agreement (0% to 100%).
- **Detected Gesture HUD:** Displays the detected gesture label, linguistic category badge ("Generic Demo Gesture"), finger states readout, and rule explanation.
- **Confirm Gesture Button:** Promotes the recognized label into the active input message box.
- **Clear Gesture Button:** Discards the current candidate without affecting the message box.
- **Vocabulary Reference Drawer:** Collapsible panel listing all 8 supported gestures with visual descriptions and hand configurations.
- **Manual Text Fallback:** Direct fallback link to switch back to typed input at any time.

### 5.2. Accessibility Compliance
- Fully operable via keyboard (`Tab`, `Space`, `Enter`).
- Screen reader announcements via `role="status"` and `aria-live="polite"`.
- Does not rely solely on color to convey status; text badges and descriptive explanations accompany every state.

---

## 6. Backend API Endpoints

The FastAPI backend exposes dedicated endpoints for gesture metadata and optional server-side landmark validation under `/api/gestures`:

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/gestures/vocabulary` | Returns the complete registered gesture catalog with linguistic metadata, configuration rules, and status. |
| `POST` | `/api/gestures/classify` | Accepts 21 3D landmarks, normalizes them, and returns deterministic classification with finger states and explanation. |
| `GET` | `/api/gestures/status` | Returns recognizer runtime configuration, active classifier type, and capabilities. |

---

## 7. Setup & Run Instructions (Windows)

### 7.1. Running the Backend Tests & Server
```powershell
cd D:\Mathadi_Saketh\Projects\Smart_Communicative_Ai\backend
.\.venv\Scripts\Activate.ps1

# Run unit tests for gesture classification and normalization
pytest tests/test_gestures.py -v

# Run complete backend test suite
pytest -v

# Start FastAPI server
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 7.2. Running the Frontend Tests & Server
```powershell
cd D:\Mathadi_Saketh\Projects\Smart_Communicative_Ai\frontend

# Run gesture recognition and workspace tests
npm run test

# Start development server
npm run dev
```
Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/) in Chrome, Edge, or Firefox.

---

## 8. Verified Tests

The following unit and integration tests have been implemented:

### Backend (`backend/tests/test_gestures.py`)
1. `test_landmark_normalization`: Verifies wrist translation to $(0,0,0)$ and invariant unit scaling.
2. `test_classify_open_palm`: Validates all 5 fingers extended.
3. `test_classify_closed_fist`: Validates all 5 fingers folded.
4. `test_classify_pointing_up`: Validates index finger extended alone.
5. `test_classify_victory_v`: Validates index and middle extended.
6. `test_classify_thumbs_up`: Validates upright thumb with other fingers curled.
7. `test_classify_three_w`: Validates 3 fingers extended.
8. `test_classify_pinky_up`: Validates pinky finger extended alone.
9. `test_classify_horns`: Validates index and pinky extended.
10. `test_classify_unknown_pose`: Validates rejection of ambiguous hand poses.
11. `test_api_get_vocabulary`: Verifies `/api/gestures/vocabulary` returns 8 entries with valid schema.
12. `test_api_classify_endpoint`: Verifies `/api/gestures/classify` HTTP request/response validation.

### Frontend (`frontend/src/services/handGestureRecognizer.test.ts`)
1. `Landmark Normalization`: Origin shifting, scale normalization, 21-point length check, zero-scale protection.
2. `Gesture Classification`: Open Palm, Closed Fist, Thumbs Up, Pointing Up, Two Fingers, Three Fingers, Pinky Raised, Horns, and Unknown rejection.
3. `GestureStabilityBuffer`: Multi-frame consensus, jitter rejection, buffer reset.
4. `Vocabulary Compliance`: Verified non-ISL labeling, MediaPipe skeleton connections.

---

## 9. How to Safely Add a New Gesture

To introduce a new gesture without violating linguistic integrity or breaking the classifier:
1. **Verify Linguistic Status:** If claimed as ISL, obtain authoritative documentation from ISLRTC or an accredited Deaf organization. If unverified, designate as `isIslSign: false` and `isDemoGesture: true`.
2. **Define Hand Configuration:** Specify the exact extension state for all 5 fingers and any required spatial constraints (e.g., orientation).
3. **Register in Vocabulary:** Add the entry to `GESTURE_VOCABULARY` in [`handGestureRecognizer.ts`](file:///d:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/frontend/src/services/handGestureRecognizer.ts) and [`gesture_classifier.py`](file:///d:/Mathadi_Saketh/Projects/Smart_Communicative_Ai/backend/app/services/gesture_classifier.py).
4. **Implement Classification Rule:** Add the rule condition in `classifyLandmarks` / `SingleHandGestureClassifier.classify`. Ensure it rejects ambiguous poses.
5. **Add Automated Unit Tests:** Add test cases in both `handGestureRecognizer.test.ts` and `test_gestures.py`.

---

## 10. Phase 3.1: Black Camera Preview Diagnosis & Resolution

### 10.1. Root Cause Analysis
During initial deployment, activating the camera resulted in a black preview rectangle displaying "Detecting hand...". Investigation identified the following sequence:
1. **DOM Unmounting Race Condition:** The `<video ref={videoRef}>` element was rendered conditionally within `{cameraActive && (...)}`.
2. **Null Ref Assignment:** At the moment `startCamera()` executed `navigator.mediaDevices.getUserMedia()`, `cameraActive` was still `false`. Consequently, `videoRef.current` was `null`.
3. **Skipped Stream Binding:** The lines `videoRef.current.srcObject = stream` and `videoRef.current.play()` were skipped because the conditional guard evaluated to false.
4. **Permanent Zero ReadyState:** Once `setCameraActive(true)` executed and the `<video>` element was mounted, it possessed no media stream (`srcObject = null`). Because `video.readyState` remained 0, the processing condition `video.readyState >= 2` was never met, trapping the recognition HUD on "Detecting hand...".

### 10.2. Implemented Fix
1. **Consistent Element Mounting:** The `<video>` and `<canvas>` elements remain mounted in the viewport container, guaranteeing a valid DOM reference when permissions resolve.
2. **Explicit Metadata Playback:** Stream assignment binds directly to `videoRef.current.srcObject`, and `video.onloadedmetadata` triggers `.play().catch(...)`.
3. **Transparent Canvas Overlay:** Explicit `background: 'transparent'` with `ctx.clearRect()` ensures the canvas never occludes the underlying video feed.
4. **Structured Status State:** Replaced binary error flags with explicit status states (`idle`, `requesting_permission`, `connected`, `waiting_hand`, `hand_detected`, `stable_gesture`, `unavailable`, `permission_denied`, `initialization_failed`).
5. **Actionable Retry:** Added a **Retry Camera** button in error banners to recover from hardware errors without page reload.
6. **Track Teardown:** Verified that `stream.getTracks().forEach(t => t.stop())` executes on stop click, modality switch, and unmount.

---

## 11. Phase 3.1: Visual Gesture PNG Output Library

### 11.1. Organized Asset Library
All 8 gesture vocabulary entries now have high-contrast illustrative PNG assets located in:
`frontend/public/images/gestures/`
- `open_palm.png` (Open Palm / Stop / Wait)
- `closed_fist.png` (Closed Fist)
- `pointing_up.png` (Pointing Up / Number One)
- `victory_v.png` (Two Fingers / V-Shape)
- `thumbs_up.png` (Thumbs Up)
- `three_w.png` (Three Fingers)
- `pinky_up.png` (Pinky Raised)
- `horns.png` (Index & Pinky / Horns)

### 11.2. Typed Catalog (`frontend/src/data/gestureCatalog.ts`)
Each entry provides:
- `id`: Unique stable identifier (e.g. `gesture_thumbs_up`).
- `label`: Human-readable title.
- `category`: `demo_gesture` (preserving ISL distinction).
- `imagePath`: Absolute public asset URL.
- `altText`: Descriptive screen reader text explaining hand configuration.
- `description`: Conversational explanation of the gesture.
- `outputText`: Recommended text inserted into translation workspace.
- `isVerifiedISL`: `false` (strictly enforcing non-ISL categorization).

### 11.3. Output Panel & Vocabulary Guide Integration
- **Output Panel Card:** When a translated message corresponds to a catalog entry, the right output panel displays the PNG image, gesture label, description, hand configuration, and status badge ("Generic Demo Gesture").
- **Honest Fallbacks:** Unmapped sentences display accessible text and an honest notice: *"No Approved Sign Clip or Gesture Image Available"*.
- **Vocabulary Guide:** The collapsible guide in `SingleHandCameraInput` loads the same catalog and displays PNG thumbnails alongside text descriptions.

---

## 12. Phase 3.3: Hand Landmark Overlay Fix & Complete Gesture Output Workflow

### 12.1. Diagnosis & Root Cause of Body-Spanning Skeleton
In earlier iterations, the landmark skeleton was rendered with lines spanning across the person's torso and face, accompanied by a false report of "STABLE GESTURE: Open Palm" when sitting in front of the camera. The investigation identified the root causes:
1. **Whole-Frame Skin Chrominance Fallback:**
   The component contained a naive software fallback loop scanning downscaled canvas pixels for skin-tone chrominance thresholds. Because a user sitting before the webcam exposes their face, neck, and upper chest, the bounding box extents `[minX, maxX, minY, maxY]` encompassed the person's entire head and torso.
2. **Synthetic Landmark Anchor Points Across Body:**
   The synthetic landmark synthesizer anchored Landmark 0 (wrist) at the lower abdomen/chest, palm points in the middle of the torso, and fingertip points across the face and forehead. Connecting these indices drew skeleton lines spanning across the user's body instead of following a detected hand.
3. **Perpetual "Open Palm" False Positive:**
   A human seated before a camera has a head/torso bounding box with height/width ratio $> 1.1$. The naive heuristic classified any vertical skin region with height $> 0.45$ as an "Open Palm", falsely stabilizing on human bodies even when no hands were raised.
4. **Aspect Ratio Mismatch:**
   The `<video>` element was configured with `object-fit: cover` inside a fixed 4:3 container, while 16:9 webcam feeds were cropped horizontally. The `<canvas>` overlay stretched across 100% of the container, inducing coordinate offset and drift between the video preview and rendered landmarks.
5. **Non-Standard Connection Topology:**
   The previous `HAND_CONNECTIONS` included diagonal spokes across the palm (`[0, 9]` and `[0, 13]`), resulting in crisscross lines across the palm center.

### 12.2. Implemented Fixes
1. **Google MediaPipe Hands ML Integration:**
   - Integrated the official `@mediapipe/hands` and `@mediapipe/camera_utils` scripts via CDN in `frontend/index.html`.
   - Created `frontend/src/services/mediaPipeHands.ts` providing the `MediaPipeHandsManager` class with single-hand detection (`maxNumHands: 1`, `minDetectionConfidence: 0.5`, `minTrackingConfidence: 0.5`).
   - Removed the whole-frame skin chrominance heuristic that produced body-spanning bounding boxes.
2. **Official 21-Pair MediaPipe Hand Connection Topology:**
   - Corrected `HAND_CONNECTIONS` in `handGestureRecognizer.ts` to strictly adhere to the official MediaPipe topology:
     - **Palm Perimeter Ring (6 pairs):** `[0, 1]`, `[0, 5]`, `[5, 9]`, `[9, 13]`, `[13, 17]`, `[0, 17]`.
     - **Thumb Chain (3 pairs):** `[1, 2]`, `[2, 3]`, `[3, 4]`.
     - **Index Chain (3 pairs):** `[5, 6]`, `[6, 7]`, `[7, 8]`.
     - **Middle Chain (3 pairs):** `[9, 10]`, `[10, 11]`, `[11, 12]`.
     - **Ring Chain (3 pairs):** `[13, 14]`, `[14, 15]`, `[15, 16]`.
     - **Pinky Chain (3 pairs):** `[17, 18]`, `[18, 19]`, `[19, 20]`.
     - **Total:** Exactly 21 connection pairs. All interior diagonal cross lines (`[0, 9]` and `[0, 13]`) were removed.
3. **Rigorous Hand Landmark Validation (`isValidHandLandmarks`):**
   - Validates that exactly 21 landmarks exist.
   - Ensures no coordinates contain `NaN`, `null`, or non-numerical values.
   - Computes hand scale as the 3D distance between wrist (0) and middle MCP (9). If $\text{scale} < 0.02$ (degenerate collapsed points or missing hand), the frame is rejected.
   - Both frontend and backend classify degenerate or missing landmarks as `gesture_unknown` with `isSupported: false`.
4. **Transparent Canvas Fallback:**
   - If no valid hand is detected, `drawHandLandmarks` issues `ctx.clearRect(0, 0, width, height)` and immediately returns. The canvas remains transparent; no lines or synthetic points are ever drawn across the body or face.
   - The HUD displays `"Waiting for visible hand..."` with `0%` stability and disables the "Confirm Gesture" button.
5. **Aspect Ratio Alignment & Non-Distorted Coordinates:**
   - The camera preview container dynamically reads `video.videoWidth / video.videoHeight` upon video metadata load and sets `setVideoAspect(aspect)`.
   - Both `<video>` and `<canvas>` share identical container dimensions and `object-fit: contain` with CSS mirror transform `transform: scaleX(-1)`.
   - Normalized coordinates $(x, y) \in [0, 1]$ are scaled strictly by `canvas.width` and `canvas.height` (`x * width`, `y * height`), guaranteeing exact overlay alignment.

### 12.3. Translation Workflow Completion
1. **One-Click Gesture Confirmation & Auto-Routing:**
   - In `InputPanel.tsx`, when the user confirms a stable gesture candidate, the gesture's catalog recommended text is placed into the input message state, and automatically dispatched to `onSubmit()`.
   - The message is processed by `processTranslation()`, routes through recipient profile adaptations, updates conversation history, and displays the transformed output in `OutputPanel.tsx`.
2. **Output Panel Visual Card Rendering:**
   - Displays the matching high-contrast catalog PNG from `public/images/gestures/`.
   - Displays gesture label, alt text, hand configuration, and the explicit `"Generic Demo Gesture"` badge.
   - Retains conversation history and speech synthesis read-aloud functionality.
3. **Honest Fallback for Unmapped Hand Poses:**
   - If a recognized gesture or text input has no verified dictionary mapping, `OutputPanel.tsx` displays the raw gesture label alongside an explicit `"No Semantic Mapping"` notice:
     *"This single-hand pose does not have a verified semantic or ISL dictionary mapping in the catalog. Displaying the gesture label directly to avoid fabricating unverified meanings."*
   - Fabricating natural sentence meanings for generic isolated hand poses is strictly prohibited.

---


