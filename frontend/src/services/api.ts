import { API_BASE_URL } from '../config';

// Health & System Types
export interface HealthResponse {
  status: string;
  app: string;
  version: string;
  environment: string;
  timestamp: string;
}

export interface ReadinessResponse {
  status: string;
  database: string;
  timestamp: string;
  details: Record<string, unknown>;
}

export interface ApiCheckResult {
  success: boolean;
  health?: HealthResponse;
  readiness?: ReadinessResponse;
  error?: string;
  latencyMs?: number;
}

// Communication Profiles & Preferences Types
export type RoleProfile = 'deaf' | 'blind' | 'non_speaking' | 'hearing' | 'custom';
export type InputModality = 'text' | 'speech' | 'sign';
export type OutputModality = 'text' | 'speech' | 'sign_media';
export type TextSize = 'standard' | 'large' | 'xlarge';

export interface ParticipantPreferences {
  preferred_input: InputModality;
  preferred_output: OutputModality;
  captions_enabled: boolean;
  read_aloud_enabled: boolean;
  text_size: TextSize;
}

export interface ParticipantResponse {
  participant_id: str;
  session_id: str;
  display_name: str;
  role_profile: RoleProfile;
  preferences: ParticipantPreferences;
  joined_at: str;
}

export interface RoutingOutput {
  recipient_id: str;
  recipient_name: str;
  deliver_as_text: boolean;
  deliver_as_speech: boolean;
  deliver_as_captions: boolean;
  deliver_as_sign_media: boolean;
  sign_catalog_id?: string | null;
  speech_text?: string | null;
  caption_text?: string | null;
  screen_reader_text: str;
  is_supported: boolean;
  unsupported_reason?: string | null;
}

export interface MessageResponse {
  message_id: str;
  session_id: str;
  sender_id: str;
  sender_name: str;
  text_content: str;
  input_modality: InputModality;
  created_at: str;
  processing_status: 'completed' | 'pending' | 'failed';
  delivery_status: 'delivered' | 'pending';
  routings: RoutingOutput[];
}

export interface SessionResponse {
  session_id: str;
  title: str;
  created_at: str;
  is_active: boolean;
  participants: ParticipantResponse[];
}

// Type aliases for string to avoid TS errors
type str = string;

/**
 * Fetch backend health and readiness status.
 */
export async function checkBackendHealth(timeoutMs: number = 4000): Promise<ApiCheckResult> {
  const startTime = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const [healthRes, readyRes] = await Promise.all([
      fetch(`${API_BASE_URL}/api/health`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      }),
      fetch(`${API_BASE_URL}/api/ready`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      }),
    ]);

    clearTimeout(timer);
    const latencyMs = Math.round(performance.now() - startTime);

    if (!healthRes.ok) {
      return {
        success: false,
        error: `Health check returned HTTP ${healthRes.status}: ${healthRes.statusText}`,
        latencyMs,
      };
    }

    const health: HealthResponse = await healthRes.json();
    let readiness: ReadinessResponse | undefined = undefined;

    if (readyRes.ok) {
      readiness = await readyRes.json();
    }

    return { success: true, health, readiness, latencyMs };
  } catch (err: unknown) {
    clearTimeout(timer);
    const latencyMs = Math.round(performance.now() - startTime);
    if (err instanceof Error) {
      if (err.name === 'AbortError') {
        return { success: false, error: 'Connection timed out reaching backend', latencyMs };
      }
      return { success: false, error: err.message, latencyMs };
    }
    return { success: false, error: 'Unknown network error', latencyMs };
  }
}

/**
 * Create a new communication session.
 */
export async function createSession(
  title: string,
  displayName: string,
  roleProfile: RoleProfile,
  preferences?: ParticipantPreferences
): Promise<SessionResponse> {
  const res = await fetch(`${API_BASE_URL}/api/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      initial_participant: {
        display_name: displayName,
        role_profile: roleProfile,
        preferences,
      },
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to create session (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Join an existing communication session.
 */
export async function joinSession(
  sessionId: string,
  displayName: string,
  roleProfile: RoleProfile,
  preferences?: ParticipantPreferences
): Promise<SessionResponse> {
  const res = await fetch(`${API_BASE_URL}/api/sessions/${encodeURIComponent(sessionId)}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      display_name: displayName,
      role_profile: roleProfile,
      preferences,
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to join session (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Get session details and active participants.
 */
export async function getSession(sessionId: string): Promise<SessionResponse> {
  const res = await fetch(`${API_BASE_URL}/api/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to fetch session (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Update a participant's preferences or profile.
 */
export async function updateParticipantPreferences(
  sessionId: string,
  participantId: string,
  updateData: {
    display_name?: string;
    role_profile?: RoleProfile;
    preferences?: ParticipantPreferences;
  }
): Promise<ParticipantResponse> {
  const res = await fetch(
    `${API_BASE_URL}/api/sessions/${encodeURIComponent(sessionId)}/participants/${encodeURIComponent(
      participantId
    )}/preferences`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updateData),
    }
  );

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to update preferences (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Send a message to an active session.
 */
export async function sendMessage(
  sessionId: string,
  senderId: string,
  textContent: string,
  inputModality: InputModality = 'text'
): Promise<MessageResponse> {
  const res = await fetch(`${API_BASE_URL}/api/sessions/${encodeURIComponent(sessionId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender_id: senderId,
      text_content: textContent,
      input_modality: inputModality,
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to send message (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Fetch message history for a session.
 */
export async function getSessionMessages(sessionId: string): Promise<MessageResponse[]> {
  const res = await fetch(
    `${API_BASE_URL}/api/sessions/${encodeURIComponent(sessionId)}/messages?limit=100`,
    {
      headers: { Accept: 'application/json' },
    }
  );

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to fetch messages (HTTP ${res.status})`);
  }

}

/**
 * Clear message history for a session.
 */
export async function clearSessionMessages(
  sessionId: string
): Promise<{ message: string; deleted_count: number }> {
  const res = await fetch(
    `${API_BASE_URL}/api/sessions/${encodeURIComponent(sessionId)}/messages`,
    {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
    }
  );

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to clear messages (HTTP ${res.status})`);
  }

  return res.json();
}

export const DEFAULT_WORKSPACE_TITLE = 'AccessBridge Translation Workspace';
export const DEFAULT_SENDER_NAME = 'Communicator (Left)';
export const DEFAULT_RECIPIENT_NAME = 'Receiver (Right)';

/**
 * Initializes or resumes the single-session translation workspace.
 * Avoids duplicate session creation by caching the ID in localStorage.
 */
export async function getOrCreateDefaultWorkspaceSession(): Promise<{
  session: SessionResponse;
  senderParticipant: ParticipantResponse;
  recipientParticipant: ParticipantResponse;
}> {
  const savedId = localStorage.getItem('accessbridge_workspace_session_id');
  if (savedId) {
    try {
      const existing = await getSession(savedId);
      if (existing && existing.is_active && existing.participants.length >= 2) {
        return {
          session: existing,
          senderParticipant: existing.participants[0],
          recipientParticipant: existing.participants[1],
        };
      }
    } catch {
      // Saved session not found on server or server unreachable; continue
    }
  }

  // Create default workspace session with initial sender
  const created = await createSession(
    DEFAULT_WORKSPACE_TITLE,
    DEFAULT_SENDER_NAME,
    'deaf'
  );

  // Automatically attach default recipient
  const withRecipient = await joinSession(
    created.session_id,
    DEFAULT_RECIPIENT_NAME,
    'blind'
  );

  localStorage.setItem('accessbridge_workspace_session_id', withRecipient.session_id);

  return {
    session: withRecipient,
    senderParticipant: withRecipient.participants[0],
    recipientParticipant: withRecipient.participants[1],
  };
}
