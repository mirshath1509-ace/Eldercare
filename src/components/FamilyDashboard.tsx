import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  CheckCircle2,
  AlertTriangle,
  OctagonAlert,
  Utensils,
  Pill,
  Moon,
  Smile,
  Activity,
  FileText,
  MessageSquare,
  ShieldAlert,
  Clock,
  PhoneCall,
  UserCheck,
  Check,
  Mail,
} from 'lucide-react';
import type {
  AlertEvent,
  ConsentSettings,
  DailyLogEntry,
  ElderProfile,
  EscalationState,
  EscalationStep,
  FamilySmsMessage,
  MedicineStatusEntry,
  PatternFlag,
  WeeklyReportData,
} from '../types';
import { NON_DIAGNOSIS_DISCLAIMER, getResponsiblePrimaryRecipient } from '../utils/agentEngine';

interface FamilyDashboardProps {
  profile: ElderProfile;
  consent: ConsentSettings;
  logs: DailyLogEntry[];
  todayLog: DailyLogEntry | undefined;
  todayMedicineStatuses: MedicineStatusEntry[];
  patterns: PatternFlag[];
  alerts: AlertEvent[];
  smsMessages: FamilySmsMessage[];
  escalationState: EscalationState;
  escalationCountdown: number | null;
  weeklyReport: WeeklyReportData | null;
  isGeneratingReport: boolean;
  reportError: string | null;
  offlineFallbackMode?: boolean;
  isReportCachedUpToDate?: boolean;
  reportNotice?: string | null;
  onAcknowledgeEscalation: () => void;
  onGenerateWeeklyReport: () => void;
  onLoadSampleData: () => void;
}

function getConcernBadge(level: 'green' | 'yellow' | 'red') {
  if (level === 'red') {
    return {
      label: 'Red — Urgent Attention',
      bg: 'bg-[#FEE2E2]',
      text: 'text-[#991B1B]',
      border: 'border-[#FCA5A5]',
      Icon: OctagonAlert,
    };
  }
  if (level === 'yellow') {
    return {
      label: 'Yellow — Watch Closely',
      bg: 'bg-[#FEF3C7]',
      text: 'text-[#92400E]',
      border: 'border-[#FCD34D]',
      Icon: AlertTriangle,
    };
  }
  return {
    label: 'Green — All Steady',
    bg: 'bg-[#DCFCE7]',
    text: 'text-[#166534]',
    border: 'border-[#86EFAC]',
    Icon: CheckCircle2,
  };
}

function formatMedStatusText(entry: MedicineStatusEntry | undefined): {
  label: string;
  isOk: boolean;
  tone: 'green' | 'amber' | 'red';
} {
  if (!entry) return { label: 'Pending', isOk: false, tone: 'amber' };
  switch (entry.verificationStatus) {
    case 'likely_camera':
      return { label: 'Likely taken (camera)', isOk: true, tone: 'green' };
    case 'unclear_retry':
      return { label: 'Unclear - asked to retry', isOk: false, tone: 'amber' };
    case 'not_seen':
      return { label: 'Not seen', isOk: false, tone: 'red' };
    case 'self_reported':
      return { label: 'Self-reported only', isOk: true, tone: 'green' };
    case 'missed':
      return { label: 'Missed', isOk: false, tone: 'red' };
    default:
      return entry.taken
        ? { label: 'Self-reported only', isOk: true, tone: 'green' }
        : { label: 'Missed / Pending', isOk: false, tone: 'amber' };
  }
}

export const FamilyDashboard: React.FC<FamilyDashboardProps> = ({
  profile,
  consent,
  logs,
  todayLog,
  todayMedicineStatuses,
  patterns,
  alerts,
  smsMessages,
  escalationState,
  escalationCountdown,
  weeklyReport,
  isGeneratingReport,
  reportError,
  offlineFallbackMode = false,
  isReportCachedUpToDate = false,
  reportNotice = null,
  onAcknowledgeEscalation,
  onGenerateWeeklyReport,
  onLoadSampleData,
}) => {
  const [familyAvatarFailed, setFamilyAvatarFailed] = useState(false);

  const sortedLogs = [...logs].sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
  const latestLog = todayLog || sortedLogs[sortedLogs.length - 1];
  const primaryRecipient = getResponsiblePrimaryRecipient(profile);

  const chartData = sortedLogs.map((log) => ({
    dateLabel: log.date.slice(5),
    mood: consent.shareMoodAndMealsWithChild ? log.mood : null,
    concernScore: log.concern_level === 'red' ? 3 : log.concern_level === 'yellow' ? 2 : 1,
  }));

  const concernInfo = getConcernBadge(latestLog?.concern_level ?? 'green');
  const ConcernIcon = concernInfo.Icon;

  const activeMedStatuses = todayLog
    ? todayLog.medicines_taken
    : todayMedicineStatuses.length > 0
    ? todayMedicineStatuses
    : latestLog?.medicines_taken || [];

  const takenCount = activeMedStatuses.filter((m) => m.taken).length;
  const totalMeds = profile.medicines.length;

  const escalationSteps = [
    {
      step: 1 as EscalationStep,
      title: 'Step 1 · Retry Elder',
      desc: 'No reply to daily check-in → Send gentle retry prompt',
    },
    {
      step: 2 as EscalationStep,
      title: 'Step 2 · Alert Child / Responsible Contact',
      desc: `Still no reply → Alert ${primaryRecipient.name} (${primaryRecipient.relation}) via in-app & email`,
    },
    {
      step: 3 as EscalationStep,
      title: 'Step 3 · Alert Backup Contact',
      desc: `Still no reply → Alert ${profile.backupContact.name} (${profile.backupContact.relation})`,
    },
    {
      step: 4 as EscalationStep,
      title: 'Step 4 · Emergency Escalation (Persistent)',
      desc: 'Show 112 banner, log simulated dispatch, email all emergency contacts, repeat alerts until acknowledged',
    },
  ];

  const isStep4Active = escalationState.active && escalationState.step === 4 && !escalationState.acknowledged;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Step 4 Full-Width Red Emergency Banner */}
      {isStep4Active && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border-2 border-[#B91C1C] bg-[#B91C1C] p-5 sm:p-6 text-white shadow-lg"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <OctagonAlert className="h-9 w-9 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-xl font-bold sm:text-2xl">
                  Emergency: recommend calling 112
                </h2>
                <p className="mt-1 text-sm sm:text-base text-[#FEE2E2]">
                  {escalationState.triggerReason || `Urgent escalation active for ${profile.name}.`} Alerts repeat automatically until a family member taps Acknowledge.
                  {escalationCountdown !== null && ` Next repeat alert in ${escalationCountdown}s.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="tel:112"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-base font-bold text-[#991B1B] hover:bg-[#FEE2E2] transition-colors"
              >
                <PhoneCall className="h-5 w-5" />
                <span>Call 112</span>
              </a>
              <a
                href={`tel:${profile.phone.replace(/\s+/g, '')}`}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-white bg-[#991B1B] px-5 py-2.5 text-base font-bold text-white hover:bg-[#7F1D1D] transition-colors"
              >
                <PhoneCall className="h-5 w-5" />
                <span>Call elder</span>
              </a>
              <button
                type="button"
                onClick={onAcknowledgeEscalation}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0D262B] px-5 py-2.5 text-base font-bold text-white hover:bg-[#173D44] cursor-pointer"
              >
                <Check className="h-5 w-5" />
                <span>Acknowledge</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Action Header */}
      <div className="flex flex-col gap-4 border-b border-[#DCE6E3] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#496A70]">
            Linked Elder: {profile.name} · Primary contact: {primaryRecipient.name}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-[#0D262B] sm:text-3xl">
              Family Wellness Dashboard
            </h1>
            {offlineFallbackMode && (
              <span className="rounded-lg border border-[#FCD34D] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#78350F]">
                AI limit reached, using basic mode
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {logs.length === 0 && (
            <button
              type="button"
              onClick={onLoadSampleData}
              className="min-h-[44px] rounded-xl border border-[#C9DAD7] bg-white px-4 py-2 text-sm font-semibold text-[#102A2E] hover:bg-[#EFF6F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Load 7 Days Sample Data
            </button>
          )}
          <button
            type="button"
            disabled={isGeneratingReport || logs.length === 0}
            onClick={onGenerateWeeklyReport}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F6E6E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0B5757] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="h-4 w-4" />
            <span>
              {isGeneratingReport
                ? 'Generating Report...'
                : isReportCachedUpToDate && weeklyReport
                ? `View Cached Weekly Report (${profile.familyReportLanguage})`
                : `Generate Weekly Report (${profile.familyReportLanguage})`}
            </span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {!latestLog ? (
        <div className="mt-6 rounded-2xl border border-[#D4E2DF] bg-white p-8 text-center">
          <h2 className="text-xl font-bold text-[#0D262B]">No daily check-in logs recorded yet</h2>
          <p className="mx-auto mt-2 max-w-xl text-base text-[#496A70]">
            Once {profile.name} completes a check-in or you load 7 days of sample data, today&apos;s snapshot, mood trends, medicine log, and pattern alerts appear here.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onLoadSampleData}
              className="min-h-[44px] rounded-xl bg-[#0F6E6E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B5757] cursor-pointer"
            >
              Load 7 Days of Sample Data
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Snapshot Grid */}
          <section className="mt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-bold text-[#0D262B]">
                  {todayLog ? "Today's Snapshot" : `Latest Snapshot (${latestLog.date})`}
                </h2>
                {latestLog.analysisMode === 'basic' && (
                  <span className="rounded-md border border-[#FCD34D] bg-[#FFFBEB] px-2 py-0.5 text-xs font-semibold text-[#78350F]">
                    basic, not AI-analysed
                  </span>
                )}
              </div>
              <span className="font-mono-tabular text-xs text-[#557479]">
                Updated {new Date(latestLog.updatedAt).toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {/* Concern Level */}
              <div className={`rounded-2xl border p-5 ${concernInfo.border} ${concernInfo.bg}`}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#1E3A3F]">Concern Level</span>
                  <ConcernIcon className={`h-5 w-5 ${concernInfo.text}`} />
                </div>
                <p className={`mt-2 text-xl font-bold ${concernInfo.text}`}>
                  {concernInfo.label}
                </p>
                <p className="mt-1 text-sm text-[#2D484D]">
                  Distress: <span className="font-semibold capitalize">{latestLog.distress_level}</span>
                  {latestLog.scam_mentioned ? ' · Scam attempt flagged' : ''}
                </p>
              </div>

              {/* Mood (consent gated) */}
              <div className="rounded-2xl border border-[#D4E2DF] bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#496A70]">Mood Score</span>
                  <Smile className="h-5 w-5 text-[#0F6E6E]" />
                </div>
                <p className="font-mono-tabular mt-2 text-2xl font-bold text-[#0D262B]">
                  {consent.shareMoodAndMealsWithChild
                    ? `${latestLog.mood} / 5`
                    : 'Hidden by consent'}
                </p>
                <p className="mt-1 text-sm text-[#496A70]">
                  {!consent.shareMoodAndMealsWithChild
                    ? 'Mood sharing is disabled by elder consent settings'
                    : latestLog.loneliness_noted
                    ? 'Mentioned missing family / feeling lonely'
                    : 'No loneliness distress noted'}
                </p>
              </div>

              {/* Meals (consent gated) */}
              <div className="rounded-2xl border border-[#D4E2DF] bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#496A70]">Meals Eaten</span>
                  <Utensils className="h-5 w-5 text-[#0F6E6E]" />
                </div>
                <p className="mt-2 text-xl font-bold text-[#0D262B]">
                  {consent.shareMoodAndMealsWithChild
                    ? latestLog.meals_eaten.length > 0
                      ? latestLog.meals_eaten.join(', ')
                      : 'None confirmed'
                    : 'Hidden by consent'}
                </p>
                <p className="mt-1 text-sm text-[#496A70]">
                  Usual breakfast {profile.breakfastTime} · Lunch {profile.lunchTime}
                </p>
              </div>

              {/* Medicines */}
              <div className="rounded-2xl border border-[#D4E2DF] bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#496A70]">Medicines Today</span>
                  <Pill className="h-5 w-5 text-[#0F6E6E]" />
                </div>
                <p className="font-mono-tabular mt-2 text-2xl font-bold text-[#0D262B]">
                  {takenCount} / {totalMeds} confirmed
                </p>
                <p className="mt-1 text-sm text-[#496A70]">
                  {totalMeds - takenCount > 0
                    ? `${totalMeds - takenCount} missed or unverified`
                    : 'All scheduled doses confirmed'}
                </p>
              </div>

              {/* Sleep */}
              <div className="rounded-2xl border border-[#D4E2DF] bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#496A70]">Sleep Quality</span>
                  <Moon className="h-5 w-5 text-[#0F6E6E]" />
                </div>
                <p className="mt-2 text-xl font-bold capitalize text-[#0D262B]">
                  {consent.shareMoodAndMealsWithChild ? latestLog.sleep_quality : 'Hidden by consent'}
                </p>
                <p className="mt-1 text-sm text-[#496A70]">
                  Confusion signs: {latestLog.confusion_signs ? 'Observed' : 'None observed'}
                </p>
              </div>

              {/* Pain / Symptoms */}
              <div className="rounded-2xl border border-[#D4E2DF] bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#496A70]">Pain & Symptoms</span>
                  <Activity className="h-5 w-5 text-[#0F6E6E]" />
                </div>
                <p className="mt-2 text-lg font-bold text-[#0D262B]">
                  {latestLog.symptoms.length > 0 ? latestLog.symptoms.join(', ') : 'None reported'}
                </p>
                <p className="mt-1 text-sm text-[#496A70] truncate" title={latestLog.summary}>
                  {latestLog.summary}
                </p>
              </div>
            </div>

            {/* Caring Daily Snapshot Message */}
            <div className="mt-4 rounded-2xl border border-[#D4E2DF] bg-white p-5">
              <p className="text-sm font-semibold text-[#0F6E6E]">
                Daily Family Snapshot Message
              </p>
              <p className="mt-1.5 text-base leading-relaxed text-[#102A2E]">
                {consent.shareMoodAndMealsWithChild
                  ? latestLog.daily_family_message
                  : `Routine safety check-in completed for ${profile.name}. Detailed mood & meal notes are hidden by elder's consent preferences.`}
              </p>
              <p className="mt-2 text-xs text-[#557479]">{NON_DIAGNOSIS_DISCLAIMER}</p>
            </div>
          </section>

          {/* Pattern Detection & Drift Flags */}
          <section className="mt-6 rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#0D262B]">
                  7-Day Pattern Detection & Drift Analysis
                </h2>
                <p className="text-sm text-[#496A70]">
                  Compares today with the last 7 days to catch gradual changes early
                </p>
              </div>
              <span className="font-mono-tabular text-xs font-medium text-[#496A70]">
                {patterns.length} pattern{patterns.length === 1 ? '' : 's'} flagged
              </span>
            </div>

            {patterns.length === 0 ? (
              <div className="mt-4 rounded-xl border border-[#CBE5D6] bg-[#F2FBF6] p-4 text-sm font-medium text-[#166534]">
                No concerning multi-day drift detected across meals, mood, medicines, or clarity.
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                {patterns.map((p) => (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-4 ${
                      p.severity === 'red'
                        ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#7F1D1D]'
                        : 'border-[#FCD34D] bg-[#FFFBEB] text-[#78350F]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-base">
                      {p.severity === 'red' ? (
                        <OctagonAlert className="h-5 w-5 text-[#B91C1C] shrink-0" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-[#B45309] shrink-0" />
                      )}
                      <span>{p.title}</span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed">{p.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Main 2-column Grid: Chart + Medicine Log & Escalation + SMS Preview */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* 7-Day Mood & Concern Trend Chart */}
          <section className="rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#0D262B]">7-Day Mood & Concern Trend</h2>
                <p className="text-sm text-[#496A70]">
                  Mood (1–5) alongside Concern Level (1 = Green, 2 = Yellow, 3 = Red)
                </p>
              </div>
            </div>

            {chartData.length === 0 ? (
              <p className="py-12 text-center text-sm text-[#557479]">
                Load sample data or complete check-ins to populate the 7-day trend chart.
              </p>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="moodFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0F6E6E" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#0F6E6E" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4EEEC" />
                    <XAxis dataKey="dateLabel" tick={{ fontSize: 12, fill: '#496A70' }} />
                    <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 12, fill: '#496A70' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#D4E2DF',
                        fontSize: '13px',
                      }}
                    />
                    {consent.shareMoodAndMealsWithChild && (
                      <Area
                        type="monotone"
                        dataKey="mood"
                        name="Mood (1-5)"
                        stroke="#0F6E6E"
                        strokeWidth={2.5}
                        fill="url(#moodFill)"
                      />
                    )}
                    <Line
                      type="monotone"
                      dataKey="concernScore"
                      name="Concern (1=G, 2=Y, 3=R)"
                      stroke="#D97706"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Medicine Log */}
          <section className="rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#0D262B]">Medicine & Camera Verification Log</h2>
                <p className="text-sm text-[#496A70]">
                  Best-effort camera checks and self-reported status
                  {!consent.shareMedicinesWithDoctor ? ' · Doctor sharing paused by consent' : ''}
                </p>
              </div>
              <span className="font-mono-tabular text-sm font-semibold text-[#0F6E6E]">
                {takenCount}/{totalMeds} today
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4EEEC] text-xs font-semibold text-[#557479]">
                    <th className="py-2.5 pr-3">Medicine</th>
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Verification Status</th>
                    <th className="py-2.5 pl-3 text-right">7-Day Adherence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF4F2] text-sm">
                  {profile.medicines.map((med) => {
                    const todayEntry = activeMedStatuses.find(
                      (m) => m.medicineId === med.id || m.medicineName === med.name
                    );
                    const medBadge = formatMedStatusText(todayEntry);
                    const historyForMed = sortedLogs
                      .map((l) =>
                        l.medicines_taken.find(
                          (m) => m.medicineId === med.id || m.medicineName === med.name
                        )
                      )
                      .filter(Boolean);
                    const takenHistory = historyForMed.filter((m) => m?.taken).length;
                    const pct =
                      historyForMed.length > 0
                        ? Math.round((takenHistory / historyForMed.length) * 100)
                        : 0;

                    return (
                      <tr key={med.id} className="hover:bg-[#F8FBFA]">
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-[#0D262B]">{med.name}</div>
                          <div className="text-xs text-[#557479]">{med.dosage}</div>
                          {todayEntry?.verificationReason && (
                            <div className="mt-0.5 text-xs text-[#3F6268]">
                              {todayEntry.verificationReason}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-[#3F6268]">{med.time}</td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold ${
                              medBadge.tone === 'green'
                                ? 'text-[#15803D]'
                                : medBadge.tone === 'red'
                                ? 'text-[#B91C1C]'
                                : 'text-[#B45309]'
                            }`}
                          >
                            {medBadge.tone === 'green' ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 shrink-0" />
                            )}
                            <span>{medBadge.label}</span>
                          </span>
                        </td>
                        <td className="py-3 pl-3 text-right font-mono-tabular font-semibold text-[#0D262B]">
                          {historyForMed.length > 0 ? `${pct}% (${takenHistory}/${historyForMed.length})` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* Persistent Escalation Ladder State Machine */}
          <section className="rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#0D262B]">Escalation Ladder</h2>
                <p className="text-sm text-[#496A70]">
                  Runs persistently until acknowledged
                </p>
              </div>
              {escalationCountdown !== null && escalationState.active && !escalationState.acknowledged && (
                <span className="font-mono-tabular text-xs font-bold text-[#B45309]">
                  Next alert in {escalationCountdown}s
                </span>
              )}
            </div>

            {escalationState.acknowledged && escalationState.acknowledgedBy && (
              <div className="mt-3 rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-3.5 py-2.5 text-xs font-semibold text-[#166534]">
                Acknowledged by {escalationState.acknowledgedBy} at{' '}
                {escalationState.acknowledgedAt
                  ? new Date(escalationState.acknowledgedAt).toLocaleTimeString()
                  : ''}
              </div>
            )}

            <ol className="mt-4 space-y-2.5">
              {escalationSteps.map((item) => {
                const isActive = escalationState.active && escalationState.step === item.step && !escalationState.acknowledged;
                const isPassed =
                  (escalationState.active || escalationState.acknowledged) &&
                  escalationState.step > item.step;
                const isEmergency = item.step === 4 && isActive;

                return (
                  <li
                    key={item.step}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      isEmergency
                        ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#7F1D1D]'
                        : isActive
                        ? 'border-[#D97706] bg-[#FFFBEB] text-[#78350F]'
                        : isPassed
                        ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                        : 'border-[#E4EEEC] bg-[#F8FBFA] text-[#3F6268]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold">{item.title}</span>
                      {isActive && (
                        <span className="text-xs font-bold uppercase tracking-wide">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed">{item.desc}</p>
                  </li>
                );
              })}
            </ol>

            {escalationState.active && !escalationState.acknowledged && (
              <button
                type="button"
                onClick={onAcknowledgeEscalation}
                className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0D262B] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#173D44] cursor-pointer"
              >
                <Check className="h-4 w-4" />
                <span>Acknowledge & Stop Escalation</span>
              </button>
            )}
          </section>

          {/* Family SMS / Chat Message Preview */}
          <section className="rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-3 border-b border-[#E4EEEC] pb-3">
              {!familyAvatarFailed ? (
                <img
                  src="/src/assets/images/family_contact_avatar_1795697526258.jpg"
                  alt={`${primaryRecipient.name} avatar`}
                  referrerPolicy="no-referrer"
                  onError={() => setFamilyAvatarFailed(true)}
                  className="h-11 w-11 rounded-full object-cover border border-[#D4E2DF]"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E4F1EE] text-[#0F6E6E]">
                  <UserCheck className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <MessageSquare className="h-4 w-4 text-[#0F6E6E]" />
                  <h2 className="text-base font-bold text-[#0D262B] truncate">
                    Family SMS / Chat Preview
                  </h2>
                </div>
                <p className="text-xs text-[#496A70] truncate">
                  Live inbox for {primaryRecipient.name} ({primaryRecipient.phone})
                </p>
              </div>
            </div>

            {smsMessages.length === 0 ? (
              <p className="text-sm text-[#557479]">
                Messages sent to family members will appear here as chat bubbles.
              </p>
            ) : (
              <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                {smsMessages.map((sms) => (
                  <div
                    key={sms.id}
                    className={`rounded-2xl rounded-tl-sm border p-3.5 ${
                      sms.severity === 'red'
                        ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#7F1D1D]'
                        : sms.severity === 'yellow'
                        ? 'border-[#FCD34D] bg-[#FFFBEB] text-[#78350F]'
                        : 'border-[#CFE2DF] bg-[#EFF6F5] text-[#102A2E]'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold">
                        To: {sms.recipientName} ({sms.recipientRole})
                      </span>
                      <span className="font-mono-tabular opacity-80">
                        {new Date(sms.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed">{sms.message}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Alerts Timeline */}
      <section className="mt-6 rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-[#0F6E6E]" />
            <h2 className="text-lg font-bold text-[#0D262B]">Alerts & Delivery Timeline</h2>
          </div>
          <span className="font-mono-tabular text-xs text-[#557479]">
            {alerts.length} recorded event{alerts.length === 1 ? '' : 's'}
          </span>
        </div>

        {alerts.length === 0 ? (
          <p className="text-sm text-[#557479]">
            No escalations or safety alerts triggered yet.
          </p>
        ) : (
          <div className="divide-y divide-[#EEF4F2]">
            {alerts.map((al) => {
              const badge = getConcernBadge(al.level);
              return (
                <div
                  key={al.id}
                  className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span className={badge.text}>{badge.label}</span>
                      <span aria-hidden="true" className="text-[#94A9AD]">·</span>
                      <span className="text-[#3F6268]">
                        Step {al.escalationStep || 1}
                      </span>
                      <span aria-hidden="true" className="text-[#94A9AD]">·</span>
                      <span className="text-[#3F6268]">
                        Notified: {al.notifiedContacts.join(', ') || 'Elder retry'}
                      </span>
                      <span aria-hidden="true" className="text-[#94A9AD]">·</span>
                      <span className="inline-flex items-center gap-1 text-[#0F6E6E]">
                        <Mail className="h-3.5 w-3.5" />
                        <span>{al.channel}</span>
                      </span>
                      <span aria-hidden="true" className="text-[#94A9AD]">·</span>
                      <span
                        className={
                          al.status === 'failed'
                            ? 'text-[#B91C1C]'
                            : al.status === 'acknowledged'
                            ? 'text-[#15803D]'
                            : 'text-[#0F6E6E]'
                        }
                      >
                        Status: {al.status}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#0D262B]">{al.reason}</p>
                    <p className="text-sm text-[#496A70]">Agent action: {al.actionTaken}</p>
                    {al.errorDetail && (
                      <p className="text-xs font-medium text-[#B91C1C]">
                        Email delivery note: {al.errorDetail}
                      </p>
                    )}
                    {al.acknowledgedBy && (
                      <p className="text-xs font-medium text-[#15803D]">
                        Acknowledged by {al.acknowledgedBy} at{' '}
                        {al.acknowledgedAt ? new Date(al.acknowledgedAt).toLocaleString() : ''}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 font-mono-tabular text-xs text-[#557479] shrink-0">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{new Date(al.timestamp).toLocaleString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Weekly Report Output */}
      {(reportError || reportNotice || isGeneratingReport || weeklyReport) && (
        <section className="mt-6 rounded-2xl border border-[#B8D4CE] bg-white p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4EEEC] pb-4">
            <div>
              <p className="text-xs font-semibold text-[#0F6E6E]">
                {weeklyReport?.analysisMode === 'basic'
                  ? `Basic Weekly Family Report (${weeklyReport.reportLanguage} · basic, not AI-analysed)`
                  : `AI-Generated Weekly Family Report (${weeklyReport?.reportLanguage || profile.familyReportLanguage})`}
              </p>
              <h2 className="mt-1 text-xl font-bold text-[#0D262B]">
                {isGeneratingReport
                  ? 'Preparing weekly summary from 7-day logs...'
                  : weeklyReport?.headline || 'Weekly Wellness Summary'}
              </h2>
            </div>
            {weeklyReport && !isGeneratingReport && (
              <span
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                  isReportCachedUpToDate
                    ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                    : 'border-[#FCD34D] bg-[#FFFBEB] text-[#78350F]'
                }`}
              >
                {isReportCachedUpToDate
                  ? 'Cached · Up to date'
                  : 'New data added — click Generate to refresh'}
              </span>
            )}
          </div>

          {reportNotice && (
            <div className="mt-4 rounded-xl border border-[#CFE2DF] bg-[#EFF6F5] p-3.5 text-sm text-[#0D262B]">
              {reportNotice}
            </div>
          )}

          {reportError && (
            <div className="mt-4 rounded-xl border border-[#F59E0B] bg-[#FFFBEB] p-4 text-sm text-[#78350F]">
              {reportError}
            </div>
          )}

          {isGeneratingReport && (
            <div className="mt-4 space-y-3">
              <div className="h-5 w-3/4 animate-pulse rounded bg-[#E6EFED]" />
              <div className="h-16 w-full animate-pulse rounded bg-[#E6EFED]" />
              <div className="h-16 w-full animate-pulse rounded bg-[#E6EFED]" />
            </div>
          )}

          {weeklyReport && !isGeneratingReport && (
            <div className="mt-5 space-y-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-[#E4EEEC] bg-[#F8FBFA] p-4">
                  <h3 className="text-sm font-bold text-[#0D262B]">Mental Health Signals</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#334E53]">
                    {weeklyReport.mentalHealthSignals}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E4EEEC] bg-[#F8FBFA] p-4">
                  <h3 className="text-sm font-bold text-[#0D262B]">Physical Health Signals</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#334E53]">
                    {weeklyReport.physicalHealthSignals}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E4EEEC] bg-[#F8FBFA] p-4">
                  <h3 className="text-sm font-bold text-[#0D262B]">Medicine Adherence</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#334E53]">
                    {weeklyReport.medicineAdherence}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E4EEEC] bg-[#F8FBFA] p-4">
                  <h3 className="text-sm font-bold text-[#0D262B]">Trends & Pattern Drift</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#334E53]">
                    {weeklyReport.trendsAndDrift}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-4">
                <h3 className="text-sm font-bold text-[#92400E]">Things to Watch</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#78350F]">
                  {weeklyReport.thingsToWatch.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[#D4E2DF] bg-[#F2F7F6] px-4 py-3 text-xs font-medium text-[#3F6268]">
                <strong>Important Notice:</strong> {weeklyReport.disclaimer}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
