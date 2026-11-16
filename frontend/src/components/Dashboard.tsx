import React from 'react';

export const Dashboard: React.FC = () => {
  return (
    <article aria-labelledby="welcome-heading">
      <section className="card">
        <h1 id="welcome-heading">Welcome to AccessBridge AI</h1>
        <p style={{ fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: '1rem' }}>
          An accessible, multimodal communication platform engineered to empower dignified,
          barrier-free communication across <strong>Deaf</strong>, <strong>blind</strong>,{' '}
          <strong>non-speaking</strong>, and <strong>hearing</strong> individuals.
        </p>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
          <span className="brand-badge">Phase 1: Foundation Scaffold</span>
          <span className="status-pill success">WCAG 2.1 AAA Ready</span>
          <span className="status-pill success">Decoupled Modality Matrix</span>
        </div>
      </section>

      <section className="card" aria-labelledby="scenarios-heading">
        <div className="card-title">
          <h2 id="scenarios-heading">The Six Core Communication Scenarios</h2>
        </div>
        <p>
          AccessBridge AI operates via a universal modality router where senders and receivers select
          their independent input and output preferences:
        </p>

        <div className="grid-3col" style={{ marginTop: '1rem' }}>
          <div className="card" style={{ margin: 0, backgroundColor: 'var(--bg-surface-elevated)' }}>
            <h3>1. Deaf ↔ Blind</h3>
            <p style={{ fontSize: '0.875rem' }}>
              Sign Language / Text ↔ Spoken Audio & Screen Reader live speech.
            </p>
          </div>

          <div className="card" style={{ margin: 0, backgroundColor: 'var(--bg-surface-elevated)' }}>
            <h3>2. Blind ↔ Non-speaking</h3>
            <p style={{ fontSize: '0.875rem' }}>
              Microphone Speech ↔ Visual AAC Board & Live Captions.
            </p>
          </div>

          <div className="card" style={{ margin: 0, backgroundColor: 'var(--bg-surface-elevated)' }}>
            <h3>3. Non-speaking ↔ Deaf</h3>
            <p style={{ fontSize: '0.875rem' }}>
              AAC Symbol Grid & Predictive Text ↔ Live Captions & ISL Video.
            </p>
          </div>

          <div className="card" style={{ margin: 0, backgroundColor: 'var(--bg-surface-elevated)' }}>
            <h3>4. Deaf ↔ Hearing</h3>
            <p style={{ fontSize: '0.875rem' }}>
              ISL Camera Signs / Text ↔ Natural Voice Audio & Live Captions.
            </p>
          </div>

          <div className="card" style={{ margin: 0, backgroundColor: 'var(--bg-surface-elevated)' }}>
            <h3>5. Blind ↔ Hearing</h3>
            <p style={{ fontSize: '0.875rem' }}>
              Screen-reader Speech ↔ Natural Audio Conversation.
            </p>
          </div>

          <div className="card" style={{ margin: 0, backgroundColor: 'var(--bg-surface-elevated)' }}>
            <h3>6. Non-speaking ↔ Hearing</h3>
            <p style={{ fontSize: '0.875rem' }}>
              AAC Phrase Selection ↔ Clear Voice Output & Transcriptions.
            </p>
          </div>
        </div>
      </section>

      <section className="card" aria-labelledby="roadmap-heading">
        <div className="card-title">
          <h2 id="roadmap-heading">Phase 1 Foundation Scope</h2>
        </div>
        <p>
          Currently active: <strong>Core Infrastructure Scaffolding</strong>. Subsequent phases will
          introduce the accessible design tokens, speech audio pipelines, AAC communication boards,
          MediaPipe Indian Sign Language (ISL) recognition, and real-time WebSocket communication sessions.
        </p>
      </section>
    </article>
  );
};
