import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  MessageResponse,
  getSessionMessages,
  ParticipantResponse,
  TextSize,
} from '../services/api';

interface MessageFeedProps {
  sessionId: string;
  activeParticipant: ParticipantResponse;
}

export const MessageFeed: React.FC<MessageFeedProps> = ({
  sessionId,
  activeParticipant,
}) => {
  const [messages, setMessages] = useState<MessageResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastAnnouncement, setLastAnnouncement] = useState<string>('');
  const prevCountRef = useRef<number>(0);
  const feedEndRef = useRef<HTMLDivElement>(null);

  const fetchMessages = useCallback(async () => {
    try {
      const data = await getSessionMessages(sessionId);
      setMessages(data);
      setErrorMsg(null);

      // Announce new messages to screen reader if message count increased
      if (data.length > prevCountRef.current && prevCountRef.current > 0) {
        const latestMsg = data[data.length - 1];
        if (latestMsg.sender_id !== activeParticipant.participant_id) {
          setLastAnnouncement(`New message from ${latestMsg.sender_name}: ${latestMsg.text_content}`);
        }
      }
      prevCountRef.current = data.length;
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update messages');
    } finally {
      setLoading(false);
    }
  }, [sessionId, activeParticipant.participant_id]);

  // Initial load and polling interval every 2.5 seconds
  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 2500);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  // Auto-scroll to latest message
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  };

  const getTextSizeClass = (size: TextSize) => {
    if (size === 'xlarge') return 'text-scale-xlarge';
    if (size === 'large') return 'text-scale-large';
    return 'text-scale-standard';
  };

  return (
    <section
      className="card"
      aria-labelledby="conversation-feed-heading"
      style={{ display: 'flex', flexDirection: 'column', height: '540px' }}
    >
      <div
        className="card-title"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.75rem',
        }}
      >
        <h2 id="conversation-feed-heading" style={{ margin: 0, fontSize: '1.25rem' }}>
          Conversation Transcript
        </h2>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Polling updates every 2.5s
          </span>
          <button
            type="button"
            onClick={fetchMessages}
            aria-label="Refresh conversation messages manually"
            className="btn btn-secondary"
            style={{ padding: '0.25rem 0.6rem', fontSize: '0.8rem', minHeight: '32px' }}
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Screen Reader Live Region for arriving messages */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {lastAnnouncement}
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
            marginBottom: '0.5rem',
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* Scrollable Message List */}
      <div
        role="log"
        aria-label="Message history log"
        tabIndex={0}
        style={{
          flex: 1,
          overflowY: 'auto',
          paddingRight: '0.5rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}
      >
        {loading && messages.length === 0 && (
          <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-muted)' }}>
            Loading conversation history...
          </div>
        )}

        {!loading && messages.length === 0 && (
          <div
            style={{
              textAlign: 'center',
              padding: '3rem 1rem',
              color: 'var(--text-muted)',
              border: '1px dashed var(--border-subtle)',
              borderRadius: '0.375rem',
            }}
          >
            <p style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
              No messages exchanged yet.
            </p>
            <p style={{ fontSize: '0.9rem' }}>
              Type a message below or click a quick phrase to test cross-modality routing.
            </p>
          </div>
        )}

        {messages.map((msg) => {
          const isSelf = msg.sender_id === activeParticipant.participant_id;
          // Find routing directed to this active participant
          const myRouting = msg.routings.find(
            (r) => r.recipient_id === activeParticipant.participant_id
          );

          return (
            <article
              key={msg.message_id}
              style={{
                alignSelf: isSelf ? 'flex-end' : 'flex-start',
                maxWidth: '85%',
                background: isSelf ? 'var(--bg-surface-elevated)' : 'var(--bg-surface)',
                border: `1px solid ${isSelf ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                borderRadius: '0.5rem',
                padding: '0.85rem 1rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
              }}
              aria-label={`Message from ${msg.sender_name}`}
            >
              {/* Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  marginBottom: '0.35rem',
                  fontSize: '0.8rem',
                }}
              >
                <strong style={{ color: isSelf ? 'var(--accent-primary)' : 'var(--text-primary)' }}>
                  {msg.sender_name} {isSelf && '(You)'}
                </strong>
                <span style={{ color: 'var(--text-muted)' }}>
                  {new Date(msg.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <span
                  className="brand-badge"
                  style={{ fontSize: '0.65rem', padding: '0.1rem 0.35rem' }}
                >
                  via {msg.input_modality}
                </span>
              </div>

              {/* Text Body formatted to recipient's chosen text scale */}
              <div
                className={getTextSizeClass(activeParticipant.preferences.text_size)}
                style={{
                  wordBreak: 'break-word',
                  color: 'var(--text-primary)',
                  marginBottom: '0.5rem',
                }}
              >
                {msg.text_content}
              </div>

              {/* Live Caption Ribbon (for Deaf / Hard-of-Hearing recipients) */}
              {myRouting?.deliver_as_captions && (
                <div
                  style={{
                    background: '#000000',
                    color: '#FFD700',
                    padding: '0.35rem 0.6rem',
                    borderRadius: '0.25rem',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    letterSpacing: '0.02em',
                    marginBottom: '0.4rem',
                    border: '1px solid #FFD700',
                  }}
                  aria-label="Live Closed Caption"
                >
                  CAPTIONS: {myRouting.caption_text}
                </div>
              )}

              {/* Sign Media Output Card */}
              {myRouting?.deliver_as_sign_media && myRouting.sign_catalog_id && (
                <div
                  style={{
                    background: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--accent-primary)',
                    borderRadius: '0.375rem',
                    padding: '0.5rem 0.75rem',
                    marginBottom: '0.4rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span className="status-pill success" style={{ fontSize: '0.7rem' }}>
                      ISL Sign Video Matched
                    </span>
                    <strong style={{ color: 'var(--accent-primary)', fontSize: '0.85rem' }}>
                      Gloss: {myRouting.sign_catalog_id.replace('isl_', '').toUpperCase()}
                    </strong>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.25rem 0 0' }}>
                    Demonstration clip catalog reference ready for playback.
                  </p>
                </div>
              )}

              {/* Unsupported Sign Fallback notice */}
              {myRouting?.unsupported_reason && (
                <div
                  style={{
                    background: 'var(--status-warning-bg)',
                    color: 'var(--status-warning-text)',
                    border: '1px solid var(--status-warning-border)',
                    borderRadius: '0.25rem',
                    padding: '0.3rem 0.5rem',
                    fontSize: '0.75rem',
                    marginBottom: '0.4rem',
                  }}
                >
                  {myRouting.unsupported_reason}
                </div>
              )}

              {/* Read Aloud Button (Speech Delivery for Blind / Speech recipients) */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: '0.25rem',
                  paddingTop: '0.35rem',
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  onClick={() => speakText(msg.text_content)}
                  aria-label={`Read aloud: ${msg.text_content}`}
                  className="btn btn-secondary"
                  style={{
                    padding: '0.2rem 0.5rem',
                    fontSize: '0.75rem',
                    minHeight: '28px',
                    gap: '0.3rem',
                  }}
                >
                  🔊 Read Aloud
                </button>

                <span style={{ fontSize: '0.7rem', color: 'var(--status-success-text)' }}>
                  ✓ {msg.delivery_status}
                </span>
              </div>
            </article>
          );
        })}
        <div ref={feedEndRef} />
      </div>
    </section>
  );
};
