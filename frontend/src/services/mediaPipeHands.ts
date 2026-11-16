/**
 * AccessBridge AI — Google MediaPipe Hands ML Integration Service
 * 
 * Manages the real MediaPipe Hand Landmarker runtime.
 * Extracts exactly 21 3D coordinates for a detected hand.
 * Never synthesizes fake body points or draws lines when detection fails.
 */
import { LandmarkPoint } from './handGestureRecognizer';

export interface MediaPipeHandResults {
  multiHandLandmarks?: Array<Array<{ x: number; y: number; z: number }>>;
  multiHandedness?: Array<{ index: number; score: number; label: string }>;
}

export type MediaPipeCallback = (landmarks: LandmarkPoint[] | null) => void;

export class MediaPipeHandsManager {
  private handsInstance: any = null;
  private isReady: boolean = false;
  private isProcessing: boolean = false;
  private onResultsCallback: MediaPipeCallback | null = null;
  private initError: string | null = null;

  public async initialize(
    onResults: MediaPipeCallback,
    onError?: (err: Error) => void
  ): Promise<boolean> {
    this.onResultsCallback = onResults;

    const win = typeof window !== 'undefined' ? (window as any) : null;
    if (!win) {
      this.initError = 'Window environment not available.';
      return false;
    }

    // Check if Hands constructor is available
    if (!win.Hands) {
      // Allow brief window for CDN script async evaluation
      let retries = 5;
      while (!win.Hands && retries > 0) {
        await new Promise((r) => setTimeout(r, 200));
        retries--;
      }
    }

    if (!win.Hands) {
      const msg = 'MediaPipe Hands library is not loaded. Camera remains active in preview mode.';
      this.initError = msg;
      if (onError) onError(new Error(msg));
      return false;
    }

    try {
      this.handsInstance = new win.Hands({
        locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
      });

      this.handsInstance.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.6,
        minTrackingConfidence: 0.5,
      });

      this.handsInstance.onResults((results: MediaPipeHandResults) => {
        if (
          results &&
          results.multiHandLandmarks &&
          results.multiHandLandmarks.length > 0 &&
          results.multiHandLandmarks[0].length === 21
        ) {
          const rawHand = results.multiHandLandmarks[0];
          const landmarks: LandmarkPoint[] = rawHand.map((pt) => ({
            x: pt.x,
            y: pt.y,
            z: pt.z,
          }));

          if (this.onResultsCallback) {
            this.onResultsCallback(landmarks);
          }
        } else {
          // No hand detected by ML model
          if (this.onResultsCallback) {
            this.onResultsCallback(null);
          }
        }
      });

      this.isReady = true;
      this.initError = null;
      return true;
    } catch (err: unknown) {
      const error = err instanceof Error ? err : new Error(String(err));
      this.initError = error.message;
      if (onError) onError(error);
      return false;
    }
  }

  public async processVideoFrame(video: HTMLVideoElement): Promise<void> {
    if (!this.isReady || !this.handsInstance || this.isProcessing) {
      return;
    }

    if (!video || video.readyState < 2 || video.paused || video.ended) {
      return;
    }

    this.isProcessing = true;
    try {
      await this.handsInstance.send({ image: video });
    } catch (err) {
      console.warn('MediaPipe send frame error:', err);
    } finally {
      this.isProcessing = false;
    }
  }

  public isAvailable(): boolean {
    return this.isReady && this.handsInstance !== null;
  }

  public getErrorMessage(): string | null {
    return this.initError;
  }

  public close(): void {
    if (this.handsInstance) {
      try {
        if (typeof this.handsInstance.close === 'function') {
          this.handsInstance.close();
        }
      } catch (e) {
        console.warn('Error closing MediaPipe instance:', e);
      }
      this.handsInstance = null;
    }
    this.isReady = false;
    this.isProcessing = false;
    this.onResultsCallback = null;
  }
}
