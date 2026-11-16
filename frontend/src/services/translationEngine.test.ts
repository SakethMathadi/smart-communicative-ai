import { describe, it, expect } from 'vitest';
import {
  lookupSignMedia,
  normalizeTextForLookup,
  routeLocally,
  SCENARIO_PRESETS,
  SIGN_CATALOG,
} from './translationEngine';
import { ParticipantPreferences } from './api';

describe('Translation Engine & ISL Catalog Service', () => {
  describe('ISL Media Catalog Lookup', () => {
    it('normalizes text by stripping punctuation and casing', () => {
      expect(normalizeTextForLookup('  Hello, World!  ')).toBe('hello world');
      expect(normalizeTextForLookup('THANK-YOU')).toBe('thankyou');
    });

    it('matches exact keyword for approved signs', () => {
      const matchHello = lookupSignMedia('Hello');
      expect(matchHello).not.toBeNull();
      expect(matchHello?.gloss).toBe('HELLO');
      expect(matchHello?.catalog_id).toBe('isl_hello');

      const matchWater = lookupSignMedia('water');
      expect(matchWater?.gloss).toBe('WATER');

      const matchDoctor = lookupSignMedia('Doctor');
      expect(matchDoctor?.gloss).toBe('DOCTOR');
    });

    it('matches multi-word phrases and synonyms', () => {
      const matchNamaste = lookupSignMedia('namaste');
      expect(matchNamaste?.catalog_id).toBe('isl_hello');

      const matchThankYou = lookupSignMedia('thank you');
      expect(matchThankYou?.catalog_id).toBe('isl_thank_you');

      const matchMorning = lookupSignMedia('good morning');
      expect(matchMorning?.catalog_id).toBe('isl_good_morning');
    });

    it('returns null for out-of-vocabulary terms without fabricating sign matches', () => {
      expect(lookupSignMedia('arbitrary long medical diagnosis paragraph')).toBeNull();
      expect(lookupSignMedia('the weather is sunny today')).toBeNull();
      expect(lookupSignMedia('')).toBeNull();
    });
  });

  describe('The Six Communication Scenarios (12 Bidirectional Pairings)', () => {
    // 1. Deaf <-> Blind
    it('handles Deaf -> Blind: routes text to speech and screen reader text', () => {
      const blindPrefs: ParticipantPreferences = {
        preferred_input: 'speech',
        preferred_output: 'speech',
        captions_enabled: false,
        read_aloud_enabled: true,
        text_size: 'xlarge',
      };

      const routing = routeLocally(
        'Hello, can you hear me?',
        'Aarav',
        'text',
        'USR-BLIND',
        'Dev',
        blindPrefs
      );

      expect(routing.deliver_as_text).toBe(true);
      expect(routing.deliver_as_speech).toBe(true);
      expect(routing.speech_text).toBe('Hello, can you hear me?');
      expect(routing.screen_reader_text).toBe('Aarav says: Hello, can you hear me?');
      expect(routing.is_supported).toBe(true);
    });

    it('handles Blind -> Deaf: routes speech/text to live captions and ISL video if matched', () => {
      const deafPrefs: ParticipantPreferences = {
        preferred_input: 'text',
        preferred_output: 'sign_media',
        captions_enabled: true,
        read_aloud_enabled: false,
        text_size: 'standard',
      };

      const routing = routeLocally(
        'Thank you',
        'Dev',
        'speech',
        'USR-DEAF',
        'Aarav',
        deafPrefs
      );

      expect(routing.deliver_as_captions).toBe(true);
      expect(routing.caption_text).toBe('[Dev]: Thank you');
      expect(routing.deliver_as_sign_media).toBe(true);
      expect(routing.sign_catalog_id).toBe('isl_thank_you');
    });

    // 2. Blind <-> Non-speaking
    it('handles Blind -> Non-speaking: routes speech to accessible captions and screen text', () => {
      const nonSpeakingPrefs: ParticipantPreferences = {
        preferred_input: 'text',
        preferred_output: 'text',
        captions_enabled: true,
        read_aloud_enabled: false,
        text_size: 'standard',
      };

      const routing = routeLocally(
        'Please take a seat',
        'Dev',
        'speech',
        'USR-NS',
        'Bhavna',
        nonSpeakingPrefs
      );

      expect(routing.deliver_as_text).toBe(true);
      expect(routing.deliver_as_captions).toBe(true);
      expect(routing.deliver_as_speech).toBe(false);
    });

    it('handles Non-speaking -> Blind: routes text to spoken TTS audio', () => {
      const blindPrefs: ParticipantPreferences = {
        preferred_input: 'speech',
        preferred_output: 'speech',
        captions_enabled: false,
        read_aloud_enabled: true,
        text_size: 'xlarge',
      };

      const routing = routeLocally(
        'I am ready now',
        'Bhavna',
        'text',
        'USR-BLIND',
        'Dev',
        blindPrefs
      );

      expect(routing.deliver_as_speech).toBe(true);
      expect(routing.speech_text).toBe('I am ready now');
    });

    // 3. Non-speaking <-> Deaf
    it('handles Non-speaking -> Deaf: routes AAC text to captions and sign lookup', () => {
      const deafPrefs: ParticipantPreferences = {
        preferred_input: 'text',
        preferred_output: 'text',
        captions_enabled: true,
        read_aloud_enabled: false,
        text_size: 'standard',
      };

      const routing = routeLocally(
        'Water',
        'Bhavna',
        'text',
        'USR-DEAF',
        'Aarav',
        deafPrefs
      );

      expect(routing.deliver_as_text).toBe(true);
      expect(routing.deliver_as_captions).toBe(true);
      expect(routing.caption_text).toBe('[Bhavna]: Water');
    });

    it('handles Deaf -> Non-speaking: routes text/sign to readable text', () => {
      const nonSpeakingPrefs: ParticipantPreferences = {
        preferred_input: 'text',
        preferred_output: 'text',
        captions_enabled: true,
        read_aloud_enabled: false,
        text_size: 'standard',
      };

      const routing = routeLocally(
        'Here is the report',
        'Aarav',
        'text',
        'USR-NS',
        'Bhavna',
        nonSpeakingPrefs
      );

      expect(routing.deliver_as_text).toBe(true);
      expect(routing.deliver_as_speech).toBe(false);
    });

    // 4. Deaf <-> Hearing
    it('handles Deaf -> Hearing: routes text to spoken speech audio and text', () => {
      const hearingPrefs: ParticipantPreferences = {
        preferred_input: 'speech',
        preferred_output: 'speech',
        captions_enabled: false,
        read_aloud_enabled: true,
        text_size: 'standard',
      };

      const routing = routeLocally(
        'Doctor please help',
        'Aarav',
        'text',
        'USR-HEAR',
        'Rohit',
        hearingPrefs
      );

      expect(routing.deliver_as_speech).toBe(true);
      expect(routing.speech_text).toBe('Doctor please help');
    });

    it('handles Hearing -> Deaf: routes speech to captions', () => {
      const deafPrefs: ParticipantPreferences = {
        preferred_input: 'text',
        preferred_output: 'text',
        captions_enabled: true,
        read_aloud_enabled: false,
        text_size: 'standard',
      };

      const routing = routeLocally(
        'The doctor will see you in 5 minutes',
        'Rohit',
        'speech',
        'USR-DEAF',
        'Aarav',
        deafPrefs
      );

      expect(routing.deliver_as_captions).toBe(true);
      expect(routing.caption_text).toBe('[Rohit]: The doctor will see you in 5 minutes');
    });

    // 5. Blind <-> Hearing
    it('handles Blind -> Hearing: delivers speech & text', () => {
      const hearingPrefs: ParticipantPreferences = {
        preferred_input: 'speech',
        preferred_output: 'speech',
        captions_enabled: false,
        read_aloud_enabled: true,
        text_size: 'standard',
      };

      const routing = routeLocally(
        'Nice to meet you',
        'Dev',
        'speech',
        'USR-HEAR',
        'Rohit',
        hearingPrefs
      );

      expect(routing.deliver_as_speech).toBe(true);
      expect(routing.deliver_as_text).toBe(true);
    });

    it('handles Hearing -> Blind: delivers spoken audio and screen reader text', () => {
      const blindPrefs: ParticipantPreferences = {
        preferred_input: 'speech',
        preferred_output: 'speech',
        captions_enabled: false,
        read_aloud_enabled: true,
        text_size: 'xlarge',
      };

      const routing = routeLocally(
        'Nice to meet you too',
        'Rohit',
        'speech',
        'USR-BLIND',
        'Dev',
        blindPrefs
      );

      expect(routing.deliver_as_speech).toBe(true);
      expect(routing.screen_reader_text).toBe('Rohit says: Nice to meet you too');
    });

    // 6. Non-speaking <-> Hearing
    it('handles Non-speaking -> Hearing: delivers spoken voice for hearing partner', () => {
      const hearingPrefs: ParticipantPreferences = {
        preferred_input: 'speech',
        preferred_output: 'speech',
        captions_enabled: false,
        read_aloud_enabled: true,
        text_size: 'standard',
      };

      const routing = routeLocally(
        'Good morning',
        'Bhavna',
        'text',
        'USR-HEAR',
        'Rohit',
        hearingPrefs
      );

      expect(routing.deliver_as_speech).toBe(true);
      expect(routing.speech_text).toBe('Good morning');
    });

    it('handles Hearing -> Non-speaking: delivers live captions for non-speaking partner', () => {
      const nonSpeakingPrefs: ParticipantPreferences = {
        preferred_input: 'text',
        preferred_output: 'text',
        captions_enabled: true,
        read_aloud_enabled: false,
        text_size: 'standard',
      };

      const routing = routeLocally(
        'Welcome to the clinic',
        'Rohit',
        'speech',
        'USR-NS',
        'Bhavna',
        nonSpeakingPrefs
      );

      expect(routing.deliver_as_captions).toBe(true);
      expect(routing.caption_text).toBe('[Rohit]: Welcome to the clinic');
    });
  });

  describe('Missing ISL Media Behavior', () => {
    it('marks is_supported false and returns limitation reason when sign media is requested but not in catalog', () => {
      const signPrefs: ParticipantPreferences = {
        preferred_input: 'text',
        preferred_output: 'sign_media',
        captions_enabled: true,
        read_aloud_enabled: false,
        text_size: 'standard',
      };

      const routing = routeLocally(
        'This sentence has no matching ISL sign clip in catalog',
        'Sender',
        'text',
        'REC-1',
        'Recipient',
        signPrefs
      );

      expect(routing.deliver_as_sign_media).toBe(false);
      expect(routing.is_supported).toBe(false);
      expect(routing.unsupported_reason).toContain('No approved ISL video resource exists');
      // Accessible text fallback remains true
      expect(routing.deliver_as_text).toBe(true);
      expect(routing.deliver_as_captions).toBe(true);
    });
  });

  describe('Scenario Presets Registry', () => {
    it('contains all 12 scenario presets', () => {
      expect(SCENARIO_PRESETS.length).toBe(12);
      const ids = SCENARIO_PRESETS.map((p) => p.id);
      expect(ids).toContain('deaf_to_blind');
      expect(ids).toContain('blind_to_deaf');
      expect(ids).toContain('non_speaking_to_hearing');
      expect(ids).toContain('hearing_to_non_speaking');
      expect(ids).toContain('deaf_to_hearing');
      expect(ids).toContain('hearing_to_deaf');
      expect(ids).toContain('blind_to_hearing');
      expect(ids).toContain('hearing_to_blind');
      expect(ids).toContain('non_speaking_to_deaf');
      expect(ids).toContain('deaf_to_non_speaking');
      expect(ids).toContain('blind_to_non_speaking');
      expect(ids).toContain('non_speaking_to_blind');
    });
  });
});
