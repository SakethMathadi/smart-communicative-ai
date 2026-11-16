import { describe, it, expect } from 'vitest';
import {
  GESTURE_CATALOG,
  getGestureById,
  getAllGestures,
  findMatchingGesture,
  normalizeGestureText,
} from './gestureCatalog';

describe('Gesture Catalog & Visual Asset Library', () => {
  describe('Catalog Integrity and Metadata', () => {
    it('contains all 8 supported gesture vocabulary entries', () => {
      expect(GESTURE_CATALOG).toHaveLength(8);
    });

    it('validates each entry has required fields, PNG path, and accessible alt text', () => {
      for (const entry of GESTURE_CATALOG) {
        expect(entry.id).toMatch(/^gesture_/);
        expect(entry.label).toBeTruthy();
        expect(entry.imagePath).toMatch(/^\/images\/gestures\/[a-z_]+\.png$/);
        expect(entry.altText).toBeTruthy();
        expect(entry.altText.length).toBeGreaterThan(15);
        expect(entry.description).toBeTruthy();
        expect(entry.outputText).toBeTruthy();
        expect(entry.handConfiguration).toBeTruthy();
        expect(entry.recognizerSupported).toBe(true);
        expect(entry.license).toBeTruthy();
        expect(entry.attribution).toBeTruthy();
        expect(entry.referenceUrl).toContain('islrtc');
        expect(entry.availability).toBe('available');
      }
    });

    it('strictly categorizes all initial demonstration gestures as unverified ISL (generic_demo_gesture)', () => {
      for (const entry of GESTURE_CATALOG) {
        expect(entry.isVerifiedISL).toBe(false);
        expect(entry.category).toBe('generic_demo_gesture');
      }
    });
  });

  describe('Lookup and Match Helpers', () => {
    it('normalizes text stripping punctuation and extra whitespace', () => {
      expect(normalizeGestureText('  Thumbs Up!  ')).toBe('thumbs up');
      expect(normalizeGestureText('Two / Peace')).toBe('two peace');
    });

    it('retrieves gestures by exact stable ID', () => {
      const palm = getGestureById('gesture_open_palm');
      expect(palm).not.toBeNull();
      expect(palm?.label).toBe('Open Palm');

      const fist = getGestureById('gesture_closed_fist');
      expect(fist?.label).toBe('Closed Fist');

      expect(getGestureById('non_existent_id')).toBeNull();
    });

    it('finds matching gesture by output text, label, or keyword', () => {
      const matchPalm = findMatchingGesture('Open palm (Stop / Wait)');
      expect(matchPalm?.id).toBe('gesture_open_palm');

      const matchThumbs = findMatchingGesture('thumbs up');
      expect(matchThumbs?.id).toBe('gesture_thumbs_up');

      const matchPeace = findMatchingGesture('peace');
      expect(matchPeace?.id).toBe('gesture_victory_v');

      const matchFist = findMatchingGesture('closed fist');
      expect(matchFist?.id).toBe('gesture_closed_fist');
    });

    it('returns null for unsupported text without guessing or fabricating visual assets', () => {
      expect(findMatchingGesture('The stock market is fluctuating')).toBeNull();
      expect(findMatchingGesture('Emergency evacuation procedure')).toBeNull();
      expect(findMatchingGesture('')).toBeNull();
      expect(findMatchingGesture('   ')).toBeNull();
    });

    it('retrieves all gestures immutably', () => {
      const all = getAllGestures();
      expect(all).toHaveLength(8);
      // Ensure modifying the returned array does not mutate the catalog
      all.pop();
      expect(getAllGestures()).toHaveLength(8);
    });
  });
});
