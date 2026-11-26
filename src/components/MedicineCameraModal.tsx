import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  X,
  RotateCcw,
  ShieldCheck,
  Upload,
  Maximize2,
} from 'lucide-react';
import type { MedicineItem, MedicineVerificationStatus } from '../types';

interface MedicineCameraModalProps {
  medicine: MedicineItem | null;
  retryUsed: boolean;
  onClose: () => void;
  onDevicesDetected: (devices: string[]) => void;
  onCameraError: (errorText: string) => void;
  onApiCall?: () => void;
  onComplete: (result: {
    medicineId: string;
    status: MedicineVerificationStatus;
    taken: boolean;
    confidence?: number;
    reason: string;
    retryUsed: boolean;
  }) => void;
}

type ModalStage = 'consent' | 'capturing' | 'analyzing' | 'result' | 'error';

function mapCameraError(err: unknown): { userMessage: string; debugText: string } {
  const name = err instanceof Error ? err.name : 'UnknownError';
  const msg = err instanceof Error ? err.message : String(err);
  const debugText = `${name}: ${msg}`;

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      userMessage:
        'Camera is blocked. Click the camera icon in the address bar, choose Allow, then reload. If you are in the AI Studio preview, open the app in full screen.',
      debugText,
    };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      userMessage: 'No camera found on this device.',
      debugText,
    };
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      userMessage: 'Another app is using the camera. Close it and retry.',
      debugText,
    };
  }
  return {
    userMessage: `${name}: ${msg}`,
    debugText,
  };
}

async function extractFramesFromImageFile(file: File): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxW = 640;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D context unavailable');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        URL.revokeObjectURL(objectUrl);
        resolve([dataUrl]);
      } catch (e) {
        URL.revokeObjectURL(objectUrl);
        reject(e);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not load the selected image file.'));
    };
    img.src = objectUrl;
  });
}

async function extractFramesFromVideoFile(file: File): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
    };

    video.onerror = () => {
      cleanup();
      reject(new Error('Could not decode the selected video file.'));
    };

    video.onloadedmetadata = async () => {
      try {
        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 2;
        const fractions = [0.15, 0.4, 0.65, 0.85];
        const canvas = document.createElement('canvas');
        const maxW = 480;
        const scale = video.videoWidth > 0 ? Math.min(1, maxW / video.videoWidth) : 1;
        canvas.width = Math.max(1, Math.round((video.videoWidth || 480) * scale));
        canvas.height = Math.max(1, Math.round((video.videoHeight || 360) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D context unavailable');

        const frames: string[] = [];
        for (const frac of fractions) {
          const targetTime = Math.min(Math.max(0.05, duration * frac), Math.max(0.1, duration - 0.05));
          await new Promise<void>((resSeek) => {
            const onSeeked = () => {
              video.removeEventListener('seeked', onSeeked);
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              frames.push(canvas.toDataURL('image/jpeg', 0.72));
              resSeek();
            };
            video.addEventListener('seeked', onSeeked);
            video.currentTime = targetTime;
          });
        }
        cleanup();
        resolve(frames);
      } catch (e) {
        cleanup();
        reject(e);
      }
    };

    video.src = objectUrl;
  });
}

export const MedicineCameraModal: React.FC<MedicineCameraModalProps> = ({
  medicine,
  retryUsed,
  onClose,
  onDevicesDetected,
  onCameraError,
  onApiCall,
  onComplete,
}) => {
  const [stage, setStage] = useState<ModalStage>('consent');
  const [progress, setProgress] = useState(0);
  const [capturedFramesCount, setCapturedFramesCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<{
    verified: 'likely' | 'unclear' | 'not_seen';
    confidence: number;
    reason: string;
  } | null>(null);
  const [localRetryUsed, setLocalRetryUsed] = useState(retryUsed);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timersRef = useRef<number[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCameraAndTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    setStage('consent');
    setProgress(0);
    setCapturedFramesCount(0);
    setErrorMsg(null);
    setAnalysisResult(null);
    setLocalRetryUsed(retryUsed);
    return () => {
      stopCameraAndTimers();
    };
  }, [medicine?.id, retryUsed]);

  if (!medicine) return null;

  const analyzeFrames = async (framesToAnalyze: string[]) => {
    setStage('analyzing');
    try {
      onApiCall?.();
      const res = await fetch('/api/agent/verify-medicine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medicineName: medicine.name,
          medicineDescription: medicine.description || medicine.dosage,
          dosage: medicine.dosage,
          frames: framesToAnalyze,
        }),
      });

      // Immediately purge frames from memory
      framesToAnalyze.length = 0;

      const data = (await res.json().catch(() => ({}))) as {
        verified?: 'likely' | 'unclear' | 'not_seen';
        confidence?: number;
        reason?: string;
        error?: string;
      };

      if (!res.ok) {
        const msg = data.error || 'Could not verify medicine right now.';
        onCameraError(`VerifyMedicineAPI: ${msg}`);
        setErrorMsg(msg);
        setStage('error');
        return;
      }

      const verifiedVal = data.verified || 'unclear';
      setAnalysisResult({
        verified: verifiedVal,
        confidence: Number(data.confidence) || 0.5,
        reason: data.reason || 'Visual check finished.',
      });
      setStage('result');
    } catch (err) {
      framesToAnalyze.length = 0;
      const msg = err instanceof Error ? err.message : 'Network error during verification.';
      onCameraError(`VerifyMedicineNetwork: ${msg}`);
      setErrorMsg('Network issue while analyzing frames. You can retry or mark this dose as Self-reported only.');
      setStage('error');
    }
  };

  const startCapture = async () => {
    setErrorMsg(null);

    if (!window.isSecureContext) {
      const msg = 'Camera access requires a secure HTTPS context (or localhost). Please open the app in a secure full-screen window or upload a photo/video instead.';
      onCameraError('InsecureContext: window.isSecureContext is false');
      setErrorMsg(msg);
      setStage('error');
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = 'navigator.mediaDevices.getUserMedia is not available in this browser. Please upload a photo or short video instead.';
      onCameraError('MediaDevicesUnavailable: navigator.mediaDevices missing');
      setErrorMsg(msg);
      setStage('error');
      return;
    }

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter((d) => d.kind === 'videoinput');
      const formattedDevices = devices.map(
        (d, i) => `${d.kind}: ${d.label || `Device #${i + 1}`} (${d.deviceId ? d.deviceId.slice(0, 6) : 'hidden'})`
      );
      onDevicesDetected(formattedDevices);

      if (videoDevices.length === 0) {
        const notFound = new DOMException('No videoinput devices reported by enumerateDevices()', 'NotFoundError');
        throw notFound;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        });
      } catch {
        // Fallback retry with generic { video: true }
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = stream;
      setStage('capturing');
      setProgress(0);
      setCapturedFramesCount(0);

      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 50);

      const capturedFrames: string[] = [];
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');

      const captureOffsets = [1200, 2700, 4200, 5700];
      captureOffsets.forEach((delay, idx) => {
        const t = window.setTimeout(() => {
          if (videoRef.current && ctx) {
            ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
            capturedFrames.push(canvas.toDataURL('image/jpeg', 0.72));
            setCapturedFramesCount(idx + 1);
          }
        }, delay);
        timersRef.current.push(t);
      });

      const progressInterval = window.setInterval(() => {
        setProgress((p) => Math.min(100, p + 5));
      }, 300);
      timersRef.current.push(progressInterval);

      const finishTimer = window.setTimeout(() => {
        window.clearInterval(progressInterval);
        stopCameraAndTimers();
        setProgress(100);
        void analyzeFrames(capturedFrames);
      }, 6100);

      timersRef.current.push(finishTimer);
    } catch (err) {
      stopCameraAndTimers();
      console.error('[ElderCare Camera Error]', err);
      const mapped = mapCameraError(err);
      onCameraError(mapped.debugText);
      setErrorMsg(mapped.userMessage);
      setStage('error');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setStage('analyzing');
    try {
      const frames = file.type.startsWith('video/')
        ? await extractFramesFromVideoFile(file)
        : await extractFramesFromImageFile(file);
      await analyzeFrames(frames);
    } catch (err) {
      console.error('[ElderCare Upload Error]', err);
      const msg = err instanceof Error ? err.message : 'Failed to process uploaded file.';
      onCameraError(`UploadFallbackError: ${msg}`);
      setErrorMsg(msg);
      setStage('error');
    }
  };

  const handleOpenFullscreen = async () => {
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.error('[Fullscreen request error]', err);
    }
  };

  const handleClose = () => {
    stopCameraAndTimers();
    onClose();
  };

  const handleConfirmResult = () => {
    if (!analysisResult) return;
    if (analysisResult.verified === 'likely') {
      onComplete({
        medicineId: medicine.id,
        status: 'likely_camera',
        taken: true,
        confidence: analysisResult.confidence,
        reason: analysisResult.reason,
        retryUsed: localRetryUsed,
      });
    } else if (analysisResult.verified === 'unclear') {
      onComplete({
        medicineId: medicine.id,
        status: 'unclear_retry',
        taken: false,
        confidence: analysisResult.confidence,
        reason: analysisResult.reason,
        retryUsed: localRetryUsed,
      });
    } else {
      onComplete({
        medicineId: medicine.id,
        status: 'not_seen',
        taken: false,
        confidence: analysisResult.confidence,
        reason: analysisResult.reason,
        retryUsed: localRetryUsed,
      });
    }
  };

  const handleSelfReported = () => {
    onComplete({
      medicineId: medicine.id,
      status: 'self_reported',
      taken: true,
      reason: 'Confirmed by elder (Self-reported only)',
      retryUsed: localRetryUsed,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Verify medicine ${medicine.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D262B]/60 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#D4E2DF] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E4EEEC] pb-4">
          <div>
            <p className="text-sm font-semibold text-[#0F6E6E]">Medicine Camera Check</p>
            <h2 className="text-xl font-bold text-[#0D262B]">{medicine.name}</h2>
            <p className="text-sm text-[#496A70]">
              {medicine.dosage} {medicine.description ? `· ${medicine.description}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close camera modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4E2DF] text-[#3F6268] hover:bg-[#EFF6F5] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Hidden file input for photo/video upload fallback */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          capture="user"
          onChange={(e) => void handleFileUpload(e)}
          className="hidden"
        />

        {stage === 'consent' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-[#CFE2DF] bg-[#EFF6F5] p-4 text-base text-[#102A2E]">
              <p className="font-bold">How this works:</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
                <li>Hold your medicine strip or pill and a glass of water in front of the camera.</li>
                <li>We capture 4 still frames over 6 seconds (or from a photo/short video you upload).</li>
                <li>
                  <strong>Best-effort check only, not medical proof.</strong>
                </li>
              </ul>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3.5 text-sm text-[#166534]">
              <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5" />
              <span>
                <strong>Privacy promise:</strong> No video or photos are saved. All frames are deleted immediately after analysis.
              </span>
            </div>

            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => void startCapture()}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F6E6E] px-5 py-3 text-base font-bold text-white hover:bg-[#0B5757] cursor-pointer"
              >
                <Camera className="h-5 w-5" />
                <span>I Consent · Open Camera</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#0F6E6E] bg-white px-4 py-2.5 text-base font-semibold text-[#0F6E6E] hover:bg-[#EFF6F5] cursor-pointer"
              >
                <Upload className="h-5 w-5" />
                <span>Upload a photo or short video instead</span>
              </button>

              <button
                type="button"
                onClick={handleSelfReported}
                className="min-h-[44px] w-full rounded-xl border border-[#C9DAD7] bg-[#F8FBFA] px-4 py-2 text-sm font-semibold text-[#496A70] hover:bg-[#EFF6F5] cursor-pointer"
              >
                Self-reported only
              </button>
            </div>
          </div>
        )}

        {stage === 'capturing' && (
          <div className="mt-5 space-y-4">
            <div className="overflow-hidden rounded-2xl border-2 border-[#0F6E6E] bg-[#0D262B]">
              <video ref={videoRef} muted playsInline className="h-64 w-full object-cover" />
            </div>
            <div>
              <div className="flex items-center justify-between text-sm font-semibold text-[#0D262B]">
                <span>Hold pill and water in view...</span>
                <span className="font-mono-tabular">Frame {capturedFramesCount} / 4</span>
              </div>
              <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-[#E4EEEC]">
                <div
                  className="h-full bg-[#0F6E6E] transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {stage === 'analyzing' && (
          <div className="mt-6 py-8 text-center">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#CFE2DF] border-t-[#0F6E6E]" />
            <p className="mt-4 text-lg font-bold text-[#0D262B]">Checking frames with Gemini...</p>
            <p className="mt-1 text-sm text-[#496A70]">
              Frames will be discarded immediately after this check.
            </p>
          </div>
        )}

        {stage === 'result' && analysisResult && (
          <div className="mt-5 space-y-4">
            <div
              className={`rounded-2xl border p-4 ${
                analysisResult.verified === 'likely'
                  ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                  : analysisResult.verified === 'unclear'
                  ? 'border-[#FCD34D] bg-[#FFFBEB] text-[#78350F]'
                  : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#7F1D1D]'
              }`}
            >
              <div className="flex items-center gap-2.5 text-lg font-bold">
                {analysisResult.verified === 'likely' ? (
                  <CheckCircle2 className="h-6 w-6 text-[#15803D]" />
                ) : analysisResult.verified === 'unclear' ? (
                  <AlertTriangle className="h-6 w-6 text-[#B45309]" />
                ) : (
                  <XCircle className="h-6 w-6 text-[#B91C1C]" />
                )}
                <span>
                  {analysisResult.verified === 'likely'
                    ? 'Likely taken (camera)'
                    : analysisResult.verified === 'unclear'
                    ? 'Unclear — please check'
                    : 'Not seen'}
                </span>
              </div>
              <p className="mt-2 text-base">{analysisResult.reason}</p>
              <p className="mt-1.5 font-mono-tabular text-xs opacity-80">
                Best-effort confidence: {Math.round(analysisResult.confidence * 100)}% · Frames deleted from memory
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {analysisResult.verified !== 'likely' && !localRetryUsed && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalRetryUsed(true);
                    void startCapture();
                  }}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#0F6E6E] bg-white px-4 py-2.5 text-base font-bold text-[#0F6E6E] hover:bg-[#EFF6F5] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Retry Once</span>
                </button>
              )}

              {analysisResult.verified !== 'likely' && localRetryUsed && (
                <button
                  type="button"
                  onClick={handleSelfReported}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F6E6E] px-4 py-2.5 text-base font-bold text-white hover:bg-[#0B5757] cursor-pointer"
                >
                  <span>Mark as Self-reported only</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleConfirmResult}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[#0D262B] px-4 py-2.5 text-base font-bold text-white hover:bg-[#173D44] cursor-pointer"
              >
                {analysisResult.verified === 'likely' ? 'Save & Done' : 'Save Status'}
              </button>
            </div>
          </div>
        )}

        {stage === 'error' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-sm leading-relaxed text-[#7F1D1D]">
              <p className="font-bold">Camera issue detected:</p>
              <p className="mt-1">{errorMsg}</p>
            </div>

            <div className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-3.5 text-xs leading-relaxed text-[#78350F]">
              <p className="font-bold">Tip for preview windows:</p>
              <p className="mt-1">
                If you are viewing inside an embedded preview frame, open the app in full screen or a dedicated browser tab, allow camera access in the address bar, or upload a photo/short video below.
              </p>
              <button
                type="button"
                onClick={() => void handleOpenFullscreen()}
                className="mt-2 inline-flex items-center gap-1.5 font-bold underline underline-offset-2 cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Open in full screen</span>
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => void startCapture()}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F6E6E] px-4 py-2.5 text-base font-bold text-white hover:bg-[#0B5757] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Try again</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#0F6E6E] bg-white px-4 py-2.5 text-base font-bold text-[#0F6E6E] hover:bg-[#EFF6F5] cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                <span>Upload a photo or short video instead</span>
              </button>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={handleSelfReported}
                  className="min-h-[44px] flex-1 rounded-xl border border-[#C9DAD7] bg-[#F8FBFA] px-4 py-2 text-sm font-semibold text-[#102A2E] hover:bg-[#EFF6F5] cursor-pointer"
                >
                  Self-reported only
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[44px] rounded-xl border border-[#C9DAD7] bg-white px-4 py-2 text-sm font-semibold text-[#496A70] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
