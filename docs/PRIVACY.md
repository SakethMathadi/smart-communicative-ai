# AccessBridge AI — Privacy and Data Protection Architecture

**Version:** 1.0.0  
**Status:** Approved Privacy Framework  
**Guiding Principle:** Privacy-by-Design & Zero-Retention Architecture  

---

## 1. Core Privacy Tenets

Communication between individuals with disabilities frequently involves deeply personal, health-related, and emotional conversations. AccessBridge AI enforces strict architectural guardrails to ensure that no participant's sensitive data, biometric markers, or conversational logs are exposed, exploited, or retained without unambiguous, revocable consent.

```
+--------------------------------------------------------------------------------------------------+
|                               PRIVACY-BY-DESIGN DATA BOUNDARY                                    |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|   USER DEVICE (Local Execution Sandbox)                                                          |
|   +------------------------------------------------------------------------------------------+   |
|   | [ Camera Video ]  ---> In-Memory MediaPipe Tracking ---> Normalized 3D Keypoints        |   |
|   |                        (Raw video frame discarded)         (Ephemeral inference only)    |   |
|   |                                                                                          |   |
|   | [ Microphone ]    ---> Rolling 2-sec Audio Buffer  ---> Text Tokens                      |   |
|   |                        (Audio stream discarded)            (In-Memory Transient Session) |   |
|   +------------------------------------------------------------------------------------------+   |
|                                           |                                                      |
|                             Zero External Cloud Storage                                          |
|                             Zero Third-Party Telemetry                                           |
|                             Zero Raw Biometric Logging                                           |
|                                           v                                                      |
|   +------------------------------------------------------------------------------------------+   |
|   | LOCAL APPLICATION DATABASE (Localhost SQLite)                                            |   |
|   | - User UI preferences (Contrast, speech speed, font scale)                               |   |
|   | - Custom AAC phrases (saved locally on device)                                           |   |
|   | - Message Retention: NONE by default (Session Wipe on Exit)                              |   |
+---+------------------------------------------------------------------------------------------+---+
```

---

## 2. Multimodal Data Handling Protocols

### 2.1. Camera and Video Stream Ephemerality
1. **Client-Side Processing:** MediaPipe landmark detection executes directly within the client browser via WebAssembly.
2. **Immediate Frame Destruction:** Video frames captured by the browser camera API are processed in memory and immediately garbage collected. No frames are encoded to video files or saved to persistent storage.
3. **No Biometric Identification:** 3D hand and pose landmarks are used strictly to detect relative geometric configurations of signs. Facial landmark analysis does not perform facial recognition, iris scanning, or identity verification.

### 2.2. Microphone Audio Stream Ephemerality
1. **Transient Buffering:** Microphone audio chunks are kept in memory only for the duration of the transcription window (2–3 seconds).
2. **Local Transcription Priority:** The primary speech recognition engine utilizes native operating system speech APIs on the user's device. When the backend fallback (Faster-Whisper) is engaged, audio is transferred over a local loopback WebSocket (`ws://localhost:...`) and destroyed after token generation.

### 2.3. Zero-Retention Conversation Mode (Default)
1. **In-Memory Sessions:** All messages exchanged during a communication session reside exclusively in ephemeral application memory.
2. **Session Termination Purge:** When a session is closed or the browser tab is refreshed, the entire in-memory message history is securely purged.
3. **Opt-In Transcript Export:** If participants require a record of their conversation (e.g., for personal reference), the application provides a client-side "Export Transcript" button that generates a local `.txt` or `.json` file directly on their device.

---

## 3. Data Storage & Local Persistence

1. **User Preferences Storage:**
   * Accessibility choices (contrast mode, font scale, voice rate, preferred input/output modalities) and custom AAC phrases are stored in a local SQLite file (`accessbridge.db`) or browser `localStorage`.
   * Stored configurations contain **no personal identifiable information (PII)** or biometric templates.

2. **Database Cleanliness & Deletion Rights:**
   * Users can click "Reset All Data" in the Settings panel at any time. This action issues an immediate `VACUUM` and purge of the local SQLite database.

---

## 4. Regulatory Alignment

AccessBridge AI is engineered to comply with international and domestic data protection frameworks:

* **India Digital Personal Data Protection Act (DPDP Act 2023):**
  * *Purpose Limitation:* Data is processed exclusively for real-time accessibility translation.
  * *Data Minimization:* Raw video/audio is discarded immediately.
  * *Notice and Consent:* Explicit permission prompts precede camera or microphone activation.
* **General Data Protection Regulation (GDPR - EU 2016/679):**
  * *Article 9 (Special Category Data):* Data concerning health or disability is safeguarded with technical isolation and non-retention.
  * *Article 17 (Right to Erasure):* Default zero-retention provides continuous data erasure.

---

## 5. Security Safeguards

1. **Local Network Isolation:** Backend services bind to `127.0.0.1` by default to prevent unauthorized network exposure on public interfaces.
2. **No Third-Party Trackers:** Zero Google Analytics, Facebook Pixels, or telemetry SDKs are embedded in the codebase.
3. **Content Security Policy (CSP):** Strict HTTP headers restricting camera and microphone access to the verified application origin.
