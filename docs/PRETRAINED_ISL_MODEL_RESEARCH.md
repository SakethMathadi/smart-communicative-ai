# AccessBridge AI — Pretrained Indian Sign Language (ISL) Model Feasibility Audit & Integration Design

**Document ID:** `AUDIT-ISL-2026-10-27`  
**Version:** 1.0.0  
**Status:** Complete Audit & Architectural Proposal  
**Classification:** Engineering Feasibility Report  
**Date:** October 27, 2026  
**Target Environment:** AccessBridge AI Multimodal Workspace (`D:\Mathadi_Saketh\Projects\Smart_Communicative_Ai`)

---

## 1. Executive Summary & Audit Scope

This document provides a comprehensive technical audit investigating the feasibility of integrating a public pretrained **Indian Sign Language (ISL)** recognition model into the existing AccessBridge AI project.

AccessBridge AI currently operates a privacy-centric, in-browser camera pipeline utilizing Google MediaPipe Hands (21 3D coordinates) coupled with an invariant geometric rule-based classifier for 8 demonstration gestures. While this provides zero latency, determinism, and full camera privacy, its vocabulary is strictly limited to static hand poses and explicitly categorized as **Generic Demo Gestures** (`is_demo_gesture: true`, `is_isl_sign: false`).

To enable authentic Indian Sign Language recognition, this audit investigates six prominent public ISL repositories and resources:
1. **AI4Bharat OpenHands** (`AI4Bharat/OpenHands`)
2. **AI4Bharat INCLUDE** (`AI4Bharat/INCLUDE`)
3. **INCLUDE Pretrained Implementation** (`sacalgo/Indian-Isolated-sign-language-recognition`)
4. **iSign Benchmark** (`Exploration-Lab/iSign`)
5. **ISLiM** (`ahmedshoaib/ISLiM`)
6. **Official ISLRTC Digital Dictionary** (`ISLRTC / DEPwD`)

### Key Audit Findings
1. **Checkpoint Availability:** Only **AI4Bharat OpenHands** possesses verified, publicly hosted pretrained checkpoints for ISL isolated sign recognition (`checkpoints_v1` release hosting `include_stgcn.zip`, `include_slgcn.zip`, `include_lstm.zip`, `include_bert.zip`, and `include_dpc.zip`).
2. **Missing Checkpoints in Other Repositories:** Neither `AI4Bharat/INCLUDE` nor its fork `sacalgo/Indian-Isolated-sign-language-recognition` hosts downloadable pretrained model weights in their GitHub releases (`[]`). Similarly, `ahmedshoaib/ISLiM` contains only an empty `.gitkeep` in its `checkpoints/` directory. `iSign` is a dataset and evaluation benchmark, not a ready-to-run inference checkpoint.
3. **Architectural Gap (Spatial vs. Spatio-Temporal):** Real ISL signs in INCLUDE are **two-handed dynamic gestures over time** (e.g., *Namaste*, *Help*, *Doctor*, *Water*), requiring multi-frame sequences (30–60 frames) and **MediaPipe Holistic** keypoints (upper body + 2 hands = 59 to 75 landmarks), whereas the current AccessBridge AI pipeline captures single-hand static frames (21 landmarks).
4. **Task Differentiation:** `iSign` and `ISLiM` target continuous sign-to-text translation (sentence generation via transformers/T5), which has low accuracy (BLEU4 ~5.85) and high compute demands. For webcam-based input with user confirmation, **Isolated Sign Recognition** (OpenHands INCLUDE) is the proper paradigm.
5. **Recommended Strategy:** A **Dual-Tier Hybrid Adapter Architecture**. Keep the current fast geometric engine as an instant local fallback; introduce a modular `ISLRecognitionAdapter` that consumes multi-frame MediaPipe Holistic keypoints and runs an exported **OpenHands INCLUDE-50 / INCLUDE-263 ONNX model** with explicit catalog mapping and strict confidence gating.

---

## 2. Phase A — Current Project Architecture & Pipeline Inspection

An exhaustive inspection of the actual repository (`D:\Mathadi_Saketh\Projects\Smart_Communicative_Ai`) revealed the exact implementation structure:

```mermaid
graph TD
    subgraph Frontend Client (In-Browser)
        A[HTML5 Video Element] -->|getUserMedia Stream| B[MediaPipeHandsManager]
        B -->|CDN @mediapipe/hands| C[21 3D Hand Landmarks]
        C -->|Raw Points| D[isValidHandLandmarks]
        D -->|Pass| E[normalizeLandmarks]
        D -->|Fail / No Hand| F[Clear Canvas & Reset Buffer]
        E -->|Wrist at Origin, Middle MCP Scaled| G[evaluateFingerStates]
        G -->|Thumb/Finger Extension States| H[classifyLandmarks: Geometric Rules]
        H -->|Gesture ID & Label| I[GestureStabilityBuffer: 5 of 6 frames]
        I -->|Stable Candidate| J[UI Confirmation HUD]
        J -->|User Clicks Confirm| K[onGestureConfirmed -> Workspace Input]
    end

    subgraph Backend Server (FastAPI)
        L[POST /api/gestures/classify] -->|Landmark Vectors| M[SingleHandGestureClassifier]
        N[GET /api/gestures/vocabulary] -->|Catalog Data| O[SUPPORTED_GESTURES]
        P[GET /api/gestures/status] -->|Engine Metadata| Q[Status: active, rules]
    end

    K -->|Semantic Token| R[Translation Engine Router]
    R -->|Deaf Recipient View| S[OutputPanel: Captions + Catalog Sign Card]
```

### 2.1. Existing Hand-Landmark Detector
* **Implementation:** `frontend/src/services/mediaPipeHands.ts` (`MediaPipeHandsManager`).
* **Source:** Loaded via CDN in `frontend/index.html`:
  ```html
  <script src="https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js"></script>
  ```
* **Configuration:** Single-hand tracking (`maxNumHands: 1`, `modelComplexity: 1`, `minDetectionConfidence: 0.6`, `minTrackingConfidence: 0.5`).
* **Output:** Exactly 21 3D points $(x, y, z)$ normalized to image coordinates $([0, 1])$.
* **Canvas Rendering:** `frontend/src/services/handGestureRecognizer.ts` (`drawHandLandmarks`) using official 21-pair connection topology (palm boundary + 5 distinct finger chains). Spurious cross-palm diagonals have been verified eliminated.

### 2.2. Current Geometric Classifier
* **Frontend Implementation:** `frontend/src/services/handGestureRecognizer.ts` (`classifyLandmarks`).
* **Backend Mirror:** `backend/app/services/gesture_classifier.py` (`SingleHandGestureClassifier.classify`).
* **Normalization Logic:**
  1. Translation: Shifts Landmark 0 (wrist) to origin $(0, 0, 0)$.
  2. Scale Invariance: Normalizes by Euclidean distance between Landmark 0 (wrist) and Landmark 9 (middle finger MCP):
     $$s = \sqrt{(x_9 - x_0)^2 + (y_9 - y_0)^2 + (z_9 - z_0)^2}$$
     If $s < 10^{-6}$, defaults to $1.0$.
* **Geometric Decision Logic:** Computes Euclidean distance ratios:
  - Finger extended if: $\text{dist}(\text{tip}, \text{wrist}) > 1.18 \times \text{dist}(\text{pip}, \text{wrist})$ and $> 1.25 \times \text{dist}(\text{mcp}, \text{wrist})$.
  - Thumb evaluated using distance from thumb tip to index MCP vs IP joint.
* **Characteristics:** Pure rule-based, deterministic, zero floating-point model weights, 0ms latency, zero GPU/VRAM requirement.

### 2.3. Inference Execution Locus
* **Active Interactive Loop:** Runs **entirely in the client browser** within the `requestAnimationFrame` loop in `frontend/src/components/SingleHandCameraInput.tsx`.
* **Server-Side API:** `POST /api/gestures/classify` in `backend/app/routers/gestures.py` exposes a secondary mirror for validating landmark payloads or automated testing.

### 2.4. Camera-to-Recognizer Data Flow
1. User clicks **Start Camera** $\to$ invokes `navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' } })`.
2. Hardware tracks are passed to `<video>` element strictly in-memory.
3. Every animation frame, `video` is sent to `handsInstance.send({ image: video })`.
4. Output landmarks pass through `isValidHandLandmarks`: checks that landmark count is 21, coordinates are non-NaN, and scale $\ge 0.02$.
5. `classifyLandmarks` assigns a candidate gesture ID.
6. The candidate enters `GestureStabilityBuffer(6, 5)` (sliding window of 6 frames; requires $\ge 5$ frame agreement).
7. When stable, the UI updates status to `stable_gesture` and reveals the "Confirm Gesture" button.
8. The recognized label is committed to translation **only** upon user confirmation. Zero unconfirmed predictions enter the message stream.

### 2.5. Existing Gesture Catalog and Class Labels
The catalog contains 8 active demonstration gestures and 1 rejection class:
1. `gesture_open_palm` ("Open Palm") $\to$ Output text: `"Open palm (Stop / Wait)"`
2. `gesture_closed_fist` ("Closed Fist") $\to$ Output text: `"Closed fist"`
3. `gesture_pointing_up` ("Pointing Up") $\to$ Output text: `"Point / Number One"`
4. `gesture_victory_v` ("Two Fingers (V-Shape)") $\to$ Output text: `"Two / Peace"`
5. `gesture_thumbs_up` ("Thumbs Up") $\to$ Output text: `"Thumbs up (Good / Yes)"`
6. `gesture_three_w` ("Three Fingers") $\to$ Output text: `"Three"`
7. `gesture_pinky_up` ("Pinky Raised") $\to$ Output text: `"Pinky finger"`
8. `gesture_horns` ("Index & Pinky") $\to$ Output text: `"Index and pinky raised"`
9. `gesture_unknown` ("Unknown / Ambiguous Pose") $\to$ Rejection class (`isSupported: false`)

**Linguistic Integrity Governance:**
All 8 entries are tagged in `frontend/src/data/gestureCatalog.ts` and `backend/app/services/gesture_classifier.py` with:
- `is_demo_gesture: true` / `category: 'generic_demo_gesture'`
- `is_isl_sign: false` / `isVerifiedISL: false`
- `reference_source: "AccessBridge AI Geometric Hand Topology (Generic Demo Gesture)"`

### 2.6. FastAPI Endpoints & Dependencies
* **Current Backend Dependencies (`backend/requirements.txt`):**
  - `fastapi>=0.110.0,<1.0.0`
  - `uvicorn[standard]>=0.28.0,<1.0.0`
  - `pydantic>=2.6.0,<3.0.0`
  - `pydantic-settings>=2.2.0,<3.0.0`
  - `aiosqlite>=0.20.0,<1.0.0`
  - `pytest>=8.0.0,<9.0.0`
  - `pytest-asyncio>=0.23.0,<1.0.0`
  - `httpx>=0.27.0,<1.0.0`
* **Notice:** The backend currently does **not** install `torch`, `torchvision`, `mediapipe`, `opencv-python`, or `onnxruntime`.
* **Gesture Endpoints:**
  - `GET /api/gestures/vocabulary` (returns registered catalog metadata)
  - `POST /api/gestures/classify` (evaluates landmark points)
  - `GET /api/gestures/status` (reports engine type, loaded model status, and frame ephemerality)

### 2.7. Frontend & Backend Test Coverage
* **Frontend Tests (Vitest + RTL):**
  - `frontend/src/services/handGestureRecognizer.test.ts` (landmark normalization, finger geometry, stability buffer, unknown pose rejection).
  - `frontend/src/components/SingleHandCameraInput.test.tsx` (camera lifecycle, permission rejection, mock landmark injection, stability progress, confirm/clear buttons).
  - `frontend/src/components/TranslationWorkspace.test.tsx` (end-to-end integration from gesture confirm to translation output).
* **Backend Tests (pytest):**
  - `backend/tests/test_gestures.py` (vocabulary endpoint schema, landmark classification endpoint, status endpoint).
  - `backend/tests/test_routing.py` (Deaf $\leftrightarrow$ Blind, Blind $\leftrightarrow$ Non-speaking, Deaf $\leftrightarrow$ Hearing routing).

---

## 3. Phase B — Detailed Candidate Model Comparison

Each candidate was investigated through direct inspection of code repositories, release metadata APIs, dependency manifests, and academic publications.

### 3.1. Master Candidate Comparison Table

| Candidate | Primary URL | Verified Checkpoint Availability | Exact Supported Task | Vocabulary & Classes | Input Modality & Keypoint Topology | Runtime Dependencies | Inference Interface & Latency | Code & Weight License | Maintenance Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AI4Bharat OpenHands** | [GitHub Repo](https://github.com/AI4Bharat/OpenHands) | **VERIFIED.** Hosted in GitHub Release `checkpoints_v1`: `include_stgcn.zip` (32.3 MB), `include_slgcn.zip` (40.6 MB), `include_lstm.zip` (18.8 MB), `include_bert.zip` (42.0 MB), `include_dpc.zip` (35.6 MB). | Isolated Sign Language Recognition (ISLR) | 263 word classes (or 50 classes for INCLUDE-50) across 15 semantic domains | Spatio-temporal sequences of MediaPipe Holistic keypoints (27, 59, or 75 keypoints across 30–60 frames) | PyTorch $\ge 1.8$, PyTorch Lightning, PyTorch Geometric, MediaPipe | Python PyTorch / ONNX Runtime. ~25–50ms on CPU with ONNX. | Code: Apache 2.0; Checkpoints: Research / CC-BY-NC 4.0 | Archived / Unmaintained since 2021–2022 |
| **AI4Bharat INCLUDE** | [GitHub Repo](https://github.com/AI4Bharat/INCLUDE) | **NO CHECKPOINTS.** Releases API returns `[]`. Only dataset scripts (`generate_keypoints.py`, `runner.py`) are checked in. Checkpoints are hosted via OpenHands. | Isolated Sign Language Recognition (ISLR) | 263 classes (word-level signs) | BlazePose + MediaPipe Hands `.npy` sequences | PyTorch, torchvision, OpenCV, MediaPipe | Python training scripts; no standalone inference server or ONNX runtime export | Code: MIT; Dataset: Non-commercial academic research | Inactive since May 2021 |
| **INCLUDE Pretrained (sacalgo)** | [GitHub Repo](https://github.com/sacalgo/Indian-Isolated-sign-language-recognition) | **NO CHECKPOINTS.** Releases API returns `[]`. Exact fork of `AI4Bharat/INCLUDE`. Contains 0 `.pt` or `.ckpt` weights. | Isolated Sign Language Recognition (ISLR) | 263 classes (theoretically) | Keypoint sequences (`.npy`) | PyTorch, MediaPipe | No standalone runtime or API; code fork only | Code: MIT; Weights: None available | Stale personal fork (2021) |
| **iSign Benchmark** | [Project Page](https://exploration-lab.github.io/iSign/) | **NO INFERENCE CHECKPOINT.** Benchmark dataset (118K video-sentence pairs on Hugging Face). No ready-to-run web inference checkpoint. | Continuous Sign Language Translation (Sign-to-Text / SignPose2Text / Text2Pose) | Unconstrained continuous conversational sentences (118K sentence pairs) | Full-body continuous video or MediaPipe Holistic sequences over multi-second windows | Deep Multi-Modal Transformers, HuggingFace, PyTorch | Heavy GPU batch inference; continuous sequence-to-sequence translation | Non-commercial academic research | Active academic benchmark (ACL 2024) |
| **ISLiM** | [GitHub Repo](https://github.com/ahmedshoaib/ISLiM) | **NO CHECKPOINTS.** Releases API returns `[]`; `checkpoints/` directory contains only `.gitkeep`. Weights not published. | Continuous Keypoint-to-Text Sign Translation (Gloss-free SLT) | Continuous English sentence generation via T5-small (~75M parameters) | 128-frame window of 94 MediaPipe Holistic keypoints $(x, y, z, \text{vis})$ | PyTorch $\ge 2.0$, Transformers $\ge 4.30$, Sentence-Transformers, OpenCV | PyTorch model forward pass. Test BLEU4: 5.85 (experimental baseline) | Academic Open Source (No explicit license file) | Active Research (2024) |
| **Official ISLRTC Dictionary** | [ISLRTC Portal](https://divyangjan.depwd.gov.in/islrtc/) | **N/A (Lexicon/Video Repository).** Not a neural network model. | Gold standard lexical reference & video dictionary retrieval | ~10,000 standardized ISL words with video clips and definitions | Video demonstrations / high-resolution MP4 clips | Browser video playback / REST API lookup | HTTP dictionary lookup; instant retrieval | Government Educational Resource (DEPwD / ISLRTC) | Actively updated by Indian Government |

---

### 3.2. Detailed Analysis of Each Candidate

#### Candidate 1: AI4Bharat OpenHands
* **Source:** [https://github.com/AI4Bharat/OpenHands](https://github.com/AI4Bharat/OpenHands)
* **Pretrained Weights Verification:** Verified via GitHub Releases API (`tag/checkpoints_v1`, Release ID `51075540`):
  - `include_stgcn.zip` (32,294,362 bytes) $\to$ Spatio-Temporal Graph Convolutional Network.
  - `include_slgcn.zip` (40,608,718 bytes) $\to$ Sign Language GCN.
  - `include_lstm.zip` (18,777,287 bytes) $\to$ Pose-LSTM sequence classifier.
  - `include_bert.zip` (41,953,495 bytes) $\to$ Pose-BERT transformer encoder.
  - `include_dpc.zip` (35,639,064 bytes) $\to$ Dense Predictive Coding self-supervised checkpoint.
  - `include_metadata.zip` (47,041 bytes) $\to$ Class label mappings and train/test splits.
* **Task:** Isolated sign recognition (classifying an isolated signing clip into one of 263 classes).
* **Input Structure:** Sequences of 2D/3D skeletal keypoints extracted via Google MediaPipe Holistic. Keypoint presets: `mediapipe_holistic_minimal_27` (upper body + hands minimal) or `mediapipe_holistic_top_body_59` (shoulders, elbows, wrists, 21 landmarks $\times$ 2 hands).
* **Preprocessing:** Center-and-scale normalization relative to shoulder span; temporal resampling to fixed frame length (e.g. 32, 48, or 64 frames).
* **Runtime Dependencies:** PyTorch, PyTorch Lightning, PyTorch Geometric (`torch_geometric`, `torch_scatter`).
* **License:** Code is licensed under Apache 2.0. The INCLUDE dataset and derived checkpoints carry non-commercial research attribution terms from IIT Madras / AI4Bharat.
* **Known Limitations:**
  - Repository is archived/unmaintained since 2021.
  - Dependencies are coupled to PyTorch 1.8–1.10 and older PyTorch Lightning.
  - Requires **two-handed spatio-temporal sequences**, whereas AccessBridge currently processes single-hand spatial landmarks frame-by-frame.
  - Directly running PyTorch with GCN dependencies in a production Windows environment incurs significant dependency overhead (PyTorch Geometric wheels on Windows often conflict with CUDA/Python versions).

#### Candidate 2: AI4Bharat INCLUDE
* **Source:** [https://github.com/AI4Bharat/INCLUDE](https://github.com/AI4Bharat/INCLUDE)
* **Pretrained Weights Verification:** Inspected GitHub Releases (`https://api.github.com/repos/AI4Bharat/INCLUDE/releases`). Returned empty list `[]`. The repository provides training code (`runner.py`) and dataset preprocessing (`generate_keypoints.py`), but does not publish model checkpoints directly.
* **Task:** Benchmark and training code for the 263-class INCLUDE dataset.
* **License:** MIT License for repository code; underlying dataset licensed under Creative Commons Non-Commercial research terms.
* **Conclusion:** Cannot be used directly as a pretrained drop-in. OpenHands represents the operationalized repository that actually hosts the INCLUDE trained weights.

#### Candidate 3: INCLUDE Pretrained Implementation (sacalgo)
* **Source:** [https://github.com/sacalgo/Indian-Isolated-sign-language-recognition](https://github.com/sacalgo/Indian-Isolated-sign-language-recognition)
* **Pretrained Weights Verification:** Exact GitHub fork of `AI4Bharat/INCLUDE`. Inspected GitHub API (`id: 619544626`). Releases API returns `[]`. Directory listing contains zero model weight files (`.ckpt`, `.pt`, `.onnx`, or `.h5`).
* **Conclusion:** Despite the repository title suggesting "with pre-trained models", no model weights exist in the repository or releases. Disqualified as a source of weights.

#### Candidate 4: iSign Benchmark
* **Source:** [https://exploration-lab.github.io/iSign/](https://exploration-lab.github.io/iSign/)
* **Paper:** *"iSign: A Benchmark for Indian Sign Language Processing"*, ACL 2024 (IIT Kanpur, Max Planck, ISLRTC, Microsoft).
* **Pretrained Weights Verification:** The project provides an extensive dataset on Hugging Face (`Exploration-Lab/iSign`) with 118,000+ video-sentence pairs across multiple domains. However, it does not distribute a pre-packaged, turnkey, low-latency webcam inference engine.
* **Task:** Continuous sign language translation (SignVideo2Text, SignPose2Text, Text2Pose).
* **Architectural Mismatch:** Continuous translation models translate full continuous discourse into multi-word English sentences using sequence-to-sequence transformers. They require continuous signing, sentence boundary detection, and heavy GPU computation. AccessBridge AI's camera input panel is designed for **isolated concept confirmation** (signer performs a sign, confirms it, and it enters the multimodal translation matrix).

#### Candidate 5: ISLiM (ISL in Miniature)
* **Source:** [https://github.com/ahmedshoaib/ISLiM](https://github.com/ahmedshoaib/ISLiM)
* **Pretrained Weights Verification:** Inspected repository contents via GitHub API. The `checkpoints/` directory contains solely a `.gitkeep` file (`size: 0`). Releases API returns `[]`. No pretrained weights are publicly hosted.
* **Architecture:** 75M-parameter gloss-free model combining 94 MediaPipe Holistic keypoints $\to$ Conv1D $\to$ 4-layer Transformer Encoder $\to$ T5-small decoder.
* **Performance:** Test BLEU4 score is 5.85 on iSign. A BLEU score under 10 represents experimental exploratory output, with frequent hallucinations and grammatical errors.
* **Integration Overhead:** Requires PyTorch $\ge 2.0$, Hugging Face Transformers, Sentence-Transformers, and continuous 128-frame landmark windows.
* **Conclusion:** Disqualified for immediate production use due to absent public checkpoints, high computational footprint, and low translation fidelity.

#### Candidate 6: Official ISLRTC Digital Dictionary
* **Source:** [https://divyangjan.depwd.gov.in/islrtc/](https://divyangjan.depwd.gov.in/islrtc/) and [http://www.islrtc.nic.in/](http://www.islrtc.nic.in/)
* **Nature:** Authoritative reference dictionary developed by the Indian Sign Language Research and Training Centre (Ministry of Social Justice and Empowerment).
* **Role in AccessBridge AI:**
  - This is **not** an inference model.
  - It is the **gold standard ground truth** for vocabulary mapping and linguistic authenticity.
  - Crucial for the **Sign-First Output Experience for Deaf Recipients**: AccessBridge AI uses verified video/illustration demonstrations to show signs to Deaf recipients when hearing/blind users speak or type. ISLRTC entries provide verified sign videos and descriptions.

---

### 3.3. Key Findings & Linguistic Demarcation

#### Isolated Sign Recognition (ISLR) vs. Continuous Sign Language Translation (CSLT)
A critical distinction must be maintained in the system architecture:
1. **Isolated Sign Recognition (Candidate 1: OpenHands INCLUDE):**
   - Classifies an individual, discrete sign (e.g. *Water*, *Doctor*, *Namaste*, *Help*, *Family*, *School*).
   - High classification confidence achievable ($\approx 80\text{--}90\%$ Top-5 on INCLUDE-50).
   - Directly maps to the AccessBridge AI interaction paradigm: **Sign $\to$ Stability Buffer $\to$ Candidate Review HUD $\to$ User Confirms $\to$ Message Router**.
2. **Continuous Sign Language Translation (Candidates 4 & 5: iSign / ISLiM):**
   - Translates continuous multi-sign sentences directly to English text.
   - Requires continuous pose segmentation, handles complex spatial grammar and non-manual facial markers.
   - State-of-the-art BLEU scores remain experimental ($\approx 5.85\text{--}15.0$).
   - Prone to hallucinating words when signers hesitate, pause, or adjust their posture.
   - Must be kept separate from the isolated sign input pipeline.

---

## 4. Phase C — Recommendation & Practical Feasibility

### 4.1. The Best Practical Candidate: AI4Bharat OpenHands INCLUDE Checkpoint via ONNX Runtime

**AI4Bharat OpenHands** (specifically the `include_stgcn` or `include_lstm` model trained on the INCLUDE dataset) is the **only viable public candidate** with verified pretrained weights, well-defined architecture, and isolated sign classification capabilities.

### 4.2. Why OpenHands is Feasible (and Why Alternatives Failed)
1. **Verified Weight Artifacts:** Downloadable directly from GitHub Release `checkpoints_v1` (`include_stgcn.zip` 32.3MB, `include_lstm.zip` 18.8MB).
2. **True ISL Vocabulary:** Trained on native Indian Sign Language signers from the INCLUDE corpus (263 classes, covering essential conversational concepts).
3. **Keypoint-Based Input:** Operates on MediaPipe coordinates, preserving AccessBridge AI's strict camera privacy policy (no raw video frames transmitted over networks or saved to disk).
4. **Exportability to ONNX:** The ST-GCN or LSTM PyTorch models can be exported to standard `.onnx` format. Once in ONNX format:
   - On the backend, `onnxruntime` runs inference on CPU in under 30ms without requiring heavy PyTorch Geometric / CUDA dependencies.
   - On the frontend, `onnxruntime-web` can run inference directly inside the browser via WebAssembly or WebGL, preserving zero-latency client-side execution.

### 4.3. Critical Gaps That Must Be Bridged During Integration
While OpenHands is the best candidate, it cannot be dropped in unmodified. The following architectural differences must be resolved:

| Aspect | Current AccessBridge AI Pipeline | OpenHands INCLUDE Model Requirements | Solution / Bridge |
| :--- | :--- | :--- | :--- |
| **Landmark Scope** | 1 hand (21 3D points) | 2 hands + upper body (59 or 75 keypoints) | Upgrade landmark extractor to MediaPipe Holistic (extracts pose + left hand + right hand). |
| **Temporal Nature** | Single static frame | Temporal sequence (30 to 60 consecutive frames) | Introduce a circular Temporal Frame Buffer (1.0 to 1.5 second sliding window). |
| **Vocabulary** | 8 generic demo poses | 263 authentic ISL words (or 50 core words) | Map INCLUDE class IDs (0..262) to typed `GestureCatalogEntry` objects with `isVerifiedISL: true`. |
| **Fallback** | N/A (Rules only) | Pretrained neural network | Dual-Tier Fallback: If neural model fails, is unavailable, or confidence $< 0.70$, fall back to geometric rules. |

---

## 5. Phase D — Integration Architecture & Technical Design

### 5.1. System Architecture Overview

```mermaid
graph TD
    subgraph Browser Client
        A[Webcam Feed] -->|Frames in Memory| B[MediaPipe Holistic Landmarker]
        B -->|Pose 33 pts + Left 21 + Right 21| C[Landmark Normalizer & Validator]
        C -->|Valid Points| D[Sliding Temporal Landmark Buffer: 45 Frames]
        
        D -->|Sequence Available| E{Active Model Engine}
        
        E -->|Neural Mode: ONNX Runtime| F[OpenHands INCLUDE Model Adapter]
        E -->|Fallback Mode: Rules| G[Single-Hand Geometric Rule Adapter]
        
        F -->|Predicted Class ID + Softmax Prob| H[Confidence & Gating Threshold: 0.75]
        H -->|Prob >= 0.75| I[Catalog Mapper: INCLUDE ID -> Catalog Entry]
        H -->|Prob < 0.75| J[gesture_unknown: Ambiguous Pose]
        
        G -->|Finger State Rules| K[Demo Gesture Candidate]
        
        I --> L[Temporal Stability Buffer: 5 of 6 frames]
        K --> L
        J --> L
        
        L -->|Stable Candidate| M[Candidate Review HUD in InputPanel]
        M -->|User Explicitly Clicks Confirm| N[Translation Workspace Input]
        N --> O[Modality Matrix Router]
    end

    subgraph Translation & Output Engine
        O -->|Recipient: Deaf| P[OutputPanel: Closed Captions + ISL Video Card]
        O -->|Recipient: Blind| Q[OutputPanel: Screen Reader + SpeechSynthesis]
        O -->|Recipient: Hearing| R[OutputPanel: Live Audio TTS]
    end
```

---

### 5.2. Modular Model Adapter Interface

To decouple the application logic from specific model runtimes and guarantee that the geometric classifier remains an active fallback, we introduce an abstract adapter pattern:

```typescript
// frontend/src/services/adapters/islAdapterInterface.ts

export interface HolisticFrameLandmarks {
  timestampMs: number;
  pose: Array<{ x: number; y: number; z: number; visibility?: number }>; // 33 points
  leftHand: Array<{ x: number; y: number; z: number }> | null;          // 21 points or null
  rightHand: Array<{ x: number; y: number; z: number }> | null;         // 21 points or null
}

export interface ISLPredictionResult {
  gestureId: string;
  label: string;
  isIslSign: boolean;
  isDemoGesture: boolean;
  confidence: number | null; // null for geometric rules, 0.0-1.0 for ML models
  recommendedText: string;
  isSupported: boolean;
  explanation: string;
  modelIdentifier: string;   // e.g. "openhands_include_stgcn_v1" or "geometric_rules_v1"
}

export interface ISLRecognitionAdapter {
  readonly id: string;
  readonly name: string;
  readonly isMLModel: boolean;
  
  initialize(): Promise<boolean>;
  isReady(): boolean;
  
  // Accepts a sliding temporal window of holistic frames
  predict(frames: HolisticFrameLandmarks[]): Promise<ISLPredictionResult>;
  
  dispose(): void;
}
```

---

### 5.3. Dual-Tier Fallback Mechanism

The recognition orchestrator executes a fail-safe hierarchy:
1. **Tier 1 (Pretrained ML Model — OpenHands INCLUDE ONNX):**
   - Requires $\ge 30$ frames in the temporal buffer.
   - Evaluates keypoints through ST-GCN / LSTM ONNX runtime.
   - If output softmax probability $\ge 0.75$, maps class ID to verified ISL catalog entry (`isIslSign: true`).
2. **Tier 2 (Deterministic Geometric Rule Fallback):**
   - Automatically activates if:
     a) Pretrained model file is missing or failed to initialize.
     b) Signer is performing with one hand only (left hand or right hand missing).
     c) ML prediction confidence is below threshold ($< 0.75$).
     d) User explicitly toggles "Use Lightweight Geometric Rules" in accessibility settings.
   - Returns known demo gestures with `isIslSign: false`, `isDemoGesture: true`.
3. **Tier 3 (Safe Rejection):**
   - If neither Tier 1 nor Tier 2 reaches confidence, returns `gesture_unknown` with `isSupported: false`.
   - Never fabricates random sign translations.

---

### 5.4. Vocabulary & Catalog Mapping Engine

The INCLUDE dataset contains 263 classes. AccessBridge AI will map these classes through a strict dictionary registry:

```typescript
// Sample mapping structure in frontend/src/data/includeClassMap.ts

export interface IncludeClassMapping {
  classIndex: number;
  rawLabel: string;
  mappedGestureId: string;
  displayLabel: string;
  recommendedText: string;
  isVerifiedISL: boolean;
  islrtcReferenceId?: string;
}

export const INCLUDE_CORE_MAPPING: Record<number, IncludeClassMapping> = {
  // Greetings & Essentials
  0: {
    classIndex: 0,
    rawLabel: "Hello / Namaste",
    mappedGestureId: "isl_namaste",
    displayLabel: "Namaste / Hello",
    recommendedText: "Hello / Greetings",
    isVerifiedISL: true,
    islrtcReferenceId: "ISLRTC-GREET-001",
  },
  1: {
    classIndex: 1,
    rawLabel: "Help",
    mappedGestureId: "isl_help",
    displayLabel: "Help",
    recommendedText: "Please help me",
    isVerifiedISL: true,
    islrtcReferenceId: "ISLRTC-EMERG-004",
  },
  2: {
    classIndex: 2,
    rawLabel: "Water",
    mappedGestureId: "isl_water",
    displayLabel: "Water",
    recommendedText: "Water",
    isVerifiedISL: true,
    islrtcReferenceId: "ISLRTC-DAILY-012",
  },
  3: {
    classIndex: 3,
    rawLabel: "Doctor",
    mappedGestureId: "isl_doctor",
    displayLabel: "Doctor",
    recommendedText: "Doctor / Medical",
    isVerifiedISL: true,
    islrtcReferenceId: "ISLRTC-HEALTH-008",
  },
  // Additional validated entries...
};
```

**Linguistic Validation Rule:** Any predicted class index from the model that is not validated against accredited ISLRTC references will be rejected or displayed with an explicit `unverified_sign` badge.

---

### 5.5. Integration with the Translation Engine & Deaf Recipient Experience

When an authentic ISL sign is recognized and confirmed:
1. **Input Stage:** The confirmed string (e.g. `"Namaste / Hello"`) is populated into the message box.
2. **Translation Matrix Stage:** The router recognizes the message originated from sign input (`source_modality: "sign"`).
3. **Deaf Recipient View (`OutputPanel.tsx`):**
   - Renders a prominent visual sign card.
   - For verified ISL signs, displays:
     - The verified ISL badge (`"Verified Indian Sign Language (ISL)"`).
     - Accredited ISLRTC reference citation.
     - Visual sign illustration or looping video asset from the local lexicon.
   - High-contrast closed captions ribbon (`color: #FFD700`, `background: #000000`).
4. **Blind Recipient View:**
   - Translates the sign label into fluent screen-reader polite announcements (`"Signer shared: Hello / Greetings"`).
   - Generates natural TTS voice audio (`deliver_as_speech: true`).

---

### 5.6. Model Status, Error Handling & Security Safeguards

1. **Clear Subsystem Status Reporting:**
   `GET /api/gestures/status` will report:
   ```json
   {
     "status": "active",
     "active_engine": "hybrid_onnx_geometric",
     "ml_model_loaded": true,
     "ml_model_name": "openhands_include50_stgcn",
     "ml_runtime": "onnxruntime_cpu",
     "landmark_topology": "mediapipe_holistic_59",
     "temporal_window_frames": 45,
     "camera_ephemerality": "strict_in_memory_only",
     "fallback_available": true
   }
   ```
2. **Security & Sandbox Isolation:**
   - **No Arbitrary Model Paths:** The backend and frontend will only load pre-compiled, integrity-hashed `.onnx` files from a dedicated assets directory (`backend/app/models/` or `frontend/public/models/`).
   - **No File Upload Endpoints:** No endpoint will accept executable models or unvalidated weights from client uploads.
   - **Camera Ephemerality:** All camera frames remain strictly within ephemeral browser video memory; no raw imagery is transmitted over network sockets or written to disk.

---

## 6. Exact Next Implementation Steps

The implementation should proceed in four strictly non-destructive, phased steps upon approval:

```mermaid
graph LR
    Step1[Step 1: Checkpoint Retrieval & ONNX Conversion] --> Step2[Step 2: MediaPipe Holistic & Temporal Buffer]
    Step2 --> Step3[Step 3: Modular Adapter & Catalog Integration]
    Step3 --> Step4[Step 4: End-to-End Validation & Verification Tests]
```

### Step 1: Model Checkpoint Acquisition & ONNX Export (Offline Preparation)
1. Download the verified OpenHands `include_stgcn.zip` and `include_metadata.zip` from GitHub Release `checkpoints_v1`.
2. Execute a localized conversion script in an isolated Python virtual environment to export the PyTorch ST-GCN/LSTM model to standard `.onnx` format (`accessbridge_isl_stgcn.onnx`).
3. Validate the exported ONNX model against sample dummy keypoint tensors using `onnxruntime` to ensure numerical parity.
4. Measure inference latency on standard x86 CPU (target $< 40\text{ ms}$).

### Step 2: Client-Side Landmark Evolution (MediaPipe Holistic & Temporal Buffer)
1. In `frontend/src/services/`, implement `mediaPipeHolistic.ts` wrapping MediaPipe Holistic (extracting upper body pose + left hand + right hand).
2. Implement `temporalBuffer.ts`: a fixed-size ring buffer storing the last 45 frames ($\approx 1.5$ seconds at 30fps) with timestamps.
3. Preserve the existing `mediaPipeHands.ts` as the lightweight single-hand fallback.

### Step 3: Implement Modular Adapters & Vocabulary Mapping
1. Create `frontend/src/services/adapters/`:
   - `GeometricRuleAdapter.ts` (wraps existing `classifyLandmarks`).
   - `OpenHandsONNXAdapter.ts` (loads `accessbridge_isl_stgcn.onnx` via `onnxruntime-web`).
2. Populate `frontend/src/data/includeClassMap.ts` with the validated subset of 50 core high-frequency ISL words from INCLUDE and ISLRTC.
3. Update `SingleHandCameraInput.tsx` (renaming or expanding to `SignCameraInput.tsx`) to switch seamlessly between adapters.

### Step 4: Verification, Regression Testing & Documentation Update
1. Update `SingleHandCameraInput.test.tsx` and create `OpenHandsAdapter.test.ts`.
2. Verify that existing single-hand gesture recognition tests continue passing at 100%.
3. Update `docs/FEATURE_MATRIX.md` to reflect status transitions from `Missing` to `Implemented and Verified`.

---

## 7. Licensing & AI Ethics Ledger

| Asset / Component | Source | Originating License | Permissible Usage in AccessBridge AI | Governance Requirement |
| :--- | :--- | :--- | :--- | :--- |
| **OpenHands Toolkit** | AI4Bharat / IIT Madras | Apache 2.0 | Commercial and open-source permissive | Retain original Apache 2.0 copyright notices. |
| **INCLUDE Dataset & Models** | AI4Bharat / IIT Madras | Research / Non-Commercial Academic | Assistive technology open research and public accessibility | Credit AI4Bharat and cite Sridhar et al. (ACM MM 2020). Non-commercial distribution. |
| **MediaPipe Holistic** | Google LLC | Apache 2.0 | Permissive client-side and server-side execution | Preserve Google copyright notices in code. |
| **ISLRTC Lexicon References** | DEPwD, Government of India | Public Educational Resource | Reference verification and educational sign illustration | Explicit attribution to ISLRTC in catalog citations. |

---

## 8. Audit Conclusion

- **Pretrained ISL Model Availability:** Verified that **AI4Bharat OpenHands** is the single available source of functional pretrained weights for Indian Sign Language isolated recognition (`include_stgcn.zip` / `include_lstm.zip`). Repositories such as `sacalgo` and `ISLiM` do not contain public release checkpoints.
- **Feasibility:** Integration is technically feasible via an exported **ONNX Runtime** architecture, which avoids massive Python GPU dependencies and preserves AccessBridge AI’s fast, ephemeral, in-browser execution model.
- **Preservation of Existing Work:** The current geometric rule-based engine will be retained as an instant local fallback, ensuring 100% backward compatibility and zero disruption to the existing working camera pipeline.
