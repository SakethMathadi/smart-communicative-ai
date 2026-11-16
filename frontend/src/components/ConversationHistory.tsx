import React, { useState } from 'react';
import { TranslationRecord } from '../services/translationEngine';

interface ConversationHistoryProps {
  history: TranslationRecord[];
  onSelectRecord: (record: TranslationRecord) => void;
  onClearHistory: () => Promise<void>;
  isPersisted: boolean;
}

export const ConversationHistory: React.FC<ConversationHistoryProps> = ({
  history,
  onSelectRecord,
  onClearHistory,
  isPersisted,
}) => {
  const [selectedDetails, setSelectedDetails] = useState<TranslationRecord | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState<boolean>(false);
  const [clearing, setClearing] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleConfirmClear = async () => {
    setClearing(true);
    try {
      await onClearHistory();
      setConfirmClearOpen(false);
      setSelectedDetails(null);
    } finally {
      setClearing(false);
    }
  };

  return (
    <section
      className="card conversation-history-card"
      aria-labelledby="history-heading"
      style={{
        marginTop: '1.5rem',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
      }}
    >
      <div
        className="card-title"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '1.25rem' }} aria-hidden="true">
            📜
          </span>
          <h2 id="history-heading" style={{ margin: 0, fontSize: '1.2rem' }}>
            Translation History ({history.length})
          </h2>
          {isPersisted && (
            <span
              className="status-pill success"
              style={{ fontSize: '0.7rem' }}
              title="Messages are stored in SQLite database"
            >
              SQLite Synced
            </span>
          )}
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="btn btn-secondary"
            style={{
              fontSize: '0.8rem',
              padding: '0.3rem 0.75rem',
              minHeight: '34px',
              color: 'var(--status-error-text)',
              borderColor: 'var(--status-error-border)',
            }}
            aria-label="Clear all conversation history"
          >
            🗑️ Clear History
          </button>
        )}
      </div>

      {/* Confirmation Modal / Banner for clearing */}
      {confirmClearOpen && (
        <div
          role="alertdialog"
          aria-labelledby="clear-dialog-title"
          aria-describedby="clear-dialog-desc"
          style={{
            background: 'var(--bg-surface-elevated)',
            border: '2px solid var(--status-error-border)',
            borderRadius: '0.5rem',
            padding: '1rem',
            marginBottom: '1rem',
          }}
        >
          <h3 id="clear-dialog-title" style={{ color: 'var(--status-error-text)', margin: '0 0 0.5rem' }}>
            Clear Entire Conversation History?
          </h3>
          <p id="clear-dialog-desc" style={{ fontSize: '0.875rem', margin: '0 0 1rem' }}>
            {isPersisted
              ? 'This will permanently remove all message records from the active SQLite workspace session database.'
              : 'This will clear all translated messages held in browser memory.'}
          </p>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={handleConfirmClear}
              disabled={clearing}
              style={{
                backgroundColor: 'var(--status-error-bg)',
                color: 'var(--status-error-text)',
                borderColor: 'var(--status-error-border)',
                minHeight: '36px',
                fontSize: '0.85rem',
              }}
            >
              {clearing ? 'Clearing...' : 'Yes, Clear All Messages'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(false)}
              disabled={clearing}
              className="btn btn-secondary"
              style={{ minHeight: '36px', fontSize: '0.85rem' }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Message History List */}
      {history.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '2rem 1rem',
            color: 'var(--text-muted)',
            border: '1px dashed var(--border-subtle)',
            borderRadius: '0.375rem',
          }}
        >
          <p style={{ margin: 0, fontSize: '0.9rem' }}>
            No translations recorded yet in this workspace session.
          </p>
        </div>
      ) : (
        <div
          role="log"
          aria-label="Recent translations log"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
            maxHeight: '380px',
            overflowY: 'auto',
            paddingRight: '0.25rem',
          }}
        >
          {history.map((item, index) => (
            <article
              key={item.id || index}
              style={{
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '0.375rem',
                padding: '0.75rem 1rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
              aria-label={`Translation from ${item.senderName} to ${item.recipientName}`}
            >
              <div style={{ flex: '1 1 300px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    marginBottom: '0.3rem',
                    fontSize: '0.75rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  <strong style={{ color: 'var(--accent-primary)' }}>
                    {item.senderName} ({item.senderRole})
                  </strong>
                  <span>➔</span>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {item.recipientName} ({item.recipientRole})
                  </strong>
                  <span>•</span>
                  <span>
                    {new Date(item.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <span
                    className="brand-badge"
                    style={{ fontSize: '0.65rem', padding: '0.1rem 0.35rem' }}
                  >
                    via {item.inputModality}
                  </span>
                </div>

                <div
                  style={{
                    fontSize: '0.95rem',
                    color: 'var(--text-primary)',
                    wordBreak: 'break-word',
                  }}
                >
                  {item.normalizedText}
                </div>

                {item.routing.deliver_as_sign_media && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--status-success-text)', marginTop: '0.2rem' }}>
                    🤟 ISL Sign Gloss: {item.routing.sign_catalog_id?.replace('isl_', '').toUpperCase()}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => onSelectRecord(item)}
                  className="btn btn-secondary"
                  style={{
                    fontSize: '0.75rem',
                    padding: '0.25rem 0.6rem',
                    minHeight: '32px',
                  }}
                  aria-label={`Inspect translation details for ${item.normalizedText.slice(0, 20)}`}
                >
                  Inspect
                </button>

                <button
                  type="button"
                  onClick={() => handleCopy(item.id, item.normalizedText)}
                  className="btn btn-secondary"
                  style={{
                    fontSize: '0.75rem',
                    padding: '0.25rem 0.6rem',
                    minHeight: '32px',
                  }}
                  aria-label="Copy output text to clipboard"
                >
                  {copiedId === item.id ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Details Inspection Modal */}
      {selectedDetails && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="details-title"
          style={{
            marginTop: '1.25rem',
            background: 'var(--bg-surface-elevated)',
            border: '2px solid var(--accent-primary)',
            borderRadius: '0.5rem',
            padding: '1.25rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '0.75rem',
            }}
          >
            <h3 id="details-title" style={{ margin: 0, color: 'var(--accent-primary)' }}>
              Translation Pipeline Details
            </h3>
            <button
              type="button"
              onClick={() => setSelectedDetails(null)}
              className="btn btn-secondary"
              style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem', minHeight: '30px' }}
            >
              ✕ Close
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '0.75rem',
              fontSize: '0.85rem',
              marginBottom: '0.75rem',
            }}
          >
            <div>
              <strong>Original Input:</strong>
              <p style={{ margin: '0.2rem 0', color: 'var(--text-secondary)' }}>
                {selectedDetails.originalInput}
              </p>
            </div>
            <div>
              <strong>Input Modality:</strong>
              <p style={{ margin: '0.2rem 0', color: 'var(--text-secondary)' }}>
                {selectedDetails.inputModality}
              </p>
            </div>
            <div>
              <strong>Routed Modalities:</strong>
              <p style={{ margin: '0.2rem 0', color: 'var(--text-secondary)' }}>
                Text: {selectedDetails.routing.deliver_as_text ? 'Yes' : 'No'} | Speech:{' '}
                {selectedDetails.routing.deliver_as_speech ? 'Yes' : 'No'} | Captions:{' '}
                {selectedDetails.routing.deliver_as_captions ? 'Yes' : 'No'} | ISL:{' '}
                {selectedDetails.routing.deliver_as_sign_media ? 'Yes' : 'No'}
              </p>
            </div>
            <div>
              <strong>Screen Reader Text:</strong>
              <p style={{ margin: '0.2rem 0', color: 'var(--text-secondary)' }}>
                {selectedDetails.routing.screen_reader_text}
              </p>
            </div>
          </div>

          {selectedDetails.routing.unsupported_reason && (
            <div
              style={{
                background: 'var(--status-warning-bg)',
                color: 'var(--status-warning-text)',
                padding: '0.5rem',
                borderRadius: '0.25rem',
                fontSize: '0.8rem',
              }}
            >
              {selectedDetails.routing.unsupported_reason}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
