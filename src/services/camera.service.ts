import { CameraPermissionDeniedError, CameraNotAvailableError } from '../types';
import { CONFIG } from '../config';

export class CameraService {
  private stream: MediaStream | null = null;

  /**
   * Start the camera stream and assign it to the given video element.
   * Throws CameraPermissionDeniedError if the user denies camera access.
   * Throws CameraNotAvailableError if no camera is available.
   */
  async startStream(videoElement: HTMLVideoElement, facingMode: 'user' | 'environment' = 'environment'): Promise<void> {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new CameraNotAvailableError('Camera access is not available in this browser.');
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
      });
      videoElement.srcObject = this.stream;
      await videoElement.play();
    } catch (err) {
      const error = err as Error;
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        throw new CameraPermissionDeniedError(
          'Camera access denied. Enable camera permission in browser settings and reload.'
        );
      }
      if (
        error.name === 'NotFoundError' ||
        error.name === 'DevicesNotFoundError' ||
        error.name === 'NotReadableError'
      ) {
        throw new CameraNotAvailableError('No camera found on this device or the camera is already in use.');
      }
      throw new CameraNotAvailableError(`Camera unavailable: ${error.message}`);
    }
  }

  /**
   * Capture a single frame from the video element, resize to 224x224, and return as a JPEG Blob.
   */
  async captureFrame(videoElement: HTMLVideoElement): Promise<Blob> {
    const canvas = new OffscreenCanvas(CONFIG.IMAGE_SIZE, CONFIG.IMAGE_SIZE);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new CameraNotAvailableError('Failed to obtain 2D canvas context for frame capture.');
    }
    ctx.drawImage(videoElement, 0, 0, CONFIG.IMAGE_SIZE, CONFIG.IMAGE_SIZE);
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: CONFIG.IMAGE_JPEG_QUALITY });
    return blob;
  }

  /**
   * Stop all active media stream tracks.
   */
  stopStream(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }

  /**
   * Returns true if there is an active camera stream.
   */
  isStreaming(): boolean {
    return this.stream !== null && this.stream.getTracks().some((t) => t.readyState === 'live');
  }
}
