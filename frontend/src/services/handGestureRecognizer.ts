/**
 * AccessBridge AI — Single-Hand Landmark Normalization & Gesture Recognition
 * 
 * Implements:
 * 1. 21-point hand landmark normalization (origin at wrist, scale-invariant)
 * 2. Deterministic geometric rule-based gesture classification
 * 3. Multi-frame temporal stability buffer to prevent jitter
 * 4. Transparent distinction between Generic Demo Gestures and Verified ISL Signs
 * 5. Camera landmark skeleton canvas rendering
 */

export interface LandmarkPoint {
  x: number;
  y: number;
  z?: number;
}

export type FingerState = 'extended' | 'folded';

export interface FingerStatesMap {
  thumb: FingerState;
  index: FingerState;
  middle: FingerState;
  ring: FingerState;
  pinky: FingerState;
}

export interface GestureClassificationResult {
  gestureId: string;
  label: string;
  isIslSign: boolean;
  isDemoGesture: boolean;
  fingerStates: FingerStatesMap;
  recommendedText: string;
  isSupported: boolean;
  explanation: string;
}

export interface GestureVocabularyItem {
  id: string;
  label: string;
  isIslSign: boolean;
  isDemoGesture: boolean;
  handConfig: string;
  recommendedText: string;
}

export const GESTURE_VOCABULARY: GestureVocabularyItem[] = [
  {
    id: 'gesture_open_palm',
    label: 'Open Palm',
    isIslSign: false,
    isDemoGesture: true,
    handConfig: 'All 5 fingers extended outward',
    recommendedText: 'Open palm (Stop / Wait)',
  },
  {
    id: 'gesture_closed_fist',
    label: 'Closed Fist',
    isIslSign: false,
    isDemoGesture: true,
    handConfig: 'All 5 fingers folded tightly into fist',
    recommendedText: 'Closed fist',
  },
  {
    id: 'gesture_pointing_up',
    label: 'Pointing Up',
    isIslSign: false,
    isDemoGesture: true,
    handConfig: 'Index finger extended upward; others folded',
    recommendedText: 'Point / Number One',
  },
  {
    id: 'gesture_victory_v',
    label: 'Two Fingers (V-Shape)',
    isIslSign: false,
    isDemoGesture: true,
    handConfig: 'Index and middle fingers extended; others folded',
    recommendedText: 'Two / Peace',
  },
  {
    id: 'gesture_thumbs_up',
    label: 'Thumbs Up',
    isIslSign: false,
    isDemoGesture: true,
    handConfig: 'Thumb upright vertically; four fingers curled',
    recommendedText: 'Thumbs up (Good / Yes)',
  },
  {
    id: 'gesture_three_w',
    label: 'Three Fingers',
    isIslSign: false,
    isDemoGesture: true,
    handConfig: 'Index, middle, and ring extended; pinky folded',
    recommendedText: 'Three',
  },
  {
    id: 'gesture_pinky_up',
    label: 'Pinky Raised',
    isIslSign: false,
    isDemoGesture: true,
    handConfig: 'Pinky extended upward; other fingers folded',
    recommendedText: 'Pinky finger',
  },
  {
    id: 'gesture_horns',
    label: 'Index & Pinky',
    isIslSign: false,
    isDemoGesture: true,
    handConfig: 'Index and pinky fingers extended; middle/ring folded',
    recommendedText: 'Index and pinky raised',
  },
];

// Official Google MediaPipe Hand Connection Pairs (21 connections)
export const HAND_CONNECTIONS: [number, number][] = [
  // Palm perimeter
  [0, 1],
  [0, 5],
  [5, 9],
  [9, 13],
  [13, 17],
  [0, 17],
  // Thumb
  [1, 2],
  [2, 3],
  [3, 4],
  // Index
  [5, 6],
  [6, 7],
  [7, 8],
  // Middle
  [9, 10],
  [10, 11],
  [11, 12],
  // Ring
  [13, 14],
  [14, 15],
  [15, 16],
  // Pinky
  [17, 18],
  [18, 19],
  [19, 20],
];

export function isValidHandLandmarks(landmarks: LandmarkPoint[]): boolean {
  if (!landmarks || landmarks.length !== 21) return false;

  for (let i = 0; i < 21; i++) {
    const pt = landmarks[i];
    if (
      !pt ||
      typeof pt.x !== 'number' ||
      typeof pt.y !== 'number' ||
      isNaN(pt.x) ||
      isNaN(pt.y)
    ) {
      return false;
    }
  }

  // Check that hand scale (wrist 0 to middle MCP 9) is valid non-coincident
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  const handScale = dist3D(wrist, middleMcp);
  if (handScale < 0.02 || isNaN(handScale)) {
    return false;
  }

  return true;
}

export function dist3D(p1: LandmarkPoint, p2: LandmarkPoint): number {
  const z1 = p1.z ?? 0;
  const z2 = p2.z ?? 0;
  return Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2 + (z1 - z2) ** 2);
}

/**
 * Normalizes 21 raw landmarks:
 * 1. Shifts wrist (0) to origin (0, 0, 0).
 * 2. Divides by distance between wrist and middle MCP (9) for scale invariance.
 */
export function normalizeLandmarks(landmarks: LandmarkPoint[]): LandmarkPoint[] {
  if (landmarks.length !== 21) {
    throw new Error(`Expected 21 landmarks, received ${landmarks.length}`);
  }

  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  let scale = dist3D(wrist, middleMcp);
  if (scale < 1e-6) scale = 1.0;

  return landmarks.map((p) => ({
    x: (p.x - wrist.x) / scale,
    y: (p.y - wrist.y) / scale,
    z: ((p.z ?? 0) - (wrist.z ?? 0)) / scale,
  }));
}

/**
 * Evaluates whether each finger is extended or folded using joint distances.
 */
export function evaluateFingerStates(normLm: LandmarkPoint[]): FingerStatesMap {
  const wrist = normLm[0];

  // 1. Thumb
  const thumbTip = normLm[4];
  const thumbIp = normLm[3];
  const thumbMcp = normLm[2];
  const indexMcp = normLm[5];

  const thumbDistTip = dist3D(thumbTip, indexMcp);
  const thumbDistIp = dist3D(thumbIp, indexMcp);
  const thumbDistWrist = dist3D(thumbTip, wrist);
  const thumbMcpWrist = dist3D(thumbMcp, wrist);

  const thumbState: FingerState =
    thumbDistTip > thumbDistIp * 1.15 && thumbDistWrist > thumbMcpWrist * 1.1
      ? 'extended'
      : 'folded';

  // 2. Four Fingers
  const fingerConfigs = [
    { name: 'index' as const, tip: 8, pip: 6, mcp: 5 },
    { name: 'middle' as const, tip: 12, pip: 10, mcp: 9 },
    { name: 'ring' as const, tip: 16, pip: 14, mcp: 13 },
    { name: 'pinky' as const, tip: 20, pip: 18, mcp: 17 },
  ];

  const result: Partial<FingerStatesMap> = { thumb: thumbState };

  for (const f of fingerConfigs) {
    const tip = normLm[f.tip];
    const pip = normLm[f.pip];
    const mcp = normLm[f.mcp];

    const distTip = dist3D(tip, wrist);
    const distPip = dist3D(pip, wrist);
    const distMcp = dist3D(mcp, wrist);

    result[f.name] =
      distTip > distPip * 1.18 && distTip > distMcp * 1.25 ? 'extended' : 'folded';
  }

  return result as FingerStatesMap;
}

/**
 * Classifies 21 3D landmarks into a registered gesture entry.
 */
export function classifyLandmarks(landmarks: LandmarkPoint[]): GestureClassificationResult {
  if (!isValidHandLandmarks(landmarks)) {
    return {
      gestureId: 'gesture_unknown',
      label: 'Unknown / Ambiguous Hand Pose',
      isIslSign: false,
      isDemoGesture: false,
      fingerStates: {
        thumb: 'folded',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'folded',
      },
      recommendedText: '',
      isSupported: false,
      explanation: 'No valid hand landmark structure detected in camera view.',
    };
  }

  const normLm = normalizeLandmarks(landmarks);
  const states = evaluateFingerStates(normLm);

  const { thumb, index, middle, ring, pinky } = states;

  // Open Palm: all 5 extended
  if (thumb === 'extended' && index === 'extended' && middle === 'extended' && ring === 'extended' && pinky === 'extended') {
    return {
      gestureId: 'gesture_open_palm',
      label: 'Open Palm',
      isIslSign: false,
      isDemoGesture: true,
      fingerStates: states,
      recommendedText: 'Open palm (Stop / Wait)',
      isSupported: true,
      explanation: 'All 5 fingers (thumb, index, middle, ring, pinky) are geometrically extended.',
    };
  }

  // Closed Fist: all 5 folded
  if (thumb === 'folded' && index === 'folded' && middle === 'folded' && ring === 'folded' && pinky === 'folded') {
    return {
      gestureId: 'gesture_closed_fist',
      label: 'Closed Fist',
      isIslSign: false,
      isDemoGesture: true,
      fingerStates: states,
      recommendedText: 'Closed fist',
      isSupported: true,
      explanation: 'All 5 fingers are folded inward against palm.',
    };
  }

  // Thumbs Up: thumb extended upright, others folded
  if (thumb === 'extended' && index === 'folded' && middle === 'folded' && ring === 'folded' && pinky === 'folded') {
    if (normLm[4].y < normLm[2].y) {
      return {
        gestureId: 'gesture_thumbs_up',
        label: 'Thumbs Up',
        isIslSign: false,
        isDemoGesture: true,
        fingerStates: states,
        recommendedText: 'Thumbs up (Good / Yes)',
        isSupported: true,
        explanation: 'Thumb is upright and extended; four fingers curled into fist.',
      };
    }
  }

  // Pointing Up: index extended, others folded
  if (index === 'extended' && middle === 'folded' && ring === 'folded' && pinky === 'folded') {
    return {
      gestureId: 'gesture_pointing_up',
      label: 'Pointing Up',
      isIslSign: false,
      isDemoGesture: true,
      fingerStates: states,
      recommendedText: 'Point / Number One',
      isSupported: true,
      explanation: 'Index finger is extended; middle, ring, and pinky are folded.',
    };
  }

  // Two Fingers (V-Shape): index & middle extended
  if (index === 'extended' && middle === 'extended' && ring === 'folded' && pinky === 'folded') {
    return {
      gestureId: 'gesture_victory_v',
      label: 'Two Fingers (V-Shape)',
      isIslSign: false,
      isDemoGesture: true,
      fingerStates: states,
      recommendedText: 'Two / Peace',
      isSupported: true,
      explanation: 'Index and middle fingers are extended; ring and pinky are folded.',
    };
  }

  // Three Fingers: index, middle, ring extended
  if (index === 'extended' && middle === 'extended' && ring === 'extended' && pinky === 'folded') {
    return {
      gestureId: 'gesture_three_w',
      label: 'Three Fingers',
      isIslSign: false,
      isDemoGesture: true,
      fingerStates: states,
      recommendedText: 'Three',
      isSupported: true,
      explanation: 'Index, middle, and ring fingers are extended; pinky is folded.',
    };
  }

  // Pinky Raised: pinky extended only
  if (pinky === 'extended' && index === 'folded' && middle === 'folded' && ring === 'folded') {
    return {
      gestureId: 'gesture_pinky_up',
      label: 'Pinky Raised',
      isIslSign: false,
      isDemoGesture: true,
      fingerStates: states,
      recommendedText: 'Pinky finger',
      isSupported: true,
      explanation: 'Pinky finger is extended; index, middle, and ring are folded.',
    };
  }

  // Horns: index & pinky extended, middle & ring folded
  if (index === 'extended' && pinky === 'extended' && middle === 'folded' && ring === 'folded') {
    return {
      gestureId: 'gesture_horns',
      label: 'Index & Pinky',
      isIslSign: false,
      isDemoGesture: true,
      fingerStates: states,
      recommendedText: 'Index and pinky raised',
      isSupported: true,
      explanation: 'Index and pinky fingers are extended; middle and ring are folded.',
    };
  }

  // Unknown / Ambiguous
  return {
    gestureId: 'gesture_unknown',
    label: 'Unknown / Ambiguous Hand Pose',
    isIslSign: false,
    isDemoGesture: false,
    fingerStates: states,
    recommendedText: '',
    isSupported: false,
    explanation: `Hand pose does not match registered rules (Thumb=${thumb}, Index=${index}, Middle=${middle}, Ring=${ring}, Pinky=${pinky}).`,
  };
}

/**
 * Temporal Stability Buffer
 * Requires N consecutive frames to agree before confirming a gesture candidate.
 */
export class GestureStabilityBuffer {
  private windowSize: number;
  private buffer: string[] = [];
  private requiredConsensus: number;

  constructor(windowSize: number = 6, requiredConsensus: number = 5) {
    this.windowSize = windowSize;
    this.requiredConsensus = requiredConsensus;
  }

  public push(gestureId: string): { isStable: boolean; stableGestureId: string | null; confidencePercent: number } {
    this.buffer.push(gestureId);
    if (this.buffer.length > this.windowSize) {
      this.buffer.shift();
    }

    // Count frequency
    const counts: Record<string, number> = {};
    for (const g of this.buffer) {
      counts[g] = (counts[g] || 0) + 1;
    }

    let topGesture = '';
    let topCount = 0;
    for (const [g, count] of Object.entries(counts)) {
      if (count > topCount) {
        topCount = count;
        topGesture = g;
      }
    }

    const confidencePercent = Math.round((topCount / this.windowSize) * 100);
    const isStable = topCount >= this.requiredConsensus && topGesture !== 'gesture_unknown';

    return {
      isStable,
      stableGestureId: isStable ? topGesture : null,
      confidencePercent,
    };
  }

  public reset(): void {
    this.buffer = [];
  }
}

/**
 * Render 21 hand landmarks and connection skeleton onto HTML5 canvas
 */
export function drawHandLandmarks(
  ctx: CanvasRenderingContext2D,
  landmarks: LandmarkPoint[],
  canvasWidth: number,
  canvasHeight: number
): void {
  ctx.save();
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  if (!isValidHandLandmarks(landmarks)) {
    ctx.restore();
    return;
  }

  // 1. Draw connection lines
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#38bdf8'; // Accent cyan/blue

  for (const [i, j] of HAND_CONNECTIONS) {
    const p1 = landmarks[i];
    const p2 = landmarks[j];
    if (p1 && p2) {
      ctx.beginPath();
      ctx.moveTo(p1.x * canvasWidth, p1.y * canvasHeight);
      ctx.lineTo(p2.x * canvasWidth, p2.y * canvasHeight);
      ctx.stroke();
    }
  }

  // 2. Draw landmark points
  for (let i = 0; i < landmarks.length; i++) {
    const p = landmarks[i];
    if (!p) continue;
    const x = p.x * canvasWidth;
    const y = p.y * canvasHeight;

    ctx.beginPath();
    // Fingertips (4, 8, 12, 16, 20) are highlighted green
    if ([4, 8, 12, 16, 20].includes(i)) {
      ctx.arc(x, y, 6, 0, 2 * Math.PI);
      ctx.fillStyle = '#10b981'; // Green
    } else if (i === 0) {
      // Wrist
      ctx.arc(x, y, 7, 0, 2 * Math.PI);
      ctx.fillStyle = '#f59e0b'; // Amber
    } else {
      ctx.arc(x, y, 4, 0, 2 * Math.PI);
      ctx.fillStyle = '#ffffff';
    }
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.restore();
}
