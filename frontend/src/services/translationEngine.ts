/**
 * AccessBridge AI — Central Translation Engine and Modality Broker
 * 
 * Implements the universal translation pipeline:
 * INPUT (Left) -> TRANSLATION ENGINE (Center) -> OUTPUT (Right)
 * 
 * Features:
 * - 6 Communication Scenarios (12 bidirectional pairings)
 * - Curated ISL media catalog lookup (identical to backend catalog)
 * - Client-side fallback router (identical to backend router)
 * - Real speech recognition & speech synthesis helpers
 * - Transparent status indicators and honest fallbacks
 */

import {
  RoleProfile,
  InputModality,
  OutputModality,
  ParticipantPreferences,
  RoutingOutput,
} from './api';

// ============================================================================
// 1. Curated Indian Sign Language (ISL) Catalog
// ============================================================================

export interface SignCatalogEntry {
  catalog_id: string;
  gloss: string;
  description: string;
  keywords: string[];
  media_url: string;
}

export const SIGN_CATALOG: Record<string, SignCatalogEntry> = {
  isl_hello: {
    catalog_id: 'isl_hello',
    gloss: 'HELLO',
    description: 'Open flat right hand moves outward from forehead in a saluting arc',
    keywords: ['hello', 'hi', 'hey', 'greetings', 'namaste'],
    media_url: '/assets/isl/signs/hello.mp4',
  },
  isl_thank_you: {
    catalog_id: 'isl_thank_you',
    gloss: 'THANK-YOU',
    description: 'Fingertips touch chin and move forward and down toward partner',
    keywords: ['thank you', 'thanks', 'thankyou', 'dhanyavaad', 'grateful'],
    media_url: '/assets/isl/signs/thank_you.mp4',
  },
  isl_help: {
    catalog_id: 'isl_help',
    gloss: 'HELP',
    description: 'Closed fist with thumb upright placed on open flat supporting palm and lifted upward',
    keywords: ['help', 'please help', 'assist', 'assistance', 'emergency'],
    media_url: '/assets/isl/signs/help.mp4',
  },
  isl_yes: {
    catalog_id: 'isl_yes',
    gloss: 'YES',
    description: 'Closed fist nods up and down at wrist like a head nodding',
    keywords: ['yes', 'yeah', 'yep', 'correct', 'agree', 'haan'],
    media_url: '/assets/isl/signs/yes.mp4',
  },
  isl_no: {
    catalog_id: 'isl_no',
    gloss: 'NO',
    description: 'Index and middle fingers snap down against thumb',
    keywords: ['no', 'nope', 'nahi', 'incorrect', 'disagree'],
    media_url: '/assets/isl/signs/no.mp4',
  },
  isl_water: {
    catalog_id: 'isl_water',
    gloss: 'WATER',
    description: 'W-handshape index, middle, and ring fingers tap gently against chin',
    keywords: ['water', 'drink water', 'paani'],
    media_url: '/assets/isl/signs/water.mp4',
  },
  isl_doctor: {
    catalog_id: 'isl_doctor',
    gloss: 'DOCTOR',
    description: 'Fingertips tap inside of non-dominant wrist checking radial pulse',
    keywords: ['doctor', 'hospital', 'clinic', 'physician', 'medic'],
    media_url: '/assets/isl/signs/doctor.mp4',
  },
  isl_please: {
    catalog_id: 'isl_please',
    gloss: 'PLEASE',
    description: 'Flat palm rubs in gentle circular motion over the chest',
    keywords: ['please', 'kripya', 'request'],
    media_url: '/assets/isl/signs/please.mp4',
  },
  isl_pain: {
    catalog_id: 'isl_pain',
    gloss: 'PAIN',
    description: 'Two index fingers jab toward each other with tense facial grimace',
    keywords: ['pain', 'hurt', 'hurting', 'ache', 'dard'],
    media_url: '/assets/isl/signs/pain.mp4',
  },
  isl_food: {
    catalog_id: 'isl_food',
    gloss: 'FOOD',
    description: 'Flattened O-hand brings food toward mouth twice',
    keywords: ['food', 'eat', 'eating', 'hungry', 'meal', 'khana'],
    media_url: '/assets/isl/signs/food.mp4',
  },
  isl_good_morning: {
    catalog_id: 'isl_good_morning',
    gloss: 'GOOD-MORNING',
    description: 'Sign for GOOD followed by sun rising over horizontal arm',
    keywords: ['good morning', 'morning'],
    media_url: '/assets/isl/signs/good_morning.mp4',
  },
  isl_stop: {
    catalog_id: 'isl_stop',
    gloss: 'STOP',
    description: 'Open hand comes down sharply edge-first onto open flat palm',
    keywords: ['stop', 'halt', 'pause', 'wait'],
    media_url: '/assets/isl/signs/stop.mp4',
  },
};

export function normalizeTextForLookup(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .trim();
}

export function lookupSignMedia(text: string): SignCatalogEntry | null {
  const normalized = normalizeTextForLookup(text);
  if (!normalized) return null;

  for (const entry of Object.values(SIGN_CATALOG)) {
    for (const kw of entry.keywords) {
      const normKw = normalizeTextForLookup(kw);
      if (normalized === normKw) return entry;
      // Substring match for discrete phrase
      if (` ${normalized} `.includes(` ${normKw} `)) {
        return entry;
      }
    }
  }
  return null;
}

// ============================================================================
// 2. Communication Scenarios Presets (6 Pairings, Bidirectional = 12 Presets)
// ============================================================================

export interface ScenarioPreset {
  id: string;
  name: string;
  senderRole: RoleProfile;
  recipientRole: RoleProfile;
  defaultInput: InputModality;
  defaultOutput: OutputModality;
  summary: string;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'deaf_to_blind',
    name: 'Deaf → Blind',
    senderRole: 'deaf',
    recipientRole: 'blind',
    defaultInput: 'text',
    defaultOutput: 'speech',
    summary: 'Sender inputs text/sign → System routes to screen reader text & spoken TTS audio',
  },
  {
    id: 'blind_to_deaf',
    name: 'Blind → Deaf',
    senderRole: 'blind',
    recipientRole: 'deaf',
    defaultInput: 'speech',
    defaultOutput: 'text',
    summary: 'Sender inputs speech/text → System routes to readable text captions & ISL video',
  },
  {
    id: 'non_speaking_to_hearing',
    name: 'Non-speaking → Hearing',
    senderRole: 'non_speaking',
    recipientRole: 'hearing',
    defaultInput: 'text',
    defaultOutput: 'speech',
    summary: 'Sender inputs text/AAC → System synthesizes spoken voice audio for hearing recipient',
  },
  {
    id: 'hearing_to_non_speaking',
    name: 'Hearing → Non-speaking',
    senderRole: 'hearing',
    recipientRole: 'non_speaking',
    defaultInput: 'speech',
    defaultOutput: 'text',
    summary: 'Sender speaks or types → System routes to accessible captions and readable screen text',
  },
  {
    id: 'deaf_to_hearing',
    name: 'Deaf → Hearing',
    senderRole: 'deaf',
    recipientRole: 'hearing',
    defaultInput: 'text',
    defaultOutput: 'speech',
    summary: 'Sender types or signs → System plays spoken voice and displays clean text',
  },
  {
    id: 'hearing_to_deaf',
    name: 'Hearing → Deaf',
    senderRole: 'hearing',
    recipientRole: 'deaf',
    defaultInput: 'speech',
    defaultOutput: 'text',
    summary: 'Sender speaks naturally → System converts to live captions and ISL video clips',
  },
  {
    id: 'blind_to_hearing',
    name: 'Blind → Hearing',
    senderRole: 'blind',
    recipientRole: 'hearing',
    defaultInput: 'speech',
    defaultOutput: 'speech',
    summary: 'Sender dictates voice or text → Spoken audio and text are delivered',
  },
  {
    id: 'hearing_to_blind',
    name: 'Hearing → Blind',
    senderRole: 'hearing',
    recipientRole: 'blind',
    defaultInput: 'speech',
    defaultOutput: 'speech',
    summary: 'Sender speaks or types → Read aloud via speech synthesis and screen reader announcements',
  },
  {
    id: 'non_speaking_to_deaf',
    name: 'Non-speaking → Deaf',
    senderRole: 'non_speaking',
    recipientRole: 'deaf',
    defaultInput: 'text',
    defaultOutput: 'text',
    summary: 'Sender types or uses AAC chips → Delivered as accessible text captions & ISL clips',
  },
  {
    id: 'deaf_to_non_speaking',
    name: 'Deaf → Non-speaking',
    senderRole: 'deaf',
    recipientRole: 'non_speaking',
    defaultInput: 'text',
    defaultOutput: 'text',
    summary: 'Sender types or signs → Delivered as clear readable screen text',
  },
  {
    id: 'blind_to_non_speaking',
    name: 'Blind → Non-speaking',
    senderRole: 'blind',
    recipientRole: 'non_speaking',
    defaultInput: 'speech',
    defaultOutput: 'text',
    summary: 'Sender speaks or types → Converted to readable text captions for non-speaking partner',
  },
  {
    id: 'non_speaking_to_blind',
    name: 'Non-speaking → Blind',
    senderRole: 'non_speaking',
    recipientRole: 'blind',
    defaultInput: 'text',
    defaultOutput: 'speech',
    summary: 'Sender inputs text → Converted to spoken TTS voice and screen reader text for blind partner',
  },
];

// ============================================================================
// 3. Routing Engine (Client-side mirror of backend MessageRouter)
// ============================================================================

export function routeLocally(
  textContent: string,
  senderName: string,
  _senderModality: InputModality,
  recipientId: string,
  recipientName: string,
  recipientPrefs: ParticipantPreferences
): RoutingOutput & { signCatalogEntry?: SignCatalogEntry | null } {
  let deliverAsText = true;
  let deliverAsSpeech = false;
  let deliverAsCaptions = false;
  let deliverAsSignMedia = false;
  let signCatalogId: string | null = null;
  let signCatalogEntry: SignCatalogEntry | null = null;
  let speechText: string | null = null;
  let captionText: string | null = null;
  let isSupported = true;
  let unsupportedReason: string | null = null;

  // Text delivery
  deliverAsText = true;

  // Speech delivery
  if (
    recipientPrefs.preferred_output === 'speech' ||
    recipientPrefs.read_aloud_enabled
  ) {
    deliverAsSpeech = true;
    speechText = textContent;
  }

  // Captions delivery
  if (recipientPrefs.captions_enabled) {
    deliverAsCaptions = true;
    captionText = `[${senderName}]: ${textContent}`;
  }

  // Sign media delivery
  if (recipientPrefs.preferred_output === 'sign_media') {
    const matched = lookupSignMedia(textContent);
    if (matched) {
      deliverAsSignMedia = true;
      signCatalogId = matched.catalog_id;
      signCatalogEntry = matched;
    } else {
      deliverAsSignMedia = false;
      isSupported = false;
      unsupportedReason = `No approved ISL video resource exists for "${textContent}". Delivering accessible text and live captions fallback.`;
    }
  }

  const screenReaderText = `${senderName} says: ${textContent}`;

  return {
    recipient_id: recipientId,
    recipient_name: recipientName,
    deliver_as_text: deliverAsText,
    deliver_as_speech: deliverAsSpeech,
    deliver_as_captions: deliverAsCaptions,
    deliver_as_sign_media: deliverAsSignMedia,
    sign_catalog_id: signCatalogId,
    signCatalogEntry,
    speech_text: speechText,
    caption_text: captionText,
    screen_reader_text: screenReaderText,
    is_supported: isSupported,
    unsupported_reason: unsupportedReason,
  };
}

// ============================================================================
// 4. Unified Translation Record Representation
// ============================================================================

export interface TranslationRecord {
  id: string;
  timestamp: string;
  senderName: string;
  senderRole: RoleProfile;
  inputModality: InputModality;
  originalInput: string;
  normalizedText: string;
  recipientName: string;
  recipientRole: RoleProfile;
  recipientPreferences: ParticipantPreferences;
  outputModality: OutputModality;
  routing: RoutingOutput & { signCatalogEntry?: SignCatalogEntry | null };
  processingStatus: 'ready' | 'processing' | 'completed' | 'unsupported' | 'error';
  statusSummary: string;
  persistedToBackend: boolean;
  backendMessageId?: string;
}

// ============================================================================
// 5. Speech Synthesis Helper
// ============================================================================

export class SpeechSynthesisService {
  private static activeUtterance: SpeechSynthesisUtterance | null = null;

  public static isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public static speak(
    text: string,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: (err: unknown) => void
  ): boolean {
    if (!this.isSupported()) {
      return false;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.lang = 'en-US';

      utterance.onstart = () => {
        onStart?.();
      };
      utterance.onend = () => {
        this.activeUtterance = null;
        onEnd?.();
      };
      utterance.onerror = (e) => {
        this.activeUtterance = null;
        onError?.(e);
      };

      this.activeUtterance = utterance;
      window.speechSynthesis.speak(utterance);
      return true;
    } catch (err) {
      onError?.(err);
      return false;
    }
  }

  public static stop(): void {
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
      this.activeUtterance = null;
    }
  }

  public static isSpeaking(): boolean {
    return this.isSupported() && window.speechSynthesis.speaking;
  }
}

// ============================================================================
// 6. Web Speech Recognition Helper
// ============================================================================

export type SpeechRecognitionState = 'inactive' | 'listening' | 'error';

export interface SpeechRecognitionResultPayload {
  transcript: string;
  isFinal: boolean;
}

// Type declaration for browser SpeechRecognition
interface BrowserSpeechRecognitionEvent extends Event {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface BrowserSpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

export class SpeechRecognitionService {
  private static recognition: BrowserSpeechRecognitionInstance | null = null;
  private static isListening: boolean = false;

  public static isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognitionInstance;
    };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }

  public static startListening(
    onResult: (payload: SpeechRecognitionResultPayload) => void,
    onStateChange: (state: SpeechRecognitionState, message?: string) => void
  ): boolean {
    if (!this.isSupported()) {
      onStateChange('error', 'Browser Speech Recognition API is not supported in this browser.');
      return false;
    }

    try {
      const w = window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognitionInstance;
      };
      const RecognitionClass = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (!RecognitionClass) return false;

      if (this.recognition) {
        this.stopListening();
      }

      const rec = new RecognitionClass();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onstart = () => {
        this.isListening = true;
        onStateChange('listening', 'Microphone active. Listening for speech...');
      };

      rec.onresult = (event: BrowserSpeechRecognitionEvent) => {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            finalTranscript += res[0].transcript;
          } else {
            interimTranscript += res[0].transcript;
          }
        }

        const text = finalTranscript || interimTranscript;
        if (text) {
          onResult({
            transcript: text,
            isFinal: Boolean(finalTranscript),
          });
        }
      };

      rec.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
        this.isListening = false;
        let errMsg = `Speech error: ${event.error}`;
        if (event.error === 'not-allowed') {
          errMsg = 'Microphone permission was denied. Please allow microphone access in your browser.';
        } else if (event.error === 'no-speech') {
          errMsg = 'No speech was detected. Please try speaking again.';
        }
        onStateChange('error', errMsg);
      };

      rec.onend = () => {
        this.isListening = false;
        onStateChange('inactive', 'Microphone stopped.');
      };

      this.recognition = rec;
      rec.start();
      return true;
    } catch (err) {
      this.isListening = false;
      onStateChange('error', err instanceof Error ? err.message : 'Failed to start microphone');
      return false;
    }
  }

  public static stopListening(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore if already stopped
      }
      this.recognition = null;
      this.isListening = false;
    }
  }

  public static getListeningState(): boolean {
    return this.isListening;
  }
}
