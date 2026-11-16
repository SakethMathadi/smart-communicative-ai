import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SingleHandCameraInput } from './SingleHandCameraInput';

describe('SingleHandCameraInput Component', () => {
  let mockStopTrack: ReturnType<typeof vi.fn>;
  let mockStream: MediaStream;

  beforeEach(() => {
    mockStopTrack = vi.fn();
    mockStream = {
      getTracks: vi.fn().mockReturnValue([
        {
          stop: mockStopTrack,
          kind: 'video',
          enabled: true,
        },
      ]),
    } as unknown as MediaStream;

    // Mock HTMLMediaElement play & pause
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});

    // Mock navigator.mediaDevices.getUserMedia
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: vi.fn().mockResolvedValue(mockStream),
      },
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders in idle state with start button and positioning instructions', () => {
    render(<SingleHandCameraInput onGestureConfirmed={vi.fn()} />);

    expect(
      screen.getByRole('button', { name: /start camera recognition/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Camera is stopped/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Hold one hand steady facing the camera/i)
    ).toBeInTheDocument();
  });

  it('initializes camera stream, sets video attributes, and assigns srcObject on start', async () => {
    const { container } = render(<SingleHandCameraInput onGestureConfirmed={vi.fn()} />);

    const startBtn = screen.getByRole('button', { name: /start camera recognition/i });
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      });
    });

    const video = container.querySelector('video') as HTMLVideoElement;
    expect(video).not.toBeNull();
    expect(video.autoplay).toBe(true);
    expect(video.muted).toBe(true);
    expect(video.playsInline).toBe(true);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /stop camera/i })).toBeInTheDocument();
    });
  });

  it('stops video tracks, releases stream, and resets status on stop camera', async () => {
    render(<SingleHandCameraInput onGestureConfirmed={vi.fn()} />);

    const startBtn = screen.getByRole('button', { name: /start camera recognition/i });
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /stop camera/i })).toBeInTheDocument();
    });

    const stopBtn = screen.getByRole('button', { name: /stop camera/i });
    fireEvent.click(stopBtn);

    expect(mockStopTrack).toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: /start camera recognition/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Camera is stopped/i)).toBeInTheDocument();
  });

  it('handles camera permission denied with actionable error and retry button', async () => {
    const permError = new Error('Permission denied');
    permError.name = 'NotAllowedError';
    (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockRejectedValue(permError);

    render(<SingleHandCameraInput onGestureConfirmed={vi.fn()} />);

    const startBtn = screen.getByRole('button', { name: /start camera recognition/i });
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/Camera permission was denied/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /retry camera/i })).toBeInTheDocument();
    });
  });

  it('handles missing webcam hardware with actionable error message', async () => {
    const notFoundError = new Error('Requested device not found');
    notFoundError.name = 'NotFoundError';
    (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockRejectedValue(notFoundError);

    render(<SingleHandCameraInput onGestureConfirmed={vi.fn()} />);

    const startBtn = screen.getByRole('button', { name: /start camera recognition/i });
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/No webcam or camera device was found/i)).toBeInTheDocument();
    });
  });

  it('expands vocabulary guide displaying gesture labels, descriptions, and PNG thumbnails', () => {
    render(<SingleHandCameraInput onGestureConfirmed={vi.fn()} />);

    const guideBtn = screen.getByRole('button', { name: /view supported demo gestures/i });
    fireEvent.click(guideBtn);

    expect(screen.getByText(/Supported Demonstration Gestures \(8\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Open Palm/i)).toBeInTheDocument();
    expect(screen.getByText(/Closed Fist/i)).toBeInTheDocument();
    expect(screen.getByText(/Thumbs Up/i)).toBeInTheDocument();
    expect(screen.getByText(/Two Fingers \(V-Shape\)/i)).toBeInTheDocument();

    // Check PNG images rendered with alt text
    const images = screen.getAllByRole('img');
    expect(images.length).toBeGreaterThanOrEqual(8);
    expect(images[0]).toHaveAttribute('src');
    expect((images[0] as HTMLImageElement).src).toContain('.png');
  });

  it('cleans up stream tracks automatically on component unmount', async () => {
    const { unmount } = render(<SingleHandCameraInput onGestureConfirmed={vi.fn()} />);

    const startBtn = screen.getByRole('button', { name: /start camera recognition/i });
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
    });

    unmount();
    expect(mockStopTrack).toHaveBeenCalled();
  });

  it('renders waiting state and disables confirm button when no hand landmarks exist', async () => {
    render(<SingleHandCameraInput onGestureConfirmed={vi.fn()} />);

    const startBtn = screen.getByRole('button', { name: /start camera recognition/i });
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(screen.getByText(/Waiting for visible hand/i)).toBeInTheDocument();
    });

    // The confirm button should not be clickable / should be disabled
    const confirmBtn = screen.getByRole('button', { name: /confirm gesture/i });
    expect(confirmBtn).toBeDisabled();
  });

  it('toggles landmark overlay visibility checkbox', async () => {
    render(<SingleHandCameraInput onGestureConfirmed={vi.fn()} />);

    const startBtn = screen.getByRole('button', { name: /start camera recognition/i });
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(screen.getByLabelText(/overlay/i)).toBeInTheDocument();
    });

    const overlayCheckbox = screen.getByLabelText(/overlay/i) as HTMLInputElement;
    expect(overlayCheckbox.checked).toBe(true);

    fireEvent.click(overlayCheckbox);
    expect(overlayCheckbox.checked).toBe(false);
  });
});
