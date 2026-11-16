import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  RoleProfile,
  InputModality,
  ParticipantPreferences,
  SessionResponse,
  ParticipantResponse,
  checkBackendHealth,
  getOrCreateDefaultWorkspaceSession,
  sendMessage,
  getSessionMessages,
  clearSessionMessages,
} from '../services/api';
import {
  SCENARIO_PRESETS,
  ScenarioPreset,
  TranslationRecord,
  routeLocally,
  lookupSignMedia,
} from '../services/translationEngine';
import { getDefaultPreferencesForRole } from './PreferenceSelector';
import { InputPanel } from './InputPanel';
import { TranslationEngineStatus } from './TranslationEngineStatus';
import { OutputPanel } from './OutputPanel';
import { ConversationHistory } from './ConversationHistory';

export const TranslationWorkspace: React.FC = () => {
  // Session & Connection state
  const [connectionStatus, setConnectionStatus] = useState<'checking' | 'connected' | 'standalone'>('checking');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [senderParticipant, setSenderParticipant] = useState<ParticipantResponse | null>(null);
  const [recipientParticipant, setRecipientParticipant] = useState<ParticipantResponse | null>(null);

  // Active translation state
  const [senderProfile, setSenderProfile] = useState<RoleProfile>('deaf');
  const [senderName, setSenderName] = useState<string>('Sender (Deaf)');
  const [inputModality, setInputModality] = useState<InputModality>('text');
  const [inputText, setInputText] = useState<string>('');

  const [recipientProfile, setRecipientProfile] = useState<RoleProfile>('blind');
  const [recipientName, setRecipientName] = useState<string>('Recipient (Blind)');
  const [recipientPreferences, setRecipientPreferences] = useState<ParticipantPreferences>(
    getDefaultPreferencesForRole('blind')
  );

  const [processingState, setProcessingState] = useState<
    'ready' | 'processing' | 'completed' | 'unsupported' | 'error'
  >('ready');
  const [engineErrorMessage, setEngineErrorMessage] = useState<string | null>(null);
  const [activeTranslation, setActiveTranslation] = useState<TranslationRecord | null>(null);
  const [history, setHistory] = useState<TranslationRecord[]>([]);

  // Selected preset tracking
  const [activePresetId, setActivePresetId] = useState<string>('deaf_to_blind');

  // Screen reader announcer message
  const [srAnnouncement, setSrAnnouncement] = useState<string>('Translation workspace ready.');

  // Guard against duplicate session creation in React StrictMode
  const isInitializingRef = useRef<boolean>(false);

  // Initialize or resume workspace session
  const initWorkspace = useCallback(async () => {
    if (isInitializingRef.current) return;
    isInitializingRef.current = true;
    setConnectionStatus('checking');
    setConnectionError(null);

    try {
      const health = await checkBackendHealth(3500);
      if (health && health.success) {
        // Backend is reachable: get or create persistent workspace session
        const ws = await getOrCreateDefaultWorkspaceSession();
        setSession(ws.session);
        setSenderParticipant(ws.senderParticipant);
        setRecipientParticipant(ws.recipientParticipant);
        setConnectionStatus('connected');
        setSrAnnouncement(`Connected to backend workspace session ${ws.session.session_id}`);

        // Try restoring remote messages into history
        try {
          const remoteMsgs = await getSessionMessages(ws.session.session_id);
          if (remoteMsgs && remoteMsgs.length > 0) {
            const mappedRecords: TranslationRecord[] = remoteMsgs.map((m) => {
              const matchedSign = lookupSignMedia(m.text_content);
              const firstRouting = m.routings[0];
              return {
                id: m.message_id,
                timestamp: m.created_at,
                senderName: m.sender_name,
                senderRole: 'custom',
                inputModality: m.input_modality,
                originalInput: m.text_content,
                normalizedText: m.text_content,
                recipientName: firstRouting ? firstRouting.recipient_name : 'Recipient',
                recipientRole: 'custom',
                recipientPreferences: getDefaultPreferencesForRole('custom'),
                outputModality: firstRouting?.deliver_as_sign_media ? 'sign_media' : firstRouting?.deliver_as_speech ? 'speech' : 'text',
                routing: {
                  ...firstRouting,
                  signCatalogEntry: matchedSign,
                },
                processingStatus: 'completed',
                statusSummary: 'Delivered via session history',
                persistedToBackend: true,
                backendMessageId: m.message_id,
              };
            });
            setHistory(mappedRecords);
            if (mappedRecords.length > 0) {
              setActiveTranslation(mappedRecords[mappedRecords.length - 1]);
            }
          }
        } catch {
          // If fetching history fails, keep local memory
        }
      } else {
        // Backend not reachable: switch safely to standalone local mode
        setConnectionStatus('standalone');
        setConnectionError(health.error || 'Backend service unavailable.');
        setSrAnnouncement('Backend offline. Operating in standalone local mode.');
        loadLocalHistory();
      }
    } catch (err: unknown) {
      setConnectionStatus('standalone');
      setConnectionError(err instanceof Error ? err.message : 'Connection failed');
      loadLocalHistory();
    } finally {
      isInitializingRef.current = false;
    }
  }, []);

  const loadLocalHistory = () => {
    try {
      const saved = localStorage.getItem('accessbridge_local_history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setHistory(parsed);
          if (parsed.length > 0) {
            setActiveTranslation(parsed[parsed.length - 1]);
          }
        }
      }
    } catch {
      // Ignore JSON parse errors
    }
  };

  useEffect(() => {
    initWorkspace();
  }, [initWorkspace]);

  // Apply a Communication Scenario Preset
  const applyPreset = (preset: ScenarioPreset) => {
    setActivePresetId(preset.id);
    setSenderProfile(preset.senderRole);
    setSenderName(`Sender (${preset.senderRole})`);
    setInputModality(preset.defaultInput);

    setRecipientProfile(preset.recipientRole);
    setRecipientName(`Recipient (${preset.recipientRole})`);
    const defaultPrefs = getDefaultPreferencesForRole(preset.recipientRole);
    setRecipientPreferences({
      ...defaultPrefs,
      preferred_output: preset.defaultOutput,
    });

    setSrAnnouncement(`Scenario preset applied: ${preset.name}. ${preset.summary}`);
  };

  // Perform Translation
  const handleTranslate = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      setProcessingState('error');
      setEngineErrorMessage('Please enter message text to translate.');
      return;
    }

    if (trimmed.length > 2000) {
      setProcessingState('error');
      setEngineErrorMessage('Message exceeds the 2000 character maximum limit.');
      return;
    }

    setProcessingState('processing');
    setEngineErrorMessage(null);
    setSrAnnouncement(`Processing translation from ${senderName} to ${recipientName}...`);

    // 1. Calculate client routing
    const routing = routeLocally(
      trimmed,
      senderName,
      inputModality,
      recipientParticipant?.participant_id || 'preview-recipient',
      recipientName,
      recipientPreferences
    );

    let isPersisted = false;
    let backendMsgId: string | undefined = undefined;

    // 2. Persist to backend if connected
    if (connectionStatus === 'connected' && session && senderParticipant) {
      try {
        const response = await sendMessage(
          session.session_id,
          senderParticipant.participant_id,
          trimmed,
          inputModality
        );
        isPersisted = true;
        backendMsgId = response.message_id;
      } catch (err) {
        console.warn('Backend message save failed; keeping local record:', err);
      }
    }

    // 3. Construct Translation Record
    const record: TranslationRecord = {
      id: backendMsgId || `TX-${Date.now()}`,
      timestamp: new Date().toISOString(),
      senderName,
      senderRole: senderProfile,
      inputModality,
      originalInput: trimmed,
      normalizedText: trimmed,
      recipientName,
      recipientRole: recipientProfile,
      recipientPreferences,
      outputModality: recipientPreferences.preferred_output,
      routing,
      processingStatus: routing.is_supported ? 'completed' : 'unsupported',
      statusSummary: routing.deliver_as_sign_media
        ? `Matched ISL sign "${routing.sign_catalog_id?.replace('isl_', '').toUpperCase()}"`
        : routing.deliver_as_speech
        ? 'Speech audio & text formatted'
        : 'Accessible readable text generated',
      persistedToBackend: isPersisted,
      backendMessageId: backendMsgId,
    };

    setActiveTranslation(record);
    setProcessingState(routing.is_supported ? 'completed' : 'unsupported');

    // Update history
    const nextHistory = [record, ...history];
    setHistory(nextHistory);
    try {
      localStorage.setItem('accessbridge_local_history', JSON.stringify(nextHistory.slice(0, 50)));
    } catch {
      // Ignore storage errors
    }

    setSrAnnouncement(
      `Translation ready: ${record.statusSummary}. Delivered for ${recipientName}: ${record.normalizedText}`
    );
  };

  // Clear current active input
  const handleClearInput = () => {
    setInputText('');
    setProcessingState('ready');
  };

  // Clear current active output
  const handleClearOutput = () => {
    setActiveTranslation(null);
    setProcessingState('ready');
  };

  // Clear conversation history
  const handleClearHistory = async () => {
    if (connectionStatus === 'connected' && session) {
      try {
        await clearSessionMessages(session.session_id);
      } catch (err) {
        console.warn('Failed to clear remote messages:', err);
      }
    }
    setHistory([]);
    setActiveTranslation(null);
    localStorage.removeItem('accessbridge_local_history');
    setProcessingState('ready');
    setSrAnnouncement('Conversation history has been cleared.');
  };

  // Start fresh conversation / new session
  const handleNewConversation = async () => {
    localStorage.removeItem('accessbridge_workspace_session_id');
    localStorage.removeItem('accessbridge_local_history');
    setHistory([]);
    setActiveTranslation(null);
    setInputText('');
    setProcessingState('ready');
    await initWorkspace();
  };

  return (
    <div className="translation-workspace" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Screen Reader Live Channel */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {srAnnouncement}
      </div>

      {/* 1. Workspace Header & Connection Status Bar */}
      <div
        className="card workspace-status-bar"
        style={{
          padding: '0.85rem 1.25rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          border: '1px solid var(--border-subtle)',
          background: 'var(--bg-surface)',
          borderRadius: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '1rem', color: 'var(--accent-primary)' }}>
            Single-Session Translation Workspace
          </strong>

          {/* Connection status pill */}
          {connectionStatus === 'checking' && (
            <span className="status-pill warning" style={{ fontSize: '0.75rem' }}>
              🔄 Connecting to backend...
            </span>
          )}

          {connectionStatus === 'connected' && session && (
            <span className="status-pill success" style={{ fontSize: '0.75rem' }}>
              🟢 Connected (Session: <code>{session.session_id}</code>)
            </span>
          )}

          {connectionStatus === 'standalone' && (
            <span className="status-pill warning" style={{ fontSize: '0.75rem' }}>
              🟠 Standalone Mode (Local Memory)
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {connectionStatus === 'standalone' && (
            <button
              type="button"
              onClick={initWorkspace}
              className="btn btn-secondary"
              style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem', minHeight: '32px' }}
              aria-label="Retry connection to backend service"
            >
              🔄 Retry Backend
            </button>
          )}

          <button
            type="button"
            onClick={handleNewConversation}
            className="btn btn-secondary"
            style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem', minHeight: '32px' }}
            aria-label="Start a new conversation session"
          >
            ➕ New Conversation
          </button>
        </div>
      </div>

      {/* Connection Notice banner when offline */}
      {connectionStatus === 'standalone' && (
        <div
          role="status"
          style={{
            background: 'var(--status-warning-bg)',
            border: '1px solid var(--status-warning-border)',
            borderRadius: '0.375rem',
            padding: '0.6rem 0.9rem',
            fontSize: '0.85rem',
            color: 'var(--status-warning-text)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div>
            <strong>Backend Offline Notice:</strong> {connectionError || 'Unable to connect to FastAPI backend.'}{' '}
            Translating continues in high-speed local standalone mode. Messages are stored in browser memory only.
          </div>
        </div>
      )}

      {/* 2. Communication Scenario Presets Bar (The 6 Pairings) */}
      <section className="card" style={{ padding: '0.85rem 1.25rem', marginBottom: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <span style={{ fontSize: '0.825rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Quick Scenario Presets (6 Core Communication Pairings):
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Configures sender & recipient profiles automatically
          </span>
        </div>

        <div
          role="region"
          aria-label="Scenario Presets"
          style={{
            display: 'flex',
            gap: '0.4rem',
            overflowX: 'auto',
            paddingBottom: '0.4rem',
          }}
        >
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className={activePresetId === preset.id ? '' : 'btn-secondary'}
              style={{
                fontSize: '0.75rem',
                padding: '0.25rem 0.65rem',
                minHeight: '32px',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                borderRadius: '9999px',
              }}
              aria-label={`Select communication scenario: ${preset.name}`}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </section>

      {/* 3. Central Translation Engine Indicator */}
      <TranslationEngineStatus
        senderProfile={senderProfile}
        inputModality={inputModality}
        recipientProfile={recipientProfile}
        processingState={processingState}
        lastRecord={activeTranslation}
        errorMessage={engineErrorMessage}
      />

      {/* 4. Main Two-Panel Translation Grid (Left Input -> Right Output) */}
      <div
        className="translation-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: '1.25rem',
          alignItems: 'stretch',
        }}
      >
        {/* Left Panel: Input */}
        <InputPanel
          senderProfile={senderProfile}
          onSenderProfileChange={(role) => {
            setSenderProfile(role);
            setSenderName(`Sender (${role})`);
          }}
          inputModality={inputModality}
          onInputModalityChange={setInputModality}
          inputText={inputText}
          onInputTextChange={setInputText}
          onClearInput={handleClearInput}
          onSubmit={handleTranslate}
          processingState={processingState}
          senderName={senderName}
          onSenderNameChange={setSenderName}
        />

        {/* Right Panel: Output */}
        <OutputPanel
          recipientProfile={recipientProfile}
          onRecipientProfileChange={(role) => {
            setRecipientProfile(role);
            setRecipientName(`Recipient (${role})`);
            setRecipientPreferences(getDefaultPreferencesForRole(role));
          }}
          recipientPreferences={recipientPreferences}
          onRecipientPreferencesChange={setRecipientPreferences}
          recipientName={recipientName}
          onRecipientNameChange={setRecipientName}
          currentTranslation={activeTranslation}
          onClearOutput={handleClearOutput}
        />
      </div>

      {/* 5. Conversation History Section */}
      <ConversationHistory
        history={history}
        onSelectRecord={(rec) => {
          setActiveTranslation(rec);
          setProcessingState('completed');
          setSrAnnouncement(`Loaded translation record: ${rec.normalizedText}`);
        }}
        onClearHistory={handleClearHistory}
        isPersisted={connectionStatus === 'connected'}
      />
    </div>
  );
};
