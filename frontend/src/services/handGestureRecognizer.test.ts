import { describe, it, expect, vi } from 'vitest';
import {
  normalizeLandmarks,
  dist3D,
  evaluateFingerStates,
  classifyLandmarks,
  isValidHandLandmarks,
  drawHandLandmarks,
  GestureStabilityBuffer,
  GESTURE_VOCABULARY,
  HAND_CONNECTIONS,
  LandmarkPoint,
} from './handGestureRecognizer';

function makeCanonicalHand(fingerExtension: {
  thumb?: boolean;
  index?: boolean;
  middle?: boolean;
  ring?: boolean;
  pinky?: boolean;
}): LandmarkPoint[] {
  const wrist: LandmarkPoint = { x: 0.5, y: 0.8, z: 0.0 };

  // Base MCPs
  const indexMcp: LandmarkPoint = { x: 0.45, y: 0.5, z: 0.0 };
  const middleMcp: LandmarkPoint = { x: 0.5, y: 0.45, z: 0.0 };
  const ringMcp: LandmarkPoint = { x: 0.55, y: 0.5, z: 0.0 };
  const pinkyMcp: LandmarkPoint = { x: 0.6, y: 0.55, z: 0.0 };

  // Thumb chain: 1, 2, 3, 4
  let thumbCmc: LandmarkPoint;
  let thumbMcp: LandmarkPoint;
  let thumbIp: LandmarkPoint;
  let thumbTip: LandmarkPoint;

  if (fingerExtension.thumb) {
    thumbCmc = { x: 0.42, y: 0.72, z: 0.0 };
    thumbMcp = { x: 0.36, y: 0.65, z: 0.0 };
    thumbIp = { x: 0.3, y: 0.58, z: 0.0 };
    thumbTip = { x: 0.24, y: 0.5, z: 0.0 }; // Pushed outward & up
  } else {
    thumbCmc = { x: 0.45, y: 0.72, z: 0.0 };
    thumbMcp = { x: 0.44, y: 0.66, z: 0.0 };
    thumbIp = { x: 0.45, y: 0.6, z: 0.0 };
    thumbTip = { x: 0.46, y: 0.56, z: 0.0 }; // Folded against palm
  }

  function makeFinger(mcp: LandmarkPoint, extended: boolean): LandmarkPoint[] {
    if (extended) {
      const pip = { x: mcp.x, y: mcp.y - 0.12, z: 0.0 };
      const dip = { x: mcp.x, y: mcp.y - 0.22, z: 0.0 };
      const tip = { x: mcp.x, y: mcp.y - 0.32, z: 0.0 }; // Extended upward away from wrist
      return [mcp, pip, dip, tip];
    } else {
      const pip = { x: mcp.x, y: mcp.y + 0.05, z: 0.0 };
      const dip = { x: mcp.x, y: mcp.y + 0.1, z: 0.0 };
      const tip = { x: mcp.x, y: mcp.y + 0.14, z: 0.0 }; // Curled inward toward palm
      return [mcp, pip, dip, tip];
    }
  }

  const indexChain = makeFinger(indexMcp, !!fingerExtension.index);
  const middleChain = makeFinger(middleMcp, !!fingerExtension.middle);
  const ringChain = makeFinger(ringMcp, !!fingerExtension.ring);
  const pinkyChain = makeFinger(pinkyMcp, !!fingerExtension.pinky);

  return [
    wrist,
    thumbCmc,
    thumbMcp,
    thumbIp,
    thumbTip,
    ...indexChain,
    ...middleChain,
    ...ringChain,
    ...pinkyChain,
  ];
}

describe('Single-Hand Gesture Recognition & Landmark Normalization', () => {
  describe('Landmark Normalization', () => {
    it('shifts wrist (0) to origin (0, 0, 0) and scales invariantly by middle MCP distance', () => {
      const raw = makeCanonicalHand({
        thumb: true,
        index: true,
        middle: true,
        ring: true,
        pinky: true,
      });

      const normalized = normalizeLandmarks(raw);
      expect(normalized).toHaveLength(21);

      // Wrist should be at (0, 0, 0)
      expect(Math.abs(normalized[0].x)).toBeLessThan(1e-5);
      expect(Math.abs(normalized[0].y)).toBeLessThan(1e-5);
      expect(Math.abs(normalized[0].z || 0)).toBeLessThan(1e-5);

      // Distance from wrist to middle MCP (9) should equal 1.0
      const middleMcpDist = dist3D(normalized[0], normalized[9]);
      expect(Math.abs(middleMcpDist - 1.0)).toBeLessThan(1e-4);
    });

    it('throws error when landmark array length is not 21', () => {
      const invalidLandmarks: LandmarkPoint[] = [{ x: 0.1, y: 0.2 }];
      expect(() => normalizeLandmarks(invalidLandmarks)).toThrow(/Expected 21 landmarks/);
    });

    it('gracefully handles near-zero scale without dividing by zero', () => {
      const degenerate: LandmarkPoint[] = Array.from({ length: 21 }, () => ({
        x: 0.5,
        y: 0.5,
        z: 0.0,
      }));
      const normalized = normalizeLandmarks(degenerate);
      expect(normalized).toHaveLength(21);
      expect(normalized[0].x).toBe(0);
    });
  });

  describe('Deterministic Rule-Based Gesture Classification', () => {
    it('classifies Open Palm: all 5 fingers extended', () => {
      const lms = makeCanonicalHand({
        thumb: true,
        index: true,
        middle: true,
        ring: true,
        pinky: true,
      });
      const result = classifyLandmarks(lms);

      expect(result.gestureId).toBe('gesture_open_palm');
      expect(result.label).toBe('Open Palm');
      expect(result.isSupported).toBe(true);
      expect(result.isDemoGesture).toBe(true);
      expect(result.isIslSign).toBe(false);
      expect(result.recommendedText).toContain('Open palm');
      expect(result.fingerStates.index).toBe('extended');
      expect(result.fingerStates.pinky).toBe('extended');
    });

    it('classifies Closed Fist: all 5 fingers folded', () => {
      const lms = makeCanonicalHand({
        thumb: false,
        index: false,
        middle: false,
        ring: false,
        pinky: false,
      });
      const result = classifyLandmarks(lms);

      expect(result.gestureId).toBe('gesture_closed_fist');
      expect(result.label).toBe('Closed Fist');
      expect(result.isSupported).toBe(true);
      expect(result.isDemoGesture).toBe(true);
      expect(result.isIslSign).toBe(false);
      expect(result.fingerStates.index).toBe('folded');
      expect(result.fingerStates.middle).toBe('folded');
    });

    it('classifies Thumbs Up: thumb extended upward, others folded', () => {
      const lms = makeCanonicalHand({
        thumb: true,
        index: false,
        middle: false,
        ring: false,
        pinky: false,
      });
      const result = classifyLandmarks(lms);

      expect(result.gestureId).toBe('gesture_thumbs_up');
      expect(result.label).toBe('Thumbs Up');
      expect(result.isSupported).toBe(true);
      expect(result.isDemoGesture).toBe(true);
      expect(result.isIslSign).toBe(false);
      expect(result.fingerStates.thumb).toBe('extended');
      expect(result.fingerStates.index).toBe('folded');
    });

    it('classifies Pointing Up: index extended, others folded', () => {
      const lms = makeCanonicalHand({
        thumb: false,
        index: true,
        middle: false,
        ring: false,
        pinky: false,
      });
      const result = classifyLandmarks(lms);

      expect(result.gestureId).toBe('gesture_pointing_up');
      expect(result.label).toBe('Pointing Up');
      expect(result.isSupported).toBe(true);
      expect(result.fingerStates.index).toBe('extended');
      expect(result.fingerStates.middle).toBe('folded');
    });

    it('classifies Two Fingers (V-Shape): index & middle extended', () => {
      const lms = makeCanonicalHand({
        thumb: false,
        index: true,
        middle: true,
        ring: false,
        pinky: false,
      });
      const result = classifyLandmarks(lms);

      expect(result.gestureId).toBe('gesture_victory_v');
      expect(result.label).toBe('Two Fingers (V-Shape)');
      expect(result.isSupported).toBe(true);
      expect(result.fingerStates.index).toBe('extended');
      expect(result.fingerStates.middle).toBe('extended');
      expect(result.fingerStates.ring).toBe('folded');
    });

    it('classifies Three Fingers: index, middle, ring extended', () => {
      const lms = makeCanonicalHand({
        thumb: false,
        index: true,
        middle: true,
        ring: true,
        pinky: false,
      });
      const result = classifyLandmarks(lms);

      expect(result.gestureId).toBe('gesture_three_w');
      expect(result.label).toBe('Three Fingers');
      expect(result.isSupported).toBe(true);
      expect(result.fingerStates.ring).toBe('extended');
      expect(result.fingerStates.pinky).toBe('folded');
    });

    it('classifies Pinky Raised: pinky extended only', () => {
      const lms = makeCanonicalHand({
        thumb: false,
        index: false,
        middle: false,
        ring: false,
        pinky: true,
      });
      const result = classifyLandmarks(lms);

      expect(result.gestureId).toBe('gesture_pinky_up');
      expect(result.label).toBe('Pinky Raised');
      expect(result.isSupported).toBe(true);
      expect(result.fingerStates.pinky).toBe('extended');
      expect(result.fingerStates.index).toBe('folded');
    });

    it('classifies Horns: index and pinky extended, middle and ring folded', () => {
      const lms = makeCanonicalHand({
        thumb: false,
        index: true,
        middle: false,
        ring: false,
        pinky: true,
      });
      const result = classifyLandmarks(lms);

      expect(result.gestureId).toBe('gesture_horns');
      expect(result.label).toBe('Index & Pinky');
      expect(result.isSupported).toBe(true);
      expect(result.fingerStates.index).toBe('extended');
      expect(result.fingerStates.pinky).toBe('extended');
      expect(result.fingerStates.middle).toBe('folded');
    });

    it('rejects ambiguous/unsupported poses with gesture_unknown and isSupported: false', () => {
      // Middle finger extended alone (not a supported gesture)
      const lms = makeCanonicalHand({
        thumb: false,
        index: false,
        middle: true,
        ring: false,
        pinky: false,
      });
      const result = classifyLandmarks(lms);

      expect(result.gestureId).toBe('gesture_unknown');
      expect(result.isSupported).toBe(false);
      expect(result.isDemoGesture).toBe(false);
      expect(result.isIslSign).toBe(false);
      expect(result.recommendedText).toBe('');
      expect(result.explanation).toContain('does not match registered rules');
    });
  });

  describe('GestureStabilityBuffer Temporal Debouncing', () => {
    it('requires consensus before reporting a stable gesture', () => {
      const buffer = new GestureStabilityBuffer(6, 5);

      // Frame 1 to 4: not yet consensus
      expect(buffer.push('gesture_open_palm').isStable).toBe(false);
      expect(buffer.push('gesture_open_palm').isStable).toBe(false);
      expect(buffer.push('gesture_open_palm').isStable).toBe(false);
      expect(buffer.push('gesture_open_palm').isStable).toBe(false);

      // Frame 5: reached 5 consensus
      const res5 = buffer.push('gesture_open_palm');
      expect(res5.isStable).toBe(true);
      expect(res5.stableGestureId).toBe('gesture_open_palm');
      expect(res5.confidencePercent).toBeGreaterThanOrEqual(83);
    });

    it('resets or drops confidence on jitter or alternation', () => {
      const buffer = new GestureStabilityBuffer(6, 5);

      buffer.push('gesture_open_palm');
      buffer.push('gesture_closed_fist');
      buffer.push('gesture_open_palm');
      buffer.push('gesture_closed_fist');
      buffer.push('gesture_open_palm');
      const jitterRes = buffer.push('gesture_closed_fist');

      expect(jitterRes.isStable).toBe(false);
      expect(jitterRes.stableGestureId).toBeNull();
    });

    it('clears history completely on reset()', () => {
      const buffer = new GestureStabilityBuffer(6, 5);
      for (let i = 0; i < 5; i++) {
        buffer.push('gesture_thumbs_up');
      }
      expect(buffer.push('gesture_thumbs_up').isStable).toBe(true);

      buffer.reset();
      const firstAfterReset = buffer.push('gesture_thumbs_up');
      expect(firstAfterReset.isStable).toBe(false);
    });
  });

  describe('Vocabulary & Linguistic Compliance', () => {
    it('ensures all registered vocabulary items are explicitly labeled as demo gestures, not ISL translations', () => {
      expect(GESTURE_VOCABULARY.length).toBeGreaterThanOrEqual(8);

      for (const entry of GESTURE_VOCABULARY) {
        expect(entry.isDemoGesture).toBe(true);
        expect(entry.isIslSign).toBe(false);
        expect(entry.handConfig).toBeTruthy();
        expect(entry.recommendedText).toBeTruthy();
      }
    });

    it('defines standard hand skeleton connections for 21 MediaPipe landmarks with official topology', () => {
      // Must contain exactly 21 connection pairs
      expect(HAND_CONNECTIONS.length).toBe(21);

      // Verify palm perimeter ring: [0,1], [0,5], [5,9], [9,13], [13,17], [0,17]
      const requiredPalm = [
        [0, 1],
        [0, 5],
        [5, 9],
        [9, 13],
        [13, 17],
        [0, 17],
      ];
      for (const edge of requiredPalm) {
        expect(HAND_CONNECTIONS).toContainEqual(edge);
      }

      // CRITICAL: Ensure no diagonal cross-palm spokes that distort the skeleton across the hand/body
      expect(HAND_CONNECTIONS).not.toContainEqual([0, 9]);
      expect(HAND_CONNECTIONS).not.toContainEqual([0, 13]);

      // Verify all indices are valid landmark points between 0 and 20
      for (const [p1, p2] of HAND_CONNECTIONS) {
        expect(p1).toBeGreaterThanOrEqual(0);
        expect(p1).toBeLessThan(21);
        expect(p2).toBeGreaterThanOrEqual(0);
        expect(p2).toBeLessThan(21);
        expect(p1).not.toBe(p2);
      }
    });
  });

  describe('Hand Landmark Validation (isValidHandLandmarks)', () => {
    it('accepts valid 21-point canonical hand landmarks with non-zero scale', () => {
      const validHand = makeCanonicalHand({ thumb: true, index: true });
      expect(isValidHandLandmarks(validHand)).toBe(true);
    });

    it('rejects null, undefined, or empty arrays', () => {
      expect(isValidHandLandmarks(null as any)).toBe(false);
      expect(isValidHandLandmarks(undefined as any)).toBe(false);
      expect(isValidHandLandmarks([])).toBe(false);
    });

    it('rejects arrays with length not equal to 21', () => {
      const tooShort: LandmarkPoint[] = Array.from({ length: 15 }, () => ({ x: 0.5, y: 0.5 }));
      expect(isValidHandLandmarks(tooShort)).toBe(false);

      const tooLong: LandmarkPoint[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5 }));
      expect(isValidHandLandmarks(tooLong)).toBe(false);
    });

    it('rejects landmarks with NaN or missing coordinate values', () => {
      const validHand = makeCanonicalHand({ thumb: true });
      validHand[4] = { x: NaN, y: 0.5 };
      expect(isValidHandLandmarks(validHand)).toBe(false);

      validHand[4] = { x: 0.5, y: (undefined as any) };
      expect(isValidHandLandmarks(validHand)).toBe(false);
    });

    it('rejects degenerate landmarks where hand scale is near zero (< 0.02)', () => {
      // Simulated collapsed bounding box or coincident points
      const collapsed: LandmarkPoint[] = Array.from({ length: 21 }, () => ({
        x: 0.5,
        y: 0.5,
        z: 0.0,
      }));
      expect(isValidHandLandmarks(collapsed)).toBe(false);
    });

    it('classifies invalid or empty landmarks as gesture_unknown without errors', () => {
      const result = classifyLandmarks([] as any);
      expect(result.gestureId).toBe('gesture_unknown');
      expect(result.isSupported).toBe(false);
      expect(result.isDemoGesture).toBe(false);
      expect(result.label).toContain('Unknown');
    });
  });

  describe('Canvas Landmark Overlay Rendering (drawHandLandmarks)', () => {
    function createMockCanvasContext() {
      return {
        save: vi.fn(),
        restore: vi.fn(),
        clearRect: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        stroke: vi.fn(),
        arc: vi.fn(),
        fill: vi.fn(),
        lineWidth: 0,
        strokeStyle: '',
        fillStyle: '',
      } as unknown as CanvasRenderingContext2D;
    }

    it('clears canvas completely and does NOT draw skeleton lines when landmarks are invalid', () => {
      const ctx = createMockCanvasContext();
      drawHandLandmarks(ctx, [] as any, 640, 480);

      expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, 640, 480);
      expect(ctx.stroke).not.toHaveBeenCalled();
      expect(ctx.arc).not.toHaveBeenCalled();
    });

    it('draws 21 connection lines and 21 landmark circles scaled to canvas dimensions', () => {
      const ctx = createMockCanvasContext();
      const validHand = makeCanonicalHand({ thumb: true, index: true });
      drawHandLandmarks(ctx, validHand, 640, 480);

      expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, 640, 480);
      // Stroke is called for connection lines (21 connections) + 21 landmark rings
      expect(ctx.stroke).toHaveBeenCalled();
      // Arc is called for 21 landmarks
      expect(ctx.arc).toHaveBeenCalledTimes(21);
      // Check that coordinates were properly multiplied by canvas width/height
      const wrist = validHand[0];
      expect(ctx.arc).toHaveBeenCalledWith(
        wrist.x * 640,
        wrist.y * 480,
        7,
        0,
        2 * Math.PI
      );
    });

    it('correctly scales normalized [0, 1] coordinates across differing display aspect ratios (4:3 vs 16:9)', () => {
      const ctx = createMockCanvasContext();
      const testPointHand = makeCanonicalHand({ thumb: true });
      // Set wrist at exact normalized center (0.5, 0.5)
      testPointHand[0] = { x: 0.5, y: 0.5, z: 0.0 };

      // 1. 4:3 canvas (640 x 480)
      drawHandLandmarks(ctx, testPointHand, 640, 480);
      expect(ctx.arc).toHaveBeenCalledWith(320, 240, 7, 0, 2 * Math.PI);

      // 2. 16:9 canvas (1280 x 720)
      const ctx169 = createMockCanvasContext();
      drawHandLandmarks(ctx169, testPointHand, 1280, 720);
      expect(ctx169.arc).toHaveBeenCalledWith(640, 360, 7, 0, 2 * Math.PI);
    });

    it('preserves coordinate fidelity under mirrored preview (scaleX -1)', () => {
      // In mirrored previews, CSS transform: scaleX(-1) horizontally flips both <video> and <canvas>
      // The canvas drawing preserves internal normalized coordinates (x in [0, 1]),
      // and the CSS transform inverts the visual x-axis symmetrically with the webcam video feed.
      const ctx = createMockCanvasContext();
      const leftSidedHand = makeCanonicalHand({ thumb: true });
      leftSidedHand[0] = { x: 0.25, y: 0.75, z: 0.0 }; // Left quarter of camera feed

      drawHandLandmarks(ctx, leftSidedHand, 640, 480);
      // Pixel x = 0.25 * 640 = 160; Pixel y = 0.75 * 480 = 360
      expect(ctx.arc).toHaveBeenCalledWith(160, 360, 7, 0, 2 * Math.PI);
    });
  });
});
