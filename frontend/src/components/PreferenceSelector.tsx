import React from 'react';
import {
  RoleProfile,
  InputModality,
  OutputModality,
  TextSize,
  ParticipantPreferences,
} from '../services/api';

interface PreferenceSelectorProps {
  roleProfile: RoleProfile;
  preferences: ParticipantPreferences;
  onRoleChange: (newRole: RoleProfile) => void;
  onPreferencesChange: (newPrefs: ParticipantPreferences) => void;
  disabled?: boolean;
}

export const getDefaultPreferencesForRole = (role: RoleProfile): ParticipantPreferences => {
  switch (role) {
    case 'deaf':
      return {
        preferred_input: 'text',
        preferred_output: 'text',
        captions_enabled: true,
        read_aloud_enabled: false,
        text_size: 'standard',
      };
    case 'blind':
      return {
        preferred_input: 'speech',
        preferred_output: 'speech',
        captions_enabled: false,
        read_aloud_enabled: true,
        text_size: 'xlarge',
      };
    case 'non_speaking':
      return {
        preferred_input: 'text',
        preferred_output: 'text',
        captions_enabled: true,
        read_aloud_enabled: false,
        text_size: 'standard',
      };
    case 'hearing':
      return {
        preferred_input: 'speech',
        preferred_output: 'speech',
        captions_enabled: false,
        read_aloud_enabled: true,
        text_size: 'standard',
      };
    default:
      return {
        preferred_input: 'text',
        preferred_output: 'text',
        captions_enabled: true,
        read_aloud_enabled: false,
        text_size: 'standard',
      };
  }
};

export const PreferenceSelector: React.FC<PreferenceSelectorProps> = ({
  roleProfile,
  preferences,
  onRoleChange,
  onPreferencesChange,
  disabled = false,
}) => {
  const handleRoleSelect = (role: RoleProfile) => {
    onRoleChange(role);
    onPreferencesChange(getDefaultPreferencesForRole(role));
  };

  const handleFieldChange = <K extends keyof ParticipantPreferences>(
    key: K,
    value: ParticipantPreferences[K]
  ) => {
    onPreferencesChange({
      ...preferences,
      [key]: value,
    });
  };

  return (
    <fieldset
      className="card"
      style={{ border: '1px solid var(--border-strong)', padding: '1.25rem' }}
      disabled={disabled}
    >
      <legend style={{ fontWeight: 700, padding: '0 0.5rem', color: 'var(--accent-primary)' }}>
        Accessibility & Communication Preferences
      </legend>

      {/* Role Profile Selector */}
      <div style={{ marginBottom: '1.25rem' }}>
        <label
          htmlFor="select-role-profile"
          style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}
        >
          Primary Accessibility Profile:
        </label>
        <select
          id="select-role-profile"
          value={roleProfile}
          onChange={(e) => handleRoleSelect(e.target.value as RoleProfile)}
          style={{
            width: '100%',
            maxWidth: '360px',
            padding: '0.6rem 0.8rem',
            borderRadius: '0.375rem',
            background: 'var(--bg-surface-elevated)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-strong)',
            fontSize: '1rem',
          }}
        >
          <option value="deaf">Deaf / Hard of Hearing (Prefers Text/Captions/Sign)</option>
          <option value="blind">Blind / Low Vision (Prefers Speech/Read-Aloud/Braille)</option>
          <option value="non_speaking">Non-speaking / Speech Impaired (Prefers Text/AAC)</option>
          <option value="hearing">Hearing / Sighted (Natural Voice & Audio)</option>
          <option value="custom">Custom Accessibility Configuration</option>
        </select>
        <p style={{ fontSize: '0.825rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
          Profiles establish convenient defaults. You can fine-tune any modality below.
        </p>
      </div>

      <div className="grid-2col" style={{ gap: '1rem' }}>
        {/* Input & Output Modalities */}
        <div>
          <label
            htmlFor="pref-preferred-input"
            style={{ display: 'block', fontWeight: 600, marginBottom: '0.3rem' }}
          >
            My Preferred Input Modality:
          </label>
          <select
            id="pref-preferred-input"
            value={preferences.preferred_input}
            onChange={(e) => handleFieldChange('preferred_input', e.target.value as InputModality)}
            style={{
              width: '100%',
              padding: '0.5rem',
              borderRadius: '0.375rem',
              background: 'var(--bg-surface-elevated)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <option value="text">Typed Text / AAC Keyboard</option>
            <option value="speech">Microphone Speech</option>
            <option value="sign">Camera-based Sign Language</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="pref-preferred-output"
            style={{ display: 'block', fontWeight: 600, marginBottom: '0.3rem' }}
          >
            My Preferred Output Modality:
          </label>
          <select
            id="pref-preferred-output"
            value={preferences.preferred_output}
            onChange={(e) =>
              handleFieldChange('preferred_output', e.target.value as OutputModality)
            }
            style={{
              width: '100%',
              padding: '0.5rem',
              borderRadius: '0.375rem',
              background: 'var(--bg-surface-elevated)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <option value="text">Readable Screen Text</option>
            <option value="speech">Synthesized Audio Speech (TTS)</option>
            <option value="sign_media">Curated Sign Language Video Clips</option>
          </select>
        </div>
      </div>

      {/* Switches & Display scale */}
      <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={preferences.captions_enabled}
            onChange={(e) => handleFieldChange('captions_enabled', e.target.checked)}
            style={{ width: '20px', height: '20px' }}
          />
          <span style={{ fontWeight: 600 }}>Enable Visual Live Captions</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={preferences.read_aloud_enabled}
            onChange={(e) => handleFieldChange('read_aloud_enabled', e.target.checked)}
            style={{ width: '20px', height: '20px' }}
          />
          <span style={{ fontWeight: 600 }}>Enable Automatic Read-Aloud (Text-to-Speech)</span>
        </label>

        <div style={{ marginTop: '0.5rem' }}>
          <label
            htmlFor="pref-text-size"
            style={{ display: 'block', fontWeight: 600, marginBottom: '0.3rem' }}
          >
            Display Text Size Scale:
          </label>
          <select
            id="pref-text-size"
            value={preferences.text_size}
            onChange={(e) => handleFieldChange('text_size', e.target.value as TextSize)}
            style={{
              padding: '0.4rem 0.8rem',
              borderRadius: '0.375rem',
              background: 'var(--bg-surface-elevated)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <option value="standard">Standard (100% / 1rem)</option>
            <option value="large">Large (125% / 1.25rem)</option>
            <option value="xlarge">Extra Large (150% / 1.5rem)</option>
          </select>
        </div>
      </div>
    </fieldset>
  );
};
