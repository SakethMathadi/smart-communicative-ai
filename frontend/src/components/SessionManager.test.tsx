import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SessionManager } from './SessionManager';
import * as apiService from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual('../services/api');
  return {
    ...actual,
    createSession: vi.fn(),
    joinSession: vi.fn(),
  };
});

describe('SessionManager Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders create and join tabs when not in an active session', () => {
    render(
      <SessionManager
        currentSession={null}
        activeParticipant={null}
        onSessionStarted={vi.fn()}
        onLeaveSession={vi.fn()}
        onPreferencesUpdated={vi.fn()}
      />
    );

    expect(screen.getByRole('tab', { name: /create new session/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /join existing session/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/your name \/ handle/i)).toBeInTheDocument();
  });

  it('switches to join tab and displays session ID input', () => {
    render(
      <SessionManager
        currentSession={null}
        activeParticipant={null}
        onSessionStarted={vi.fn()}
        onLeaveSession={vi.fn()}
        onPreferencesUpdated={vi.fn()}
      />
    );

    const joinTab = screen.getByRole('tab', { name: /join existing session/i });
    fireEvent.click(joinTab);

    expect(screen.getByLabelText(/session id code/i)).toBeInTheDocument();
  });

  it('submits create session request successfully', async () => {
    const mockOnSessionStarted = vi.fn();
    const mockSession = {
      session_id: 'SESS-TEST1234',
      title: 'Test Session',
      created_at: '2026-10-25T19:50:00Z',
      is_active: true,
      participants: [
        {
          participant_id: 'USR-TEST01',
          session_id: 'SESS-TEST1234',
          display_name: 'Priya',
          role_profile: 'deaf' as const,
          preferences: {
            preferred_input: 'text' as const,
            preferred_output: 'text' as const,
            captions_enabled: true,
            read_aloud_enabled: false,
            text_size: 'standard' as const,
          },
          joined_at: '2026-10-25T19:50:00Z',
        },
      ],
    };

    vi.spyOn(apiService, 'createSession').mockResolvedValue(mockSession);

    render(
      <SessionManager
        currentSession={null}
        activeParticipant={null}
        onSessionStarted={mockOnSessionStarted}
        onLeaveSession={vi.fn()}
        onPreferencesUpdated={vi.fn()}
      />
    );

    const nameInput = screen.getByLabelText(/your name \/ handle/i);
    fireEvent.change(nameInput, { target: { value: 'Priya' } });

    const submitBtn = screen.getByRole('button', { name: /start communication session/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(apiService.createSession).toHaveBeenCalled();
      expect(mockOnSessionStarted).toHaveBeenCalledWith(mockSession, mockSession.participants[0]);
    });
  });

  it('renders active session information when session is active', () => {
    const activeSession = {
      session_id: 'SESS-ACTIVE99',
      title: 'Active Working Session',
      created_at: '2026-10-25T19:50:00Z',
      is_active: true,
      participants: [
        {
          participant_id: 'USR-ME01',
          session_id: 'SESS-ACTIVE99',
          display_name: 'Karan',
          role_profile: 'blind' as const,
          preferences: {
            preferred_input: 'speech' as const,
            preferred_output: 'speech' as const,
            captions_enabled: false,
            read_aloud_enabled: true,
            text_size: 'xlarge' as const,
          },
          joined_at: '2026-10-25T19:50:00Z',
        },
      ],
    };

    render(
      <SessionManager
        currentSession={activeSession}
        activeParticipant={activeSession.participants[0]}
        onSessionStarted={vi.fn()}
        onLeaveSession={vi.fn()}
        onPreferencesUpdated={vi.fn()}
      />
    );

    expect(screen.getByText('Active Working Session')).toBeInTheDocument();
    expect(screen.getByText('SESS-ACTIVE99')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /leave session/i })).toBeInTheDocument();
    expect(screen.getByText(/karan \(you\)/i)).toBeInTheDocument();
  });
});
