import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, CheckCircle2 } from 'lucide-react';
import {
  DEFAULT_CHECKLIST,
  DEFAULT_CONSENT,
  DEFAULT_ELDER_PROFILE,
  DEFAULT_EMAILJS_CONFIG,
  INITIAL_ESCALATION_STATE,
  LANGUAGE_LABELS,
  SCRIPTED_EMERGENCY_REPLIES,
  SCRIPTED_NO_REPLY_PROMPTS,
  SCRIPTED_SCAM_REPLIES,
  SCRIPTED_TOPIC_QUESTIONS,
  TOPIC_QUICK_REPLIES,
  buildSampleSevenDayData,
  buildSampleWeeklyReport,
  getLocalDateString,
} from './data/defaults';
import {
  NON_DIAGNOSIS_DISCLAIMER,
  buildBasicExtractionFromTranscript,
  buildBasicWeeklyReport,
  computeWeeklyReportSignature,
  detectEmergencyDistress,
  detectPatterns,
  detectScamMention,
  getBackupRecipient,
  getEmergencyContacts,
  getNextUnansweredTopic,
  getResponsiblePrimaryRecipient,
  inferTopicFromText,
} from './utils/agentEngine';
import { sendFamilyEmails } from './utils/emailService';
import type {
  AlertEvent,
  AuthSession,
  ChatMessage,
  CheckInChecklistItem,
  CheckInTopicId,
  ConsentSettings,
  DailyLogEntry,
  DebugLogInfo,
  ElderProfile,
  EmailJsConfig,
  EscalationState,
  EscalationStep,
  FamilySmsMessage,
  MedicineItem,
  MedicineStatusEntry,
  MedicineVerificationStatus,
  SupportedLanguage,
  WeeklyReportData,
} from './types';
import { LandingPage } from './components/LandingPage';
import { FamilyLoginGate } from './components/FamilyLoginGate';
import { ElderView } from './components/ElderView';
import { FamilyDashboard } from './components/FamilyDashboard';
import { SettingsConsent } from './components/SettingsConsent';
import { DemoControls } from './components/DemoControls';
import { HowItWorksModal } from './components/HowItWorksModal';
import { MedicineCameraModal } from './components/MedicineCameraModal';

type RoutePath = '/' | '/elder' | '/family';
type FamilySubTab = 'dashboard' | 'settings';

const STORAGE_KEYS = {
  profile: 'eldercare_profile_v2',
  consent: 'eldercare_consent_v2',
  emailConfig: 'eldercare_email_config_v2',
  logs: 'eldercare_logs_v2',
  messages: 'eldercare_messages_v2',
  checklist: 'eldercare_checklist_v2',
  checkInStarted: 'eldercare_checkin_started_v2',
  usedQuickReplies: 'eldercare_used_qr_v2',
  suggestedQuickReplies: 'eldercare_suggested_qr_v2',
  currentTopic: 'eldercare_topic_v2',
  medicineStatuses: 'eldercare_med_statuses_v2',
  alerts: 'eldercare_alerts_v2',
  sms: 'eldercare_sms_v2',
  escalation: 'eldercare_escalation_v2',
  auth: 'eldercare_auth_v2',
  demoMode: 'eldercare_demo_mode_v2',
  weeklyReport: 'eldercare_weekly_report_v2',
  apiCallsToday: 'eldercare_api_calls_today_v2',
  offlineMode: 'eldercare_offline_mode_v2',
};

interface DailyApiCountStore {
  date: string;
  count: number;
}

function readApiCallsToday(): number {
  try {
    const today = getLocalDateString(0);
    const raw = localStorage.getItem(STORAGE_KEYS.apiCallsToday);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as DailyApiCountStore;
    if (parsed.date === today && typeof parsed.count === 'number') {
      return parsed.count;
    }
    return 0;
  } catch {
    return 0;
  }
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeRoute(pathname: string): RoutePath {
  if (pathname.startsWith('/elder')) return '/elder';
  if (pathname.startsWith('/family')) return '/family';
  return '/';
}

function createGreetingMessage(profile: ElderProfile, lang: SupportedLanguage): ChatMessage {
  return {
    id: `msg-${Date.now()}-greet`,
    sender: 'agent',
    text: LANGUAGE_LABELS[lang].greetingTemplate(profile.name),
    timestamp: new Date().toISOString(),
    language: lang,
    topic: 'meals',
  };
}

function createDefaultMedicineStatuses(profile: ElderProfile): MedicineStatusEntry[] {
  return profile.medicines.map((m) => ({
    medicineId: m.id,
    medicineName: m.name,
    scheduledTime: m.time,
    taken: false,
    verificationStatus: 'pending',
    retryUsed: false,
  }));
}

export default function App() {
  const [route, setRoute] = useState<RoutePath>(() => normalizeRoute(window.location.pathname));
  const [familySubTab, setFamilySubTab] = useState<FamilySubTab>('dashboard');
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  const [authSession, setAuthSession] = useState<AuthSession | null>(() =>
    readJsonStorage<AuthSession | null>(STORAGE_KEYS.auth, null)
  );
  const [demoMode, setDemoMode] = useState<boolean>(() =>
    readJsonStorage<boolean>(STORAGE_KEYS.demoMode, true)
  );

  const [profile, setProfile] = useState<ElderProfile>(() =>
    readJsonStorage(STORAGE_KEYS.profile, DEFAULT_ELDER_PROFILE)
  );
  const [consent, setConsent] = useState<ConsentSettings>(() =>
    readJsonStorage(STORAGE_KEYS.consent, DEFAULT_CONSENT)
  );
  const [emailConfig, setEmailConfig] = useState<EmailJsConfig>(() =>
    readJsonStorage(STORAGE_KEYS.emailConfig, DEFAULT_EMAILJS_CONFIG)
  );
  const [logs, setLogs] = useState<DailyLogEntry[]>(() =>
    readJsonStorage(STORAGE_KEYS.logs, [])
  );
  const [checklist, setChecklist] = useState<CheckInChecklistItem[]>(() =>
    readJsonStorage(STORAGE_KEYS.checklist, DEFAULT_CHECKLIST)
  );
  const [currentTopic, setCurrentTopic] = useState<CheckInTopicId | 'complete'>(() =>
    readJsonStorage(STORAGE_KEYS.currentTopic, 'meals')
  );
  const [usedQuickReplies, setUsedQuickReplies] = useState<string[]>(() =>
    readJsonStorage(STORAGE_KEYS.usedQuickReplies, [])
  );
  const [suggestedQuickReplies, setSuggestedQuickReplies] = useState<string[]>(() =>
    readJsonStorage(
      STORAGE_KEYS.suggestedQuickReplies,
      TOPIC_QUICK_REPLIES[DEFAULT_ELDER_PROFILE.preferredLanguage].meals
    )
  );
  const [checkInStarted, setCheckInStarted] = useState<boolean>(() => {
    const storedFlag = readJsonStorage<boolean | null>(STORAGE_KEYS.checkInStarted, null);
    if (storedFlag !== null) return storedFlag;
    const storedMsgs = readJsonStorage<ChatMessage[]>(STORAGE_KEYS.messages, []);
    return storedMsgs.length > 0;
  });
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const stored = readJsonStorage<ChatMessage[]>(STORAGE_KEYS.messages, []);
    if (stored.length > 0) return stored;
    const p = readJsonStorage(STORAGE_KEYS.profile, DEFAULT_ELDER_PROFILE);
    return [createGreetingMessage(p, p.preferredLanguage)];
  });
  const [todayMedicineStatuses, setTodayMedicineStatuses] = useState<MedicineStatusEntry[]>(() => {
    const stored = readJsonStorage<MedicineStatusEntry[]>(STORAGE_KEYS.medicineStatuses, []);
    if (stored.length > 0) return stored;
    const p = readJsonStorage(STORAGE_KEYS.profile, DEFAULT_ELDER_PROFILE);
    return createDefaultMedicineStatuses(p);
  });

  const [alerts, setAlerts] = useState<AlertEvent[]>(() =>
    readJsonStorage(STORAGE_KEYS.alerts, [])
  );
  const [smsMessages, setSmsMessages] = useState<FamilySmsMessage[]>(() =>
    readJsonStorage(STORAGE_KEYS.sms, [])
  );
  const [escalationState, setEscalationState] = useState<EscalationState>(() =>
    readJsonStorage(STORAGE_KEYS.escalation, INITIAL_ESCALATION_STATE)
  );
  const [weeklyReport, setWeeklyReport] = useState<WeeklyReportData | null>(() =>
    readJsonStorage(STORAGE_KEYS.weeklyReport, null)
  );

  const [lastSavedAt, setLastSavedAt] = useState<string>(() => new Date().toLocaleTimeString());
  const [isAgentThinking, setIsAgentThinking] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastPendingElderMessage, setLastPendingElderMessage] = useState<string | null>(null);
  const [apiNotice, setApiNotice] = useState<string | null>(null);
  const [escalationCountdown, setEscalationCountdown] = useState<number | null>(null);
  const [latestSmsToast, setLatestSmsToast] = useState<FamilySmsMessage | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportNotice, setReportNotice] = useState<string | null>(null);
  const [cameraMedicine, setCameraMedicine] = useState<MedicineItem | null>(null);

  const [sendCooldownSeconds, setSendCooldownSeconds] = useState(0);
  const [offlineFallbackMode, setOfflineFallbackMode] = useState<boolean>(() =>
    readJsonStorage<boolean>(STORAGE_KEYS.offlineMode, false)
  );
  const [quotaRetryCountdown, setQuotaRetryCountdown] = useState<number | null>(null);
  const [apiCallsToday, setApiCallsToday] = useState<number>(() => readApiCallsToday());

  const sessionExtractedRef = useRef(false);
  const cooldownTimerRef = useRef<number | null>(null);

  const [debugInfo, setDebugInfo] = useState<DebugLogInfo>(() => ({
    lastPrompt: '',
    lastRawResponse: '',
    answeredTopics: [],
    unansweredTopics: DEFAULT_CHECKLIST.map((c) => c.id),
    lastError: null,
    detectedDevices: [],
    updatedAt: null,
    apiCallsToday: readApiCallsToday(),
  }));

  const incrementApiCallsToday = useCallback(() => {
    const today = getLocalDateString(0);
    setApiCallsToday((prev) => {
      const currentStored = readApiCallsToday();
      const next = Math.max(prev, currentStored) + 1;
      try {
        localStorage.setItem(
          STORAGE_KEYS.apiCallsToday,
          JSON.stringify({ date: today, count: next })
        );
      } catch {
        // Ignore storage error
      }
      setDebugInfo((d) => ({ ...d, apiCallsToday: next }));
      return next;
    });
  }, []);

  const triggerSendCooldown = useCallback(() => {
    if (cooldownTimerRef.current) {
      window.clearInterval(cooldownTimerRef.current);
      cooldownTimerRef.current = null;
    }
    setSendCooldownSeconds(2);
    let remaining = 2;
    cooldownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (cooldownTimerRef.current) {
          window.clearInterval(cooldownTimerRef.current);
          cooldownTimerRef.current = null;
        }
        setSendCooldownSeconds(0);
      } else {
        setSendCooldownSeconds(remaining);
      }
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) {
        window.clearInterval(cooldownTimerRef.current);
      }
    };
  }, []);

  const waitTwentySecondsWithCountdown = useCallback((): Promise<void> => {
    return new Promise((resolve) => {
      let remaining = 20;
      setQuotaRetryCountdown(remaining);
      const id = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          window.clearInterval(id);
          setQuotaRetryCountdown(null);
          resolve();
        } else {
          setQuotaRetryCountdown(remaining);
        }
      }, 1000);
    });
  }, []);

  // Ensure checkInStarted is marked true once initial greeting is present
  useEffect(() => {
    if (!checkInStarted && messages.length > 0) {
      setCheckInStarted(true);
    }
  }, [checkInStarted, messages.length]);

  // Keep debugInfo topic lists synced with checklist
  useEffect(() => {
    setDebugInfo((prev) => ({
      ...prev,
      answeredTopics: checklist.filter((c) => c.answered).map((c) => c.id),
      unansweredTopics: checklist.filter((c) => !c.answered).map((c) => c.id),
      apiCallsToday,
    }));
  }, [checklist, apiCallsToday]);

  const navigateTo = useCallback((target: RoutePath) => {
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
    setRoute(target);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Autosave everything to localStorage on every state update
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
      localStorage.setItem(STORAGE_KEYS.consent, JSON.stringify(consent));
      localStorage.setItem(STORAGE_KEYS.emailConfig, JSON.stringify(emailConfig));
      localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(logs));
      localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages));
      localStorage.setItem(STORAGE_KEYS.checklist, JSON.stringify(checklist));
      localStorage.setItem(STORAGE_KEYS.checkInStarted, JSON.stringify(checkInStarted));
      localStorage.setItem(STORAGE_KEYS.usedQuickReplies, JSON.stringify(usedQuickReplies));
      localStorage.setItem(STORAGE_KEYS.suggestedQuickReplies, JSON.stringify(suggestedQuickReplies));
      localStorage.setItem(STORAGE_KEYS.currentTopic, JSON.stringify(currentTopic));
      localStorage.setItem(STORAGE_KEYS.medicineStatuses, JSON.stringify(todayMedicineStatuses));
      localStorage.setItem(STORAGE_KEYS.alerts, JSON.stringify(alerts));
      localStorage.setItem(STORAGE_KEYS.sms, JSON.stringify(smsMessages));
      localStorage.setItem(STORAGE_KEYS.escalation, JSON.stringify(escalationState));
      localStorage.setItem(STORAGE_KEYS.auth, JSON.stringify(authSession));
      localStorage.setItem(STORAGE_KEYS.demoMode, JSON.stringify(demoMode));
      localStorage.setItem(STORAGE_KEYS.weeklyReport, JSON.stringify(weeklyReport));
      localStorage.setItem(STORAGE_KEYS.offlineMode, JSON.stringify(offlineFallbackMode));
      setLastSavedAt(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    profile,
    consent,
    emailConfig,
    logs,
    messages,
    checklist,
    checkInStarted,
    usedQuickReplies,
    suggestedQuickReplies,
    currentTopic,
    todayMedicineStatuses,
    alerts,
    smsMessages,
    escalationState,
    authSession,
    demoMode,
    weeklyReport,
    offlineFallbackMode,
  ]);

  useEffect(() => {
    setTodayMedicineStatuses((prev) =>
      profile.medicines.map((med) => {
        const existing = prev.find((p) => p.medicineId === med.id);
        return (
          existing || {
            medicineId: med.id,
            medicineName: med.name,
            scheduledTime: med.time,
            taken: false,
            verificationStatus: 'pending',
            retryUsed: false,
          }
        );
      })
    );
  }, [profile.medicines]);

  const todayDate = getLocalDateString(0);
  const todayLog = useMemo(() => logs.find((l) => l.date === todayDate), [logs, todayDate]);
  const patterns = useMemo(() => detectPatterns(logs), [logs]);
  const currentReportSignature = useMemo(
    () =>
      computeWeeklyReportSignature({
        elderName: profile.name,
        familyReportLanguage: profile.familyReportLanguage,
        logs,
        alerts,
      }),
    [profile.name, profile.familyReportLanguage, logs, alerts]
  );
  const isReportCachedUpToDate = Boolean(
    weeklyReport && weeklyReport.sourceSignature === currentReportSignature
  );

  // Quick replies must match current unanswered topic and never show options for answered topics
  const activeQuickReplies = useMemo(() => {
    if (currentTopic === 'complete') return [];
    const currentItem = checklist.find((c) => c.id === currentTopic);
    if (currentItem?.answered) return [];

    const usedSet = new Set(usedQuickReplies.map((u) => u.trim().toLowerCase()));
    const topicFallback = TOPIC_QUICK_REPLIES[profile.preferredLanguage][currentTopic] || [];
    const pool = suggestedQuickReplies.length > 0 ? suggestedQuickReplies : topicFallback;
    const filtered = pool.filter((q) => !usedSet.has(q.trim().toLowerCase()));
    if (filtered.length > 0) return filtered;
    return topicFallback.filter((q) => !usedSet.has(q.trim().toLowerCase()));
  }, [suggestedQuickReplies, usedQuickReplies, profile.preferredLanguage, currentTopic, checklist]);

  const dispatchAlertNotification = useCallback(
    async (params: {
      level: 'green' | 'yellow' | 'red';
      step: EscalationStep;
      reason: string;
      actionTaken: string;
      emailSubject: string;
      emailObservation: string;
      smsText: string;
      recipients: ReturnType<typeof getEmergencyContacts>;
      sendEmail: boolean;
      sendSmsPreview: boolean;
      channelOverride?: AlertEvent['channel'];
    }) => {
      const now = new Date().toISOString();
      const uniqueRecipients = params.recipients.filter(
        (r, idx, arr) =>
          r.name.trim() &&
          arr.findIndex((x) => x.name === r.name && x.phone === r.phone) === idx
      );

      let status: AlertEvent['status'] = 'sent';
      let errorDetail: string | undefined;
      let channel: AlertEvent['channel'] = params.channelOverride || 'in-app';

      if (params.sendSmsPreview && uniqueRecipients.length > 0) {
        const newSmsList: FamilySmsMessage[] = uniqueRecipients.map((r, i) => ({
          id: `sms-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: now,
          recipientName: r.name,
          recipientRole: r.relation,
          recipientPhone: r.phone,
          severity: params.level,
          isUrgent: params.level === 'red',
          message: params.smsText,
        }));
        setSmsMessages((prev) => [...newSmsList, ...prev]);
        setLatestSmsToast(newSmsList[0]);
      }

      if (params.sendEmail && uniqueRecipients.length > 0) {
        channel = params.sendSmsPreview ? 'in-app + email' : 'email';
        const emailResult = await sendFamilyEmails({
          config: emailConfig,
          recipients: uniqueRecipients,
          elderName: profile.name,
          subject: params.emailSubject,
          whatHappened: params.reason,
          observation: params.emailObservation,
          actionAlreadyTaken: params.actionTaken,
          timestamp: now,
        });
        if (!emailResult.success) {
          status = 'failed';
          errorDetail = emailResult.errorMessage;
        }
      }

      const alertItem: AlertEvent = {
        id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: now,
        level: params.level,
        escalationStep: params.step,
        reason: params.reason,
        actionTaken: params.actionTaken,
        notifiedContacts: uniqueRecipients.map((r) => `${r.name} (${r.relation})`),
        channel,
        status,
        errorDetail,
      };

      setAlerts((prev) => [alertItem, ...prev]);
    },
    [emailConfig, profile.name]
  );

  const triggerStep4Emergency = useCallback(
    async (reason: string, observation: string) => {
      const repeatIntervalMs = demoMode ? 10000 : 120000;
      const emergencyContacts = getEmergencyContacts(profile);
      const primary = getResponsiblePrimaryRecipient(profile);
      const backup = getBackupRecipient(profile);
      const allNotify =
        emergencyContacts.length > 0
          ? emergencyContacts
          : [primary, ...(consent.shareAlertsWithBackup ? [backup] : [])];

      setEscalationState({
        active: true,
        step: 4,
        triggerReason: reason,
        startedAt: new Date().toISOString(),
        nextEscalationAt: Date.now() + repeatIntervalMs,
        acknowledged: false,
        acknowledgedBy: null,
        acknowledgedAt: null,
        repeatCount: 0,
      });

      const dispatchAlert: AlertEvent = {
        id: `alert-dispatch-${Date.now()}`,
        timestamp: new Date().toISOString(),
        level: 'red',
        escalationStep: 4,
        reason,
        actionTaken: 'Emergency services dispatch (SIMULATED in demo)',
        notifiedContacts: ['112 Emergency Dispatch (SIMULATED)'],
        channel: 'simulated-dispatch',
        status: 'sent',
      };
      setAlerts((prev) => [dispatchAlert, ...prev]);

      await dispatchAlertNotification({
        level: 'red',
        step: 4,
        reason,
        actionTaken:
          'Displayed "Emergency: recommend calling 112" banner, emailed all emergency contacts, and started repeat alerts until acknowledged',
        emailSubject: `[ElderCare] URGENT EMERGENCY: ${profile.name} needs immediate check`,
        emailObservation: observation,
        smsText: `URGENT 112 ALERT for ${profile.name}: ${reason}. Recommend calling 112 or calling ${profile.name} (${profile.phone}) immediately. ${NON_DIAGNOSIS_DISCLAIMER}`,
        recipients: allNotify,
        sendEmail: true,
        sendSmsPreview: true,
      });
    },
    [consent.shareAlertsWithBackup, demoMode, dispatchAlertNotification, profile]
  );

  const escalationHandlerRef = useRef<() => void>(() => {});
  escalationHandlerRef.current = () => {
    if (!escalationState.active || escalationState.acknowledged) return;
    const stepDelayMs = demoMode ? 10000 : 120000;
    const primary = getResponsiblePrimaryRecipient(profile);
    const backup = getBackupRecipient(profile);

    if (escalationState.step === 1) {
      setEscalationState((prev) => ({
        ...prev,
        step: 2,
        nextEscalationAt: Date.now() + stepDelayMs,
      }));
      void dispatchAlertNotification({
        level: 'yellow',
        step: 2,
        reason: `${profile.name} has not responded after gentle check-in retry`,
        actionTaken: `Step 2 Escalation: Alerted ${primary.name} (${primary.relation})`,
        emailSubject: `[ElderCare] URGENT: ${profile.name} has not responded`,
        emailObservation: 'Morning check-in and Step 1 retry went unanswered.',
        smsText: `Check-in Alert: ${profile.name} has not replied to her morning check-in or retry prompt. Please call her.`,
        recipients: [primary],
        sendEmail: true,
        sendSmsPreview: true,
      });
    } else if (escalationState.step === 2) {
      setEscalationState((prev) => ({
        ...prev,
        step: 3,
        nextEscalationAt: Date.now() + stepDelayMs,
      }));
      const targets = consent.shareAlertsWithBackup ? [backup] : [primary];
      void dispatchAlertNotification({
        level: 'red',
        step: 3,
        reason: `Still no reply from ${profile.name} after alerting ${primary.name}`,
        actionTaken: `Step 3 Escalation: Alerted backup contact ${targets[0].name}`,
        emailSubject: `[ElderCare] URGENT: ${profile.name} still unreachable — Backup check needed`,
        emailObservation: 'No reply after Step 2 family alert.',
        smsText: `Urgent Follow-up: ${profile.name} has still not answered. Could you check on her in person?`,
        recipients: targets,
        sendEmail: true,
        sendSmsPreview: true,
      });
    } else if (escalationState.step === 3) {
      void triggerStep4Emergency(
        `No response through Steps 1–3 for ${profile.name}`,
        'Elder remained unresponsive after retry, child alert, and neighbor backup alert.'
      );
    } else if (escalationState.step === 4) {
      const nextCount = escalationState.repeatCount + 1;
      setEscalationState((prev) => ({
        ...prev,
        repeatCount: nextCount,
        nextEscalationAt: Date.now() + stepDelayMs,
      }));
      const targets = consent.shareAlertsWithBackup ? [primary, backup] : [primary];
      void dispatchAlertNotification({
        level: 'red',
        step: 4,
        reason: `Unacknowledged Step 4 Emergency (Repeat #${nextCount})`,
        actionTaken: `Repeated emergency alert to child & backup contact (waiting for family Acknowledge)`,
        emailSubject: `[ElderCare] REPEAT URGENT (#${nextCount}): ${profile.name} emergency unacknowledged`,
        emailObservation: escalationState.triggerReason || 'Emergency escalation awaiting acknowledgment.',
        smsText: `REPEAT ALERT (#${nextCount}) for ${profile.name}: Emergency escalation has not been acknowledged yet. Tap Acknowledge in Family Dashboard after checking on her.`,
        recipients: targets,
        sendEmail: true,
        sendSmsPreview: true,
      });
    }
  };

  useEffect(() => {
    if (!escalationState.active || escalationState.acknowledged || !escalationState.nextEscalationAt) {
      setEscalationCountdown(null);
      return;
    }

    const tick = () => {
      const remainingMs = (escalationState.nextEscalationAt ?? 0) - Date.now();
      if (remainingMs <= 0) {
        setEscalationCountdown(0);
        escalationHandlerRef.current();
      } else {
        setEscalationCountdown(Math.ceil(remainingMs / 1000));
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [escalationState]);

  const handleAcknowledgeEscalation = () => {
    const now = new Date().toISOString();
    const actor = authSession?.userName || profile.primaryChild.name || 'Family Caregiver';
    setEscalationState((prev) => ({
      ...prev,
      active: false,
      acknowledged: true,
      acknowledgedBy: actor,
      acknowledgedAt: now,
      nextEscalationAt: null,
    }));
    setEscalationCountdown(null);
    setAlerts((prev) => [
      {
        id: `alert-ack-${Date.now()}`,
        timestamp: now,
        level: 'green',
        escalationStep: escalationState.step,
        reason: 'Escalation acknowledged by family',
        actionTaken: 'Stopped persistent escalation ladder',
        notifiedContacts: [actor],
        channel: 'in-app',
        status: 'acknowledged',
        acknowledgedBy: actor,
        acknowledgedAt: now,
      },
      ...prev,
    ]);
  };

  const handleLanguageChange = (nextLang: SupportedLanguage) => {
    setProfile((prev) => ({ ...prev, preferredLanguage: nextLang }));
    const nextTopicKey = currentTopic === 'complete' ? 'complete' : currentTopic;
    setSuggestedQuickReplies(TOPIC_QUICK_REPLIES[nextLang][nextTopicKey]);
    // Only update initial greeting if user hasn't replied yet in this session
    const hasElderReplies = messages.some((m) => m.sender === 'elder');
    if (!hasElderReplies && messages.length <= 1) {
      setMessages([createGreetingMessage({ ...profile, preferredLanguage: nextLang }, nextLang)]);
    }
  };

  const saveExtractedDailyEntry = async (entry: DailyLogEntry) => {
    setTodayMedicineStatuses(entry.medicines_taken);

    const nextLogs = [...logs.filter((l) => l.date !== todayDate), entry].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    setLogs(nextLogs);
    sessionExtractedRef.current = true;

    const primary = getResponsiblePrimaryRecipient(profile);
    await dispatchAlertNotification({
      level: entry.concern_level,
      step: entry.concern_level === 'red' ? 4 : 2,
      reason: `Daily snapshot saved (${entry.concern_level.toUpperCase()}): ${entry.summary}`,
      actionTaken:
        entry.analysisMode === 'basic'
          ? 'Saved basic daily wellness log (not AI-analysed) and sent snapshot to family'
          : 'Saved daily wellness log and sent daily snapshot to family',
      emailSubject: `[ElderCare] Daily Snapshot (${entry.concern_level.toUpperCase()}): ${profile.name}`,
      emailObservation: entry.daily_family_message,
      smsText: entry.daily_family_message,
      recipients: [primary],
      sendEmail: true,
      sendSmsPreview: true,
    });

    const nextPatterns = detectPatterns(nextLogs);
    if (entry.concern_level === 'red' || entry.distress_level === 'severe') {
      await triggerStep4Emergency(
        `Red concern / severe distress detected: ${entry.summary}`,
        entry.daily_family_message
      );
    } else if (nextPatterns.some((p) => p.type === 'medicines')) {
      await dispatchAlertNotification({
        level: 'yellow',
        step: 2,
        reason: 'Repeated missed or unverified medicines detected across recent days',
        actionTaken: 'Sent repeated missed-medicine alert to family',
        emailSubject: `[ElderCare] Medicine Watch: ${profile.name} missed repeated doses`,
        emailObservation: nextPatterns.find((p) => p.type === 'medicines')?.detail || entry.summary,
        smsText: `Medicine Watch for ${profile.name}: Repeated missed or unverified doses detected across recent days. Please gently follow up.`,
        recipients: [primary],
        sendEmail: true,
        sendSmsPreview: true,
      });
    }
  };

  const extractAndSaveLog = async (
    conversation: ChatMessage[],
    medOverrides?: MedicineStatusEntry[],
    forceBasicMode = false
  ) => {
    const elderReplies = conversation.filter((m) => m.sender === 'elder');
    const activeMeds = medOverrides || todayMedicineStatuses;
    if (elderReplies.length === 0 && !medOverrides) return;

    if (forceBasicMode || offlineFallbackMode) {
      const basicEntry = buildBasicExtractionFromTranscript({
        profile,
        conversation,
        activeMeds,
      });
      await saveExtractedDailyEntry(basicEntry);
      return;
    }

    setIsExtracting(true);
    try {
      const callExtractOnce = async () => {
        incrementApiCallsToday();
        return fetch('/api/agent/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            elderName: profile.name,
            familyReportLanguage: profile.familyReportLanguage,
            conversationHistory: conversation.map((m) => ({ sender: m.sender, text: m.text })),
            medicines: profile.medicines,
          }),
        });
      };

      let res = await callExtractOnce();
      let payload = (await res.json().catch(() => ({}))) as Record<string, unknown> & {
        error?: string;
        quotaExceeded?: boolean;
      };

      if (res.status === 429 || payload.quotaExceeded) {
        setApiNotice('AI quota reached temporarily. Waiting 20 seconds to retry once...');
        await waitTwentySecondsWithCountdown();
        res = await callExtractOnce();
        payload = (await res.json().catch(() => ({}))) as Record<string, unknown> & {
          error?: string;
          quotaExceeded?: boolean;
        };

        if (!res.ok) {
          setOfflineFallbackMode(true);
          setApiNotice('AI limit reached, using basic mode (extraction saved as basic, not AI-analysed).');
          const basicEntry = buildBasicExtractionFromTranscript({
            profile,
            conversation,
            activeMeds,
          });
          await saveExtractedDailyEntry(basicEntry);
          return;
        }
      }

      if (!res.ok) {
        console.error('[ElderCare extract error]', payload.error);
        setApiNotice(payload.error || 'Could not extract structured wellness summary right now.');
        return;
      }

      const data = payload as {
        mood?: number;
        meals_eaten?: string[];
        medicines_taken?: Array<{
          medicineId: string;
          medicineName: string;
          taken: boolean;
          notes?: string;
        }>;
        sleep_quality?: DailyLogEntry['sleep_quality'];
        symptoms?: string[];
        confusion_signs?: boolean;
        scam_mentioned?: boolean;
        distress_level?: DailyLogEntry['distress_level'];
        concern_level?: DailyLogEntry['concern_level'];
        summary?: string;
        daily_family_message?: string;
        loneliness_noted?: boolean;
      };

      const mergedMeds: MedicineStatusEntry[] = profile.medicines.map((med) => {
        const camOrManual = activeMeds.find((m) => m.medicineId === med.id);
        const extracted = data.medicines_taken?.find(
          (m) => m.medicineId === med.id || m.medicineName.toLowerCase() === med.name.toLowerCase()
        );
        if (
          camOrManual &&
          camOrManual.verificationStatus &&
          camOrManual.verificationStatus !== 'pending'
        ) {
          return camOrManual;
        }
        return {
          medicineId: med.id,
          medicineName: med.name,
          scheduledTime: med.time,
          taken: Boolean(extracted?.taken),
          verificationStatus: extracted?.taken ? 'self_reported' : 'pending',
          notes: extracted?.notes || '',
        };
      });

      const entry: DailyLogEntry = {
        id: `log-${todayDate}`,
        date: todayDate,
        mood: Math.min(5, Math.max(1, Number(data.mood) || 3)),
        meals_eaten: Array.isArray(data.meals_eaten) ? data.meals_eaten : [],
        medicines_taken: mergedMeds,
        sleep_quality: data.sleep_quality || 'unknown',
        symptoms: Array.isArray(data.symptoms) ? data.symptoms : [],
        confusion_signs: Boolean(data.confusion_signs),
        scam_mentioned: Boolean(data.scam_mentioned),
        distress_level: data.distress_level || 'none',
        concern_level: data.concern_level || 'green',
        summary: data.summary || 'Daily check-in completed.',
        daily_family_message:
          data.daily_family_message ||
          `${profile.name} completed today's check-in. ${NON_DIAGNOSIS_DISCLAIMER}`,
        loneliness_noted: Boolean(data.loneliness_noted),
        analysisMode: 'ai',
        updatedAt: new Date().toISOString(),
      };

      await saveExtractedDailyEntry(entry);
    } catch (err) {
      console.error('[ElderCare extract network error]', err);
      setApiNotice('Network issue while saving wellness summary. Please try again.');
    } finally {
      setIsExtracting(false);
    }
  };

  const applyOfflineScriptedReply = (params: {
    fullHistory: ChatMessage[];
    updatedChecklist: CheckInChecklistItem[];
    scamLocal: boolean;
    emergencyLocal: boolean;
  }) => {
    const lang = profile.preferredLanguage;
    const nextTopic = getNextUnansweredTopic(params.updatedChecklist);

    let replyText: string;
    if (params.emergencyLocal) {
      replyText = SCRIPTED_EMERGENCY_REPLIES[lang];
    } else if (params.scamLocal) {
      replyText = `${SCRIPTED_SCAM_REPLIES[lang]}${
        nextTopic !== 'complete' ? ` ${SCRIPTED_TOPIC_QUESTIONS[lang][nextTopic]}` : ''
      }`;
    } else if (nextTopic === 'complete') {
      replyText = LANGUAGE_LABELS[lang].completeGreeting(profile.name);
    } else {
      replyText = SCRIPTED_TOPIC_QUESTIONS[lang][nextTopic];
    }

    setCurrentTopic(nextTopic);
    setSuggestedQuickReplies(
      nextTopic === 'complete' ? [] : TOPIC_QUICK_REPLIES[lang][nextTopic]
    );
    setLastPendingElderMessage(null);
    setChatError(null);

    const agentMsg: ChatMessage = {
      id: `msg-${Date.now()}-agent`,
      sender: 'agent',
      text: replyText,
      timestamp: new Date().toISOString(),
      language: lang,
      topic: nextTopic,
      scamWarning: params.scamLocal,
      emergencyWarning: params.emergencyLocal,
    };

    const finalHistory = [...params.fullHistory, agentMsg];
    setMessages(finalHistory);
    setDebugInfo((prev) => ({
      ...prev,
      lastPrompt: '[Offline Fallback Mode — scripted reply used, 0 API calls]',
      lastRawResponse: replyText,
      answeredTopics: params.updatedChecklist.filter((c) => c.answered).map((c) => c.id),
      unansweredTopics: params.updatedChecklist.filter((c) => !c.answered).map((c) => c.id),
      lastError: null,
      updatedAt: new Date().toISOString(),
    }));

    // Run basic extraction ONCE at the end of check-in
    if (nextTopic === 'complete' && !sessionExtractedRef.current) {
      void extractAndSaveLog(finalHistory, undefined, true);
    }
  };

  const sendConversationTurn = async (params: {
    userText: string;
    fullHistory: ChatMessage[];
    updatedChecklist: CheckInChecklistItem[];
    isRetry: boolean;
  }) => {
    const lang = profile.preferredLanguage;
    const scamLocal = detectScamMention(params.userText);
    const emergencyLocal = detectEmergencyDistress(params.userText);

    if (offlineFallbackMode) {
      applyOfflineScriptedReply({
        fullHistory: params.fullHistory,
        updatedChecklist: params.updatedChecklist,
        scamLocal,
        emergencyLocal,
      });
      return;
    }

    const previousAgentMessages = params.fullHistory
      .filter((m) => m.sender === 'agent')
      .map((m) => m.text)
      .slice(-3);

    setIsAgentThinking(true);
    setChatError(null);

    const callChatOnce = async () => {
      incrementApiCallsToday();
      return fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          elderName: profile.name,
          language: lang,
          userMessage: params.userText,
          conversationHistory: params.fullHistory.map((m) => ({
            sender: m.sender,
            text: m.text,
          })),
          checklist: params.updatedChecklist,
          previousAgentMessages,
          medicines: profile.medicines,
          isInitialGreeting: false,
          scamDetectedLocally: scamLocal,
          emergencyDetectedLocally: emergencyLocal,
        }),
      });
    };

    try {
      let res = await callChatOnce();
      let data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        scamWarning?: boolean;
        emergencyWarning?: boolean;
        answered_topics?: string[];
        answeredTopics?: string[];
        nextTopic?: CheckInTopicId | 'complete';
        checkInComplete?: boolean;
        suggestedQuickReplies?: string[];
        debugPrompt?: string;
        rawResponse?: string;
        error?: string;
        quotaExceeded?: boolean;
      };

      // Quota error policy: do not retry in a loop; wait 20 seconds, retry once, then switch to Offline Fallback Mode
      if (res.status === 429 || data.quotaExceeded) {
        setApiNotice('Gemini quota reached. Waiting 20 seconds before 1 final retry...');
        await waitTwentySecondsWithCountdown();
        res = await callChatOnce();
        data = (await res.json().catch(() => ({}))) as typeof data;

        if (!res.ok || !data.reply) {
          setOfflineFallbackMode(true);
          setApiNotice('AI limit reached, using basic mode');
          applyOfflineScriptedReply({
            fullHistory: params.fullHistory,
            updatedChecklist: params.updatedChecklist,
            scamLocal,
            emergencyLocal,
          });
          return;
        }
      }

      if (!res.ok || !data.reply) {
        const errMsg = data.error || `HTTP ${res.status}: No reply received from Gemini.`;
        console.error('[ElderCare Gemini Chat Failure]', errMsg);
        setDebugInfo((prev) => ({
          ...prev,
          lastPrompt: data.debugPrompt || prev.lastPrompt,
          lastRawResponse: data.rawResponse || '',
          lastError: errMsg,
          updatedAt: new Date().toISOString(),
        }));
        setChatError(errMsg);
        setLastPendingElderMessage(params.userText);
        return;
      }

      setLastPendingElderMessage(null);
      setChatError(null);
      setApiNotice(null);

      const returnedAnswered = Array.isArray(data.answered_topics)
        ? data.answered_topics
        : Array.isArray(data.answeredTopics)
        ? data.answeredTopics
        : [];

      let finalChecklist = params.updatedChecklist;
      if (returnedAnswered.length > 0) {
        finalChecklist = params.updatedChecklist.map((item) =>
          returnedAnswered.includes(item.id) ? { ...item, answered: true } : item
        );
        setChecklist(finalChecklist);
      }

      const computedNext = getNextUnansweredTopic(finalChecklist);
      const nextTopicValue: CheckInTopicId | 'complete' =
        computedNext === 'complete'
          ? 'complete'
          : data.nextTopic && data.nextTopic !== 'complete'
          ? data.nextTopic
          : computedNext;

      setCurrentTopic(nextTopicValue);

      setDebugInfo((prev) => ({
        ...prev,
        lastPrompt: data.debugPrompt || prev.lastPrompt,
        lastRawResponse: data.rawResponse || data.reply || '',
        answeredTopics: finalChecklist.filter((c) => c.answered).map((c) => c.id),
        unansweredTopics: finalChecklist.filter((c) => !c.answered).map((c) => c.id),
        lastError: null,
        updatedAt: new Date().toISOString(),
      }));

      if (nextTopicValue === 'complete') {
        setSuggestedQuickReplies([]);
      } else if (
        Array.isArray(data.suggestedQuickReplies) &&
        data.suggestedQuickReplies.length > 0
      ) {
        setSuggestedQuickReplies(data.suggestedQuickReplies);
      } else {
        setSuggestedQuickReplies(TOPIC_QUICK_REPLIES[lang][nextTopicValue]);
      }

      const scamFlag = Boolean(data.scamWarning || scamLocal);
      const emergencyFlag = Boolean(data.emergencyWarning || emergencyLocal);

      if (scamFlag && !scamLocal && consent.scamShieldAutoAlert) {
        const primary = getResponsiblePrimaryRecipient(profile);
        void dispatchAlertNotification({
          level: 'yellow',
          step: 2,
          reason: `Scam Shield triggered by AI analysis: "${params.userText}"`,
          actionTaken: 'Warned elder and sent scam alert to family',
          emailSubject: `[ElderCare] SCAM ALERT: ${profile.name} may have received a scam call`,
          emailObservation: `Conversation signal: "${params.userText}"`,
          smsText: `SCAM SHIELD ALERT for ${profile.name}: Possible scam mention ("${params.userText}"). Please check in with her.`,
          recipients: [primary],
          sendEmail: true,
          sendSmsPreview: true,
        });
      }

      if (emergencyFlag && !emergencyLocal) {
        void triggerStep4Emergency(
          `Emergency distress detected: "${params.userText}"`,
          `AI detected acute distress during check-in: "${params.userText}"`
        );
      }

      const agentMsg: ChatMessage = {
        id: `msg-${Date.now()}-agent`,
        sender: 'agent',
        text: data.reply,
        timestamp: new Date().toISOString(),
        language: lang,
        topic: nextTopicValue,
        scamWarning: scamFlag,
        emergencyWarning: emergencyFlag,
      };

      const finalHistory = [...params.fullHistory, agentMsg];
      setMessages(finalHistory);

      // Run full health-data extraction ONCE at the end of the check-in
      const allDone = getNextUnansweredTopic(finalChecklist) === 'complete';
      if (allDone && !sessionExtractedRef.current) {
        void extractAndSaveLog(finalHistory);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Network error calling assistant.';
      console.error('[ElderCare Chat Network Failure]', err);
      setDebugInfo((prev) => ({
        ...prev,
        lastError: errMsg,
        updatedAt: new Date().toISOString(),
      }));
      setChatError(errMsg);
      setLastPendingElderMessage(params.userText);
    } finally {
      setIsAgentThinking(false);
    }
  };

  const handleSendMessage = async (text: string) => {
    if (isAgentThinking || sendCooldownSeconds > 0 || quotaRetryCountdown !== null) return;
    triggerSendCooldown();

    setApiNotice(null);
    setChatError(null);
    if (!checkInStarted) {
      setCheckInStarted(true);
    }

    if (escalationState.active && escalationState.step < 4) {
      setEscalationState(INITIAL_ESCALATION_STATE);
    }

    const lang = profile.preferredLanguage;
    const scamLocal = detectScamMention(text);
    const emergencyLocal = detectEmergencyDistress(text);

    setUsedQuickReplies((prev) => (prev.includes(text) ? prev : [...prev, text]));

    // Mark current topic + inferred topics as answered
    const inferredTopics = inferTopicFromText(text, currentTopic);
    const updatedChecklist = checklist.map((item) =>
      inferredTopics.includes(item.id) ? { ...item, answered: true } : item
    );
    setChecklist(updatedChecklist);

    const elderMsg: ChatMessage = {
      id: `msg-${Date.now()}-elder`,
      sender: 'elder',
      text,
      timestamp: new Date().toISOString(),
      language: lang,
    };

    const fullNextHistory = [...messages, elderMsg];
    setMessages(fullNextHistory);

    if (emergencyLocal) {
      void triggerStep4Emergency(
        `Fall or acute distress reported: "${text}"`,
        `${profile.name} reported possible fall or severe distress during check-in.`
      );
    } else if (scamLocal && consent.scamShieldAutoAlert) {
      const primary = getResponsiblePrimaryRecipient(profile);
      void dispatchAlertNotification({
        level: 'yellow',
        step: 2,
        reason: `Scam Shield triggered: "${text}"`,
        actionTaken: 'Warned elder in native language not to share OTP/details and emailed family',
        emailSubject: `[ElderCare] SCAM ALERT: Suspicious call reported by ${profile.name}`,
        emailObservation: `${profile.name} mentioned an OTP, bank detail, or suspicious call: "${text}"`,
        smsText: `SCAM SHIELD ALERT for ${profile.name}: She mentioned a suspicious call or OTP request ("${text}"). We advised her immediately not to share details. Please call her.`,
        recipients: [primary],
        sendEmail: true,
        sendSmsPreview: true,
      });
    }

    await sendConversationTurn({
      userText: text,
      fullHistory: fullNextHistory,
      updatedChecklist,
      isRetry: false,
    });
  };

  const handleRetryLastMessage = async () => {
    if (isAgentThinking || sendCooldownSeconds > 0 || quotaRetryCountdown !== null) return;
    const textToRetry =
      lastPendingElderMessage ||
      [...messages].reverse().find((m) => m.sender === 'elder')?.text;
    if (!textToRetry) return;
    triggerSendCooldown();
    await sendConversationTurn({
      userText: textToRetry,
      fullHistory: messages,
      updatedChecklist: checklist,
      isRetry: true,
    });
  };

  const updateMedicineStatus = async (params: {
    medicineId: string;
    status: MedicineVerificationStatus;
    taken: boolean;
    confidence?: number;
    reason: string;
    retryUsed: boolean;
  }) => {
    const now = new Date().toISOString();
    const updatedMeds = todayMedicineStatuses.map((m) =>
      m.medicineId === params.medicineId
        ? {
            ...m,
            taken: params.taken,
            verificationStatus: params.status,
            confidence: params.confidence,
            verificationReason: params.reason,
            verifiedAt: now,
            retryUsed: params.retryUsed,
            notes: params.reason,
          }
        : m
    );
    setTodayMedicineStatuses(updatedMeds);
    setCameraMedicine(null);

    setLogs((prev) => {
      const existing = prev.find((l) => l.date === todayDate);
      const missedCount = updatedMeds.filter(
        (m) => m.verificationStatus === 'missed' || m.verificationStatus === 'not_seen'
      ).length;

      if (existing) {
        const nextEntry: DailyLogEntry = {
          ...existing,
          medicines_taken: updatedMeds,
          concern_level:
            missedCount >= 2 && existing.concern_level === 'green' ? 'yellow' : existing.concern_level,
          updatedAt: now,
        };
        return [...prev.filter((l) => l.date !== todayDate), nextEntry].sort((a, b) =>
          a.date.localeCompare(b.date)
        );
      }

      const newEntry: DailyLogEntry = {
        id: `log-${todayDate}`,
        date: todayDate,
        mood: 3,
        meals_eaten: [],
        medicines_taken: updatedMeds,
        sleep_quality: 'unknown',
        symptoms: [],
        confusion_signs: false,
        scam_mentioned: false,
        distress_level: 'none',
        concern_level: missedCount >= 2 ? 'yellow' : 'green',
        summary: `Medicine status updated (${params.reason})`,
        daily_family_message: `${profile.name} medicine update: ${params.reason}. ${NON_DIAGNOSIS_DISCLAIMER}`,
        updatedAt: now,
      };
      return [...prev, newEntry].sort((a, b) => a.date.localeCompare(b.date));
    });

    const missedOrNotSeen = updatedMeds.filter(
      (m) => m.verificationStatus === 'missed' || m.verificationStatus === 'not_seen'
    );
    if (missedOrNotSeen.length >= 2) {
      const primary = getResponsiblePrimaryRecipient(profile);
      await dispatchAlertNotification({
        level: 'yellow',
        step: 2,
        reason: `Repeated missed or unverified medicines today (${missedOrNotSeen
          .map((m) => m.medicineName)
          .join(', ')})`,
        actionTaken: 'Flagged missed/unverified doses in dashboard and alerted family',
        emailSubject: `[ElderCare] Missed Medicines Alert: ${profile.name}`,
        emailObservation: `${missedOrNotSeen.length} scheduled medicines were missed or not seen on camera today.`,
        smsText: `Medicine Alert for ${profile.name}: ${missedOrNotSeen
          .map((m) => m.medicineName)
          .join(', ')} marked missed/unverified today. Please remind her gently.`,
        recipients: [primary],
        sendEmail: true,
        sendSmsPreview: true,
      });
    }
  };

  // Start a brand-new check-in session locally (0 Gemini calls; Gemini runs once per elder message)
  const handleTriggerCheckIn = () => {
    setApiNotice(null);
    setChatError(null);
    setLastPendingElderMessage(null);
    setChecklist(DEFAULT_CHECKLIST);
    setCurrentTopic('meals');
    setUsedQuickReplies([]);
    setCheckInStarted(true);
    sessionExtractedRef.current = false;

    const lang = profile.preferredLanguage;
    setSuggestedQuickReplies(TOPIC_QUICK_REPLIES[lang].meals);
    const greeting = createGreetingMessage(profile, lang);
    setMessages([greeting]);
  };

  const handleSimulateNoReply = () => {
    const stepMs = demoMode ? 10000 : 120000;
    const lang = profile.preferredLanguage;
    setEscalationState({
      active: true,
      step: 1,
      triggerReason: `No reply to scheduled check-in (${profile.wakeTime})`,
      startedAt: new Date().toISOString(),
      nextEscalationAt: Date.now() + stepMs,
      acknowledged: false,
      acknowledgedBy: null,
      acknowledgedAt: null,
      repeatCount: 0,
    });

    setMessages((prev) => [
      ...prev,
      {
        id: `msg-${Date.now()}-retry`,
        sender: 'agent',
        text: SCRIPTED_NO_REPLY_PROMPTS[lang](profile.name),
        timestamp: new Date().toISOString(),
        language: lang,
        topic: currentTopic,
      },
    ]);

    void dispatchAlertNotification({
      level: 'yellow',
      step: 1,
      reason: `No reply to scheduled check-in (${profile.wakeTime})`,
      actionTaken: `Step 1 Retry: Sent gentle second prompt to ${profile.name}; escalating in ${demoMode ? '10s' : '2m'} if unanswered`,
      emailSubject: `[ElderCare] Step 1 Retry: ${profile.name}`,
      emailObservation: 'Waiting for elder reply before notifying family.',
      smsText: '',
      recipients: [],
      sendEmail: false,
      sendSmsPreview: false,
      channelOverride: 'in-app',
    });
  };

  const handleSimulateScam = () => {
    const lang = profile.preferredLanguage;
    const prompts: Record<SupportedLanguage, string> = {
      English: 'A man called saying my bank account is blocked and asked for my 6-digit OTP.',
      Tamil: 'வங்கி கணக்கு முடக்கப்பட்டது என்று ஒருவர் போன் செய்து OTP எண்ணை கேட்டார்.',
      Hindi: 'एक आदमी ने फोन करके बैंक खाता बंद होने की बात कही और OTP मांगा।',
      Telugu: 'నా బ్యాంక్ ఖాతా బ్లాక్ అయిందని ఫోన్ చేసి OTP చెప్పమన్నాడు.',
      Malayalam: 'എന്റെ ബാങ്ക് അക്കൗണ്ട് ബ്ലോക്ക് ആയെന്ന് പറഞ്ഞ് ഒരാൾ വിളിച്ച് OTP ചോദിച്ചു.',
    };
    const userText = prompts[lang];

    if (demoMode || offlineFallbackMode) {
      const elderMsg: ChatMessage = {
        id: `msg-${Date.now()}-elder-scam`,
        sender: 'elder',
        text: userText,
        timestamp: new Date().toISOString(),
        language: lang,
      };
      const nextTopic = getNextUnansweredTopic(checklist);
      const agentMsg: ChatMessage = {
        id: `msg-${Date.now()}-agent-scam`,
        sender: 'agent',
        text: `${SCRIPTED_SCAM_REPLIES[lang]}${
          nextTopic !== 'complete' ? ` ${SCRIPTED_TOPIC_QUESTIONS[lang][nextTopic]}` : ''
        }`,
        timestamp: new Date().toISOString(),
        language: lang,
        topic: 'safety',
        scamWarning: true,
      };
      setMessages((prev) => [...prev, elderMsg, agentMsg]);

      if (consent.scamShieldAutoAlert) {
        const primary = getResponsiblePrimaryRecipient(profile);
        void dispatchAlertNotification({
          level: 'yellow',
          step: 2,
          reason: `Scam Shield triggered (Demo simulation): "${userText}"`,
          actionTaken: 'Warned elder in native language not to share OTP/details and alerted family (0 Gemini calls)',
          emailSubject: `[ElderCare] SCAM ALERT: Suspicious call reported by ${profile.name}`,
          emailObservation: `${profile.name} mentioned an OTP, bank detail, or suspicious call: "${userText}"`,
          smsText: `SCAM SHIELD ALERT for ${profile.name}: She mentioned a suspicious call or OTP request. We advised her immediately not to share details. Please call her.`,
          recipients: [primary],
          sendEmail: true,
          sendSmsPreview: true,
        });
      }
      return;
    }

    void handleSendMessage(userText);
  };

  const handleSimulateDistress = () => {
    const lang = profile.preferredLanguage;
    const prompts: Record<SupportedLanguage, string> = {
      English: 'I slipped and fell in the hallway. My hip has severe pain and I cannot get up.',
      Tamil: 'நான் தாழ்வாரத்தில் வழுக்கி விழுந்துவிட்டேன். கடுமையான வலி உள்ளது.',
      Hindi: 'मैं बरामदे में फिसलकर गिर गई। बहुत तेज दर्द है और उठना मुश्किल है।',
      Telugu: 'నేను హాల్‌లో జారి పడిపోయాను. తీవ్రమైన నొప్పిగా ఉంది.',
      Malayalam: 'ഞാൻ ഹാളിൽ തെന്നി വീണു. കടുത്ത വേദനയുണ്ട്.',
    };
    const userText = prompts[lang];

    if (demoMode || offlineFallbackMode) {
      const elderMsg: ChatMessage = {
        id: `msg-${Date.now()}-elder-fall`,
        sender: 'elder',
        text: userText,
        timestamp: new Date().toISOString(),
        language: lang,
      };
      const agentMsg: ChatMessage = {
        id: `msg-${Date.now()}-agent-fall`,
        sender: 'agent',
        text: SCRIPTED_EMERGENCY_REPLIES[lang],
        timestamp: new Date().toISOString(),
        language: lang,
        topic: 'safety',
        emergencyWarning: true,
      };
      setMessages((prev) => [...prev, elderMsg, agentMsg]);
      void triggerStep4Emergency(
        `Fall or acute distress reported (Demo simulation): "${userText}"`,
        `${profile.name} reported possible fall or severe distress during check-in.`
      );
      return;
    }

    void handleSendMessage(userText);
  };

  const handleSimulateMedicineVerified = () => {
    const pendingMed = todayMedicineStatuses.find((m) => !m.taken) || todayMedicineStatuses[0];
    if (!pendingMed) return;
    void updateMedicineStatus({
      medicineId: pendingMed.medicineId,
      status: 'likely_camera',
      taken: true,
      confidence: 0.94,
      reason: 'Likely pill and glass of water seen in 4 camera frames (demo simulation)',
      retryUsed: false,
    });
  };

  const handleSimulateMedicineMissed = () => {
    const targetMed =
      todayMedicineStatuses.find((m) => m.verificationStatus !== 'missed') ||
      todayMedicineStatuses[0];
    if (!targetMed) return;
    void updateMedicineStatus({
      medicineId: targetMed.medicineId,
      status: 'missed',
      taken: false,
      reason: 'Dose marked missed during demo simulation',
      retryUsed: true,
    });
  };

  const handleLoadSampleData = () => {
    const sample = buildSampleSevenDayData(profile);
    const sampleSig = computeWeeklyReportSignature({
      elderName: profile.name,
      familyReportLanguage: profile.familyReportLanguage,
      logs: sample.logs,
      alerts: sample.alerts,
    });
    const sampleReport = {
      ...buildSampleWeeklyReport(profile),
      sourceSignature: sampleSig,
    };

    setLogs(sample.logs);
    setAlerts(sample.alerts);
    setSmsMessages(sample.smsMessages);
    setWeeklyReport(sampleReport);
    setReportNotice('Loaded pre-written 7-day sample logs and weekly report (0 Gemini calls).');
    setReportError(null);
    setEscalationState({
      ...INITIAL_ESCALATION_STATE,
      active: true,
      step: 2,
      triggerReason: '7-day drift detected in sample history',
    });
  };

  const handleResetDemo = () => {
    setLogs([]);
    setAlerts([]);
    setSmsMessages([]);
    setLatestSmsToast(null);
    setEscalationState(INITIAL_ESCALATION_STATE);
    setEscalationCountdown(null);
    setWeeklyReport(null);
    setReportError(null);
    setReportNotice(null);
    setApiNotice(null);
    setChatError(null);
    setLastPendingElderMessage(null);
    setChecklist(DEFAULT_CHECKLIST);
    setCurrentTopic('meals');
    setCheckInStarted(true);
    sessionExtractedRef.current = false;
    setUsedQuickReplies([]);
    setSuggestedQuickReplies(TOPIC_QUICK_REPLIES[profile.preferredLanguage].meals);
    setTodayMedicineStatuses(createDefaultMedicineStatuses(profile));
    setMessages([createGreetingMessage(profile, profile.preferredLanguage)]);
  };

  const handleDeleteAllData = () => {
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    setProfile(DEFAULT_ELDER_PROFILE);
    setConsent(DEFAULT_CONSENT);
    setEmailConfig(DEFAULT_EMAILJS_CONFIG);
    setLogs([]);
    setAlerts([]);
    setSmsMessages([]);
    setLatestSmsToast(null);
    setEscalationState(INITIAL_ESCALATION_STATE);
    setEscalationCountdown(null);
    setWeeklyReport(null);
    setReportError(null);
    setReportNotice(null);
    setApiNotice(null);
    setChatError(null);
    setLastPendingElderMessage(null);
    setOfflineFallbackMode(false);
    setApiCallsToday(0);
    setChecklist(DEFAULT_CHECKLIST);
    setCurrentTopic('meals');
    setCheckInStarted(true);
    sessionExtractedRef.current = false;
    setUsedQuickReplies([]);
    setSuggestedQuickReplies(TOPIC_QUICK_REPLIES[DEFAULT_ELDER_PROFILE.preferredLanguage].meals);
    setTodayMedicineStatuses(createDefaultMedicineStatuses(DEFAULT_ELDER_PROFILE));
    setMessages([
      createGreetingMessage(DEFAULT_ELDER_PROFILE, DEFAULT_ELDER_PROFILE.preferredLanguage),
    ]);
  };

  const handleExportDataJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      consent,
      logs,
      checklist,
      todayMedicineStatuses,
      messages,
      alerts,
      smsMessages,
      escalationState,
      weeklyReport,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eldercare-backup-${getLocalDateString(0)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveAndNotifyWeeklyReport = async (reportObj: WeeklyReportData) => {
    setWeeklyReport(reportObj);
    const primary = getResponsiblePrimaryRecipient(profile);
    await dispatchAlertNotification({
      level: 'green',
      step: 2,
      reason: `Weekly Report generated for ${profile.name} (${reportObj.periodLabel})`,
      actionTaken:
        reportObj.analysisMode === 'basic'
          ? 'Generated basic weekly report (not AI-analysed) and emailed summary to family'
          : 'Generated AI Weekly Report and emailed summary to family',
      emailSubject: `[ElderCare] Weekly Report: ${profile.name} (${reportObj.periodLabel})`,
      emailObservation: `${reportObj.headline}\nMental: ${reportObj.mentalHealthSignals}\nPhysical: ${reportObj.physicalHealthSignals}`,
      smsText: `Weekly Report ready for ${profile.name}: ${reportObj.headline}. ${reportObj.disclaimer}`,
      recipients: [primary],
      sendEmail: true,
      sendSmsPreview: true,
    });
  };

  const handleGenerateWeeklyReport = async () => {
    if (logs.length === 0) return;
    setReportError(null);
    setReportNotice(null);

    // Cache check: skip Gemini call if no new data was added since the cached report
    if (isReportCachedUpToDate && weeklyReport) {
      setReportNotice('Showing cached weekly report (no new data added since last generation).');
      return;
    }

    if (offlineFallbackMode) {
      const basicReport = buildBasicWeeklyReport({
        profile,
        logs,
        patterns,
        signature: currentReportSignature,
      });
      await saveAndNotifyWeeklyReport(basicReport);
      setReportNotice('Generated basic weekly report in Offline Fallback Mode (0 Gemini calls).');
      return;
    }

    setIsGeneratingReport(true);
    try {
      const callWeeklyOnce = async () => {
        incrementApiCallsToday();
        return fetch('/api/agent/weekly-report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            elderName: profile.name,
            familyReportLanguage: profile.familyReportLanguage,
            logs: logs.slice(-7),
            patterns,
            alerts: alerts.slice(0, 10),
          }),
        });
      };

      let res = await callWeeklyOnce();
      let data = (await res.json().catch(() => ({}))) as Partial<WeeklyReportData> & {
        error?: string;
        quotaExceeded?: boolean;
      };

      if (res.status === 429 || data.quotaExceeded) {
        setReportNotice('Gemini quota reached. Waiting 20 seconds for 1 final retry...');
        await waitTwentySecondsWithCountdown();
        res = await callWeeklyOnce();
        data = (await res.json().catch(() => ({}))) as typeof data;

        if (!res.ok) {
          setOfflineFallbackMode(true);
          const basicReport = buildBasicWeeklyReport({
            profile,
            logs,
            patterns,
            signature: currentReportSignature,
          });
          await saveAndNotifyWeeklyReport(basicReport);
          setReportNotice('AI limit reached, using basic mode (basic, not AI-analysed report saved).');
          return;
        }
      }

      if (!res.ok) {
        setReportError(data.error || 'Unable to generate AI Weekly Report right now.');
        return;
      }

      const sortedDates = [...logs].sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
      const periodLabel =
        sortedDates.length > 0
          ? `${sortedDates[0].date} to ${sortedDates[sortedDates.length - 1].date}`
          : 'Last 7 days';

      const disclaimerText =
        data.disclaimer && data.disclaimer.toLowerCase().includes('not a medical diagnosis')
          ? data.disclaimer
          : `${data.disclaimer || ''} ${NON_DIAGNOSIS_DISCLAIMER}`.trim();

      const reportObj: WeeklyReportData = {
        generatedAt: new Date().toISOString(),
        periodLabel,
        reportLanguage: profile.familyReportLanguage,
        headline: data.headline || `Weekly Care Summary for ${profile.name}`,
        mentalHealthSignals: data.mentalHealthSignals || 'No mental health summary returned.',
        physicalHealthSignals: data.physicalHealthSignals || 'No physical health summary returned.',
        medicineAdherence: data.medicineAdherence || 'No medicine adherence summary returned.',
        trendsAndDrift: data.trendsAndDrift || 'No multi-day drift summary returned.',
        thingsToWatch: Array.isArray(data.thingsToWatch) ? data.thingsToWatch : [],
        disclaimer: disclaimerText,
        analysisMode: 'ai',
        sourceSignature: currentReportSignature,
      };

      await saveAndNotifyWeeklyReport(reportObj);
    } catch (err) {
      console.error('[ElderCare Weekly Report Error]', err);
      setReportError('Network error while generating the Weekly Report. Please try again.');
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleLogout = () => {
    setAuthSession(null);
    navigateTo('/');
  };

  if (route === '/') {
    return (
      <>
        <LandingPage
          elderName={profile.name}
          onSelectElder={() => {
            setAuthSession({
              role: 'elder',
              userName: profile.name,
              linkedElderIds: [profile.id],
              authMethod: 'elder-tap',
              loggedInAt: new Date().toISOString(),
            });
            navigateTo('/elder');
          }}
          onSelectFamily={() => navigateTo('/family')}
          onOpenHowItWorks={() => setHowItWorksOpen(true)}
        />
        <HowItWorksModal open={howItWorksOpen} onClose={() => setHowItWorksOpen(false)} />
      </>
    );
  }

  if (route === '/family' && authSession?.role !== 'family') {
    return (
      <FamilyLoginGate
        defaultFamilyName={profile.primaryChild.name}
        elderName={profile.name}
        elderId={profile.id}
        onLoginSuccess={(familyName, linkedElderIds) => {
          setAuthSession({
            role: 'family',
            userName: familyName,
            linkedElderIds,
            authMethod: 'demo-pin',
            loggedInAt: new Date().toISOString(),
          });
          setFamilySubTab('dashboard');
        }}
        onBackHome={() => navigateTo('/')}
      />
    );
  }

  if (route === '/elder') {
    return (
      <div className="min-h-screen bg-[#F5F8F7] text-[#102A2E] pb-24">
        <header className="sticky top-0 z-30 border-b border-[#DCE6E3] bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <span className="font-display text-lg font-bold tracking-tight text-[#0D262B] whitespace-nowrap shrink-0">
              ElderCare Companion
            </span>
            <div className="flex items-center gap-4 shrink-0">
              <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs text-[#496A70]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                <span>Saved · {lastSavedAt}</span>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#C9DAD7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#102A2E] hover:bg-[#EFF6F5] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </header>

        <main>
          <ElderView
            profile={profile}
            language={profile.preferredLanguage}
            onChangeLanguage={handleLanguageChange}
            messages={messages}
            checklist={checklist}
            quickReplies={activeQuickReplies}
            isAgentThinking={isAgentThinking}
            isExtracting={isExtracting}
            voiceReadAloud={consent.voiceReadAloud}
            cameraVerificationEnabled={consent.cameraVerificationEnabled}
            onToggleReadAloud={() =>
              setConsent((prev) => ({ ...prev, voiceReadAloud: !prev.voiceReadAloud }))
            }
            onSendMessage={(text) => void handleSendMessage(text)}
            onRetryLastMessage={() => void handleRetryLastMessage()}
            onAnalyzeAndSave={() => void extractAndSaveLog(messages)}
            onOpenMedicineCamera={(med) => setCameraMedicine(med)}
            onSelfReportMedicine={(med) => {
              void updateMedicineStatus({
                medicineId: med.id,
                status: 'self_reported',
                taken: true,
                reason: 'Confirmed by elder (Self-reported only)',
                retryUsed: false,
              });
            }}
            onTriggerHelpEmergency={() => {
              void triggerStep4Emergency(
                `${profile.name} pressed the HELP emergency button`,
                'Elder explicitly requested immediate help using the Elder View Help button.'
              );
              setMessages((prev) => [
                ...prev,
                {
                  id: `msg-${Date.now()}-help`,
                  sender: 'agent',
                  text:
                    profile.preferredLanguage === 'English'
                      ? 'I have sent an urgent emergency alert to your family right now. Please stay safe—call 112 if you need immediate medical help.'
                      : LANGUAGE_LABELS[profile.preferredLanguage].completeGreeting(profile.name),
                  timestamp: new Date().toISOString(),
                  language: profile.preferredLanguage,
                  emergencyWarning: true,
                },
              ]);
            }}
            medicineStatuses={todayMedicineStatuses}
            todayLog={todayLog}
            chatError={chatError}
            apiNotice={apiNotice}
            onDismissNotice={() => setApiNotice(null)}
            sendCooldownSeconds={sendCooldownSeconds}
            offlineFallbackMode={offlineFallbackMode}
            quotaRetryCountdown={quotaRetryCountdown}
            onExitOfflineMode={() => {
              setOfflineFallbackMode(false);
              setApiNotice(null);
            }}
          />
        </main>

        <MedicineCameraModal
          medicine={cameraMedicine}
          retryUsed={
            todayMedicineStatuses.find((m) => m.medicineId === cameraMedicine?.id)?.retryUsed ??
            false
          }
          onClose={() => setCameraMedicine(null)}
          onDevicesDetected={(devices) =>
            setDebugInfo((prev) => ({
              ...prev,
              detectedDevices: devices,
              updatedAt: new Date().toISOString(),
            }))
          }
          onCameraError={(errorText) =>
            setDebugInfo((prev) => ({
              ...prev,
              lastError: errorText,
              updatedAt: new Date().toISOString(),
            }))
          }
          onApiCall={incrementApiCallsToday}
          onComplete={(result) => void updateMedicineStatus(result)}
        />

        <DemoControls
          demoMode={demoMode}
          onToggleDemoMode={() => setDemoMode((d) => !d)}
          onTriggerCheckIn={() => handleTriggerCheckIn()}
          onSimulateNoReply={handleSimulateNoReply}
          onSimulateScam={handleSimulateScam}
          onSimulateDistress={handleSimulateDistress}
          onSimulateMedicineVerified={handleSimulateMedicineVerified}
          onSimulateMedicineMissed={handleSimulateMedicineMissed}
          onLoadSampleData={handleLoadSampleData}
          onResetDemo={handleResetDemo}
          escalationCountdown={escalationCountdown}
          escalationActive={escalationState.active && !escalationState.acknowledged}
          latestSmsToast={latestSmsToast}
          onDismissSmsToast={() => setLatestSmsToast(null)}
          onGoToFamilyPortal={() => {
            setLatestSmsToast(null);
            navigateTo('/family');
          }}
          debugInfo={debugInfo}
          offlineFallbackMode={offlineFallbackMode}
          onExitOfflineMode={() => {
            setOfflineFallbackMode(false);
            setApiNotice(null);
          }}
          onUpdateDebugDevices={(devices, errorText) =>
            setDebugInfo((prev) => ({
              ...prev,
              detectedDevices: devices,
              lastError: errorText,
              updatedAt: new Date().toISOString(),
            }))
          }
        />
      </div>
    );
  }

  const hasLinkedElderAccess = authSession?.linkedElderIds.includes(profile.id);

  return (
    <div className="min-h-screen bg-[#F5F8F7] text-[#102A2E] pb-24">
      <header className="sticky top-0 z-30 border-b border-[#DCE6E3] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:gap-8 sm:px-6">
          <span className="font-display text-lg font-bold tracking-tight text-[#0D262B] whitespace-nowrap shrink-0">
            ElderCare Family Portal
          </span>

          <nav className="flex items-center gap-5 overflow-x-auto sm:gap-7" aria-label="Family navigation">
            <button
              type="button"
              onClick={() => setFamilySubTab('dashboard')}
              className={`border-b-2 py-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                familySubTab === 'dashboard'
                  ? 'border-[#0F6E6E] text-[#0F6E6E]'
                  : 'border-transparent text-[#496A70] hover:text-[#0D262B]'
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setFamilySubTab('settings')}
              className={`border-b-2 py-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                familySubTab === 'settings'
                  ? 'border-[#0F6E6E] text-[#0F6E6E]'
                  : 'border-transparent text-[#496A70] hover:text-[#0D262B]'
              }`}
            >
              Settings & Consent
            </button>
            <button
              type="button"
              onClick={() => setHowItWorksOpen(true)}
              className="border-b-2 border-transparent py-1 text-sm font-semibold text-[#496A70] hover:text-[#0D262B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              How It Works
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 font-mono-tabular text-xs text-[#496A70]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
              <span>Saved · {lastSavedAt}</span>
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#C9DAD7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#102A2E] hover:bg-[#EFF6F5] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout ({authSession?.userName})</span>
            </button>
          </div>
        </div>
      </header>

      <main>
        {!hasLinkedElderAccess ? (
          <div className="mx-auto max-w-xl px-4 py-12 text-center">
            <h1 className="text-xl font-bold text-[#0D262B]">No linked elder found</h1>
            <p className="mt-2 text-sm text-[#496A70]">
              This family account does not have permission to view this elder profile.
            </p>
          </div>
        ) : familySubTab === 'dashboard' ? (
          <FamilyDashboard
            profile={profile}
            consent={consent}
            logs={logs}
            todayLog={todayLog}
            todayMedicineStatuses={todayMedicineStatuses}
            patterns={patterns}
            alerts={alerts}
            smsMessages={smsMessages}
            escalationState={escalationState}
            escalationCountdown={escalationCountdown}
            weeklyReport={weeklyReport}
            isGeneratingReport={isGeneratingReport}
            reportError={reportError}
            offlineFallbackMode={offlineFallbackMode}
            isReportCachedUpToDate={isReportCachedUpToDate}
            reportNotice={reportNotice}
            onAcknowledgeEscalation={handleAcknowledgeEscalation}
            onGenerateWeeklyReport={() => void handleGenerateWeeklyReport()}
            onLoadSampleData={handleLoadSampleData}
          />
        ) : (
          <SettingsConsent
            profile={profile}
            consent={consent}
            emailConfig={emailConfig}
            onUpdateProfile={setProfile}
            onUpdateConsent={setConsent}
            onUpdateEmailConfig={setEmailConfig}
            onExportData={handleExportDataJson}
            onDeleteAllData={handleDeleteAllData}
          />
        )}
      </main>

      <DemoControls
        demoMode={demoMode}
        onToggleDemoMode={() => setDemoMode((d) => !d)}
        onTriggerCheckIn={() => {
          handleTriggerCheckIn();
          navigateTo('/elder');
        }}
        onSimulateNoReply={handleSimulateNoReply}
        onSimulateScam={handleSimulateScam}
        onSimulateDistress={handleSimulateDistress}
        onSimulateMedicineVerified={handleSimulateMedicineVerified}
        onSimulateMedicineMissed={handleSimulateMedicineMissed}
        onLoadSampleData={handleLoadSampleData}
        onResetDemo={handleResetDemo}
        escalationCountdown={escalationCountdown}
        escalationActive={escalationState.active && !escalationState.acknowledged}
        latestSmsToast={latestSmsToast}
        onDismissSmsToast={() => setLatestSmsToast(null)}
        onGoToFamilyPortal={() => {
          setLatestSmsToast(null);
          setFamilySubTab('dashboard');
        }}
        debugInfo={debugInfo}
        offlineFallbackMode={offlineFallbackMode}
        onExitOfflineMode={() => {
          setOfflineFallbackMode(false);
          setApiNotice(null);
        }}
        onUpdateDebugDevices={(devices, errorText) =>
          setDebugInfo((prev) => ({
            ...prev,
            detectedDevices: devices,
            lastError: errorText,
            updatedAt: new Date().toISOString(),
          }))
        }
      />

      <HowItWorksModal open={howItWorksOpen} onClose={() => setHowItWorksOpen(false)} />
    </div>
  );
}
