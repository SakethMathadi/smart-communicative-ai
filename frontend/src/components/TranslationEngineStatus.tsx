import React from 'react';
import { RoleProfile, InputModality } from '../services/api';
import { TranslationRecord } from '../services/translationEngine';

interface TranslationEngineStatusProps {
  senderProfile: RoleProfile;
  inputModality: InputModality;
  recipientProfile: RoleProfile;
  processingState: 'ready' | 'processing' | 'completed' | 'unsupported' | 'error';
  lastRecord: TranslationRecord | null;
  errorMessage?: string | null;
}

export const TranslationEngineStatus: React.FC<TranslationEngineStatusProps> = ({
  senderProfile,
  inputModality,
  recipientProfile,
  processingState,
  lastRecord,
  errorMessage,
}) => {
  const formatProfile = (p: RoleProfile) => {
    switch (p) {
      case 'deaf':
        return 'Deaf';
      case 'blind':
        return 'Blind';
      case 'non_speaking':
        return 'Non-speaking';
      case 'hearing':
        return 'Hearing';
      default:
        return 'Custom';
    }
  };

  const formatModality = (m: InputModality) => {
    switch (m) {
      case 'text':
        return 'Text';
      case 'speech':
        return 'Speech';
      case 'sign':
        return 'Sign (Typed fallback)';
      default:
        return 'Text';
    }
  };

  return (
    <section
      className="card translation-engine-status"
      aria-labelledby="engine-status-heading"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        background: 'var(--bg-surface-elevated)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '0.5rem',
        margin: '0 auto',
        width: '100%',
        maxWidth: '100%',
      }}
    >
      <h2 id="engine-status-heading" className="sr-only">
        Translation Engine Status
      </h2>

      {/* Visual Pipeline Flow */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.75rem',
          width: '100%',
          flexWrap: 'wrap',
          marginBottom: '0.75rem',
        }}
      >
        {/* Step 1: Input node */}
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            padding: '0.4rem 0.8rem',
            borderRadius: '0.375rem',
            textAlign: 'center',
            fontSize: '0.85rem',
          }}
        >
          <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            INPUT ({formatProfile(senderProfile)})
          </span>
          <strong style={{ color: 'var(--accent-primary)' }}>{formatModality(inputModality)}</strong>
        </div>

        {/* Arrow connector */}
        <div
          style={{
            color: processingState === 'processing' ? 'var(--accent-primary)' : 'var(--text-muted)',
            fontSize: '1.25rem',
            fontWeight: 800,
          }}
          aria-hidden="true"
        >
          ➔
        </div>

        {/* Step 2: Engine node */}
        <div
          style={{
            background:
              processingState === 'processing'
                ? 'var(--accent-primary)'
                : processingState === 'completed'
                ? 'var(--status-success-bg)'
                : processingState === 'unsupported'
                ? 'var(--status-warning-bg)'
                : processingState === 'error'
                ? 'var(--status-error-bg)'
                : 'var(--bg-surface)',
            color:
              processingState === 'processing'
                ? 'var(--accent-contrast)'
                : processingState === 'completed'
                ? 'var(--status-success-text)'
                : processingState === 'unsupported'
                ? 'var(--status-warning-text)'
                : processingState === 'error'
                ? 'var(--status-error-text)'
                : 'var(--text-primary)',
            border: `1px solid ${
              processingState === 'processing'
                ? 'var(--accent-primary)'
                : processingState === 'completed'
                ? 'var(--status-success-border)'
                : processingState === 'unsupported'
                ? 'var(--status-warning-border)'
                : processingState === 'error'
                ? 'var(--status-error-border)'
                : 'var(--border-strong)'
            }`,
            padding: '0.4rem 0.9rem',
            borderRadius: '0.375rem',
            textAlign: 'center',
            fontSize: '0.85rem',
            fontWeight: 700,
            transition: 'all 0.2s ease',
          }}
        >
          <span style={{ display: 'block', fontSize: '0.7rem', opacity: 0.85 }}>
            ROUTING ENGINE
          </span>
          <span>
            {processingState === 'ready' && '⚡ Ready'}
            {processingState === 'processing' && '⏳ Processing...'}
            {processingState === 'completed' && '✓ Routed'}
            {processingState === 'unsupported' && '⚠️ Partial Fallback'}
            {processingState === 'error' && '✕ Error'}
          </span>
        </div>

        {/* Arrow connector */}
        <div
          style={{
            color: processingState === 'completed' ? 'var(--status-success-text)' : 'var(--text-muted)',
            fontSize: '1.25rem',
            fontWeight: 800,
          }}
          aria-hidden="true"
        >
          ➔
        </div>

        {/* Step 3: Output node */}
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            padding: '0.4rem 0.8rem',
            borderRadius: '0.375rem',
            textAlign: 'center',
            fontSize: '0.85rem',
          }}
        >
          <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            OUTPUT ({formatProfile(recipientProfile)})
          </span>
          <strong style={{ color: 'var(--accent-primary)' }}>
            {lastRecord
              ? lastRecord.routing.deliver_as_sign_media
                ? 'ISL Video & Text'
                : lastRecord.routing.deliver_as_speech
                ? 'Speech & Text'
                : 'Accessible Text'
              : 'Target Format'}
          </strong>
        </div>
      </div>

      {/* Dynamic Translation Description & Limitation Note */}
      {processingState === 'processing' && (
        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--accent-primary)' }}>
          Validating input, resolving catalog resources, and tailoring recipient outputs...
        </p>
      )}

      {processingState === 'ready' && !lastRecord && (
        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Ready to translate. Enter text on the left and click <strong>Translate ➔</strong>
        </p>
      )}

      {processingState === 'completed' && lastRecord && (
        <div style={{ textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
          <span style={{ color: 'var(--status-success-text)', fontWeight: 600 }}>
            ✓ Translation delivered:
          </span>{' '}
          {lastRecord.statusSummary}
          {lastRecord.persistedToBackend && (
            <span style={{ marginLeft: '0.4rem', color: 'var(--accent-primary)' }}>
              (Persisted to session database)
            </span>
          )}
        </div>
      )}

      {processingState === 'unsupported' && lastRecord && (
        <div
          style={{
            textAlign: 'center',
            fontSize: '0.8rem',
            color: 'var(--status-warning-text)',
          }}
        >
          {lastRecord.routing.unsupported_reason || 'Modality limitation detected; delivered using fallback.'}
        </div>
      )}

      {processingState === 'error' && (
        <div
          style={{
            textAlign: 'center',
            fontSize: '0.8rem',
            color: 'var(--status-error-text)',
          }}
        >
          {errorMessage || 'Failed to process message translation.'}
        </div>
      )}
    </section>
  );
};
