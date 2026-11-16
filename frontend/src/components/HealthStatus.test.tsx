import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HealthStatus } from './HealthStatus';
import * as apiService from '../services/api';

vi.mock('../services/api');

describe('HealthStatus Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state and announces checking connection', () => {
    vi.spyOn(apiService, 'checkBackendHealth').mockImplementation(
      () => new Promise(() => {}) // Pending promise
    );

    render(<HealthStatus />);
    expect(screen.getByTestId('status-loading')).toBeInTheDocument();
    expect(screen.getByText(/Checking connection.../i)).toBeInTheDocument();
  });

  it('renders healthy status pills when backend and database are reachable', async () => {
    vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({
      success: true,
      health: {
        status: 'healthy',
        app: 'AccessBridge AI',
        version: '1.0.0',
        environment: 'development',
        timestamp: '2026-10-25T19:30:00Z',
      },
      readiness: {
        status: 'ready',
        database: 'connected',
        timestamp: '2026-10-25T19:30:00Z',
        details: { database_file: 'accessbridge.db', schema_version: '1.0.0' },
      },
      latencyMs: 12,
    });

    render(<HealthStatus />);

    await waitFor(() => {
      expect(screen.getByTestId('pill-api-healthy')).toBeInTheDocument();
    });

    expect(screen.getByText(/API: healthy \(v1.0.0\)/i)).toBeInTheDocument();
    expect(screen.getByText(/SQLite DB: connected/i)).toBeInTheDocument();
    expect(screen.getByText(/Latency: 12ms/i)).toBeInTheDocument();
  });

  it('renders error notice when backend check fails', async () => {
    vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({
      success: false,
      error: 'Failed to fetch',
      latencyMs: 40,
    });

    render(<HealthStatus />);

    await waitFor(() => {
      expect(screen.getByTestId('pill-api-error')).toBeInTheDocument();
    });

    expect(screen.getByText(/Failed to fetch/i)).toBeInTheDocument();
  });

  it('triggers refresh when re-check button is clicked', async () => {
    const mockCheck = vi.spyOn(apiService, 'checkBackendHealth').mockResolvedValue({
      success: true,
      health: {
        status: 'healthy',
        app: 'AccessBridge AI',
        version: '1.0.0',
        environment: 'development',
        timestamp: '2026-10-25T19:30:00Z',
      },
      latencyMs: 15,
    });

    render(<HealthStatus />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-recheck-status')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('btn-recheck-status'));
    expect(mockCheck).toHaveBeenCalledTimes(2);
  });
});
