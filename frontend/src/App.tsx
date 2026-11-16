import React, { useState, useEffect } from 'react';
import { TranslationWorkspace } from './components/TranslationWorkspace';
import { SessionManager } from './components/SessionManager';
import { MessageFeed } from './components/MessageFeed';
import { MessageComposer } from './components/MessageComposer';
import { HealthStatus } from './components/HealthStatus';
import { Dashboard } from './components/Dashboard';
import {
  SessionResponse,
  ParticipantResponse,
  updateParticipantPreferences,
  getSession,
} from './services/api';
import { API_BASE_URL } from './config';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'workspace' | 'rooms' | 'system'>('workspace');
  const [currentSession, setCurrentSession] = useState<SessionResponse | null>(null);
  const [activeParticipant, setActiveParticipant] = useState<ParticipantResponse | null>(null);

  // Restore saved room session from local storage on mount (for multi-device mode)
  useEffect(() => {
    const savedSessionId = localStorage.getItem('accessbridge_session_id');
    const savedParticipantId = localStorage.getItem('accessbridge_participant_id');

    if (savedSessionId && savedParticipantId) {
      getSession(savedSessionId)
        .then((session) => {
          const participant = session.participants.find(
            (p) => p.participant_id === savedParticipantId
          );
          if (participant) {
            setCurrentSession(session);
            setActiveParticipant(participant);
          } else {
            localStorage.removeItem('accessbridge_session_id');
            localStorage.removeItem('accessbridge_participant_id');
          }
        })
        .catch(() => {
          localStorage.removeItem('accessbridge_session_id');
          localStorage.removeItem('accessbridge_participant_id');
        });
    }
  }, []);

  const handleSessionStarted = (session: SessionResponse, participant: ParticipantResponse) => {
    setCurrentSession(session);
    setActiveParticipant(participant);
    localStorage.setItem('accessbridge_session_id', session.session_id);
    localStorage.setItem('accessbridge_participant_id', participant.participant_id);
  };

  const handleLeaveSession = () => {
    setCurrentSession(null);
    setActiveParticipant(null);
    localStorage.removeItem('accessbridge_session_id');
    localStorage.removeItem('accessbridge_participant_id');
  };

  const handlePreferencesUpdated = async (updatedParticipant: ParticipantResponse) => {
    if (!currentSession) return;
    try {
      const serverUpdated = await updateParticipantPreferences(
        currentSession.session_id,
        updatedParticipant.participant_id,
        {
          display_name: updatedParticipant.display_name,
          role_profile: updatedParticipant.role_profile,
          preferences: updatedParticipant.preferences,
        }
      );
      setActiveParticipant(serverUpdated);
      const freshSession = await getSession(currentSession.session_id);
      setCurrentSession(freshSession);
    } catch (err: unknown) {
      console.error('Failed to save preferences to server', err);
    }
  };

  return (
    <div className="app-container">
      <header className="app-header" role="banner">
        <div className="header-content">
          <div className="brand-title">
            <span style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--accent-primary)' }}>
              AccessBridge AI
            </span>
            <span className="brand-badge">Translation Workspace</span>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <nav aria-label="Primary View Navigation" style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setActiveTab('workspace')}
                className={activeTab === 'workspace' ? '' : 'btn-secondary'}
                style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem', minHeight: '38px' }}
                aria-current={activeTab === 'workspace' ? 'page' : undefined}
              >
                🔄 Translator Workspace
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('rooms')}
                className={activeTab === 'rooms' ? '' : 'btn-secondary'}
                style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem', minHeight: '38px' }}
                aria-current={activeTab === 'rooms' ? 'page' : undefined}
              >
                👥 Multi-Device Rooms
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('system')}
                className={activeTab === 'system' ? '' : 'btn-secondary'}
                style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem', minHeight: '38px' }}
                aria-current={activeTab === 'system' ? 'page' : undefined}
              >
                ⚙️ Status & Overview
              </button>
            </nav>

            <a
              href={`${API_BASE_URL}/docs`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              aria-label="Open FastAPI Interactive API Documentation (opens in a new tab)"
              style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem', minHeight: '38px' }}
            >
              API Swagger
            </a>
          </div>
        </div>
      </header>

      <main id="main-content" className="app-main" role="main">
        {activeTab === 'workspace' && <TranslationWorkspace />}

        {activeTab === 'rooms' && (
          <div>
            <SessionManager
              currentSession={currentSession}
              activeParticipant={activeParticipant}
              onSessionStarted={handleSessionStarted}
              onLeaveSession={handleLeaveSession}
              onPreferencesUpdated={handlePreferencesUpdated}
            />

            {currentSession && activeParticipant && (
              <div style={{ marginTop: '1.25rem' }}>
                <MessageFeed
                  sessionId={currentSession.session_id}
                  activeParticipant={activeParticipant}
                />
                <MessageComposer
                  sessionId={currentSession.session_id}
                  senderId={activeParticipant.participant_id}
                  onMessageSent={() => {}}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'system' && (
          <div>
            <HealthStatus />
            <Dashboard />
          </div>
        )}
      </main>

      <footer className="app-footer" role="contentinfo">
        <p>
          AccessBridge AI &copy; 2026. Accessible Multimodal Communication Platform with Privacy-by-Design.
        </p>
      </footer>
    </div>
  );
};

export default App;
