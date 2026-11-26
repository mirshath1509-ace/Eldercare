export type SupportedLanguage = 'English' | 'Tamil' | 'Hindi' | 'Telugu' | 'Malayalam';

export type ConcernLevel = 'green' | 'yellow' | 'red';
export type SleepQuality = 'good' | 'fair' | 'poor' | 'unknown';
export type DistressLevel = 'none' | 'mild' | 'moderate' | 'severe';
export type EscalationStep = 0 | 1 | 2 | 3 | 4;

export type CheckInTopicId = 'meals' | 'medicines' | 'sleep' | 'pain' | 'mood' | 'loneliness';

export interface CheckInChecklistItem {
  id: CheckInTopicId;
  label: string;
  answered: boolean;
  answerSummary?: string;
}

export type MedicineVerificationStatus =
  | 'pending'
  | 'likely_camera'
  | 'unclear_retry'
  | 'not_seen'
  | 'self_reported'
  | 'missed';

export interface MedicineItem {
  id: string;
  name: string;
  time: string;
  dosage: string;
  description?: string;
}

export interface ContactPerson {
  name: string;
  relation: string;
  phone: string;
  email: string;
  isEmergency: boolean;
}

export interface EmailJsConfig {
  serviceId: string;
  templateId: string;
  publicKey: string;
}

export interface ElderProfile {
  id: string;
  name: string;
  phone: string;
  preferredLanguage: SupportedLanguage;
  familyReportLanguage: SupportedLanguage;
  wakeTime: string;
  breakfastTime: string;
  lunchTime: string;
  dinnerTime: string;
  medicines: MedicineItem[];
  primaryChild: ContactPerson;
  backupContact: ContactPerson;
  doctor: ContactPerson;
  responsibleFallback: 'backup' | 'doctor';
}

export interface ConsentSettings {
  shareMoodAndMealsWithChild: boolean;
  shareMedicinesWithDoctor: boolean;
  shareAlertsWithBackup: boolean;
  scamShieldAutoAlert: boolean;
  voiceReadAloud: boolean;
  cameraVerificationEnabled: boolean;
}

export interface ChatMessage {
  id: string;
  sender: 'agent' | 'elder';
  text: string;
  timestamp: string;
  language: SupportedLanguage;
  topic?: CheckInTopicId | 'complete' | 'safety';
  scamWarning?: boolean;
  emergencyWarning?: boolean;
}

export interface MedicineStatusEntry {
  medicineId: string;
  medicineName: string;
  scheduledTime: string;
  taken: boolean;
  verificationStatus?: MedicineVerificationStatus;
  confidence?: number;
  verificationReason?: string;
  verifiedAt?: string;
  retryUsed?: boolean;
  notes?: string;
}

export interface DailyLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mood: number; // 1-5
  meals_eaten: string[];
  medicines_taken: MedicineStatusEntry[];
  sleep_quality: SleepQuality;
  symptoms: string[];
  confusion_signs: boolean;
  scam_mentioned: boolean;
  distress_level: DistressLevel;
  concern_level: ConcernLevel;
  summary: string;
  daily_family_message: string;
  loneliness_noted?: boolean;
  analysisMode?: 'ai' | 'basic';
  updatedAt: string;
}

export interface PatternFlag {
  id: string;
  type: 'meals' | 'mood' | 'medicines' | 'confusion' | 'loneliness';
  severity: 'yellow' | 'red';
  title: string;
  detail: string;
}

export type AlertChannel = 'in-app' | 'email' | 'in-app + email' | 'simulated-dispatch';
export type AlertDeliveryStatus = 'sent' | 'failed' | 'acknowledged';

export interface AlertEvent {
  id: string;
  timestamp: string;
  level: ConcernLevel;
  escalationStep: EscalationStep;
  reason: string;
  actionTaken: string;
  notifiedContacts: string[];
  channel: AlertChannel;
  status: AlertDeliveryStatus;
  errorDetail?: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
}

export interface EscalationState {
  active: boolean;
  step: EscalationStep;
  triggerReason: string;
  startedAt: string | null;
  nextEscalationAt: number | null;
  acknowledged: boolean;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  repeatCount: number;
}

export interface FamilySmsMessage {
  id: string;
  timestamp: string;
  recipientName: string;
  recipientRole: string;
  recipientPhone: string;
  severity: ConcernLevel;
  message: string;
  isUrgent: boolean;
}

export interface WeeklyReportData {
  generatedAt: string;
  periodLabel: string;
  reportLanguage: SupportedLanguage;
  headline: string;
  mentalHealthSignals: string;
  physicalHealthSignals: string;
  medicineAdherence: string;
  trendsAndDrift: string;
  thingsToWatch: string[];
  disclaimer: string;
  analysisMode?: 'ai' | 'basic';
  sourceSignature?: string;
}

export type UserRole = 'elder' | 'family' | null;

export interface AuthSession {
  role: UserRole;
  userName: string;
  linkedElderIds: string[];
  authMethod: 'demo-pin' | 'elder-tap';
  loggedInAt: string;
}

export interface DebugLogInfo {
  lastPrompt: string;
  lastRawResponse: string;
  answeredTopics: CheckInTopicId[];
  unansweredTopics: CheckInTopicId[];
  lastError: string | null;
  detectedDevices: string[];
  updatedAt: string | null;
  apiCallsToday: number;
}

