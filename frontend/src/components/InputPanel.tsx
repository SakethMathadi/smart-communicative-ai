import React, { useState, useEffect } from 'react';
import { RoleProfile, InputModality } from '../services/api';
import {
  SpeechRecognitionService,
  SpeechRecognitionState,
} from '../services/translationEngine';
import { SingleHandCameraInput } from './SingleHandCameraInput';

interface InputPanelProps {
  senderProfile: RoleProfile;
  onSenderProfileChange: (role: RoleProfile) => void;
  inputModality: InputModality;
  onInputModalityChange: (modality: InputModality) => void;
  inputText: string;
  onInputTextChange: (text: string) => void;
  onClearInput: () => void;
  onSubmit: () => void;
  processingState: 'ready' | 'processing' | 'completed' | 'unsupported' | 'error';
  senderName: string;
  onSenderNameChange: (name: string) => void;
}

const QUICK_PHRASES: string[] = [
  'Hello',
  'Thank you',
  'Please help',
  'Yes',
  'No',
  'Water',
  'Doctor',
  'Please',
  'Good morning',
  'Food',
  'Pain',
  'Stop',
];

export const InputPanel: React.FC<InputPanelProps> = ({
  senderProfile,
  onSenderProfileChange,
  inputModality,
  onInputModalityChange,
  inputText,
  onInputTextChange,
  onClearInput,
  onSubmit,
  processingState,
  senderName,
  onSenderNameChange,
}) => {
  const [speechState, setSpeechState] = useState<SpeechRecognitionState>('inactive');
  const [speechMessage, setSpeechMessage] = useState<string>('');
  const speechSupported = SpeechRecognitionService.isSupported();

  // Stop listening if modality changes away from speech
  useEffect(() => {
    if (inputModality !== 'speech' && speechState === 'listening') {
      SpeechRecognitionService.stopListening();
      setSpeechState('inactive');
    }
  }, [inputModality, speechState]);

  const toggleSpeechRecognition = () => {
    if (speechState === 'listening') {
      SpeechRecognitionService.stopListening();
      setSpeechState('inactive');
      setSpeechMessage('Microphone stopped.');
    } else {
      const started = SpeechRecognitionService.startListening(
        (payload) => {
          onInputTextChange(payload.transcript);
        },
        (state, msg) => {
          setSpeechState(state);
          if (msg) setSpeechMessage(msg);
        }
      );
      if (!started) {
        setSpeechState('error');
        setSpeechMessage('Unable to start speech recognition in this browser.');
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (inputText.trim() && processingState !== 'processing') {
        onSubmit();
      }
    }
  };

  const insertPhrase = (phrase: string) => {
    onInputTextChange(inputText ? `${inputText} ${phrase}` : phrase);
  };

  return (
    <section
      className="card translation-panel input-panel"
      aria-labelledby="input-panel-heading"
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
            📥
          </span>
          <h2 id="input-panel-heading" style={{ margin: 0, fontSize: '1.2rem' }}>
            Input Panel (Sender)
          </h2>
        </div>
        <span className="brand-badge" style={{ fontSize: '0.7rem' }}>
          Step 1: Compose
        </span>
      </div>

      {/* Sender Profile & Name Controls */}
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
            htmlFor="sender-profile-select"
            style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}
          >
            Sender Profile:
          </label>
          <select
            id="sender-profile-select"
            value={senderProfile}
            onChange={(e) => onSenderProfileChange(e.target.value as RoleProfile)}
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
            <option value="deaf">Deaf (Prefers Text / Sign)</option>
            <option value="blind">Blind (Prefers Speech / Voice)</option>
            <option value="non_speaking">Non-speaking (Prefers Text / AAC)</option>
            <option value="hearing">Hearing (Prefers Voice)</option>
            <option value="custom">Custom Profile</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="sender-name-input"
            style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}
          >
            Sender Name:
          </label>
          <input
            id="sender-name-input"
            type="text"
            value={senderName}
            onChange={(e) => onSenderNameChange(e.target.value)}
            placeholder="e.g. Sender"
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

      {/* Input Modality Selector */}
      <div style={{ marginBottom: '1rem' }}>
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend style={{ fontSize: '0.825rem', fontWeight: 600, marginBottom: '0.4rem' }}>
            Input Modality:
          </legend>
          <div
            role="radiogroup"
            aria-label="Input Modality Selection"
            style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}
          >
            {/* 1. Typed Text */}
            <button
              type="button"
              role="radio"
              aria-checked={inputModality === 'text'}
              onClick={() => onInputModalityChange('text')}
              className={inputModality === 'text' ? '' : 'btn-secondary'}
              style={{
                fontSize: '0.825rem',
                padding: '0.35rem 0.75rem',
                minHeight: '36px',
                flex: '1 1 auto',
              }}
            >
              ⌨️ Typed Text
            </button>

            {/* 2. Speech Input */}
            <button
              type="button"
              role="radio"
              aria-checked={inputModality === 'speech'}
              onClick={() => {
                onInputModalityChange('speech');
                if (speechState !== 'listening') {
                  toggleSpeechRecognition();
                }
              }}
              className={inputModality === 'speech' ? '' : 'btn-secondary'}
              style={{
                fontSize: '0.825rem',
                padding: '0.35rem 0.75rem',
                minHeight: '36px',
                flex: '1 1 auto',
              }}
            >
              🎙️ Speech Audio
            </button>

            {/* 3. Single-Hand Sign Input */}
            <button
              type="button"
              role="radio"
              aria-checked={inputModality === 'sign'}
              onClick={() => {
                onInputModalityChange('sign');
              }}
              className={inputModality === 'sign' ? '' : 'btn-secondary'}
              style={{
                fontSize: '0.825rem',
                padding: '0.35rem 0.75rem',
                minHeight: '36px',
                flex: '1 1 auto',
              }}
            >
              📹 Single-Hand Sign Input
            </button>
          </div>
        </fieldset>
      </div>

      {/* Speech Audio Modality Toolbar (When Speech Selected) */}
      {inputModality === 'speech' && (
        <div
          style={{
            background: speechState === 'listening' ? 'var(--status-success-bg)' : 'var(--bg-surface-elevated)',
            border: `1px solid ${speechState === 'listening' ? 'var(--status-success-border)' : 'var(--border-subtle)'}`,
            borderRadius: '0.375rem',
            padding: '0.75rem',
            marginBottom: '1rem',
          }}
          aria-live="polite"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span
                style={{
                  display: 'inline-block',
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  background: speechState === 'listening' ? '#10b981' : '#94a3b8',
                }}
              />
              <strong style={{ fontSize: '0.875rem' }}>
                {speechState === 'listening'
                  ? 'Listening for voice...'
                  : speechSupported
                  ? 'Microphone Ready'
                  : 'Web Speech Unavailable'}
              </strong>
            </div>

            {speechSupported && (
              <button
                type="button"
                onClick={toggleSpeechRecognition}
                className={speechState === 'listening' ? '' : 'btn-secondary'}
                style={{
                  fontSize: '0.75rem',
                  padding: '0.25rem 0.6rem',
                  minHeight: '32px',
                  backgroundColor: speechState === 'listening' ? 'var(--status-error-bg)' : undefined,
                  borderColor: speechState === 'listening' ? 'var(--status-error-border)' : undefined,
                  color: speechState === 'listening' ? 'var(--status-error-text)' : undefined,
                }}
                aria-label={speechState === 'listening' ? 'Stop listening' : 'Start microphone'}
              >
                {speechState === 'listening' ? '⏹ Stop Mic' : '🎙️ Start Mic'}
              </button>
            )}
          </div>

          {speechMessage && (
            <p style={{ margin: '0.4rem 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {speechMessage}
            </p>
          )}

          {!speechSupported && (
            <p style={{ margin: '0.4rem 0 0', fontSize: '0.8rem', color: 'var(--status-warning-text)' }}>
              Your browser does not expose the SpeechRecognition API. You can dictate using OS dictation or use Typed Text.
            </p>
          )}
        </div>
      )}

      {/* Single-Hand Camera Sign Recognition Module */}
      {inputModality === 'sign' && (
        <SingleHandCameraInput
          onGestureConfirmed={(confirmedText) => {
            onInputTextChange(confirmedText);
            // Complete workflow: send confirmed gesture through translation routing engine
            setTimeout(() => {
              onSubmit();
            }, 50);
          }}
          disabled={processingState === 'processing'}
        />
      )}

      {/* Quick Phrases */}
      <div style={{ marginBottom: '0.75rem' }}>
        <span
          style={{
            fontSize: '0.775rem',
            fontWeight: 600,
            color: 'var(--text-muted)',
            display: 'block',
            marginBottom: '0.35rem',
          }}
        >
          Quick Phrases & AAC Chips:
        </span>
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {QUICK_PHRASES.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => insertPhrase(phrase)}
              className="btn btn-secondary"
              aria-label={`Insert quick phrase: ${phrase}`}
              style={{
                fontSize: '0.775rem',
                padding: '0.2rem 0.55rem',
                minHeight: '30px',
                borderRadius: '9999px',
              }}
            >
              + {phrase}
            </button>
          ))}
        </div>
      </div>

      {/* Main Text Input Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
          <label htmlFor="message-input-textarea" style={{ fontSize: '0.825rem', fontWeight: 600 }}>
            Message Content: *
          </label>
          <span
            style={{
              fontSize: '0.75rem',
              color: inputText.length > 1900 ? 'var(--status-warning-text)' : 'var(--text-muted)',
            }}
          >
            {inputText.length} / 2000
          </span>
        </div>

        <textarea
          id="message-input-textarea"
          value={inputText}
          onChange={(e) => onInputTextChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            inputModality === 'speech'
              ? 'Voice dictation appears here, or type manually...'
              : inputModality === 'sign'
              ? 'Type message to translate (Camera sign classifier pending)...'
              : 'Type message here... (Press Ctrl + Enter to translate)'
          }
          maxLength={2000}
          rows={5}
          disabled={processingState === 'processing'}
          style={{
            width: '100%',
            flex: 1,
            minHeight: '140px',
            padding: '0.75rem',
            borderRadius: '0.375rem',
            background: 'var(--bg-surface-elevated)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-strong)',
            fontSize: '1rem',
            lineHeight: 1.5,
            resize: 'vertical',
            fontFamily: 'inherit',
          }}
        />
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
        <button
          type="button"
          onClick={onClearInput}
          disabled={!inputText.trim() || processingState === 'processing'}
          className="btn btn-secondary"
          style={{ minHeight: '38px', fontSize: '0.85rem' }}
          aria-label="Clear input message text"
        >
          Clear Input
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            <kbd
              style={{
                padding: '0.15rem 0.35rem',
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '3px',
              }}
            >
              Ctrl+Enter
            </kbd>
          </span>

          <button
            type="button"
            onClick={onSubmit}
            disabled={!inputText.trim() || processingState === 'processing'}
            style={{
              minWidth: '140px',
              minHeight: '42px',
              fontWeight: 700,
              fontSize: '0.95rem',
            }}
            aria-label="Translate message and route to recipient"
          >
            {processingState === 'processing' ? 'Translating...' : 'Translate ➔'}
          </button>
        </div>
      </div>
    </section>
  );
};
