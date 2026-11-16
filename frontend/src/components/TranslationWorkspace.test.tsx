import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TranslationWorkspace } from './TranslationWorkspace';
import * as apiService from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof apiService>('../services/api');
  return {
    ...actual,
    checkBackendHealth: vi.fn().mockResolvedValue({ success: false, error: 'Offline' }),
    getOrCreateDefaultWorkspaceSession: vi.fn().mockResolvedValue({
      session: {
        session_id: 'SESS-WS001',
        title: 'AccessBridge Translation Workspace',
        created_at: '2026-10-26T10:00:00Z',
        is_active: true,
        participants: [],
      },
      senderParticipant: {
        participant_id: 'USR-SEND01',
        session_id: 'SESS-WS001',
        display_name: 'Sender',
        role_profile: 'deaf',
        preferences: {
          preferred_input: 'text',
          preferred_output: 'text',
          captions_enabled: true,
          read_aloud_enabled: false,
          text_size: 'standard',
        },
        joined_at: '2026-10-26T10:00:00Z',
      },
      recipientParticipant: {
        participant_id: 'USR-REC01',
        session_id: 'SESS-WS001',
        display_name: 'Recipient',
        role_profile: 'blind',
        preferences: {
          preferred_input: 'speech',
          preferred_output: 'speech',
          captions_enabled: false,
          read_aloud_enabled: true,
          text_size: 'xlarge',
        },
        joined_at: '2026-10-26T10:00:00Z',
      },
    }),
    sendMessage: vi.fn().mockResolvedValue({}),
    getSessionMessages: vi.fn().mockResolvedValue([]),
    clearSessionMessages: vi.fn().mockResolvedValue(true),
  };
});

describe('TranslationWorkspace Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders default workspace with left input panel, center engine, and right output panel', async () => {
    vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({
      success: true,
      latencyMs: 10,
    });
    vi.spyOn(apiService, 'getSessionMessages').mockResolvedValue([]);

    render(<TranslationWorkspace />);

    // Check panels exist immediately
    expect(screen.getByText(/Input Panel \(Sender\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Output Panel \(Receiver\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Quick Scenario Presets/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Connected \(Session:/i)).toBeInTheDocument();
      expect(screen.getByText(/SESS-WS001/i)).toBeInTheDocument();
    });
  });

  it('initializes session once without duplicate creation', async () => {
    const mockGetOrCreate = vi
      .spyOn(apiService, 'getOrCreateDefaultWorkspaceSession')
      .mockResolvedValue({
        session: {
          session_id: 'SESS-SINGLE',
          title: 'Workspace',
          created_at: '2026-10-26T10:00:00Z',
          is_active: true,
          participants: [],
        },
        senderParticipant: {
          participant_id: 'USR-S1',
          session_id: 'SESS-SINGLE',
          display_name: 'Sender',
          role_profile: 'deaf',
          preferences: {
            preferred_input: 'text',
            preferred_output: 'text',
            captions_enabled: true,
            read_aloud_enabled: false,
            text_size: 'standard',
          },
          joined_at: '2026-10-26T10:00:00Z',
        },
        recipientParticipant: {
          participant_id: 'USR-R1',
          session_id: 'SESS-SINGLE',
          display_name: 'Recipient',
          role_profile: 'blind',
          preferences: {
            preferred_input: 'speech',
            preferred_output: 'speech',
            captions_enabled: false,
            read_aloud_enabled: true,
            text_size: 'xlarge',
          },
          joined_at: '2026-10-26T10:00:00Z',
        },
      });

    vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({ success: true });
    vi.spyOn(apiService, 'getSessionMessages').mockResolvedValue([]);

    render(<TranslationWorkspace />);

    await waitFor(() => {
      expect(mockGetOrCreate).toHaveBeenCalledTimes(1);
    });
  });

  it('handles backend unavailable state and operates in standalone local mode', async () => {
    vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({
      success: false,
      error: 'Failed to fetch (FastAPI offline)',
    });

    render(<TranslationWorkspace />);

    await waitFor(() => {
      expect(screen.getByText(/Standalone Mode \(Local Memory\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Backend Offline Notice:/i)).toBeInTheDocument();
    });

    // Translate button remains usable in local mode
    const textarea = screen.getByLabelText(/message content/i);
    fireEvent.change(textarea, { target: { value: 'Hello friend' } });

    const translateBtn = screen.getByRole('button', { name: /translate message and route/i });
    fireEvent.click(translateBtn);

    await waitFor(() => {
      expect(screen.getByText('Hello friend')).toBeInTheDocument();
    });
  });

  it('validates input and prevents translation of empty text', async () => {
    vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({ success: false });

    render(<TranslationWorkspace />);

    const translateBtn = screen.getByRole('button', { name: /translate message and route/i });
    expect(translateBtn).toBeDisabled();
  });

  it('translates text and routes to output panel with audio speech when recipient is blind', async () => {
    vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({ success: false });

    render(<TranslationWorkspace />);

    // Deaf -> Blind scenario preset is selected by default
    const textarea = screen.getByLabelText(/message content/i);
    fireEvent.change(textarea, { target: { value: 'Please help me find the doctor' } });

    const translateBtn = screen.getByRole('button', { name: /translate message and route/i });
    fireEvent.click(translateBtn);

    await waitFor(() => {
      expect(screen.getByText('Please help me find the doctor')).toBeInTheDocument();
      // Read Aloud button should be present for Blind recipient
      expect(screen.getByRole('button', { name: /read aloud via speech synthesis/i })).toBeInTheDocument();
    });
  });

  it('displays approved ISL sign video when word matches catalog', async () => {
    vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({ success: false });

    render(<TranslationWorkspace />);

    // Enable ISL Video in output controls
    const islToggle = screen.getByRole('button', { name: /isl video off/i });
    fireEvent.click(islToggle);

    const textarea = screen.getByLabelText(/message content/i);
    fireEvent.change(textarea, { target: { value: 'Water' } });

    const translateBtn = screen.getByRole('button', { name: /translate message and route/i });
    fireEvent.click(translateBtn);

    await waitFor(() => {
      expect(screen.getByText(/ISL Approved Sign Matched/i)).toBeInTheDocument();
      expect(screen.getByText(/Gloss: WATER/i)).toBeInTheDocument();
    });
  });

  it('displays matching hand gesture PNG output card when phrase matches gesture catalog', async () => {
    vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({ success: false });

    render(<TranslationWorkspace />);

    const textarea = screen.getByLabelText(/message content/i);
    fireEvent.change(textarea, { target: { value: 'Thumbs Up' } });

    const translateBtn = screen.getByRole('button', { name: /translate message and route/i });
    fireEvent.click(translateBtn);

    await waitFor(() => {
      expect(screen.getByText(/Gesture: Thumbs Up/i)).toBeInTheDocument();
      expect(screen.getByAltText(/Illustration of a closed fist with thumb extended vertically/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Generic Demo Gesture/i).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('displays honest missing sign fallback notice when word is not in catalog', async () => {
    vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({ success: false });

    render(<TranslationWorkspace />);

    // Enable ISL Video in output controls
    const islToggle = screen.getByRole('button', { name: /isl video off/i });
    fireEvent.click(islToggle);

    const textarea = screen.getByLabelText(/message content/i);
    fireEvent.change(textarea, { target: { value: 'Quantum computing algorithm' } });

    const translateBtn = screen.getByRole('button', { name: /translate message and route/i });
    fireEvent.click(translateBtn);

    await waitFor(() => {
      expect(screen.getByText(/No Approved Sign Clip or Gesture Image Available/i)).toBeInTheDocument();
    });
  });

  it('adds translations to conversation history and allows inspection', async () => {
    vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({ success: false });

    render(<TranslationWorkspace />);

    const textarea = screen.getByLabelText(/message content/i);
    fireEvent.change(textarea, { target: { value: 'Hello' } });

    const translateBtn = screen.getByRole('button', { name: /translate message and route/i });
    fireEvent.click(translateBtn);

    await waitFor(() => {
      expect(screen.getByText(/Translation History \(1\)/i)).toBeInTheDocument();
    });

    const inspectBtn = screen.getByRole('button', { name: /inspect translation details/i });
    fireEvent.click(inspectBtn);

    expect(screen.getByText(/Translation Pipeline Details/i)).toBeInTheDocument();
  });

  it('clears active input when clear input button is clicked', () => {
    vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({ success: false });

    render(<TranslationWorkspace />);

    const textarea = screen.getByLabelText(/message content/i) as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: 'Temporary scratch text' } });
    expect(textarea.value).toBe('Temporary scratch text');

    const clearBtn = screen.getByRole('button', { name: /clear input message text/i });
    fireEvent.click(clearBtn);

    expect(textarea.value).toBe('');
  });

  describe('Single-Hand Sign Input Integration', () => {
    it('switches to Single-Hand Sign Input mode and displays camera recognition interface', async () => {
      vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({ success: false });

      render(<TranslationWorkspace />);

      // Find and click Single-Hand Sign Input modality button
      const signModeBtn = screen.getByRole('button', { name: /single-hand sign input/i });
      fireEvent.click(signModeBtn);

      // Verify SingleHandCameraInput component rendered
      expect(screen.getByText(/Camera-Based Hand Gesture Recognition/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /start camera recognition/i })).toBeInTheDocument();
      expect(screen.getByText(/Hold one hand steady facing the camera/i)).toBeInTheDocument();
    });

    it('expands and displays supported gesture vocabulary in sign input mode', async () => {
      vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({ success: false });

      render(<TranslationWorkspace />);

      const signModeBtn = screen.getByRole('button', { name: /single-hand sign input/i });
      fireEvent.click(signModeBtn);

      // Open vocabulary guide
      const vocabToggle = screen.getByRole('button', { name: /view supported demo gestures/i });
      fireEvent.click(vocabToggle);

      // Check vocabulary items rendered
      expect(screen.getByText(/Open Palm/i)).toBeInTheDocument();
      expect(screen.getByText(/Closed Fist/i)).toBeInTheDocument();
      expect(screen.getByText(/Thumbs Up/i)).toBeInTheDocument();
      expect(screen.getByText(/Two Fingers \(V-Shape\)/i)).toBeInTheDocument();
    });

    it('translates confirmed gesture and renders matching catalog PNG in OutputPanel', async () => {
      vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({ success: false });

      render(<TranslationWorkspace />);

      const textarea = screen.getByLabelText(/message content/i) as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: 'Open palm (Stop / Wait)' } });

      const translateBtn = screen.getByRole('button', { name: /translate message and route/i });
      fireEvent.click(translateBtn);

      await waitFor(() => {
        // Output panel should display the gesture card
        expect(screen.getByText(/Gesture: Open Palm/i)).toBeInTheDocument();
        expect(screen.getByText(/Generic Demo Gesture/i)).toBeInTheDocument();
      });

      const gestureImg = screen.getByAltText(/open hand with all five fingers extended/i);
      expect(gestureImg).toBeInTheDocument();
      expect(gestureImg).toHaveAttribute('src', '/images/gestures/open_palm.png');
    });

    it('renders unmapped gesture notice when gesture text has no catalog mapping', async () => {
      vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({ success: false });

      render(<TranslationWorkspace />);

      const textarea = screen.getByLabelText(/message content/i) as HTMLTextAreaElement;
      fireEvent.change(textarea, { target: { value: 'Unknown custom hand pose' } });

      const translateBtn = screen.getByRole('button', { name: /translate message and route/i });
      fireEvent.click(translateBtn);

      await waitFor(() => {
        expect(screen.getByText(/No Semantic Mapping/i)).toBeInTheDocument();
        expect(
          screen.getByText(/This single-hand pose does not have a verified semantic or ISL dictionary mapping/i)
        ).toBeInTheDocument();
      });
    });
  });
});
