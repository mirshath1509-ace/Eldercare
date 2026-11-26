import React from 'react';
import {
  MessageCircleHeart,
  BrainCircuit,
  TrendingUp,
  BellRing,
  FileHeart,
  X,
  ArrowRight,
} from 'lucide-react';

interface HowItWorksModalProps {
  open: boolean;
  onClose: () => void;
}

const LOOP_STEPS = [
  {
    step: '01. Check in',
    title: 'Warm Daily Conversation',
    desc: 'Starts a friendly, single-question check-in in English, Tamil, Hindi, Telugu, or Malayalam via voice or text.',
    Icon: MessageCircleHeart,
  },
  {
    step: '02. Understand',
    title: 'Structured Health Signal Extraction',
    desc: 'Uses Gemini JSON mode to extract mood (1–5), meals, medicines taken, sleep, symptoms, confusion, and scam mentions.',
    Icon: BrainCircuit,
  },
  {
    step: '03. Detect patterns',
    title: '7-Day Drift & Scam Shield',
    desc: 'Compares today with the prior 7 days to flag skipped meals, downward mood trends, missed doses, or immediate OTP/scam threats.',
    Icon: TrendingUp,
  },
  {
    step: '04. Escalate',
    title: 'Rule-Based Safety Ladder',
    desc: 'Retries unanswered check-ins, notifies the primary child or chosen responsible contact, escalates to backup, and flags emergencies at once.',
    Icon: BellRing,
  },
  {
    step: '05. Report',
    title: 'Caring Family Summaries',
    desc: 'Delivers plain-language daily updates and Gemini-generated weekly mental & physical trend reports—explicitly non-diagnostic.',
    Icon: FileHeart,
  },
];

export const HowItWorksModal: React.FC<HowItWorksModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="How ElderCare Companion Agent works"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D262B]/45 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#D4E2DF] bg-white p-6 sm:p-8 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#E4EEEC] pb-4">
          <div>
            <p className="text-xs font-semibold text-[#0F6E6E]">Autonomous Agent Loop</p>
            <h2 className="mt-1 text-2xl font-bold text-[#0D262B]">
              How ElderCare Companion Works
            </h2>
            <p className="mt-1 text-sm text-[#496A70]">
              Check in → Understand → Detect patterns → Escalate → Report
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close How it works"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4E2DF] text-[#3F6268] hover:bg-[#EFF6F5] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-5">
          {LOOP_STEPS.map((item, idx) => {
            const Icon = item.Icon;
            return (
              <div
                key={item.step}
                className="relative flex flex-col rounded-xl border border-[#D4E2DF] bg-[#F8FBFA] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-xs font-bold text-[#0F6E6E]">
                    {item.step}
                  </span>
                  <Icon className="h-5 w-5 text-[#0F6E6E]" />
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-[#0D262B]">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#496A70]">{item.desc}</p>
                {idx < LOOP_STEPS.length - 1 && (
                  <ArrowRight className="hidden md:block absolute -right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#89A5A0] bg-white rounded-full" />
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4EEEC] pt-4">
          <p className="text-xs text-[#557479]">
            All check-in records and preferences remain in your browser&apos;s localStorage. Family reports carry a clear non-diagnosis notice.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl bg-[#0F6E6E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0B5757] cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
