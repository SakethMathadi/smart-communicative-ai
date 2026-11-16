import React, { useState } from 'react';
import { sendMessage, InputModality, MessageResponse } from '../services/api';

interface MessageComposerProps {
  sessionId: string;
  senderId: string;
  onMessageSent: (newMsg: MessageResponse) => void;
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
];

export const MessageComposer: React.FC<MessageComposerProps> = ({
  sessionId,
  senderId,
  onMessageSent,
}) => {
  const [text, setText] = useState<string>('');
  const [modality, setModality] = useState<InputModality>('text');
  const [sending, setSending] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setErrorMsg('Please enter a message before sending.');
      return;
    }
    if (trimmed.length > 2000) {
      setErrorMsg('Message exceeds the maximum limit of 2000 characters.');
      return;
    }

    setSending(true);
    setErrorMsg(null);

    try {
      const response = await sendMessage(sessionId, senderId, trimmed, modality);
      setText('');
      onMessageSent(response);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const insertPhrase = (phrase: string) => {
    setText((prev) => (prev ? `${prev} ${phrase}` : phrase));
  };

  return (
    <section className="card" aria-labelledby="composer-heading" style={{ marginTop: '1rem' }}>
      <h2 id="composer-heading" className="sr-only">
        Message Composer
      </h2>

      {/* Quick Phrase Chips */}
      <div style={{ marginBottom: '0.75rem' }}>
        <span
          style={{
            fontSize: '0.8rem',
            fontWeight: 600,
            color: 'var(--text-muted)',
            display: 'block',
            marginBottom: '0.4rem',
          }}
        >
          Quick Phrases:
        </span>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {QUICK_PHRASES.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => insertPhrase(phrase)}
              className="btn btn-secondary"
              aria-label={`Insert quick phrase: ${phrase}`}
              style={{
                fontSize: '0.8rem',
                padding: '0.25rem 0.6rem',
                minHeight: '32px',
                borderRadius: '9999px',
              }}
            >
              + {phrase}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          style={{
            backgroundColor: 'var(--status-error-bg)',
            color: 'var(--status-error-text)',
            padding: '0.5rem 0.75rem',
            borderRadius: '0.25rem',
            fontSize: '0.875rem',
            marginBottom: '0.75rem',
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* Input Modality Toolbar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label htmlFor="composer-modality" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
            Input Modality:
          </label>
          <select
            id="composer-modality"
            value={modality}
            onChange={(e) => setModality(e.target.value as InputModality)}
            style={{
              padding: '0.25rem 0.5rem',
              borderRadius: '0.25rem',
              background: 'var(--bg-surface-elevated)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.85rem',
            }}
          >
            <option value="text">Keyboard Text</option>
            <option value="speech">Speech Audio (Typed fallback)</option>
            <option value="sign">Camera Sign (Typed fallback)</option>
          </select>
        </div>

        <span style={{ fontSize: '0.8rem', color: text.length > 1900 ? 'var(--status-warning-text)' : 'var(--text-muted)' }}>
          {text.length} / 2000
        </span>
      </div>

      {/* Main Text Area */}
      <div style={{ position: 'relative' }}>
        <label htmlFor="message-text-input" className="sr-only">
          Compose your message
        </label>
        <textarea
          id="message-text-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type your message here... (Press Ctrl + Enter to send)"
          rows={3}
          maxLength={2000}
          disabled={sending}
          style={{
            width: '100%',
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

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: '0.75rem',
        }}
      >
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Shortcut: <kbd style={{ padding: '0.1rem 0.3rem', background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)', borderRadius: '3px' }}>Ctrl + Enter</kbd>
        </span>

        <button
          type="button"
          onClick={handleSend}
          disabled={sending || !text.trim()}
          aria-label="Send message to session"
          style={{ minWidth: '130px' }}
        >
          {sending ? 'Sending...' : 'Send Message'}
        </button>
      </div>
    </section>
  );
};
