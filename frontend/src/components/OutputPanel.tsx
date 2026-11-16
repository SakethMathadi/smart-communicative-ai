import React, { useState } from 'react';
import {
  RoleProfile,
  ParticipantPreferences,
  TextSize,
} from '../services/api';
import {
  TranslationRecord,
  SpeechSynthesisService,
} from '../services/translationEngine';
import { findMatchingGesture } from '../data/gestureCatalog';

interface OutputPanelProps {
  recipientProfile: RoleProfile;
  onRecipientProfileChange: (role: RoleProfile) => void;
  recipientPreferences: ParticipantPreferences;
  onRecipientPreferencesChange: (prefs: ParticipantPreferences) => void;
  recipientName: string;
  onRecipientNameChange: (name: string) => void;
  currentTranslation: TranslationRecord | null;
  onClearOutput: () => void;
}

export const OutputPanel: React.FC<OutputPanelProps> = ({
  recipientProfile,
  onRecipientProfileChange,
  recipientPreferences,
  onRecipientPreferencesChange,
  recipientName,
  onRecipientNameChange,
  currentTranslation,
  onClearOutput,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const speechSupported = SpeechSynthesisService.isSupported();

  const matchedGesture = currentTranslation
    ? findMatchingGesture(currentTranslation.normalizedText)
    : null;

  const isLikelyGestureText = (text: string): boolean => {
    if (!text) return false;
    const lower = text.toLowerCase();
    return (
      lower.includes('gesture') ||
      lower.includes('hand pose') ||
      lower.includes('palm') ||
      lower.includes('fist') ||
      lower.includes('finger')
    );
  };

  const handleCopy = () => {
    if (!currentTranslation) return;
    const textToCopy =
      currentTranslation.routing.caption_text || currentTranslation.normalizedText;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSpeak = () => {
    if (!currentTranslation) return;
    if (isSpeaking) {
      SpeechSynthesisService.stop();
      setIsSpeaking(false);
    } else {
      const textToSpeak =
        currentTranslation.routing.speech_text || currentTranslation.normalizedText;
      setIsSpeaking(true);
      SpeechSynthesisService.speak(
        textToSpeak,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false),
        () => setIsSpeaking(false)
      );
    }
  };

  const handleTextSizeChange = (size: TextSize) => {
    onRecipientPreferencesChange({
      ...recipientPreferences,
      text_size: size,
    });
  };

  const toggleCaptions = () => {
    onRecipientPreferencesChange({
      ...recipientPreferences,
      captions_enabled: !recipientPreferences.captions_enabled,
    });
  };

  const toggleReadAloud = () => {
    onRecipientPreferencesChange({
      ...recipientPreferences,
      read_aloud_enabled: !recipientPreferences.read_aloud_enabled,
      preferred_output: !recipientPreferences.read_aloud_enabled ? 'speech' : 'text',
    });
  };

  const toggleSignMedia = () => {
    const nextVal =
      recipientPreferences.preferred_output === 'sign_media' ? 'text' : 'sign_media';
    onRecipientPreferencesChange({
      ...recipientPreferences,
      preferred_output: nextVal,
    });
  };

  const getTextSizeClass = (size: TextSize) => {
    if (size === 'xlarge') return 'text-scale-xlarge';
    if (size === 'large') return 'text-scale-large';
    return 'text-scale-standard';
  };

  return (
    <section
      className="card translation-panel output-panel"
      aria-labelledby="output-panel-heading"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: '620px',
        border: '1px solid var(--border-subtle)',
        background: 'var(--bg-surface)',
      }}
    >
      {/* Panel Header */}
      <div
        className="card-title"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '1.25rem' }} aria-hidden="true">
            📤
          </span>
          <h2 id="output-panel-heading" style={{ margin: 0, fontSize: '1.2rem' }}>
            Output Panel (Receiver)
          </h2>
        </div>
        <span
          className="brand-badge"
          style={{
            fontSize: '0.7rem',
            background: 'var(--status-success-bg)',
            borderColor: 'var(--status-success-border)',
            color: 'var(--status-success-text)',
          }}
        >
          Step 3: Transformed Output
        </span>
      </div>

      {/* Recipient Profile & Name Controls */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: '0.75rem',
          marginBottom: '1rem',
          background: 'var(--bg-surface-elevated)',
          padding: '0.75rem',
          borderRadius: '0.375rem',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div>
          <label
            htmlFor="recipient-profile-select"
            style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}
          >
            Recipient Profile:
          </label>
          <select
            id="recipient-profile-select"
            value={recipientProfile}
            onChange={(e) => onRecipientProfileChange(e.target.value as RoleProfile)}
            style={{
              width: '100%',
              padding: '0.4rem 0.6rem',
              borderRadius: '0.25rem',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-strong)',
              fontSize: '0.875rem',
            }}
          >
            <option value="blind">Blind (Audio & Large Text)</option>
            <option value="deaf">Deaf (Captions & ISL)</option>
            <option value="non_speaking">Non-speaking (Readable Text)</option>
            <option value="hearing">Hearing (Speech Voice & Text)</option>
            <option value="custom">Custom Preferences</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="recipient-name-input"
            style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}
          >
            Recipient Name:
          </label>
          <input
            id="recipient-name-input"
            type="text"
            value={recipientName}
            onChange={(e) => onRecipientNameChange(e.target.value)}
            placeholder="e.g. Recipient"
            style={{
              width: '100%',
              padding: '0.4rem 0.6rem',
              borderRadius: '0.25rem',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-strong)',
              fontSize: '0.875rem',
            }}
          />
        </div>
      </div>

      {/* Recipient Modality Preferences Toolbar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.4rem',
          alignItems: 'center',
          marginBottom: '1rem',
          padding: '0.5rem 0.75rem',
          background: 'var(--bg-surface-elevated)',
          borderRadius: '0.375rem',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginRight: '0.25rem' }}>
          Format Controls:
        </span>

        {/* Text Scale Buttons */}
        <div style={{ display: 'inline-flex', borderRadius: '0.25rem', overflow: 'hidden' }}>
          <button
            type="button"
            onClick={() => handleTextSizeChange('standard')}
            className={recipientPreferences.text_size === 'standard' ? '' : 'btn-secondary'}
            style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem', minHeight: '30px' }}
            aria-label="Set standard text size"
          >
            Aa
          </button>
          <button
            type="button"
            onClick={() => handleTextSizeChange('large')}
            className={recipientPreferences.text_size === 'large' ? '' : 'btn-secondary'}
            style={{ padding: '0.2rem 0.5rem', fontSize: '0.85rem', minHeight: '30px', fontWeight: 700 }}
            aria-label="Set large text size"
          >
            Aa+
          </button>
          <button
            type="button"
            onClick={() => handleTextSizeChange('xlarge')}
            className={recipientPreferences.text_size === 'xlarge' ? '' : 'btn-secondary'}
            style={{ padding: '0.2rem 0.5rem', fontSize: '1rem', minHeight: '30px', fontWeight: 800 }}
            aria-label="Set extra large text size"
          >
            Aa++
          </button>
        </div>

        {/* Captions Toggle */}
        <button
          type="button"
          onClick={toggleCaptions}
          className={recipientPreferences.captions_enabled ? '' : 'btn-secondary'}
          style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', minHeight: '30px' }}
          aria-pressed={recipientPreferences.captions_enabled}
        >
          {recipientPreferences.captions_enabled ? '✓ Captions ON' : 'Captions OFF'}
        </button>

        {/* Speech / Audio Toggle */}
        <button
          type="button"
          onClick={toggleReadAloud}
          className={recipientPreferences.read_aloud_enabled ? '' : 'btn-secondary'}
          style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', minHeight: '30px' }}
          aria-pressed={recipientPreferences.read_aloud_enabled}
        >
          {recipientPreferences.read_aloud_enabled ? '✓ Read-Aloud ON' : 'Read-Aloud OFF'}
        </button>

        {/* ISL Media Toggle */}
        <button
          type="button"
          onClick={toggleSignMedia}
          className={recipientPreferences.preferred_output === 'sign_media' ? '' : 'btn-secondary'}
          style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', minHeight: '30px' }}
          aria-pressed={recipientPreferences.preferred_output === 'sign_media'}
        >
          {recipientPreferences.preferred_output === 'sign_media' ? '✓ ISL Video ON' : 'ISL Video OFF'}
        </button>
      </div>

      {/* Main Output Content Container */}
      <div
        role="region"
        aria-label="Translated Message Output"
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          overflowY: 'auto',
          minHeight: '180px',
        }}
      >
        {!currentTranslation ? (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '2.5rem 1rem',
              color: 'var(--text-muted)',
              border: '1px dashed var(--border-subtle)',
              borderRadius: '0.375rem',
              textAlign: 'center',
            }}
          >
            <span style={{ fontSize: '2rem', marginBottom: '0.5rem' }} aria-hidden="true">
              💬
            </span>
            <p style={{ fontWeight: 600, color: 'var(--text-secondary)', margin: 0 }}>
              No message translated yet.
            </p>
            <p style={{ fontSize: '0.85rem', margin: '0.25rem 0 0' }}>
              Submit a message from the Left Input Panel to see real-time routed output here.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {/* 1. Large Readable Output Text */}
            <div
              className={`output-text-card ${getTextSizeClass(recipientPreferences.text_size)}`}
              style={{
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-strong)',
                borderRadius: '0.375rem',
                padding: '1rem',
                color: 'var(--text-primary)',
                wordBreak: 'break-word',
                boxShadow: '0 2px 4px rgba(0,0,0,0.25)',
              }}
              tabIndex={0}
              aria-label={`Translated text for ${recipientName}`}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.5rem',
                  fontSize: '0.75rem',
                  color: 'var(--text-muted)',
                }}
              >
                <span>
                  From: <strong>{currentTranslation.senderName}</strong> ({currentTranslation.senderRole})
                </span>
                <span>
                  {new Date(currentTranslation.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </div>

              <div style={{ fontWeight: 500 }}>
                {currentTranslation.normalizedText}
              </div>
            </div>

            {/* 2. Closed Captions Ribbon (High Contrast Yellow on Black) */}
            {currentTranslation.routing.deliver_as_captions && (
              <div
                style={{
                  background: '#000000',
                  color: '#FFD700',
                  padding: '0.6rem 0.85rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  letterSpacing: '0.02em',
                  border: '2px solid #FFD700',
                }}
                aria-label="High Contrast Live Closed Caption"
              >
                <div style={{ fontSize: '0.75rem', color: '#FFF', marginBottom: '0.2rem' }}>
                  [CLOSED CAPTIONS]
                </div>
                {currentTranslation.routing.caption_text || currentTranslation.normalizedText}
              </div>
            )}

            {/* 3. Visual Gesture Image Card (When Matched from Gesture Catalog) */}
            {matchedGesture && (
              <div
                className="gesture-output-card"
                style={{
                  background: 'var(--bg-surface-elevated)',
                  border: '2px solid var(--accent-primary)',
                  borderRadius: '0.375rem',
                  padding: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem',
                }}
                aria-label={`Visual gesture demonstration for ${matchedGesture.label}`}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.25rem' }} aria-hidden="true">
                      ✋
                    </span>
                    <strong style={{ fontSize: '0.95rem', color: 'var(--accent-primary)' }}>
                      Gesture: {matchedGesture.label}
                    </strong>
                  </div>

                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <span
                      className="brand-badge"
                      style={{
                        fontSize: '0.7rem',
                        background: matchedGesture.isVerifiedISL
                          ? 'var(--status-success-bg)'
                          : 'var(--status-warning-bg)',
                        borderColor: matchedGesture.isVerifiedISL
                          ? 'var(--status-success-border)'
                          : 'var(--status-warning-border)',
                        color: matchedGesture.isVerifiedISL
                          ? 'var(--status-success-text)'
                          : 'var(--status-warning-text)',
                      }}
                    >
                      {matchedGesture.isVerifiedISL ? 'Verified ISL Sign' : 'Generic Demo Gesture'}
                    </span>

                    {speechSupported && (
                      <button
                        type="button"
                        onClick={handleSpeak}
                        className="btn btn-secondary"
                        style={{
                          fontSize: '0.75rem',
                          padding: '0.2rem 0.5rem',
                          minHeight: '28px',
                        }}
                        aria-label={`Read aloud gesture ${matchedGesture.label}`}
                      >
                        🔊 Read Aloud
                      </button>
                    )}
                  </div>
                </div>

                {/* Hand Gesture Sample PNG Image */}
                <div
                  style={{
                    width: '100%',
                    height: '180px',
                    background: '#0f172a',
                    borderRadius: '0.375rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <img
                    src={matchedGesture.imagePath}
                    alt={matchedGesture.altText}
                    style={{
                      maxHeight: '160px',
                      maxWidth: '100%',
                      objectFit: 'contain',
                    }}
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>

                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  <strong>Hand Configuration:</strong> {matchedGesture.handConfiguration}
                </div>

                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {matchedGesture.description}
                </div>

                {/* Linguistic Disclaimer */}
                <div
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text-muted)',
                    background: 'var(--bg-surface)',
                    padding: '0.45rem 0.65rem',
                    borderRadius: '0.25rem',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  ⚠️ <strong>Visual Reference Notice:</strong> This visual demonstration shows an isolated single-hand gesture reference. It does not represent continuous Indian Sign Language (ISL) sentence translation.
                </div>
              </div>
            )}

            {/* 3b. Unmapped / Generic Gesture Notice (When No Valid Semantic Mapping Exists) */}
            {!matchedGesture && isLikelyGestureText(currentTranslation.normalizedText) && (
              <div
                className="gesture-unmapped-card"
                style={{
                  background: 'var(--bg-surface-elevated)',
                  border: '1px dashed var(--border-strong)',
                  borderRadius: '0.375rem',
                  padding: '0.85rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                }}
                aria-label="Unmapped Gesture Notice"
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.25rem' }} aria-hidden="true">
                      ℹ️
                    </span>
                    <strong style={{ fontSize: '0.95rem', color: 'var(--text-secondary)' }}>
                      Gesture: {currentTranslation.normalizedText}
                    </strong>
                  </div>
                  <span
                    className="brand-badge"
                    style={{
                      fontSize: '0.65rem',
                      background: 'var(--status-warning-bg)',
                      borderColor: 'var(--status-warning-border)',
                      color: 'var(--status-warning-text)',
                    }}
                  >
                    No Semantic Mapping
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  This single-hand pose does not have a verified semantic or ISL dictionary mapping in the catalog. Displaying the gesture label directly to avoid fabricating unverified meanings.
                </p>
              </div>
            )}

            {/* 4. ISL Video Output Card (When Matched) */}
            {currentTranslation.routing.deliver_as_sign_media &&
              currentTranslation.routing.sign_catalog_id && (
                <div
                  style={{
                    background: 'var(--bg-surface-elevated)',
                    border: '2px solid var(--accent-primary)',
                    borderRadius: '0.375rem',
                    padding: '0.85rem',
                  }}
                  aria-label="Curated Indian Sign Language Video Demonstration"
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '0.5rem',
                    }}
                  >
                    <span className="status-pill success" style={{ fontSize: '0.75rem' }}>
                      ✓ ISL Approved Sign Matched
                    </span>
                    <strong style={{ color: 'var(--accent-primary)', fontSize: '0.9rem' }}>
                      Gloss: {currentTranslation.routing.sign_catalog_id.replace('isl_', '').toUpperCase()}
                    </strong>
                  </div>

                  {currentTranslation.routing.signCatalogEntry && (
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0.5rem' }}>
                      <strong>Movement:</strong> {currentTranslation.routing.signCatalogEntry.description}
                    </p>
                  )}

                  <div
                    style={{
                      background: '#000',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '0.25rem',
                      padding: '1.25rem',
                      textAlign: 'center',
                      color: 'var(--text-muted)',
                      fontSize: '0.85rem',
                    }}
                  >
                    <div style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>🤟</div>
                    <strong style={{ color: 'var(--text-primary)' }}>
                      ISL Video Asset: {currentTranslation.routing.sign_catalog_id}
                    </strong>
                    <div style={{ fontSize: '0.75rem', marginTop: '0.25rem' }}>
                      Approved media reference: <code>{currentTranslation.routing.signCatalogEntry?.media_url || '/assets/isl/signs/sample.mp4'}</code>
                    </div>
                  </div>
                </div>
              )}

            {/* 5. Missing Sign Fallback Warning */}
            {recipientPreferences.preferred_output === 'sign_media' &&
              !currentTranslation.routing.deliver_as_sign_media &&
              !matchedGesture && (
                <div
                  style={{
                    background: 'var(--status-warning-bg)',
                    color: 'var(--status-warning-text)',
                    border: '1px solid var(--status-warning-border)',
                    borderRadius: '0.375rem',
                    padding: '0.6rem 0.8rem',
                    fontSize: '0.825rem',
                  }}
                >
                  <strong>⚠️ No Approved Sign Clip or Gesture Image Available:</strong>{' '}
                  {currentTranslation.routing.unsupported_reason ||
                    'Phrase does not exist in the curated ISL dictionary catalog or gesture library. Delivered as accessible text and live captions fallback.'}
                </div>
              )}

            {/* 6. Screen Reader Polite Announcement Region */}
            <div className="sr-only" aria-live="polite" aria-atomic="true">
              {currentTranslation.routing.screen_reader_text}
            </div>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: '1rem',
          paddingTop: '0.75rem',
          borderTop: '1px solid var(--border-subtle)',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <button
            type="button"
            onClick={onClearOutput}
            disabled={!currentTranslation}
            className="btn btn-secondary"
            style={{ minHeight: '38px', fontSize: '0.85rem' }}
            aria-label="Clear active output message"
          >
            Clear Output
          </button>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!currentTranslation}
            className="btn btn-secondary"
            style={{ minHeight: '38px', fontSize: '0.85rem' }}
            aria-label="Copy translated output to clipboard"
          >
            {copied ? '✓ Copied!' : '📋 Copy Output'}
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          {speechSupported && (
            <button
              type="button"
              onClick={handleSpeak}
              disabled={!currentTranslation}
              className={isSpeaking ? '' : 'btn-secondary'}
              style={{
                minHeight: '38px',
                fontSize: '0.85rem',
                backgroundColor: isSpeaking ? 'var(--status-warning-bg)' : undefined,
                color: isSpeaking ? 'var(--status-warning-text)' : undefined,
                borderColor: isSpeaking ? 'var(--status-warning-border)' : undefined,
              }}
              aria-label={isSpeaking ? 'Stop speaking audio' : 'Read output aloud via speech synthesis'}
            >
              {isSpeaking ? '⏹ Stop Voice' : '🔊 Read Aloud'}
            </button>
          )}

          {currentTranslation && (
            <span
              className="status-pill success"
              style={{ fontSize: '0.75rem' }}
              title="Routing delivery successful"
            >
              ✓ Ready for Recipient
            </span>
          )}
        </div>
      </div>
    </section>
  );
};
