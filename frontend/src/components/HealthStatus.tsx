import React, { useEffect, useState, useCallback } from 'react';
import { checkBackendHealth, ApiCheckResult } from '../services/api';
import { API_BASE_URL } from '../config';

export const HealthStatus: React.FC = () => {
  const [result, setResult] = useState<ApiCheckResult | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    const data = await checkBackendHealth();
    setResult(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  return (
    <section
      className="card"
      aria-labelledby="backend-status-heading"
      data-testid="health-status-card"
    >
      <div className="card-title">
        <h2 id="backend-status-heading">Backend & Database System Status</h2>
      </div>

      <p>
        Configured API Base URL: <code>{API_BASE_URL}</code>
      </p>

      {/* Screen Reader Live Announcement */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {loading
          ? 'Verifying backend and database connectivity...'
          : result?.success
          ? `Backend is healthy. Database is ${result.readiness?.database || 'connected'}.`
          : `Backend connectivity error: ${result?.error || 'Unable to connect'}.`}
      </div>

      {loading && (
        <div style={{ padding: '1rem 0' }} data-testid="status-loading">
          <span className="status-pill warning">Checking connection...</span>
        </div>
      )}

      {!loading && result && (
        <div data-testid="status-result">
          {result.success ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="status-pill success" data-testid="pill-api-healthy">
                  API: {result.health?.status} (v{result.health?.version})
                </span>
                <span
                  className={`status-pill ${
                    result.readiness?.status === 'ready' ? 'success' : 'warning'
                  }`}
                  data-testid="pill-db-status"
                >
                  SQLite DB: {result.readiness?.database || 'ready'}
                </span>
                {result.latencyMs !== undefined && (
                  <span className="status-pill success">Latency: {result.latencyMs}ms</span>
                )}
              </div>

              {result.readiness?.details && (
                <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  Active SQLite file:{' '}
                  <code>
                    {(result.readiness.details as { database_file?: string }).database_file ||
                      'accessbridge.db'}
                  </code>{' '}
                  | Schema Version:{' '}
                  <strong>
                    {(result.readiness.details as { schema_version?: string }).schema_version ||
                      '1.0.0'}
                  </strong>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <span className="status-pill error" data-testid="pill-api-error">
                Connection Failed
              </span>
              <p style={{ color: 'var(--status-error-text)', fontSize: '0.9rem' }}>
                {result.error}
              </p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Ensure the FastAPI backend is running on <code>{API_BASE_URL}</code>.
              </p>
            </div>
          )}
        </div>
      )}

      <div style={{ marginTop: '1.25rem' }}>
        <button
          type="button"
          onClick={fetchStatus}
          disabled={loading}
          aria-label="Re-test backend and database connectivity"
          data-testid="btn-recheck-status"
        >
          {loading ? 'Testing...' : 'Re-check Status'}
        </button>
      </div>
    </section>
  );
};
