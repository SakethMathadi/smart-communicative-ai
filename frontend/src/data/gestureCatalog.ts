/**
 * AccessBridge AI — Visual Gesture Catalog
 * 
 * Typed catalog of supported single-hand gestures with visual PNG asset mappings,
 * accessibility descriptions, alt text, and strict linguistic categorization.
 * 
 * Governance Notice:
 * Current entries are Generic Demonstration Gestures (isVerifiedISL: false).
 * They must NOT be represented as certified Indian Sign Language (ISL) translations.
 */

export type GestureCategory =
  | 'generic_demo_gesture'
  | 'verified_isl_sign'
  | 'unverified_reference'
  | 'demo_gesture';

export type GestureAvailability = 'available' | 'coming_soon' | 'planned';

export interface GestureCatalogEntry {
  id: string;
  label: string;
  displayName?: string;
  category: GestureCategory;
  imagePath: string;
  altText: string;
  description: string;
  outputText: string;
  handConfiguration: string;
  recognizerSupported: boolean;
  referenceUrl?: string;
  license?: string;
  attribution?: string;
  isVerifiedISL: boolean;
  availability: GestureAvailability;
}

export const GESTURE_CATALOG: GestureCatalogEntry[] = [
  {
    id: 'gesture_open_palm',
    label: 'Open Palm',
    displayName: 'Open Palm',
    category: 'generic_demo_gesture',
    imagePath: '/images/gestures/open_palm.png',
    altText: 'Illustration of an open hand with all five fingers extended upright and spread outward.',
    description: 'All 5 fingers extended outward facing the camera. Used in interpersonal communication as a stop or wait demonstration.',
    outputText: 'Open palm (Stop / Wait)',
    handConfiguration: 'All 5 fingers extended, palm facing forward',
    recognizerSupported: true,
    referenceUrl: 'https://islrtc.nic.in/',
    license: 'CC-BY-4.0 / Educational Demo Asset',
    attribution: 'AccessBridge AI Project',
    isVerifiedISL: false,
    availability: 'available',
  },
  {
    id: 'gesture_closed_fist',
    label: 'Closed Fist',
    displayName: 'Closed Fist',
    category: 'generic_demo_gesture',
    imagePath: '/images/gestures/closed_fist.png',
    altText: 'Illustration of a human hand curled tightly into a closed fist with thumb folded across.',
    description: 'All 5 fingers folded inward against the palm forming a fist. A neutral demo gesture for bounded pose testing.',
    outputText: 'Closed fist',
    handConfiguration: 'All 5 fingers folded tightly into palm',
    recognizerSupported: true,
    referenceUrl: 'https://islrtc.nic.in/',
    license: 'CC-BY-4.0 / Educational Demo Asset',
    attribution: 'AccessBridge AI Project',
    isVerifiedISL: false,
    availability: 'available',
  },
  {
    id: 'gesture_pointing_up',
    label: 'Pointing Up',
    displayName: 'Pointing Up',
    category: 'generic_demo_gesture',
    imagePath: '/images/gestures/pointing_up.png',
    altText: 'Illustration of a hand with index finger pointed straight up and other four fingers curled inward.',
    description: 'Index finger extended vertically while thumb and remaining fingers are curled into the palm. Demonstrates singular digit detection.',
    outputText: 'Point / Number One',
    handConfiguration: 'Index finger extended; thumb, middle, ring, pinky folded',
    recognizerSupported: true,
    referenceUrl: 'https://islrtc.nic.in/',
    license: 'CC-BY-4.0 / Educational Demo Asset',
    attribution: 'AccessBridge AI Project',
    isVerifiedISL: false,
    availability: 'available',
  },
  {
    id: 'gesture_victory_v',
    label: 'Two Fingers (V-Shape)',
    displayName: 'Two Fingers (V-Shape)',
    category: 'generic_demo_gesture',
    imagePath: '/images/gestures/victory_v.png',
    altText: 'Illustration of a hand forming a V-shape with extended index and middle fingers, others curled.',
    description: 'Index and middle fingers extended in a spread V-shape; ring, pinky, and thumb folded. Frequently used as a peace or number 2 gesture.',
    outputText: 'Two / Peace',
    handConfiguration: 'Index and middle fingers extended in V-shape; others folded',
    recognizerSupported: true,
    referenceUrl: 'https://islrtc.nic.in/',
    license: 'CC-BY-4.0 / Educational Demo Asset',
    attribution: 'AccessBridge AI Project',
    isVerifiedISL: false,
    availability: 'available',
  },
  {
    id: 'gesture_thumbs_up',
    label: 'Thumbs Up',
    displayName: 'Thumbs Up',
    category: 'generic_demo_gesture',
    imagePath: '/images/gestures/thumbs_up.png',
    altText: 'Illustration of a closed fist with thumb extended vertically upward.',
    description: 'Thumb extended straight up with four fingers curled into the palm. Common conversational sign of approval or confirmation.',
    outputText: 'Thumbs up (Good / Yes)',
    handConfiguration: 'Thumb upright vertically; four fingers curled into fist',
    recognizerSupported: true,
    referenceUrl: 'https://islrtc.nic.in/',
    license: 'CC-BY-4.0 / Educational Demo Asset',
    attribution: 'AccessBridge AI Project',
    isVerifiedISL: false,
    availability: 'available',
  },
  {
    id: 'gesture_three_w',
    label: 'Three Fingers',
    displayName: 'Three Fingers',
    category: 'generic_demo_gesture',
    imagePath: '/images/gestures/three_w.png',
    altText: 'Illustration of a hand with index, middle, and ring fingers extended upward, pinky and thumb folded.',
    description: 'Index, middle, and ring fingers extended upright while pinky and thumb are folded inward. Demonstrates 3-finger geometric extension.',
    outputText: 'Three',
    handConfiguration: 'Index, middle, and ring extended; pinky and thumb folded',
    recognizerSupported: true,
    referenceUrl: 'https://islrtc.nic.in/',
    license: 'CC-BY-4.0 / Educational Demo Asset',
    attribution: 'AccessBridge AI Project',
    isVerifiedISL: false,
    availability: 'available',
  },
  {
    id: 'gesture_pinky_up',
    label: 'Pinky Raised',
    displayName: 'Pinky Raised',
    category: 'generic_demo_gesture',
    imagePath: '/images/gestures/pinky_up.png',
    altText: 'Illustration of a hand with only the pinky finger extended upward and all other fingers folded.',
    description: 'Pinky finger extended vertically while thumb, index, middle, and ring fingers are curled into the palm.',
    outputText: 'Pinky finger',
    handConfiguration: 'Pinky finger extended; index, middle, ring, thumb folded',
    recognizerSupported: true,
    referenceUrl: 'https://islrtc.nic.in/',
    license: 'CC-BY-4.0 / Educational Demo Asset',
    attribution: 'AccessBridge AI Project',
    isVerifiedISL: false,
    availability: 'available',
  },
  {
    id: 'gesture_horns',
    label: 'Index & Pinky',
    displayName: 'Index & Pinky',
    category: 'generic_demo_gesture',
    imagePath: '/images/gestures/horns.png',
    altText: 'Illustration of a hand with index and pinky fingers extended upward and middle two fingers held down by thumb.',
    description: 'Index and pinky fingers extended outward while middle and ring fingers are folded down against the palm.',
    outputText: 'Index and pinky raised',
    handConfiguration: 'Index and pinky extended; middle and ring folded',
    recognizerSupported: true,
    referenceUrl: 'https://islrtc.nic.in/',
    license: 'CC-BY-4.0 / Educational Demo Asset',
    attribution: 'AccessBridge AI Project',
    isVerifiedISL: false,
    availability: 'available',
  },
];

/**
 * Normalizes text strings for matching against gesture vocabulary
 */
export function normalizeGestureText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Retrieve gesture entry by unique stable ID
 */
export function getGestureById(id: string): GestureCatalogEntry | null {
  return GESTURE_CATALOG.find((g) => g.id === id) || null;
}

/**
 * Retrieve all registered gesture entries
 */
export function getAllGestures(): GestureCatalogEntry[] {
  return [...GESTURE_CATALOG];
}

/**
 * Find matching visual gesture entry from text content or gesture label.
 * Returns null if no approved mapping exists, avoiding fabricated matches.
 */
export function findMatchingGesture(text: string, gestureId?: string): GestureCatalogEntry | null {
  if (gestureId) {
    const directMatch = getGestureById(gestureId);
    if (directMatch) return directMatch;
  }

  if (!text || !text.trim()) return null;

  const normalized = normalizeGestureText(text);

  // Exact phrase or ID match
  for (const entry of GESTURE_CATALOG) {
    if (normalizeGestureText(entry.outputText) === normalized) {
      return entry;
    }
    if (normalizeGestureText(entry.label) === normalized) {
      return entry;
    }
  }

  // Common keywords matching specific gesture entries without guessing
  const keywordMappings: Record<string, string> = {
    'open palm': 'gesture_open_palm',
    'stop': 'gesture_open_palm',
    'wait': 'gesture_open_palm',
    'fist': 'gesture_closed_fist',
    'closed fist': 'gesture_closed_fist',
    'point': 'gesture_pointing_up',
    'pointing': 'gesture_pointing_up',
    'number one': 'gesture_pointing_up',
    'one': 'gesture_pointing_up',
    'two': 'gesture_victory_v',
    'peace': 'gesture_victory_v',
    'victory': 'gesture_victory_v',
    'thumbs up': 'gesture_thumbs_up',
    'good': 'gesture_thumbs_up',
    'yes': 'gesture_thumbs_up',
    'three': 'gesture_three_w',
    'pinky': 'gesture_pinky_up',
    'pinky finger': 'gesture_pinky_up',
    'horns': 'gesture_horns',
    'rock': 'gesture_horns',
  };

  const matchedId = keywordMappings[normalized];
  if (matchedId) {
    return getGestureById(matchedId);
  }

  return null;
}
