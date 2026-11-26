import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  Save,
  Check,
  ShieldCheck,
  AlertTriangle,
  Download,
  Mail,
  Send,
} from 'lucide-react';
import type {
  ConsentSettings,
  ElderProfile,
  EmailJsConfig,
  MedicineItem,
  SupportedLanguage,
} from '../types';
import { sendFamilyEmails } from '../utils/emailService';
import { getResponsiblePrimaryRecipient } from '../utils/agentEngine';

interface SettingsConsentProps {
  profile: ElderProfile;
  consent: ConsentSettings;
  emailConfig: EmailJsConfig;
  onUpdateProfile: (next: ElderProfile) => void;
  onUpdateConsent: (next: ConsentSettings) => void;
  onUpdateEmailConfig: (next: EmailJsConfig) => void;
  onExportData: () => void;
  onDeleteAllData: () => void;
}

const LANGUAGES: SupportedLanguage[] = ['English', 'Tamil', 'Hindi', 'Telugu', 'Malayalam'];

export const SettingsConsent: React.FC<SettingsConsentProps> = ({
  profile,
  consent,
  emailConfig,
  onUpdateProfile,
  onUpdateConsent,
  onUpdateEmailConfig,
  onExportData,
  onDeleteAllData,
}) => {
  const [draft, setDraft] = useState<ElderProfile>(profile);
  const [emailDraft, setEmailDraft] = useState<EmailJsConfig>(emailConfig);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [newMedName, setNewMedName] = useState('');
  const [newMedTime, setNewMedTime] = useState('08:30');
  const [newMedDosage, setNewMedDosage] = useState('');
  const [newMedDesc, setNewMedDesc] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [testEmailStatus, setTestEmailStatus] = useState<{
    type: 'idle' | 'sending' | 'success' | 'error';
    message?: string;
  }>({ type: 'idle' });

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  useEffect(() => {
    setEmailDraft(emailConfig);
  }, [emailConfig]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(draft);
    onUpdateEmailConfig(emailDraft);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2500);
  };

  const handleAddMedicine = () => {
    if (!newMedName.trim()) return;
    const nextMed: MedicineItem = {
      id: `med-${Date.now()}`,
      name: newMedName.trim(),
      time: newMedTime,
      dosage: newMedDosage.trim() || '1 tablet',
      description: newMedDesc.trim() || undefined,
    };
    const nextProfile = { ...draft, medicines: [...draft.medicines, nextMed] };
    setDraft(nextProfile);
    onUpdateProfile(nextProfile);
    setNewMedName('');
    setNewMedDosage('');
    setNewMedDesc('');
  };

  const handleRemoveMedicine = (id: string) => {
    const nextProfile = {
      ...draft,
      medicines: draft.medicines.filter((m) => m.id !== id),
    };
    setDraft(nextProfile);
    onUpdateProfile(nextProfile);
  };

  const toggleConsent = (key: keyof ConsentSettings) => {
    onUpdateConsent({
      ...consent,
      [key]: !consent[key],
    });
  };

  const handleSendTestEmail = async () => {
    onUpdateProfile(draft);
    onUpdateEmailConfig(emailDraft);
    setTestEmailStatus({ type: 'sending' });

    const recipient = getResponsiblePrimaryRecipient(draft);
    const result = await sendFamilyEmails({
      config: emailDraft,
      recipients: [recipient],
      elderName: draft.name,
      subject: `[ElderCare] Test Alert for ${draft.name}`,
      whatHappened: 'This is a test email from ElderCare Companion Settings.',
      observation: 'EmailJS configuration check triggered by family caregiver.',
      actionAlreadyTaken: 'Verified recipient routing and disclaimer footer.',
    });

    if (result.success) {
      setTestEmailStatus({
        type: 'success',
        message: `Test email sent to ${result.sentTo.join(', ')}`,
      });
    } else {
      setTestEmailStatus({
        type: 'error',
        message: result.errorMessage || 'Failed to send test email.',
      });
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE6E3] pb-5">
        <div>
          <p className="text-sm font-medium text-[#496A70]">
            Family Role Controls · Profile, EmailJS & Privacy
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0D262B] sm:text-3xl">
            Settings and Consent
          </h1>
        </div>
        <button
          type="button"
          onClick={onExportData}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C9DAD7] bg-white px-4 py-2 text-sm font-semibold text-[#102A2E] hover:bg-[#EFF6F5] cursor-pointer"
        >
          <Download className="h-4 w-4 text-[#0F6E6E]" />
          <span>Export data (JSON)</span>
        </button>
      </div>

      <form onSubmit={handleSaveProfile} className="mt-6 space-y-6">
        {/* Elder Profile & Daily Routine */}
        <section className="rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#0D262B]">Elder Profile & Languages</h2>
          <p className="mt-1 text-sm text-[#496A70]">
            Elder companion language stays separate from Family report language.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-sm font-semibold text-[#1B3A40]" htmlFor="elder-name">
                Elder&apos;s Name
              </label>
              <input
                id="elder-name"
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#C9DAD7] px-3.5 py-2 text-sm text-[#0D262B] focus:border-[#0F6E6E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1B3A40]" htmlFor="elder-phone">
                Elder&apos;s Phone (for Call Elder)
              </label>
              <input
                id="elder-phone"
                type="text"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#C9DAD7] px-3.5 py-2 text-sm font-mono-tabular text-[#0D262B] focus:border-[#0F6E6E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1B3A40]" htmlFor="elder-lang">
                Elder Conversation Language
              </label>
              <select
                id="elder-lang"
                value={draft.preferredLanguage}
                onChange={(e) =>
                  setDraft({ ...draft, preferredLanguage: e.target.value as SupportedLanguage })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#C9DAD7] bg-white px-3.5 py-2 text-sm text-[#0D262B] focus:border-[#0F6E6E] focus:outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1B3A40]" htmlFor="report-lang">
                Family report language
              </label>
              <select
                id="report-lang"
                value={draft.familyReportLanguage}
                onChange={(e) =>
                  setDraft({ ...draft, familyReportLanguage: e.target.value as SupportedLanguage })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#C9DAD7] bg-white px-3.5 py-2 text-sm text-[#0D262B] focus:border-[#0F6E6E] focus:outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1B3A40]" htmlFor="wake-time">
                Usual Wake Time
              </label>
              <input
                id="wake-time"
                type="time"
                value={draft.wakeTime}
                onChange={(e) => setDraft({ ...draft, wakeTime: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#C9DAD7] px-3.5 py-2 text-sm font-mono-tabular text-[#0D262B] focus:border-[#0F6E6E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1B3A40]" htmlFor="breakfast-time">
                Breakfast / Lunch / Dinner
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                <input
                  id="breakfast-time"
                  type="time"
                  value={draft.breakfastTime}
                  onChange={(e) => setDraft({ ...draft, breakfastTime: e.target.value })}
                  className="min-h-[44px] rounded-xl border border-[#C9DAD7] px-2 py-2 text-xs font-mono-tabular text-[#0D262B]"
                />
                <input
                  type="time"
                  value={draft.lunchTime}
                  onChange={(e) => setDraft({ ...draft, lunchTime: e.target.value })}
                  className="min-h-[44px] rounded-xl border border-[#C9DAD7] px-2 py-2 text-xs font-mono-tabular text-[#0D262B]"
                />
                <input
                  type="time"
                  value={draft.dinnerTime}
                  onChange={(e) => setDraft({ ...draft, dinnerTime: e.target.value })}
                  className="min-h-[44px] rounded-xl border border-[#C9DAD7] px-2 py-2 text-xs font-mono-tabular text-[#0D262B]"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Medicines & Times */}
        <section className="rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#0D262B]">Medicines, Times & Visual Descriptions</h2>
          <p className="mt-1 text-sm text-[#496A70]">
            Visual descriptions help Gemini compare camera frames during medicine checks.
          </p>

          <div className="mt-4 divide-y divide-[#EEF4F2]">
            {draft.medicines.map((med) => (
              <div
                key={med.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-sm font-bold text-[#0D262B]">{med.name}</p>
                  <p className="text-xs text-[#496A70]">
                    <span className="font-mono-tabular">{med.time}</span> · {med.dosage}
                    {med.description ? ` · Appearance: ${med.description}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveMedicine(med.id)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#FCA5A5] px-3 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#E4EEEC] pt-4 sm:grid-cols-5">
            <input
              type="text"
              placeholder="Medicine name"
              value={newMedName}
              onChange={(e) => setNewMedName(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#C9DAD7] px-3.5 py-2 text-sm text-[#0D262B]"
            />
            <input
              type="time"
              value={newMedTime}
              onChange={(e) => setNewMedTime(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#C9DAD7] px-3.5 py-2 text-sm font-mono-tabular text-[#0D262B]"
            />
            <input
              type="text"
              placeholder="Dosage"
              value={newMedDosage}
              onChange={(e) => setNewMedDosage(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#C9DAD7] px-3 py-2 text-sm text-[#0D262B]"
            />
            <input
              type="text"
              placeholder="Visual note (e.g. white oval pill)"
              value={newMedDesc}
              onChange={(e) => setNewMedDesc(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#C9DAD7] px-3 py-2 text-sm text-[#0D262B]"
            />
            <button
              type="button"
              onClick={handleAddMedicine}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-[#0F6E6E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B5757] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </button>
          </div>
        </section>

        {/* Family, Backup & Doctor Contacts */}
        <section className="rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#0D262B]">Contacts & Emergency Marking</h2>
          <p className="mt-1 text-sm text-[#496A70]">
            Step 4 emergency escalation emails every contact marked as an emergency contact.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
            {(
              [
                { key: 'primaryChild', title: 'Child (Primary Contact)' },
                { key: 'backupContact', title: 'Backup (Neighbor / Caregiver)' },
                { key: 'doctor', title: 'Doctor' },
              ] as const
            ).map(({ key, title }) => {
              const contact = draft[key];
              return (
                <div key={key} className="rounded-xl border border-[#E4EEEC] bg-[#F8FBFA] p-4 space-y-2.5">
                  <h3 className="text-sm font-bold text-[#0D262B]">{title}</h3>
                  <input
                    type="text"
                    placeholder="Name"
                    value={contact.name}
                    onChange={(e) =>
                      setDraft({ ...draft, [key]: { ...contact, name: e.target.value } })
                    }
                    className="min-h-[40px] w-full rounded-lg border border-[#C9DAD7] bg-white px-3 py-1.5 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Relationship"
                    value={contact.relation}
                    onChange={(e) =>
                      setDraft({ ...draft, [key]: { ...contact, relation: e.target.value } })
                    }
                    className="min-h-[40px] w-full rounded-lg border border-[#C9DAD7] bg-white px-3 py-1.5 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Phone"
                    value={contact.phone}
                    onChange={(e) =>
                      setDraft({ ...draft, [key]: { ...contact, phone: e.target.value } })
                    }
                    className="min-h-[40px] w-full rounded-lg border border-[#C9DAD7] bg-white px-3 py-1.5 text-sm font-mono-tabular"
                  />
                  <input
                    type="email"
                    placeholder="Email address"
                    value={contact.email}
                    onChange={(e) =>
                      setDraft({ ...draft, [key]: { ...contact, email: e.target.value } })
                    }
                    className="min-h-[40px] w-full rounded-lg border border-[#C9DAD7] bg-white px-3 py-1.5 text-sm"
                  />
                  <label className="flex items-center gap-2 pt-1 text-xs font-semibold text-[#1B3A40] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={contact.isEmergency}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          [key]: { ...contact, isEmergency: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[#0F6E6E]"
                    />
                    <span>Mark as emergency contact</span>
                  </label>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="text-sm font-semibold text-[#1B3A40]" htmlFor="fallback-person">
              If no child is set, route reports to:
            </label>
            <select
              id="fallback-person"
              value={draft.responsibleFallback}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  responsibleFallback: e.target.value as 'backup' | 'doctor',
                })
              }
              className="min-h-[40px] rounded-xl border border-[#C9DAD7] bg-white px-3 py-1.5 text-sm text-[#0D262B]"
            >
              <option value="backup">
                Backup Contact ({draft.backupContact.name || 'Neighbor/Caregiver'})
              </option>
              <option value="doctor">Doctor ({draft.doctor.name || 'Physician'})</option>
            </select>
          </div>
        </section>

        {/* EmailJS Configuration */}
        <section className="rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-[#0F6E6E]" />
            <h2 className="text-lg font-bold text-[#0D262B]">EmailJS Alert Configuration</h2>
          </div>
          <p className="mt-1 text-sm text-[#496A70]">
            Sends real email alerts via EmailJS browser SDK for missed check-ins, scam mentions, falls, missed medicines, daily snapshots, and weekly reports. Template variables: <code>to_email</code>, <code>to_name</code>, <code>subject</code>, <code>message</code>.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#1B3A40]" htmlFor="ejs-service">
                EmailJS Service ID
              </label>
              <input
                id="ejs-service"
                type="text"
                placeholder="service_xxxxxxx"
                value={emailDraft.serviceId}
                onChange={(e) => setEmailDraft({ ...emailDraft, serviceId: e.target.value })}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#C9DAD7] px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1B3A40]" htmlFor="ejs-template">
                EmailJS Template ID
              </label>
              <input
                id="ejs-template"
                type="text"
                placeholder="template_xxxxxxx"
                value={emailDraft.templateId}
                onChange={(e) => setEmailDraft({ ...emailDraft, templateId: e.target.value })}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#C9DAD7] px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1B3A40]" htmlFor="ejs-pubkey">
                EmailJS Public Key
              </label>
              <input
                id="ejs-pubkey"
                type="text"
                placeholder="public_key_xxxxxxx"
                value={emailDraft.publicKey}
                onChange={(e) => setEmailDraft({ ...emailDraft, publicKey: e.target.value })}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#C9DAD7] px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={testEmailStatus.type === 'sending'}
              onClick={() => void handleSendTestEmail()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#0F6E6E] bg-white px-4 py-2 text-sm font-semibold text-[#0F6E6E] hover:bg-[#EFF6F5] cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>
                {testEmailStatus.type === 'sending' ? 'Sending test email...' : 'Send test email'}
              </span>
            </button>

            {testEmailStatus.type === 'success' && (
              <span className="text-sm font-semibold text-[#15803D]">
                {testEmailStatus.message}
              </span>
            )}
            {testEmailStatus.type === 'error' && (
              <span className="text-sm font-semibold text-[#B91C1C]">
                {testEmailStatus.message}
              </span>
            )}
          </div>

          <div className="mt-5 flex items-center justify-end gap-3 border-t border-[#E4EEEC] pt-4">
            {savedFeedback && (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803D]">
                <Check className="h-4 w-4" />
                <span>All settings saved</span>
              </span>
            )}
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F6E6E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0B5757] cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>Save Settings & Contacts</span>
            </button>
          </div>
        </section>
      </form>

      {/* Consent Toggles */}
      <section className="mt-6 rounded-2xl border border-[#D4E2DF] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#0F6E6E]" />
          <h2 className="text-lg font-bold text-[#0D262B]">Data Sharing & Consent Controls</h2>
        </div>
        <p className="mt-1 text-sm text-[#496A70]">
          The family portal strictly hides any category toggled off here.
        </p>

        <div className="mt-4 divide-y divide-[#EEF4F2]">
          {(
            [
              {
                key: 'shareMoodAndMealsWithChild',
                title: 'Share daily mood, sleep, and meals with Family Portal',
                desc: 'Controls whether mood scores, sleep, and meal confirmations appear in the Family Dashboard.',
              },
              {
                key: 'shareMedicinesWithDoctor',
                title: 'Include medicine adherence trends for Doctor review',
                desc: 'Allows sharing weekly medicine adherence summaries with the doctor contact.',
              },
              {
                key: 'shareAlertsWithBackup',
                title: 'Allow Escalation Ladder alerts to Backup Contact (Neighbor / Caregiver)',
                desc: 'Notifies backup contact when check-in retries go unanswered or in emergencies.',
              },
              {
                key: 'scamShieldAutoAlert',
                title: 'Scam Shield instant family alert',
                desc: 'Immediately alerts family if an OTP, lottery, or bank scam call is mentioned.',
              },
              {
                key: 'cameraVerificationEnabled',
                title: 'Enable medicine verification by camera',
                desc: 'Shows "Show me your medicine" on reminders. Best-effort check only; frames are never stored.',
              },
              {
                key: 'voiceReadAloud',
                title: 'Read companion replies aloud in Elder View',
                desc: 'Uses browser speech synthesis in the selected elder language.',
              },
            ] as Array<{ key: keyof ConsentSettings; title: string; desc: string }>
          ).map((item) => {
            const enabled = consent[item.key];
            return (
              <div key={item.key} className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-semibold text-[#0D262B]">{item.title}</p>
                  <p className="text-xs text-[#496A70] mt-0.5">{item.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => toggleConsent(item.key)}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                    enabled ? 'bg-[#0F6E6E]' : 'bg-[#C4D3D0]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                      enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Delete All Data */}
      <section className="mt-6 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#991B1B]">Delete All Data</h2>
            <p className="mt-1 text-sm text-[#7F1D1D]">
              Permanently erase all conversations, daily logs, alerts, and customized settings from this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2 text-sm font-semibold text-white hover:bg-[#991B1B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            <span>Delete all data</span>
          </button>
        </div>
      </section>

      {confirmDeleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D262B]/40 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#FCA5A5] bg-white p-6">
            <div className="flex items-center gap-3 text-[#B91C1C]">
              <AlertTriangle className="h-6 w-6" />
              <h3 className="text-lg font-bold">Erase all stored ElderCare data?</h3>
            </div>
            <p className="mt-2 text-sm text-[#496A70]">
              This removes all local check-ins, 7-day logs, alerts, and profile changes from localStorage and restores defaults.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[42px] rounded-xl border border-[#C9DAD7] bg-white px-4 py-2 text-sm font-semibold text-[#102A2E] hover:bg-[#EFF6F5] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onDeleteAllData();
                }}
                className="min-h-[42px] rounded-xl bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#991B1B] cursor-pointer"
              >
                Yes, Delete All Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
