import emailjs from '@emailjs/browser';
import type { ContactPerson, EmailJsConfig } from '../types';
import { NON_DIAGNOSIS_DISCLAIMER } from './agentEngine';

export interface EmailSendParams {
  config: EmailJsConfig;
  recipients: ContactPerson[];
  elderName: string;
  subject: string;
  whatHappened: string;
  observation: string;
  actionAlreadyTaken: string;
  timestamp?: string;
}

export interface EmailSendResult {
  success: boolean;
  sentTo: string[];
  errorMessage?: string;
}

export function buildEmailBody(params: {
  elderName: string;
  whatHappened: string;
  timeStr: string;
  observation: string;
  actionAlreadyTaken: string;
}): string {
  return [
    `ElderCare Companion Update for ${params.elderName}`,
    '',
    `What happened: ${params.whatHappened}`,
    `Time: ${params.timeStr}`,
    `Agent observation: ${params.observation}`,
    `What the agent already did: ${params.actionAlreadyTaken}`,
    '',
    `---`,
    NON_DIAGNOSIS_DISCLAIMER,
  ].join('\n');
}

export async function sendFamilyEmails(params: EmailSendParams): Promise<EmailSendResult> {
  const { serviceId, templateId, publicKey } = params.config;
  const validRecipients = params.recipients.filter((r) => r.email && r.email.trim().includes('@'));

  if (!serviceId.trim() || !templateId.trim() || !publicKey.trim()) {
    return {
      success: false,
      sentTo: [],
      errorMessage: 'EmailJS keys missing (configure Service ID, Template ID, and Public Key in Settings).',
    };
  }

  if (validRecipients.length === 0) {
    return {
      success: false,
      sentTo: [],
      errorMessage: 'No recipient email address configured.',
    };
  }

  const timeStr = params.timestamp
    ? new Date(params.timestamp).toLocaleString()
    : new Date().toLocaleString();

  const body = buildEmailBody({
    elderName: params.elderName,
    whatHappened: params.whatHappened,
    timeStr,
    observation: params.observation,
    actionAlreadyTaken: params.actionAlreadyTaken,
  });

  const sentTo: string[] = [];
  const errors: string[] = [];

  for (const recipient of validRecipients) {
    try {
      await emailjs.send(
        serviceId.trim(),
        templateId.trim(),
        {
          to_email: recipient.email.trim(),
          to_name: recipient.name,
          elder_name: params.elderName,
          subject: params.subject,
          message: body,
          time: timeStr,
          what_happened: params.whatHappened,
          observation: params.observation,
          action_taken: params.actionAlreadyTaken,
          disclaimer: NON_DIAGNOSIS_DISCLAIMER,
        },
        {
          publicKey: publicKey.trim(),
        }
      );
      sentTo.push(`${recipient.name} <${recipient.email.trim()}>`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${recipient.email}: ${msg}`);
    }
  }

  if (errors.length > 0 && sentTo.length === 0) {
    return {
      success: false,
      sentTo: [],
      errorMessage: `EmailJS delivery failed: ${errors.join('; ')}`,
    };
  }

  if (errors.length > 0) {
    return {
      success: false,
      sentTo,
      errorMessage: `Partial email failure: ${errors.join('; ')}`,
    };
  }

  return {
    success: true,
    sentTo,
  };
}
