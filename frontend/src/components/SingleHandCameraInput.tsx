import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  LandmarkPoint,
  GestureClassificationResult,
  classifyLandmarks,
  isValidHandLandmarks,
  GestureStabilityBuffer,
  drawHandLandmarks,
} from '../services/handGestureRecognizer';
import { GESTURE_CATALOG, GestureCatalogEntry } from '../data/gestureCatalog';
import { MediaPipeHandsManager } from '../services/mediaPipeHands';

export type CameraStatus =
  | 'idle'
  | 'requesting_permission'
  | 'connected'
  | 'waiting_hand'
  | 'hand_detected'
  | 'stable_gesture'
  | 'unavailable'
  | 'permission_denied'
  | 'initialization_failed';

interface SingleHandCameraInputProps {
  onGestureConfirmed: (text: string, gestureId?: string) => void;
  disabled?: boolean;
}

export const SingleHandCameraInput: React.FC<SingleHandCameraInputProps> = ({
  onGestureConfirmed,
  disabled = false,
}) => {
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [statusErrorMessage, setStatusErrorMessage] = useState<string | null>(null);
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [showVocabGuide, setShowVocabGuide] = useState<boolean>(false);
  const [videoAspect, setVideoAspect] = useState<number>(4 / 3);

  // Recognition state
  const [detectedResult, setDetectedResult] = useState<GestureClassificationResult | null>(null);
  const [stabilityProgress, setStabilityProgress] = useState<number>(0);
  const [isStable, setIsStable] = useState<boolean>(false);
  const [srAnnouncement, setSrAnnouncement] = useState<string>('Camera is currently stopped.');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const stabilityBufferRef = useRef<GestureStabilityBuffer>(new GestureStabilityBuffer(6, 5));
  const mediaPipeRef = useRef<MediaPipeHandsManager | null>(null);
  const latestLandmarksRef = useRef<LandmarkPoint[] | null>(null);

  // Stop camera function
  const stopCamera = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (e) {
          console.warn('Error stopping video track:', e);
        }
      });
      streamRef.current = null;
    }

    if (mediaPipeRef.current) {
      mediaPipeRef.current.close();
      mediaPipeRef.current = null;
    }

    latestLandmarksRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    stabilityBufferRef.current.reset();
    setCameraActive(false);
    setCameraStatus('idle');
    setDetectedResult(null);
    setIsStable(false);
    setStabilityProgress(0);
    setSrAnnouncement('Camera has been stopped.');
  }, []);

  // Cleanup on unmount or mode switch
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Start camera function
  const startCamera = async () => {
    // 1. Ensure any previous stream is cleanly disposed
    stopCamera();

    setCameraStatus('requesting_permission');
    setStatusErrorMessage(null);
    setSrAnnouncement('Requesting camera permission...');

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraStatus('unavailable');
        const msg = 'Camera capture API is not supported in this browser environment.';
        setStatusErrorMessage(msg);
        setSrAnnouncement(`Camera error: ${msg}`);
        return;
      }

      // Request camera video stream
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraActive(true);
      setCameraStatus('connected');
      setSrAnnouncement('Camera connected. Initializing landmark detector...');

      // Initialize MediaPipe Hands ML solution
      const mpManager = new MediaPipeHandsManager();
      mediaPipeRef.current = mpManager;
      await mpManager.initialize(
        (landmarks) => {
          latestLandmarksRef.current = landmarks;
        },
        (err) => {
          console.warn('MediaPipe initialization notice:', err.message);
        }
      );

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        video.onloadedmetadata = () => {
          const vw = video.videoWidth || 640;
          const vh = video.videoHeight || 480;
          setVideoAspect(vw / vh);

          video
            .play()
            .then(() => {
              setCameraStatus('waiting_hand');
              setSrAnnouncement('Camera feed active. Hold one hand upright facing the camera.');
              startProcessingLoop();
            })
            .catch((playErr) => {
              console.warn('Video playback notice:', playErr);
              setCameraStatus('waiting_hand');
              startProcessingLoop();
            });
        };

        if (video.readyState >= 1) {
          const vw = video.videoWidth || 640;
          const vh = video.videoHeight || 480;
          setVideoAspect(vw / vh);
          video
            .play()
            .then(() => {
              setCameraStatus('waiting_hand');
              startProcessingLoop();
            })
            .catch(() => {});
        }
      } else {
        setTimeout(() => {
          if (videoRef.current && streamRef.current) {
            videoRef.current.srcObject = streamRef.current;
            videoRef.current
              .play()
              .then(() => {
                setCameraStatus('waiting_hand');
                startProcessingLoop();
              })
              .catch(() => {});
          }
        }, 50);
      }
    } catch (err: unknown) {
      stopCamera();
      let statusType: CameraStatus = 'initialization_failed';
      let msg = 'Failed to initialize camera preview.';

      if (err instanceof Error) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          statusType = 'permission_denied';
          msg = 'Camera permission was denied. Please allow camera access in your browser address bar.';
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          statusType = 'unavailable';
          msg = 'No webcam was detected. Please connect a camera and try again.';
        } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
          statusType = 'unavailable';
          msg = 'Camera is currently in use by another application. Please close other camera apps and retry.';
        } else {
          msg = err.message;
        }
      }

      setCameraStatus(statusType);
      setStatusErrorMessage(msg);
      setSrAnnouncement(`Camera error: ${msg}`);
    }
  };

  // Continuous Video Frame Processing Loop
  const startProcessingLoop = () => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
    }

    const processFrame = async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && video.readyState >= 2 && !video.paused) {
        const width = video.videoWidth || 640;
        const height = video.videoHeight || 480;

        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Check for mock landmarks in testing environment, otherwise send frame to MediaPipe
          const win = typeof window !== 'undefined' ? (window as any) : {};
          if (win.mediaPipeHandLandmarks && win.mediaPipeHandLandmarks.length === 21) {
            latestLandmarksRef.current = win.mediaPipeHandLandmarks;
          } else if (mediaPipeRef.current && mediaPipeRef.current.isAvailable()) {
            await mediaPipeRef.current.processVideoFrame(video);
          }

          const rawLandmarks = latestLandmarksRef.current;

          // Only process and draw if valid hand landmarks exist
          if (rawLandmarks && isValidHandLandmarks(rawLandmarks)) {
            // Draw official MediaPipe skeleton overlay
            if (showOverlay) {
              drawHandLandmarks(ctx, rawLandmarks, width, height);
            } else {
              ctx.clearRect(0, 0, width, height);
            }

            // Real geometric classification on normalized landmarks
            const classification = classifyLandmarks(rawLandmarks);
            setDetectedResult(classification);

            // Buffer temporal consensus
            const { isStable: stableNow, confidencePercent } =
              stabilityBufferRef.current.push(classification.gestureId);

            setStabilityProgress(confidencePercent);
            setIsStable(stableNow);

            if (stableNow && classification.isSupported) {
              setCameraStatus('stable_gesture');
              setSrAnnouncement(
                `Stable gesture confirmed: ${classification.label}. Press Confirm Gesture to send to translation.`
              );
            } else {
              setCameraStatus('hand_detected');
            }
          } else {
            // No valid hand detected — clear canvas completely (NEVER draw across body)
            ctx.clearRect(0, 0, width, height);
            stabilityBufferRef.current.push('gesture_unknown');
            setIsStable(false);
            setStabilityProgress(0);
            setCameraStatus('waiting_hand');
          }
        }
      }

      animFrameRef.current = requestAnimationFrame(processFrame);
    };

    animFrameRef.current = requestAnimationFrame(processFrame);
  };

  const handleConfirm = () => {
    if (detectedResult && detectedResult.isSupported && detectedResult.recommendedText) {
      onGestureConfirmed(detectedResult.recommendedText, detectedResult.gestureId);
      setSrAnnouncement(`Confirmed gesture "${detectedResult.label}" sent to translation.`);
      stabilityBufferRef.current.reset();
      setIsStable(false);
      setStabilityProgress(0);
    }
  };

  const handleClear = () => {
    setDetectedResult(null);
    setIsStable(false);
    setStabilityProgress(0);
    stabilityBufferRef.current.reset();
    setCameraStatus('waiting_hand');
  };

  const renderStatusBadge = () => {
    switch (cameraStatus) {
      case 'requesting_permission':
        return (
          <span style={{ color: 'var(--status-warning-text)', fontWeight: 600 }}>
            ⏳ Requesting camera permission...
          </span>
        );
      case 'connected':
        return (
          <span style={{ color: 'var(--status-success-text)', fontWeight: 600 }}>
            🟢 Camera connected. Initializing ML detector...
          </span>
        );
      case 'waiting_hand':
        return (
          <span style={{ color: '#94a3b8', fontWeight: 600 }}>
            ✋ Waiting for a visible hand...
          </span>
        );
      case 'hand_detected':
        return (
          <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
            🔍 Hand detected — stabilizing ({stabilityProgress}%)...
          </span>
        );
      case 'stable_gesture':
        return (
          <span style={{ color: '#10b981', fontWeight: 700 }}>
            ✓ STABLE GESTURE: {detectedResult?.label}
          </span>
        );
      case 'unavailable':
        return (
          <span style={{ color: 'var(--status-error-text)', fontWeight: 600 }}>
            ❌ Camera unavailable
          </span>
        );
      case 'permission_denied':
        return (
          <span style={{ color: 'var(--status-error-text)', fontWeight: 600 }}>
            🚫 Camera permission denied
          </span>
        );
      case 'initialization_failed':
        return (
          <span style={{ color: 'var(--status-error-text)', fontWeight: 600 }}>
            ⚠️ Detector initialization failed
          </span>
        );
      default:
        return <span style={{ color: 'var(--text-muted)' }}>Camera is stopped</span>;
    }
  };

  return (
    <div
      className="single-hand-camera-card"
      style={{
        background: 'var(--bg-surface-elevated)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '0.5rem',
        padding: '0.85rem',
        marginBottom: '1rem',
      }}
    >
      {/* Screen reader live announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {srAnnouncement}
      </div>

      {/* Header Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
          marginBottom: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '1.1rem' }} aria-hidden="true">
            📹
          </span>
          <div>
            <strong style={{ fontSize: '0.9rem', color: 'var(--accent-primary)', display: 'block' }}>
              Camera-Based Hand Gesture Recognition
            </strong>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {renderStatusBadge()}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              disabled={disabled || cameraStatus === 'requesting_permission'}
              style={{
                fontSize: '0.8rem',
                padding: '0.35rem 0.8rem',
                minHeight: '34px',
                background: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
                fontWeight: 600,
              }}
              aria-label="Start Camera Recognition"
            >
              ▶ Start Camera Recognition
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              style={{
                fontSize: '0.8rem',
                padding: '0.35rem 0.8rem',
                minHeight: '34px',
                backgroundColor: 'var(--status-error-bg)',
                borderColor: 'var(--status-error-border)',
                color: 'var(--status-error-text)',
                fontWeight: 600,
              }}
              aria-label="Stop Camera"
            >
              ⏹ Stop Camera
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowVocabGuide(!showVocabGuide)}
            className="btn btn-secondary"
            style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem', minHeight: '34px' }}
            aria-expanded={showVocabGuide}
            aria-label="View Supported Demo Gestures"
          >
            {showVocabGuide ? 'Hide Guide' : '📖 View Supported Demo Gestures'}
          </button>
        </div>
      </div>

      {/* Actionable Error Banner with Retry Button */}
      {statusErrorMessage && (
        <div
          role="alert"
          style={{
            background: 'var(--status-error-bg)',
            color: 'var(--status-error-text)',
            border: '1px solid var(--status-error-border)',
            borderRadius: '0.375rem',
            padding: '0.65rem 0.85rem',
            fontSize: '0.825rem',
            marginBottom: '0.75rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div>
            <strong>Camera Error:</strong> {statusErrorMessage}
          </div>
          <button
            type="button"
            onClick={startCamera}
            className="btn btn-secondary"
            style={{
              fontSize: '0.75rem',
              padding: '0.2rem 0.6rem',
              minHeight: '30px',
              color: 'var(--status-error-text)',
              borderColor: 'var(--status-error-border)',
            }}
          >
            🔄 Retry Camera
          </button>
        </div>
      )}

      {/* Vocabulary Guide Drawer with Sample PNG Thumbnails */}
      {showVocabGuide && (
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            borderRadius: '0.375rem',
            padding: '0.75rem',
            marginBottom: '0.75rem',
            fontSize: '0.8rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
            <strong style={{ color: 'var(--accent-primary)' }}>
              Supported Demonstration Gestures ({GESTURE_CATALOG.length})
            </strong>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              MediaPipe Hand Landmarker
            </span>
          </div>

          <p style={{ margin: '0 0 0.5rem', color: 'var(--text-secondary)' }}>
            ⚠️ <em>Important Linguistic Distinction:</em> These static poses are explicitly cataloged as{' '}
            <strong>Generic Demo Gestures</strong>. They are not certified Indian Sign Language (ISL) natural signs.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: '0.5rem',
            }}
          >
            {GESTURE_CATALOG.map((item: GestureCatalogEntry) => (
              <div
                key={item.id}
                style={{
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '0.25rem',
                  padding: '0.5rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.35rem',
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: '90px',
                    background: '#0f172a',
                    borderRadius: '0.2rem',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <img
                    src={item.imagePath}
                    alt={item.altText}
                    style={{
                      maxHeight: '100%',
                      maxWidth: '100%',
                      objectFit: 'contain',
                    }}
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                  {item.label}
                </div>

                {/* Linguistic Category & Recognizer Support Badges */}
                <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                  <span
                    className="brand-badge"
                    style={{
                      fontSize: '0.625rem',
                      background: item.isVerifiedISL
                        ? 'var(--status-success-bg)'
                        : 'var(--status-warning-bg)',
                      borderColor: item.isVerifiedISL
                        ? 'var(--status-success-border)'
                        : 'var(--status-warning-border)',
                      color: item.isVerifiedISL
                        ? 'var(--status-success-text)'
                        : 'var(--status-warning-text)',
                    }}
                  >
                    {item.isVerifiedISL ? 'Verified ISL Sign' : 'Generic Demo Gesture'}
                  </span>
                  <span
                    className="brand-badge"
                    style={{
                      fontSize: '0.625rem',
                      background: item.recognizerSupported
                        ? 'var(--status-success-bg)'
                        : 'var(--bg-surface)',
                      borderColor: item.recognizerSupported
                        ? 'var(--status-success-border)'
                        : 'var(--border-subtle)',
                      color: item.recognizerSupported
                        ? 'var(--status-success-text)'
                        : 'var(--text-muted)',
                    }}
                  >
                    {item.recognizerSupported ? '✓ Recognizer Supported' : 'Reference Only'}
                  </span>
                </div>

                <div style={{ fontSize: '0.725rem', color: 'var(--text-muted)' }}>
                  <strong>Config:</strong> {item.handConfiguration}
                </div>
                <div style={{ fontSize: '0.725rem', color: 'var(--accent-primary)', marginTop: 'auto' }}>
                  Output: &ldquo;{item.outputText}&rdquo;
                </div>
                {item.referenceUrl && (
                  <div style={{ fontSize: '0.675rem', color: 'var(--text-muted)' }}>
                    Ref:{' '}
                    <a
                      href={item.referenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--accent-primary)', textDecoration: 'underline' }}
                    >
                      ISLRTC Dictionary
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Camera Live Viewport (Aligned Video & Canvas Overlay) */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: `${videoAspect}`,
          background: '#0a0f1d',
          borderRadius: '0.375rem',
          overflow: 'hidden',
          border: `2px solid ${
            isStable ? 'var(--status-success-border)' : 'var(--border-subtle)'
          }`,
          display: cameraActive ? 'block' : 'none',
          marginBottom: '0.75rem',
        }}
      >
        {/* Live camera stream video */}
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block',
            transform: 'scaleX(-1)', // Mirrored feed for user intuition
          }}
          aria-label="Live camera preview for hand tracking"
        />

        {/* Transparent landmark overlay canvas matching video pixel dimensions */}
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            pointerEvents: 'none',
            background: 'transparent',
            transform: 'scaleX(-1)', // Match mirrored video transform
          }}
        />

        {/* Viewport Top HUD */}
        <div
          style={{
            position: 'absolute',
            top: '0.5rem',
            left: '0.5rem',
            right: '0.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              background: isStable ? 'rgba(5, 150, 105, 0.9)' : 'rgba(15, 23, 42, 0.85)',
              color: isStable ? '#a7f3d0' : '#f8fafc',
              padding: '0.2rem 0.5rem',
              borderRadius: '0.25rem',
              fontSize: '0.75rem',
              fontWeight: 600,
              border: '1px solid rgba(255, 255, 255, 0.2)',
            }}
          >
            {isStable
              ? `✓ STABLE GESTURE: ${detectedResult?.label}`
              : cameraStatus === 'hand_detected'
              ? `Stabilizing (${stabilityProgress}%)...`
              : 'Waiting for visible hand...'}
          </span>

          <label
            style={{
              pointerEvents: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: '0.3rem',
              background: 'rgba(15, 23, 42, 0.85)',
              padding: '0.2rem 0.5rem',
              borderRadius: '0.25rem',
              fontSize: '0.75rem',
              color: '#ffffff',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={showOverlay}
              onChange={(e) => setShowOverlay(e.target.checked)}
            />
            Overlay
          </label>
        </div>
      </div>

      {/* Recognition Result HUD & Explicit Confirmation Controls */}
      {cameraActive && (
        <div
          style={{
            background: 'var(--bg-surface)',
            border: `1px solid ${
              isStable && detectedResult?.isSupported
                ? 'var(--status-success-border)'
                : 'var(--border-subtle)'
            }`,
            borderRadius: '0.375rem',
            padding: '0.75rem',
            marginBottom: '0.75rem',
          }}
          aria-live="polite"
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginBottom: '0.5rem',
            }}
          >
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>
                Detected Gesture Candidate:
              </span>
              <strong
                style={{
                  fontSize: '1rem',
                  color:
                    detectedResult?.isSupported
                      ? 'var(--accent-primary)'
                      : 'var(--text-secondary)',
                }}
              >
                {detectedResult?.label || 'Waiting for hand...'}
              </strong>
            </div>

            {detectedResult && (
              <span
                className="brand-badge"
                style={{
                  fontSize: '0.65rem',
                  background: detectedResult.isDemoGesture
                    ? 'var(--status-warning-bg)'
                    : 'var(--status-success-bg)',
                  borderColor: detectedResult.isDemoGesture
                    ? 'var(--status-warning-border)'
                    : 'var(--status-success-border)',
                  color: detectedResult.isDemoGesture
                    ? 'var(--status-warning-text)'
                    : 'var(--status-success-text)',
                }}
              >
                {detectedResult.isDemoGesture ? 'Generic Demo Gesture' : 'Verified ISL Sign'}
              </span>
            )}
          </div>

          {/* Finger states overview badges */}
          {detectedResult && (
            <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
              {Object.entries(detectedResult.fingerStates).map(([finger, state]) => (
                <span
                  key={finger}
                  style={{
                    fontSize: '0.7rem',
                    padding: '0.15rem 0.4rem',
                    borderRadius: '3px',
                    background:
                      state === 'extended'
                        ? 'var(--status-success-bg)'
                        : 'var(--bg-surface-elevated)',
                    color:
                      state === 'extended'
                        ? 'var(--status-success-text)'
                        : 'var(--text-muted)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  {finger}: {state}
                </span>
              ))}
            </div>
          )}

          {/* Explanation */}
          {detectedResult?.explanation && (
            <p style={{ margin: '0 0 0.6rem', fontSize: '0.775rem', color: 'var(--text-secondary)' }}>
              {detectedResult.explanation}
            </p>
          )}

          {/* User Confirmation Buttons */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <button
              type="button"
              onClick={handleClear}
              className="btn btn-secondary"
              style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem', minHeight: '32px' }}
              disabled={!detectedResult}
            >
              Clear Gesture
            </button>

            <button
              type="button"
              onClick={handleConfirm}
              disabled={!detectedResult || !detectedResult.isSupported || !detectedResult.recommendedText}
              style={{
                fontSize: '0.8rem',
                padding: '0.35rem 0.85rem',
                minHeight: '36px',
                background: isStable ? 'var(--status-success-border)' : 'var(--accent-primary)',
                color: isStable ? '#ffffff' : 'var(--accent-contrast)',
                fontWeight: 700,
              }}
              aria-label="Confirm detected gesture and send to translation"
            >
              ✓ Confirm Gesture
            </button>
          </div>
        </div>
      )}

      {/* Positioning guidance & keyboard fallback */}
      <div style={{ fontSize: '0.775rem', color: 'var(--text-muted)' }}>
        <p style={{ margin: '0.2rem 0' }}>
          💡 <strong>Instructions:</strong> Hold one hand clearly in front of the camera with fingers spread or curled according to gesture.
          Hold pose steady for ~0.5s to stabilize.
        </p>
        <p style={{ margin: '0.2rem 0' }}>
          ⌨️ <strong>Manual text fallback:</strong> Keyboard typing is always available in the text
          area below.
        </p>
      </div>
    </div>
  );
};
