import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Clock,
  ShieldAlert,
  PhoneCall,
  Database,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
  MessageSquare,
  X,
  CheckCircle2,
  XCircle,
  Camera,
  Bug,
} from 'lucide-react';
import type { DebugLogInfo, FamilySmsMessage } from '../types';

interface DemoControlsProps {
  demoMode: boolean;
  onToggleDemoMode: () => void;
  onTriggerCheckIn: () => void;
  onSimulateNoReply: () => void;
  onSimulateScam: () => void;
  onSimulateDistress: () => void;
  onSimulateMedicineVerified: () => void;
  onSimulateMedicineMissed: () => void;
  onLoadSampleData: () => void;
  onResetDemo: () => void;
  escalationCountdown: number | null;
  escalationActive: boolean;
  latestSmsToast: FamilySmsMessage | null;
  onDismissSmsToast: () => void;
  onGoToFamilyPortal: () => void;
  debugInfo: DebugLogInfo;
  onUpdateDebugDevices: (devices: string[], errorText: string | null) => void;
  offlineFallbackMode?: boolean;
  onExitOfflineMode?: () => void;
}

export const DemoControls: React.FC<DemoControlsProps> = ({
  demoMode,
  onToggleDemoMode,
  onTriggerCheckIn,
  onSimulateNoReply,
  onSimulateScam,
  onSimulateDistress,
  onSimulateMedicineVerified,
  onSimulateMedicineMissed,
  onLoadSampleData,
  onResetDemo,
  escalationCountdown,
  escalationActive,
  latestSmsToast,
  onDismissSmsToast,
  onGoToFamilyPortal,
  debugInfo,
  onUpdateDebugDevices,
  offlineFallbackMode,
  onExitOfflineMode,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [cameraTestOpen, setCameraTestOpen] = useState(false);
  const [cameraTestError, setCameraTestError] = useState<string | null>(null);
  const testVideoRef = useRef<HTMLVideoElement | null>(null);
  const testStreamRef = useRef<MediaStream | null>(null);

  const stopTestCamera = () => {
    if (testStreamRef.current) {
      testStreamRef.current.getTracks().forEach((t) => t.stop());
      testStreamRef.current = null;
    }
    setCameraTestOpen(false);
  };

  useEffect(() => {
    return () => {
      if (testStreamRef.current) {
        testStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleTestCamera = async () => {
    setCameraTestError(null);
    setCameraTestOpen(true);
    setDebugOpen(true);

    if (!window.isSecureContext) {
      const msg = 'InsecureContext: Camera requires HTTPS or localhost.';
      setCameraTestError(msg);
      onUpdateDebugDevices([], msg);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = 'MediaDevicesUnavailable: navigator.mediaDevices not supported.';
      setCameraTestError(msg);
      onUpdateDebugDevices([], msg);
      return;
    }

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const formatted = devices.map(
        (d, i) =>
          `${d.kind}: ${d.label || `Device #${i + 1}`} (${d.deviceId ? d.deviceId.slice(0, 6) : 'hidden'})`
      );
      onUpdateDebugDevices(formatted, null);

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      testStreamRef.current = stream;
      window.setTimeout(() => {
        if (testVideoRef.current) {
          testVideoRef.current.srcObject = stream;
          void testVideoRef.current.play().catch(() => {});
        }
      }, 50);

      // Re-enumerate after permission grant so device labels appear
      const refreshed = await navigator.mediaDevices.enumerateDevices();
      onUpdateDebugDevices(
        refreshed.map(
          (d, i) =>
            `${d.kind}: ${d.label || `Device #${i + 1}`} (${d.deviceId ? d.deviceId.slice(0, 6) : 'hidden'})`
        ),
        null
      );
    } catch (err) {
      const name = err instanceof Error ? err.name : 'UnknownError';
      const msg = err instanceof Error ? err.message : String(err);
      const fullErr = `${name}: ${msg}`;
      console.error('[Test Camera Error]', err);
      setCameraTestError(fullErr);
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      onUpdateDebugDevices(
        devices.map(
          (d, i) =>
            `${d.kind}: ${d.label || `Device #${i + 1}`} (${d.deviceId ? d.deviceId.slice(0, 6) : 'hidden'})`
        ),
        fullErr
      );
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-3 max-w-[calc(100vw-2rem)]">
      {/* On-screen incoming Family SMS / Chat arrival preview */}
      {latestSmsToast && (
        <div
          role="status"
          className={`w-80 sm:w-96 rounded-2xl border p-4 shadow-lg ${
            latestSmsToast.severity === 'red'
              ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#7F1D1D]'
              : latestSmsToast.severity === 'yellow'
              ? 'border-[#D97706] bg-[#FFFBEB] text-[#78350F]'
              : 'border-[#0F6E6E] bg-white text-[#102A2E]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              <MessageSquare className="h-4 w-4 shrink-0" />
              <span>
                Family Alert → {latestSmsToast.recipientName} ({latestSmsToast.recipientRole})
              </span>
            </div>
            <button
              type="button"
              onClick={onDismissSmsToast}
              aria-label="Close message preview"
              className="rounded p-0.5 hover:bg-black/5 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed">{latestSmsToast.message}</p>
          <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold">
            <span className="font-mono-tabular opacity-80">{latestSmsToast.recipientPhone}</span>
            <button
              type="button"
              onClick={onGoToFamilyPortal}
              className="underline underline-offset-2 hover:opacity-80 cursor-pointer"
            >
              Open Family Portal
            </button>
          </div>
        </div>
      )}

      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#0D262B] bg-[#0D262B] px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-[#173D44] transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Demo Controls</span>
          {escalationActive && escalationCountdown !== null && (
            <span className="font-mono-tabular text-xs text-[#FCD34D]">({escalationCountdown}s)</span>
          )}
        </button>
      ) : (
        <div className="max-h-[82vh] w-80 sm:w-96 overflow-y-auto rounded-2xl border border-[#C9DAD7] bg-white p-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-[#E4EEEC] pb-2.5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#0F6E6E]" />
              <h3 className="text-sm font-bold text-[#0D262B]">Demo Controls</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                stopTestCamera();
                setExpanded(false);
              }}
              aria-label="Collapse Demo Controls"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#496A70] hover:bg-[#EFF6F5] cursor-pointer"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#E4EEEC] bg-[#F8FBFA] px-3 py-2 text-xs">
            <span className="font-semibold text-[#1B3A40]">
              Fast demo timers ({demoMode ? '10s' : '2m'})
            </span>
            <button
              type="button"
              onClick={onToggleDemoMode}
              className={`rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                demoMode ? 'bg-[#0F6E6E] text-white' : 'bg-[#DCE6E3] text-[#102A2E]'
              }`}
            >
              {demoMode ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={onTriggerCheckIn}
              className="flex min-h-[38px] items-center gap-2.5 rounded-xl border border-[#CFE2DF] bg-[#EFF6F5] px-3 py-1.5 text-left text-xs font-semibold text-[#0D262B] hover:bg-[#DFEEEC] cursor-pointer"
            >
              <Play className="h-4 w-4 text-[#0F6E6E] shrink-0" />
              <span>Trigger Daily Check-in now</span>
            </button>

            <button
              type="button"
              onClick={onSimulateNoReply}
              className="flex min-h-[38px] items-center justify-between gap-2 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3 py-1.5 text-left text-xs font-semibold text-[#78350F] hover:bg-[#FEF3C7] cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-[#B45309] shrink-0" />
                <span>Simulate no reply</span>
              </span>
              {escalationActive && escalationCountdown !== null && (
                <span className="font-mono-tabular font-bold">{escalationCountdown}s</span>
              )}
            </button>

            <button
              type="button"
              onClick={onSimulateScam}
              className="flex min-h-[38px] items-center gap-2.5 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3 py-1.5 text-left text-xs font-semibold text-[#78350F] hover:bg-[#FEF3C7] cursor-pointer"
            >
              <ShieldAlert className="h-4 w-4 text-[#B45309] shrink-0" />
              <span>Simulate scam call mention</span>
            </button>

            <button
              type="button"
              onClick={onSimulateDistress}
              className="flex min-h-[38px] items-center gap-2.5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-1.5 text-left text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
            >
              <PhoneCall className="h-4 w-4 text-[#B91C1C] shrink-0" />
              <span>Simulate fall or distress</span>
            </button>

            <button
              type="button"
              onClick={onSimulateMedicineVerified}
              className="flex min-h-[38px] items-center gap-2.5 rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-3 py-1.5 text-left text-xs font-semibold text-[#166534] hover:bg-[#DCFCE7] cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 text-[#15803D] shrink-0" />
              <span>Simulate medicine verified</span>
            </button>

            <button
              type="button"
              onClick={onSimulateMedicineMissed}
              className="flex min-h-[38px] items-center gap-2.5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-1.5 text-left text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
            >
              <XCircle className="h-4 w-4 text-[#B91C1C] shrink-0" />
              <span>Simulate medicine missed</span>
            </button>

            <button
              type="button"
              onClick={() => void handleTestCamera()}
              className="flex min-h-[38px] items-center gap-2.5 rounded-xl border border-[#CFE2DF] bg-[#F8FBFA] px-3 py-1.5 text-left text-xs font-semibold text-[#0D262B] hover:bg-[#EFF6F5] cursor-pointer"
            >
              <Camera className="h-4 w-4 text-[#0F6E6E] shrink-0" />
              <span>Test camera</span>
            </button>

            <button
              type="button"
              onClick={onLoadSampleData}
              className="flex min-h-[38px] items-center gap-2.5 rounded-xl border border-[#D4E2DF] bg-white px-3 py-1.5 text-left text-xs font-semibold text-[#102A2E] hover:bg-[#F5F8F7] cursor-pointer"
            >
              <Database className="h-4 w-4 text-[#0F6E6E] shrink-0" />
              <span>Load 7 days of sample data</span>
            </button>

            <button
              type="button"
              onClick={onResetDemo}
              className="flex min-h-[38px] items-center gap-2.5 rounded-xl border border-[#E4EEEC] bg-[#F8FBFA] px-3 py-1.5 text-left text-xs font-semibold text-[#496A70] hover:bg-[#EFF6F5] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>Reset</span>
            </button>
          </div>

          {/* Live Camera Test Preview */}
          {cameraTestOpen && (
            <div className="mt-3 rounded-xl border border-[#CFE2DF] bg-[#F8FBFA] p-2.5">
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#0D262B]">
                <span>Camera Test Preview</span>
                <button
                  type="button"
                  onClick={stopTestCamera}
                  className="text-[#B91C1C] underline cursor-pointer"
                >
                  Stop
                </button>
              </div>
              {cameraTestError ? (
                <p className="text-xs text-[#B91C1C]">{cameraTestError}</p>
              ) : (
                <video
                  ref={testVideoRef}
                  muted
                  playsInline
                  className="h-32 w-full rounded-lg bg-[#0D262B] object-cover"
                />
              )}
            </div>
          )}

          {/* Debug Panel */}
          <div className="mt-3 border-t border-[#E4EEEC] pt-2.5">
            <button
              type="button"
              onClick={() => setDebugOpen((o) => !o)}
              className="flex w-full items-center justify-between text-xs font-bold text-[#1B3A40] cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Bug className="h-3.5 w-3.5 text-[#0F6E6E]" />
                <span>Debug Panel</span>
              </span>
              <span>{debugOpen ? 'Hide' : 'Show'}</span>
            </button>

            {debugOpen && (
              <div className="mt-2 space-y-2 rounded-xl border border-[#E4EEEC] bg-[#F8FBFA] p-2.5 text-[11px]">
                <div className="flex items-center justify-between rounded-lg border border-[#D4E2DF] bg-white px-2.5 py-1.5">
                  <span className="font-bold text-[#0D262B]">API calls today:</span>
                  <span className="font-mono-tabular text-xs font-bold text-[#0F6E6E]">
                    {debugInfo.apiCallsToday}
                  </span>
                </div>
                {offlineFallbackMode && (
                  <div className="flex items-center justify-between rounded-lg border border-[#FCD34D] bg-[#FFFBEB] px-2.5 py-1.5 text-[#78350F]">
                    <span className="font-bold">AI limit reached, using basic mode</span>
                    {onExitOfflineMode && (
                      <button
                        type="button"
                        onClick={onExitOfflineMode}
                        className="font-semibold underline cursor-pointer"
                      >
                        Try AI
                      </button>
                    )}
                  </div>
                )}
                <div>
                  <span className="font-bold text-[#0D262B]">Answered topics:</span>{' '}
                  <span className="font-mono-tabular text-[#15803D]">
                    {debugInfo.answeredTopics.join(', ') || 'none'}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-[#0D262B]">Unanswered topics:</span>{' '}
                  <span className="font-mono-tabular text-[#B45309]">
                    {debugInfo.unansweredTopics.join(', ') || 'none'}
                  </span>
                </div>
                {debugInfo.lastError && (
                  <div className="rounded bg-[#FEF2F2] p-1.5 text-[#991B1B]">
                    <strong>Error:</strong> {debugInfo.lastError}
                  </div>
                )}
                {debugInfo.detectedDevices.length > 0 && (
                  <div>
                    <span className="font-bold text-[#0D262B]">Detected devices:</span>
                    <ul className="mt-0.5 list-disc pl-4 font-mono-tabular text-[#3F6268]">
                      {debugInfo.detectedDevices.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <span className="font-bold text-[#0D262B]">Last prompt sent:</span>
                  <pre className="mt-0.5 max-h-24 overflow-auto whitespace-pre-wrap rounded bg-white p-1.5 font-mono text-[10px] text-[#3F6268] border border-[#E4EEEC]">
                    {debugInfo.lastPrompt || 'No Gemini request yet'}
                  </pre>
                </div>
                <div>
                  <span className="font-bold text-[#0D262B]">Last raw response:</span>
                  <pre className="mt-0.5 max-h-24 overflow-auto whitespace-pre-wrap rounded bg-white p-1.5 font-mono text-[10px] text-[#3F6268] border border-[#E4EEEC]">
                    {debugInfo.lastRawResponse || 'No response yet'}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
