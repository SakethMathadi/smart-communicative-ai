import React, { useState } from 'react';
import {
  createSession,
  joinSession,
  SessionResponse,
  ParticipantResponse,
  RoleProfile,
  ParticipantPreferences,
} from '../services/api';
import { PreferenceSelector, getDefaultPreferencesForRole } from './PreferenceSelector';

interface SessionManagerProps {
  currentSession: SessionResponse | null;
  activeParticipant: ParticipantResponse | null;
  onSessionStarted: (session: SessionResponse, participant: ParticipantResponse) => void;
  onLeaveSession: () => void;
  onPreferencesUpdated: (updatedParticipant: ParticipantResponse) => void;
}

export const SessionManager: React.FC<SessionManagerProps> = ({
  currentSession,
  activeParticipant,
  onSessionStarted,
  onLeaveSession,
  onPreferencesUpdated,
}) => {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [displayName, setDisplayName] = useState<string>('');
  const [sessionTitle, setSessionTitle] = useState<string>('Communication Bridge Session');
  const [joinSessionId, setJoinSessionId] = useState<string>('');
  const [roleProfile, setRoleProfile] = useState<RoleProfile>('deaf');
  const [preferences, setPreferences] = useState<ParticipantPreferences>(
    getDefaultPreferencesForRole('deaf')
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [isEditingPrefs, setIsEditingPrefs] = useState<boolean>(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setErrorMsg('Please enter your display name.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const session = await createSession(
        sessionTitle.trim() || 'AccessBridge Session',
        displayName.trim(),
        roleProfile,
        preferences
      );
      const participant = session.participants[0];
      onSessionStarted(session, participant);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create session');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setErrorMsg('Please enter your display name.');
      return;
    }
    if (!joinSessionId.trim()) {
      setErrorMsg('Please enter the Session ID.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const session = await joinSession(
        joinSessionId.trim().toUpperCase(),
        displayName.trim(),
        roleProfile,
        preferences
      );
      // Find self among participants
      const participant =
        session.participants.find(
          (p) => p.display_name.toLowerCase() === displayName.trim().toLowerCase()
        ) || session.participants[session.participants.length - 1];

      onSessionStarted(session, participant);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to join session');
    } finally {
      setLoading(false);
    }
  };

  const copySessionId = () => {
    if (!currentSession) return;
    navigator.clipboard.writeText(currentSession.session_id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // If in an active session, render active session panel
  if (currentSession && activeParticipant) {
    return (
      <section className="card" aria-labelledby="active-session-title">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
            borderBottom: '1px solid var(--border-subtle)',
            paddingBottom: '1rem',
            marginBottom: '1rem',
          }}
        >
          <div>
            <h2 id="active-session-title" style={{ margin: 0, fontSize: '1.4rem' }}>
              {currentSession.title}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.4rem' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Session ID:</span>
              <strong style={{ fontFamily: 'var(--font-family-mono)', color: 'var(--accent-primary)' }}>
                {currentSession.session_id}
              </strong>
              <button
                type="button"
                onClick={copySessionId}
                aria-label="Copy Session ID to clipboard"
                className="btn btn-secondary"
                style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', minHeight: '30px' }}
              >
                {copied ? 'Copied!' : 'Copy ID'}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsEditingPrefs(!isEditingPrefs)}
              aria-expanded={isEditingPrefs}
              aria-controls="my-preferences-panel"
            >
              {isEditingPrefs ? 'Close Preferences' : 'My Preferences'}
            </button>
            <button
              type="button"
              onClick={onLeaveSession}
              style={{
                backgroundColor: 'var(--status-error-bg)',
                borderColor: 'var(--status-error-border)',
                color: 'var(--status-error-text)',
              }}
            >
              Leave Session
            </button>
          </div>
        </div>

        {/* Edit Preferences Drawer */}
        {isEditingPrefs && (
          <div id="my-preferences-panel" style={{ marginBottom: '1.25rem' }}>
            <PreferenceSelector
              roleProfile={activeParticipant.role_profile}
              preferences={activeParticipant.preferences}
              onRoleChange={(newRole) => {
                onPreferencesUpdated({
                  ...activeParticipant,
                  role_profile: newRole,
                });
              }}
              onPreferencesChange={(newPrefs) => {
                onPreferencesUpdated({
                  ...activeParticipant,
                  preferences: newPrefs,
                });
              }}
            />
          </div>
        )}

        {/* Participant Roster */}
        <div>
          <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
            Active Participants ({currentSession.participants.length}):
          </h3>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {currentSession.participants.map((p) => {
              const isSelf = p.participant_id === activeParticipant.participant_id;
              return (
                <div
                  key={p.participant_id}
                  style={{
                    background: isSelf ? 'var(--bg-surface-elevated)' : 'var(--bg-surface)',
                    border: `1px solid ${isSelf ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                    borderRadius: '0.375rem',
                    padding: '0.5rem 0.8rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                  }}
                >
                  <span style={{ fontWeight: isSelf ? 700 : 500 }}>
                    {p.display_name} {isSelf && '(You)'}
                  </span>
                  <span
                    className="brand-badge"
                    style={{ fontSize: '0.7rem', padding: '0.15rem 0.4rem' }}
                  >
                    {p.role_profile.toUpperCase()}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  // Not in an active session: Render Create or Join tabs
  return (
    <section className="card" aria-labelledby="session-manager-heading">
      <div className="card-title">
        <h2 id="session-manager-heading">Communication Session Setup</h2>
      </div>

      <div
        role="tablist"
        aria-label="Session connection mode"
        style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'create'}
          aria-controls="tab-create-panel"
          id="tab-create"
          onClick={() => {
            setMode('create');
            setErrorMsg(null);
          }}
          className={mode === 'create' ? '' : 'btn-secondary'}
          style={{ flex: 1 }}
        >
          Create New Session
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'join'}
          aria-controls="tab-join-panel"
          id="tab-join"
          onClick={() => {
            setMode('join');
            setErrorMsg(null);
          }}
          className={mode === 'join' ? '' : 'btn-secondary'}
          style={{ flex: 1 }}
        >
          Join Existing Session
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          style={{
            backgroundColor: 'var(--status-error-bg)',
            color: 'var(--status-error-text)',
            border: '1px solid var(--status-error-border)',
            padding: '0.75rem 1rem',
            borderRadius: '0.375rem',
            marginBottom: '1rem',
          }}
        >
          {errorMsg}
        </div>
      )}

      {mode === 'create' ? (
        <form
          id="tab-create-panel"
          role="tabpanel"
          aria-labelledby="tab-create"
          onSubmit={handleCreate}
        >
          <div style={{ marginBottom: '1rem' }}>
            <label
              htmlFor="create-display-name"
              style={{ display: 'block', fontWeight: 600, marginBottom: '0.3rem' }}
            >
              Your Name / Handle: *
            </label>
            <input
              id="create-display-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              style={{
                width: '100%',
                padding: '0.625rem',
                borderRadius: '0.375rem',
                background: 'var(--bg-surface-elevated)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-strong)',
                fontSize: '1rem',
              }}
            />
          </div>

          <div style={{ marginBottom: '1.25rem' }}>
            <label
              htmlFor="create-session-title"
              style={{ display: 'block', fontWeight: 600, marginBottom: '0.3rem' }}
            >
              Session Title:
            </label>
            <input
              id="create-session-title"
              type="text"
              value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
              placeholder="e.g. Doctor Consultation / Team Sync"
              style={{
                width: '100%',
                padding: '0.625rem',
                borderRadius: '0.375rem',
                background: 'var(--bg-surface-elevated)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-strong)',
                fontSize: '1rem',
              }}
            />
          </div>

          <PreferenceSelector
            roleProfile={roleProfile}
            preferences={preferences}
            onRoleChange={setRoleProfile}
            onPreferencesChange={setPreferences}
            disabled={loading}
          />

          <div style={{ marginTop: '1.5rem' }}>
            <button type="submit" disabled={loading} style={{ width: '100%' }}>
              {loading ? 'Initializing Session...' : 'Start Communication Session'}
            </button>
          </div>
        </form>
      ) : (
        <form id="tab-join-panel" role="tabpanel" aria-labelledby="tab-join" onSubmit={handleJoin}>
          <div style={{ marginBottom: '1rem' }}>
            <label
              htmlFor="join-session-id"
              style={{ display: 'block', fontWeight: 600, marginBottom: '0.3rem' }}
            >
              Session ID Code: *
            </label>
            <input
              id="join-session-id"
              type="text"
              required
              value={joinSessionId}
              onChange={(e) => setJoinSessionId(e.target.value.toUpperCase())}
              placeholder="e.g. SESS-4821A9BC"
              style={{
                width: '100%',
                padding: '0.625rem',
                borderRadius: '0.375rem',
                background: 'var(--bg-surface-elevated)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-strong)',
                fontFamily: 'var(--font-family-mono)',
                fontSize: '1.1rem',
                letterSpacing: '0.05em',
              }}
            />
          </div>

          <div style={{ marginBottom: '1.25rem' }}>
            <label
              htmlFor="join-display-name"
              style={{ display: 'block', fontWeight: 600, marginBottom: '0.3rem' }}
            >
              Your Name / Handle: *
            </label>
            <input
              id="join-display-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Dev Mehra"
              style={{
                width: '100%',
                padding: '0.625rem',
                borderRadius: '0.375rem',
                background: 'var(--bg-surface-elevated)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-strong)',
                fontSize: '1rem',
              }}
            />
          </div>

          <PreferenceSelector
            roleProfile={roleProfile}
            preferences={preferences}
            onRoleChange={setRoleProfile}
            onPreferencesChange={setPreferences}
            disabled={loading}
          />

          <div style={{ marginTop: '1.5rem' }}>
            <button type="submit" disabled={loading} style={{ width: '100%' }}>
              {loading ? 'Joining Session...' : 'Connect to Session'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
