import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  ShieldAlert,
  PhoneCall,
  HeartHandshake,
  CheckCircle2,
  Camera,
  Pill,
  AlertTriangle,
  LifeBuoy,
  RotateCcw,
} from 'lucide-react';
import type {
  ChatMessage,
  CheckInChecklistItem,
  DailyLogEntry,
  ElderProfile,
  MedicineItem,
  MedicineStatusEntry,
  SupportedLanguage,
} from '../types';
import { LANGUAGE_LABELS, SPEECH_LANG_CODES } from '../data/defaults';

interface ElderViewProps {
  profile: ElderProfile;
  language: SupportedLanguage;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  messages: ChatMessage[];
  checklist: CheckInChecklistItem[];
  quickReplies: string[];
  isAgentThinking: boolean;
  isExtracting: boolean;
  voiceReadAloud: boolean;
  cameraVerificationEnabled: boolean;
  onToggleReadAloud: () => void;
  onSendMessage: (text: string) => void;
  onRetryLastMessage: () => void;
  onAnalyzeAndSave: () => void;
  onOpenMedicineCamera: (medicine: MedicineItem) => void;
  onSelfReportMedicine: (medicine: MedicineItem) => void;
  onTriggerHelpEmergency: () => void;
  medicineStatuses: MedicineStatusEntry[];
  todayLog: DailyLogEntry | undefined;
  chatError: string | null;
  apiNotice: string | null;
  onDismissNotice: () => void;
  sendCooldownSeconds?: number;
  offlineFallbackMode?: boolean;
  quotaRetryCountdown?: number | null;
  onExitOfflineMode?: () => void;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const LANGUAGES: SupportedLanguage[] = ['English', 'Tamil', 'Hindi', 'Telugu', 'Malayalam'];

function formatVerificationLabel(entry: MedicineStatusEntry | undefined): {
  label: string;
  tone: 'green' | 'amber' | 'red' | 'neutral';
} {
  if (!entry) return { label: 'Pending', tone: 'neutral' };
  switch (entry.verificationStatus) {
    case 'likely_camera':
      return { label: 'Likely taken (camera)', tone: 'green' };
    case 'unclear_retry':
      return { label: 'Unclear - asked to retry', tone: 'amber' };
    case 'not_seen':
      return { label: 'Not seen', tone: 'red' };
    case 'self_reported':
      return { label: 'Self-reported only', tone: 'green' };
    case 'missed':
      return { label: 'Missed', tone: 'red' };
    default:
      return entry.taken
        ? { label: 'Self-reported only', tone: 'green' }
        : { label: 'Pending', tone: 'neutral' };
  }
}

export const ElderView: React.FC<ElderViewProps> = ({
  profile,
  language,
  onChangeLanguage,
  messages,
  checklist,
  quickReplies,
  isAgentThinking,
  isExtracting,
  voiceReadAloud,
  cameraVerificationEnabled,
  onToggleReadAloud,
  onSendMessage,
  onRetryLastMessage,
  onAnalyzeAndSave,
  onOpenMedicineCamera,
  onSelfReportMedicine,
  onTriggerHelpEmergency,
  medicineStatuses,
  todayLog,
  chatError,
  apiNotice,
  onDismissNotice,
  sendCooldownSeconds = 0,
  offlineFallbackMode = false,
  quotaRetryCountdown = null,
  onExitOfflineMode,
}) => {
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const lastSpokenIdRef = useRef<string | null>(null);

  const locale = LANGUAGE_LABELS[language];

  const hasScamWarning = messages.some((m) => m.scamWarning);
  const hasEmergencyWarning = messages.some((m) => m.emergencyWarning);
  const answeredCount = checklist.filter((c) => c.answered).length;
  const allTopicsCovered = answeredCount === checklist.length;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAgentThinking, chatError]);

  const speakText = (text: string, lang: SupportedLanguage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = SPEECH_LANG_CODES[lang];
      utterance.rate = 0.92;
      utterance.pitch = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const targetPrefix = SPEECH_LANG_CODES[lang].split('-')[0];
      const match =
        voices.find((v) => v.lang === SPEECH_LANG_CODES[lang]) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
      if (match) {
        utterance.voice = match;
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore synthesis errors
    }
  };

  useEffect(() => {
    if (!voiceReadAloud || messages.length === 0) return;
    const latest = messages[messages.length - 1];
    if (latest.sender === 'agent' && latest.id !== lastSpokenIdRef.current) {
      lastSpokenIdRef.current = latest.id;
      speakText(latest.text, latest.language);
    }
  }, [messages, voiceReadAloud]);

  const handleToggleMic = () => {
    setSpeechError(null);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setSpeechError('Voice microphone is not supported in this browser. Please type or tap a quick reply below.');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = SPEECH_LANG_CODES[language];
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed') {
          setSpeechError('Microphone permission was blocked. Please allow mic access or type your reply.');
        } else {
          setSpeechError('Could not catch your voice clearly. Please try again or type below.');
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setSpeechError('Unable to start microphone right now. Please type your reply below.');
      setIsListening(false);
    }
  };

  const isSendBlocked = isAgentThinking || sendCooldownSeconds > 0 || quotaRetryCountdown !== null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSendBlocked) return;
    setInputText('');
    onSendMessage(trimmed);
  };

  const latestAgentMsg = [...messages].reverse().find((m) => m.sender === 'agent');

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 space-y-5">
      {/* Elder Welcome, Emergency Help Button & Language Selector */}
      <section className="rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {!avatarFailed ? (
              <img
                src="/src/assets/images/elder_amma_avatar_1795697525436.jpg"
                alt={`${profile.name} portrait`}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-20 w-20 shrink-0 rounded-2xl object-cover border border-[#D4E2DF]"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-[#E4F1EE] text-[#0F6E6E]">
                <HeartHandshake className="h-9 w-9" />
              </div>
            )}
            <div>
              <p className="text-base font-medium text-[#3F6268]">Daily Companion Check-in</p>
              <h1 className="text-2xl font-bold tracking-tight text-[#0D262B] sm:text-3xl">
                Hello, {profile.name}
              </h1>
              <p className="mt-1 text-base text-[#496A70]">
                Check-in topics covered:{' '}
                <span className="font-mono-tabular font-bold">
                  {answeredCount} / {checklist.length}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onTriggerHelpEmergency}
              className="inline-flex min-h-[54px] items-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-3 text-lg font-bold text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LifeBuoy className="h-6 w-6" />
              <span>{locale.helpLabel}</span>
            </button>

            <button
              type="button"
              onClick={onToggleReadAloud}
              className={`inline-flex min-h-[54px] items-center gap-2 rounded-xl border px-4 py-2.5 text-base font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                voiceReadAloud
                  ? 'border-[#0F6E6E] bg-[#0F6E6E] text-white hover:bg-[#0B5757]'
                  : 'border-[#C9DAD7] bg-[#F5F8F7] text-[#102A2E] hover:bg-[#E8F0EE]'
              }`}
              aria-pressed={voiceReadAloud}
            >
              {voiceReadAloud ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
              <span>{voiceReadAloud ? 'Voice On' : 'Voice Muted'}</span>
            </button>

            {latestAgentMsg && (
              <button
                type="button"
                onClick={() => speakText(latestAgentMsg.text, latestAgentMsg.language)}
                className="inline-flex min-h-[54px] items-center gap-2 rounded-xl border border-[#C9DAD7] bg-white px-4 py-2.5 text-base font-semibold text-[#0F6E6E] hover:bg-[#EFF6F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Volume2 className="h-5 w-5" />
                <span>{locale.speakLabel}</span>
              </button>
            )}
          </div>
        </div>

        {/* Language Selector */}
        <div className="mt-6 border-t border-[#E4EEEC] pt-5">
          <p className="mb-3 text-base font-semibold text-[#1B3A40]">
            Choose your preferred language:
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5" role="group" aria-label="Language selector">
            {LANGUAGES.map((lang) => {
              const active = language === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onChangeLanguage(lang)}
                  className={`min-h-[54px] rounded-xl border px-3 py-2.5 text-center transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-[#0F6E6E] bg-[#0F6E6E] text-white font-bold'
                      : 'border-[#C9DAD7] bg-[#F8FBFA] text-[#102A2E] font-medium hover:bg-[#E9F2F0]'
                  }`}
                >
                  <span className="block text-base leading-tight">{LANGUAGE_LABELS[lang].native}</span>
                  {lang !== 'English' && (
                    <span className={`block text-xs mt-0.5 ${active ? 'text-[#D3EFEF]' : 'text-[#557479]'}`}>
                      {lang}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Emergency Distress Banner */}
      {hasEmergencyWarning && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-[#B91C1C] bg-[#FEF2F2] p-5 sm:p-6 text-[#7F1D1D]"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <PhoneCall className="h-8 w-8 shrink-0 text-[#B91C1C] mt-0.5" />
              <div>
                <h2 className="text-xl font-bold text-[#991B1B]">
                  Urgent Help Sent — Recommend Calling 112
                </h2>
                <p className="mt-1.5 text-lg leading-relaxed text-[#7F1D1D]">
                  Please stay still and safe. We have alerted{' '}
                  <strong>{profile.primaryChild.name || profile.backupContact.name}</strong> and{' '}
                  <strong>{profile.backupContact.name}</strong> right now.
                </p>
              </div>
            </div>
            <a
              href="tel:112"
              className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-6 py-3 text-lg font-bold text-white hover:bg-[#991B1B] shrink-0"
            >
              <PhoneCall className="h-5 w-5" />
              <span>Call 112</span>
            </a>
          </div>
        </div>
      )}

      {/* Scam Shield Warning Banner */}
      {hasScamWarning && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-[#B45309] bg-[#FFFBEB] p-5 sm:p-6 text-[#78350F]"
        >
          <div className="flex items-start gap-4">
            <ShieldAlert className="h-8 w-8 shrink-0 text-[#B45309] mt-0.5" />
            <div>
              <h2 className="text-xl font-bold text-[#92400E]">
                Scam Shield Warning — Do Not Share Any Details
              </h2>
              <p className="mt-1.5 text-lg leading-relaxed text-[#78350F]">
                Please do not share your OTP, bank details, or send money to anyone. Hang up the phone right away. Your family has been notified.
              </p>
            </div>
          </div>
        </div>
      )}

      {apiNotice && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#D97706] bg-[#FFFBEB] px-5 py-4 text-base text-[#78350F]">
          <span>{apiNotice}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            className="min-h-[40px] rounded-lg border border-[#D97706] px-3 py-1 text-sm font-semibold hover:bg-[#FEF3C7] cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Today's Medicines with Camera Verification */}
      <section className="rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4EEEC] pb-4">
          <div className="flex items-center gap-2.5">
            <Pill className="h-6 w-6 text-[#0F6E6E]" />
            <div>
              <h2 className="text-xl font-bold text-[#0D262B]">Today&apos;s Medicines</h2>
              <p className="text-sm text-[#496A70]">
                Best-effort camera check only, not medical proof. Frames are deleted immediately.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {profile.medicines.map((med) => {
            const statusEntry = medicineStatuses.find((m) => m.medicineId === med.id);
            const badge = formatVerificationLabel(statusEntry);
            return (
              <div
                key={med.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#D4E2DF] bg-[#F8FBFA] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-lg font-bold text-[#0D262B]">{med.name}</span>
                    <span className="font-mono-tabular text-sm font-semibold text-[#3F6268]">
                      {med.time}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm text-[#496A70]">{med.dosage}</p>
                  <p
                    className={`mt-2 inline-flex items-center gap-1.5 text-sm font-bold ${
                      badge.tone === 'green'
                        ? 'text-[#15803D]'
                        : badge.tone === 'amber'
                        ? 'text-[#B45309]'
                        : badge.tone === 'red'
                        ? 'text-[#B91C1C]'
                        : 'text-[#496A70]'
                    }`}
                  >
                    {badge.tone === 'green' ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : badge.tone === 'amber' || badge.tone === 'red' ? (
                      <AlertTriangle className="h-4 w-4" />
                    ) : null}
                    <span>{badge.label}</span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {cameraVerificationEnabled && (
                    <button
                      type="button"
                      onClick={() => onOpenMedicineCamera(med)}
                      className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F6E6E] px-4 py-2 text-base font-bold text-white hover:bg-[#0B5757] cursor-pointer"
                    >
                      <Camera className="h-5 w-5" />
                      <span>Show me your medicine</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelfReportMedicine(med)}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#C9DAD7] bg-white px-3.5 py-2 text-sm font-semibold text-[#102A2E] hover:bg-[#EFF6F5] cursor-pointer"
                  >
                    Mark taken
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Chat Conversation Window */}
      <section className="rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4EEEC] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-[#0D262B]">Today&apos;s Conversation</h2>
              {offlineFallbackMode && (
                <span className="inline-flex items-center gap-2 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#78350F]">
                  <span>AI limit reached, using basic mode</span>
                  {onExitOfflineMode && (
                    <button
                      type="button"
                      onClick={onExitOfflineMode}
                      className="underline hover:opacity-80 cursor-pointer"
                    >
                      Try AI
                    </button>
                  )}
                </span>
              )}
            </div>
            <p className="text-base text-[#496A70]">
              {allTopicsCovered
                ? 'All 6 daily check-in topics covered — thank you!'
                : 'Speak or tap a quick reply below'}
            </p>
          </div>
          {todayLog && (
            <div className="flex items-center gap-2 text-base font-semibold text-[#15803D]">
              <CheckCircle2 className="h-5 w-5" />
              <span>
                {todayLog.analysisMode === 'basic'
                  ? 'Check-in saved (basic, not AI-analysed)'
                  : 'Check-in saved'}
              </span>
            </div>
          )}
        </div>

        {/* Checklist indicator strip */}
        <div className="mb-4 flex flex-wrap gap-2 text-xs font-semibold">
          {checklist.map((item) => (
            <span
              key={item.id}
              className={item.answered ? 'text-[#15803D]' : 'text-[#6B888D]'}
            >
              {item.answered ? '✓' : '○'} {item.label}
            </span>
          ))}
        </div>

        <div className="max-h-[420px] space-y-4 overflow-y-auto pr-1" aria-live="polite">
          {messages.map((msg) => {
            const isAgent = msg.sender === 'agent';
            return (
              <div
                key={msg.id}
                className={`flex ${isAgent ? 'justify-start' : 'justify-end'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-5 py-4 sm:max-w-[78%] ${
                    msg.emergencyWarning
                      ? 'border-2 border-[#B91C1C] bg-[#FEF2F2] text-[#7F1D1D]'
                      : msg.scamWarning
                      ? 'border-2 border-[#B45309] bg-[#FFFBEB] text-[#78350F]'
                      : isAgent
                      ? 'border border-[#CFE2DF] bg-[#EFF6F5] text-[#0D262B]'
                      : 'bg-[#0F6E6E] text-white'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-4">
                    <span
                      className={`text-sm font-bold ${
                        msg.emergencyWarning
                          ? 'text-[#991B1B]'
                          : msg.scamWarning
                          ? 'text-[#92400E]'
                          : isAgent
                          ? 'text-[#0F6E6E]'
                          : 'text-[#D3EFEF]'
                      }`}
                    >
                      {isAgent ? 'ElderCare Companion' : profile.name}
                    </span>
                    <span
                      className={`font-mono-tabular text-xs ${
                        isAgent ? 'text-[#557479]' : 'text-[#CBEAE7]'
                      }`}
                    >
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xl leading-relaxed sm:text-[22px]">{msg.text}</p>
                  {isAgent && (
                    <button
                      type="button"
                      onClick={() => speakText(msg.text, msg.language)}
                      className="mt-2.5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F6E6E] underline underline-offset-2 hover:text-[#084C4C] cursor-pointer"
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>{locale.speakLabel}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {isAgentThinking && (
            <div className="flex justify-start">
              <div className="rounded-2xl border border-[#CFE2DF] bg-[#EFF6F5] px-5 py-4 text-lg font-medium text-[#3F6268]">
                Listening and thinking carefully...
              </div>
            </div>
          )}

          {chatError && (
            <div
              role="alert"
              className="rounded-2xl border-2 border-[#B91C1C] bg-[#FEF2F2] p-4 text-[#7F1D1D]"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-lg font-bold text-[#991B1B]">
                    I could not reach the assistant, please try again
                  </p>
                  <p className="mt-1 text-sm text-[#7F1D1D]">{chatError}</p>
                </div>
                <button
                  type="button"
                  disabled={isAgentThinking}
                  onClick={onRetryLastMessage}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2.5 text-base font-bold text-white hover:bg-[#991B1B] disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          )}

          {quotaRetryCountdown !== null && (
            <div
              role="status"
              className="rounded-2xl border border-[#F59E0B] bg-[#FFFBEB] p-4 text-[#78350F]"
            >
              <p className="text-base font-bold">
                AI quota reached temporarily — retrying once in {quotaRetryCountdown}s...
              </p>
              <p className="mt-0.5 text-sm">
                If still unavailable after one retry, check-in will continue automatically in basic mode.
              </p>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Context-Matched Non-Repeating Quick Replies */}
        {quickReplies.length > 0 && !allTopicsCovered && (
          <div className="mt-6 border-t border-[#E4EEEC] pt-5">
            <p className="mb-3 text-base font-semibold text-[#1B3A40]">Quick replies:</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {quickReplies.map((reply) => (
                <button
                  key={reply}
                  type="button"
                  disabled={isSendBlocked}
                  onClick={() => onSendMessage(reply)}
                  className="min-h-[54px] rounded-xl border border-[#BBD2CE] bg-[#F5F9F8] px-4 py-3 text-left text-lg font-medium text-[#0D262B] hover:border-[#0F6E6E] hover:bg-[#E7F3F1] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {reply}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Voice & Text Input Area */}
        <form onSubmit={handleSubmit} className="mt-6 border-t border-[#E4EEEC] pt-5">
          {speechError && (
            <p className="mb-3 rounded-xl border border-[#F59E0B] bg-[#FFFBEB] px-4 py-2.5 text-base text-[#78350F]">
              {speechError}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
            <button
              type="button"
              onClick={handleToggleMic}
              className={`inline-flex min-h-[60px] items-center justify-center gap-3 rounded-2xl border-2 px-6 py-3 text-lg font-bold transition-colors shrink-0 cursor-pointer ${
                isListening
                  ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                  : 'border-[#0F6E6E] bg-[#EFF6F5] text-[#0F6E6E] hover:bg-[#DFEEEC]'
              }`}
            >
              {isListening ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
              <span>{isListening ? locale.listeningText : locale.micPrompt}</span>
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={locale.placeholder}
              aria-label="Reply message"
              className="min-h-[60px] flex-1 rounded-2xl border-2 border-[#BFD4D0] bg-white px-5 py-3 text-xl text-[#0D262B] placeholder:text-[#6B888D] focus:border-[#0F6E6E] focus:outline-none"
            />

            <button
              type="submit"
              disabled={!inputText.trim() || isSendBlocked}
              className="inline-flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-[#0F6E6E] px-7 py-3 text-xl font-bold text-white hover:bg-[#0B5757] disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
            >
              <Send className="h-6 w-6" />
              <span>
                {isAgentThinking
                  ? 'Sending...'
                  : sendCooldownSeconds > 0
                  ? `Wait ${sendCooldownSeconds}s`
                  : 'Send'}
              </span>
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[#557479]">
              Every answer is saved automatically for your family.
            </p>
            <button
              type="button"
              disabled={isExtracting || messages.filter((m) => m.sender === 'elder').length === 0}
              onClick={onAnalyzeAndSave}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#0F6E6E] bg-white px-4 py-2 text-base font-semibold text-[#0F6E6E] hover:bg-[#EFF6F5] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="h-5 w-5" />
              <span>{isExtracting ? 'Saving wellness summary...' : 'Save Today’s Update'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
