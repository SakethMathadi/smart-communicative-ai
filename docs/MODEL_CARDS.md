# AccessBridge AI — Model Cards & AI Governance

**Version:** 1.0.0  
**Compliance Standard:** Responsible AI Governance & Transparency Guidelines  
**Target Domain:** Accessible Multimodal Assistive Technology  

---

## 1. Overview and Engineering Ethics

AccessBridge AI employs targeted machine learning models and heuristics to facilitate multimodal communication. In accordance with ethical AI standards:
1. **Real Inference vs. Lookups:** We explicitly differentiate statistical machine learning models from rule-based heuristic tokenizers, dictionary retrievals, and simulation mocks.
2. **No Medical or Legal Claims:** Models are designed strictly for interpersonal conversational assistance. They must never be deployed for emergency dispatch, medical diagnosis, or legal proceedings without certified human interpreters.
3. **Linguistic Respect for Sign Language:** Indian Sign Language (ISL) is a complete natural visual language with rich spatial syntax, two-handed configurations, and non-manual expressions. It is not an encoded cipher of English.

---

## 2. Model Card 1: Indian Sign Language (ISL) Landmark Classifier

### 2.1. Model Summary
* **Model Name:** `AccessBridge-ISL-LandmarkNet`
* **Version:** 1.0.0 (Candidate Architecture)
* **Model Type:** Spatial Multi-Layer Perceptron (MLP) / Lightweight 1D-CNN with Temporal Landmark Buffer
* **Framework:** PyTorch / ONNX Runtime / TensorFlow Lite (WebAssembly client-side execution)
* **Input Representation:** 126-dimensional normalized floating-point coordinate vector (21 3D hand landmarks $\times$ 2 hands $\times$ $(x, y, z)$ coordinates), augmented by upper-body pose keypoints (shoulders, nose, elbows).

### 2.2. Intended Use
* **Primary Task:** Classification of isolated Indian Sign Language signs and two-handed manual fingerspelling (A–Z, 0–9, and high-frequency communication concepts like *Hello*, *Thank You*, *Help*, *Water*, *Yes*, *No*, *Please*, *Doctor*, *Food*).
* **Target Users:** Deaf individuals using camera-based input to communicate with hearing or blind individuals.
* **Operational Environment:** Real-time webcam streams on desktop and mobile web browsers at $\ge 20\text{ fps}$.

### 2.3. Out-of-Scope & Prohibited Uses
* Continuous, unconstrained conversational translation of fast natural ISL discourse without sign separation.
* Medical emergency interpretation or critical legal testimony translation.
* Use in poor illumination conditions ($< 50\text{ lux}$) or with significant camera motion blur.

### 2.4. Limitations & Edge Cases
* **Occlusion:** Two-handed signs where one hand occludes the other can degrade MediaPipe landmark tracking.
* **Sign Variation:** Regional dialects of ISL across northern, southern, and eastern India exhibit lexical differences.
* **False Positives:** Non-signing natural hand gestures during conversation may trigger false detections. Mitigated by an explicit "Sign Mode Toggle" and an activation threshold $\ge 0.82$.

### 2.5. Training Data & Ethics
* **Target Datasets:** Curated open landmark recordings adhering to ethical consent from Deaf ISL contributors (e.g. INCLUDE dataset subsets or institutional open ISL repositories).
* **Skin Tone & Diversity:** Must be evaluated across all Fitzpatrick skin tone scales (Type I through VI) to ensure MediaPipe hand segmentation does not exhibit demographic bias.

---

## 3. Model Card 2: Speech-to-Text (STT) Engine

### 3.1. Model Summary
* **Primary Layer:** Web Speech API (`webkitSpeechRecognition` / `SpeechRecognition`) executing on client OS.
* **Local Offline Fallback:** `Faster-Whisper` (quantized `base.en` / `small` Whisper model running via CTranslate2).
* **Input:** 16kHz mono audio stream from device microphone.
* **Output:** Continuous text stream with interim hypothesis and finalized token strings.

### 3.2. Intended Use
* Converting spoken speech from hearing or blind participants into clean text for live captions, screen reader outputs, and ISL gloss lookup.
* Robust transcription of Indian English accents and conversational speech.

### 3.3. Performance & Latency
* **Client Web Speech:** Latency $< 200\text{ ms}$; zero CPU overhead on server.
* **Faster-Whisper Fallback:** Real-time factor (RTF) $\approx 0.15$ on modern multi-core CPU; latency $< 400\text{ ms}$ for 2-second audio buffers.

### 3.4. Limitations
* **Acoustic Noise:** Accuracy degrades in high-noise environments ($< 15\text{ dB SNR}$).
* **Non-Standard Speech:** Individuals with severe dysarthria or speech motor impairments may experience higher word error rates (WER); such users are directed toward the AAC board.

---

## 4. Model Card 3: Text-to-Speech (TTS) Engine

### 4.1. Model Summary
* **Primary Layer:** Web Speech Synthesis (`window.speechSynthesis`) leveraging native system voices.
* **High-Fidelity Offline Fallback:** `Piper TTS` (lightweight VITS neural speech synthesizer).
* **Input:** Normalized plain text strings.
* **Output:** Audible speech waveform rendered through device audio hardware.

### 4.2. Intended Use
* Voicing messages generated by Deaf users (via ISL or typing) or non-speaking users (via AAC board) for hearing or blind conversation partners.
* Accessible screen announcements when separate from screen readers.

### 4.3. Controls & Accessibility
* User-configurable pitch ($0.5\text{x} - 1.5\text{x}$), rate ($0.75\text{x} - 2.0\text{x}$), and volume.
* Hard interruption: pressing `Escape` or activating "Mute/Stop Audio" immediately flushes audio buffers.

---

## 5. Model Card 4: ISL Gloss Synthesis & Video Lexicon Retrieval

### 5.1. System Summary (Rule-Based NLP + Curated Media Lexicon)
* **Architecture:** Deterministic Semantic Lemmatizer + ISL Gloss Dictionary Index.
* **Note:** This component is **not** an opaque deep generative video model. It is a deterministic, verified retrieval system that ensures visual fidelity and cultural accuracy.

### 5.2. Operational Mechanism
1. **Sentence Normalization:** Lowercase, strip stop words and grammatical inflections that do not exist in ISL grammar.
2. **Gloss Matching:** Map tokens to verified Indian Sign Language video dictionary entries.
3. **Out-of-Vocabulary Chaining:** Unknown words are split into character sequences for two-handed ISL fingerspelling video playback.
4. **Delivery:** HTML5 responsive canvas with video looping, pause, and speed adjustments.

### 5.3. Rationale for Curated Retrieval over Generative Video
* Modern diffusion/generative video models frequently hallucinate hand geometry, extra fingers, or distorted palm orientations, which invalidates the linguistic meaning of signs.
* High-definition recordings of certified human signers guarantee grammatical correctness, respect for Deaf culture, and reliable comprehension.

---

## 6. Model Card 5: Single-Hand Geometric Rule-Based Gesture Classifier

### 6.1. System Summary
* **Model Name:** `AccessBridge-SingleHand-GeoRule-Classifier`
* **Version:** 1.3.0 (Phase 3.3 Landmark Fix & Workflow Integration)
* **Model Type:** MediaPipe Hands ML Landmark Extraction + Deterministic Geometric Rule Engine on Normalized 3D Hand Landmarks
* **Execution Environment:** In-Browser Client-Side Web Video Canvas via Google MediaPipe Hands ML Solution & Python FastAPI Verification Endpoint (`POST /api/gestures/classify`)
* **Input Representation:** 21 3D hand keypoints $(x, y, z)$ normalized to wrist origin $(0, 0, 0)$ and scaled by wrist-to-middle-MCP distance.
* **Landmark Topology:** Official 21-pair MediaPipe connection topology (palm perimeter ring `[0,1],[0,5],[5,9],[9,13],[13,17],[0,17]` + 5 digit chains; internal cross-palm spokes eliminated).
* **Validation Guards:** Strict non-zero hand scale check ($d(\text{wrist}, \text{middle\_mcp}) \ge 0.02$) and NaN/missing value rejection. If no hand is present, canvas is cleared to transparent and no body skeleton is drawn.
* **Output:** Gesture ID, descriptive label, linguistic categorization (`isDemoGesture: true`, `isIslSign: false`), finger extension states, and structured rule explanation.

### 6.2. Intended Use & Scope
* **Primary Task:** Controlled demonstration of single-hand camera-based gesture recognition in interpersonal communication scenarios.
* **Supported Vocabulary (8 Generic Demo Gestures):**
  1. Open Palm (`gesture_open_palm`): All 5 fingers extended.
  2. Closed Fist (`gesture_closed_fist`): All 5 fingers folded.
  3. Pointing Up (`gesture_pointing_up`): Index extended; others folded.
  4. Two Fingers V-Shape (`gesture_victory_v`): Index and middle extended; others folded.
  5. Thumbs Up (`gesture_thumbs_up`): Thumb extended upright ($y_{\text{tip}} < y_{\text{mcp}}$); others folded.
  6. Three Fingers (`gesture_three_w`): Index, middle, ring extended; pinky folded.
  7. Pinky Raised (`gesture_pinky_up`): Pinky extended; others folded.
  8. Horns (`gesture_horns`): Index and pinky extended; middle and ring folded.
* **Out-of-Vocabulary Class:** Rejects non-matching or ambiguous poses with `gesture_unknown` (`isSupported: false`).
* **Visual Output & Catalog Integration:** Confirmed gestures route directly into the single-session translation workspace, displaying high-contrast PNG illustrations and honest unmapped notices in the right output panel.

### 6.3. Linguistic Ethics & Governance
* **Explicit Distinction:** This classifier is strictly documented as recognizing **Generic Demo Gestures**, not Indian Sign Language (ISL).
* **Rationale:** ISL is a natural visual language featuring two-handed signs, spatial movement trajectories, and facial non-manual expressions. Mapping static one-hand gestures to arbitrary natural-language words without certified linguistic backing would misrepresent ISL.
* **Confidence Transparency:** No fabricated probabilistic scores are generated for deterministic geometric rules; detection stability is reported via a multi-frame consensus buffer (5 of 6 frames agreement).

### 6.4. Limitations & Edge Cases
* **Occlusion & Lighting:** Drastic shadowing or backlighting impairs hand edge detection.
* **Rotational Bounds:** Hand must be oriented generally upright toward the camera within $\pm 35^\circ$ of vertical.
* **User Confirmation:** Requires explicit user button click ("Confirm Gesture") before forwarding text to the translation engine, preventing unintentional message transmission.
* **Webcam Verification:** Geometric calculations and landmark topologies are verified via automated suites; live physical camera overlay verification requires user testing with real hardware.


