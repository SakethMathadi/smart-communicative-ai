# AccessBridge AI — Data and License Audit

**Version:** 1.0.0  
**Audit Date:** 2026-10-25  
**Compliance Standard:** Open-Source Software Licensing & Ethical Dataset Governance  

---

## 1. Software Dependency License Matrix

All software components proposed for the AccessBridge AI stack are audited below to guarantee compatibility with open-source and permissible distribution.

| Component / Library | Domain | Primary License | Permissible Usage & Constraints |
| :--- | :--- | :--- | :--- |
| **FastAPI** | Backend Web Framework | MIT | Fully permissive; preserve copyright notice. |
| **Pydantic v2** | Data Validation | MIT | Fully permissive. |
| **Uvicorn / Starlette** | ASGI Server Engine | BSD 3-Clause | Fully permissive; retain copyright text. |
| **aiosqlite / SQLite3** | Local Async Database | MIT / Public Domain | Zero restriction; embedded local storage. |
| **React 18** | Frontend UI Library | MIT | Fully permissive. |
| **Vite** | Build Tool & Dev Server | MIT | Fully permissive. |
| **TypeScript** | Type-Safe Language | Apache 2.0 | Permissive with patent grant clauses. |
| **MediaPipe (Google)** | Vision Landmark Tracking | Apache 2.0 | Permissive; supports client-side WebAssembly execution. |
| **OpenCV (opencv-python)** | Image/Video Processing | Apache 2.0 | Permissive; standard computer vision library. |
| **Faster-Whisper** | Local Speech-to-Text | MIT | Permissive; wraps OpenAI Whisper via CTranslate2. |
| **Piper TTS** | Local Text-to-Speech | MIT | Fast, local neural speech synthesis; permissive. |
| **axe-core** | Accessibility Testing | MPL 2.0 | Permissive Mozilla Public License for automated testing. |

---

## 2. Indian Sign Language (ISL) Datasets & Linguistic Integrity

### 2.1. Strict Distinction: ISL vs. ASL
* **Mandatory Rule:** American Sign Language (ASL) and Indian Sign Language (ISL) are completely distinct languages with different vocabularies, grammatical structures, and manual alphabets (ASL is predominantly one-handed; ISL uses a two-handed manual alphabet).
* **Policy:** No ASL datasets (e.g. WLASL, MS-ASL) may be introduced or disguised as ISL in AccessBridge AI. Combining or cross-training them without explicit linguistic modeling compromises utility for Deaf Indian users.

### 2.2. Audited ISL Datasets and Resources

1. **INCLUDE Dataset (Indian Sign Language Dataset):**
   * *Source:* Indian Institute of Technology (IIT) Madras / IEEE CVPR.
   * *Content:* Over 4,200 videos spanning 263 isolated word classes recorded by native Deaf signers across multiple angles and lighting environments.
   * *License / Access:* Academic and non-commercial research use. Permitted for feature extraction, landmark baseline benchmarking, and validation.
   * *Ethical Compliance:* Participants gave explicit consent for assistive technology research.

2. **ISLRTC (Indian Sign Language Research and Training Centre) Lexicon:**
   * *Source:* Ministry of Social Justice and Empowerment, Government of India.
   * *Content:* Standardized 10,000-word ISL digital dictionary.
   * *License / Access:* Government public educational resource. Video references utilized strictly for educational, accessible public demonstration and reference verification.

3. **Curated In-House Landmark Benchmarks:**
   * *Content:* Synthesized 3D landmark trajectories extracted using MediaPipe from consented native ISL demonstrations.
   * *Licensing:* Clean, original project-generated landmark representations released under Apache 2.0.

### 2.3. Phase 3 Single-Hand Gesture Recognition Audit & ISL Boundary
* **Initial Demo Vocabulary:** 8 static hand poses (Open Palm, Closed Fist, Pointing Up, Two Fingers V-Shape, Thumbs Up, Three Fingers, Pinky Raised, Horns).
* **Linguistic Categorization:** Audited and strictly categorized as **Generic Demo Gestures** (`is_demo_gesture: true`, `is_isl_sign: false`).
* **Governance Prohibition:** No demo gesture may be translated as an ISL sign without explicit vetting from ISLRTC or an accredited Deaf linguistic consultant.
* **Computer Vision Dependencies:**
  - Google MediaPipe Hands (Apache 2.0): Used for 21-point 3D landmark extraction.
  - OpenCV (`opencv-python`, Apache 2.0): Used for camera frame preprocessing.
* **Camera Privacy Compliance:** All webcam frames are processed strictly in ephemeral device memory. Zero raw frames or recordings are written to disk or transmitted to remote servers.

---

## 3. Augmentative & Alternative Communication (AAC) Assets

Non-speaking individuals rely heavily on visual symbol systems for cognitive ease and rapid communication. The following symbol sets were audited for inclusion:

1. **Mulberry Symbols:**
   * *License:* Creative Commons Attribution-ShareAlike 2.0 UK (CC BY-SA 2.0 UK).
   * *Audit Determination:* **Approved.** High clarity vector pictograms created specifically for AAC applications. Attribution included in documentation.

2. **ARASAAC (Aragonese Center of Augmentative and Alternative Communication):**
   * *License:* Creative Commons Attribution-NonCommercial-ShareAlike (CC BY-NC-SA 3.0).
   * *Audit Determination:* **Conditionally Approved** for non-commercial open-source distribution with appropriate authorship attribution.

3. **Openclipart / Accessible Public Domain Icons:**
   * *License:* Creative Commons Zero (CC0) / Public Domain.
   * *Audit Determination:* **Approved without restriction.** Used for primary navigational buttons, system actions, and utility controls.

---

## 4. Audio & Voice Assets Audit

1. **System Native Voices (Web Speech API):**
   * *Distribution:* Shipped natively within host operating systems (Windows SAPI/OneCore, macOS/iOS VoiceOver, Android Speech Services).
   * *License:* Covered under host OS end-user license agreement; zero redistribution liability for AccessBridge AI.

2. **Piper Pretrained Voices (Local Offline TTS):**
   * *Distribution:* High-quality open neural voices trained on public datasets (LibriTTS, VCTK).
   * *License:* Public Domain / CC0 / MIT (voice-specific checkpoints verified prior to bundling).

---

## 5. Compliance Checklist & Prohibitions

- [x] Zero GPLv3 or copyleft infection in core proprietary application logic.
- [x] No scraping of copyrighted closed-source commercial sign repositories.
- [x] Clear demarcation between open-source code and third-party media assets.
- [x] Attribution ledger maintained in `frontend/src/assets/ATTRIBUTIONS.md`.
