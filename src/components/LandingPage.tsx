import React from 'react';
import { HeartHandshake, ShieldCheck, ArrowRight, UserRound, Users } from 'lucide-react';

interface LandingPageProps {
  elderName: string;
  onSelectElder: () => void;
  onSelectFamily: () => void;
  onOpenHowItWorks: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  elderName,
  onSelectElder,
  onSelectFamily,
  onOpenHowItWorks,
}) => {
  return (
    <div className="min-h-screen bg-[#F5F8F7] text-[#102A2E] flex flex-col justify-between px-4 py-8 sm:px-6">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <span className="font-display text-xl font-bold tracking-tight text-[#0D262B]">
          ElderCare Companion
        </span>
        <button
          type="button"
          onClick={onOpenHowItWorks}
          className="text-sm font-semibold text-[#0F6E6E] underline underline-offset-4 hover:text-[#084C4C] cursor-pointer"
        >
          How It Works
        </button>
      </header>

      <main className="mx-auto my-10 w-full max-w-5xl">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#0F6E6E]">
            Daily Wellness & Safety Companion
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0D262B] sm:text-5xl text-balance">
            Warm daily check-ins for elders, quiet peace of mind for families.
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-[#496A70]">
            Choose how you would like to enter today. The elder view stays simple, calm, and high-contrast; the family portal is protected behind login.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Elder Entry Card */}
          <button
            type="button"
            onClick={onSelectElder}
            className="group flex flex-col justify-between rounded-2xl border-2 border-[#0F6E6E] bg-white p-7 text-left transition-colors hover:bg-[#EFF6F5] cursor-pointer"
          >
            <div>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E4F1EE] text-[#0F6E6E]">
                <UserRound className="h-7 w-7" />
              </div>
              <h2 className="mt-5 font-display text-2xl font-bold text-[#0D262B] sm:text-3xl">
                I am the elder
              </h2>
              <p className="mt-2 text-lg leading-relaxed text-[#3F6268]">
                Start today&apos;s friendly check-in for <strong>{elderName}</strong> with large text, voice support, and medicine camera check.
              </p>
            </div>
            <div className="mt-7 inline-flex items-center gap-2 text-lg font-bold text-[#0F6E6E]">
              <span>Open Elder Companion</span>
              <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          {/* Family / Caregiver Entry Card */}
          <button
            type="button"
            onClick={onSelectFamily}
            className="group flex flex-col justify-between rounded-2xl border border-[#C9DAD7] bg-white p-7 text-left transition-colors hover:border-[#0F6E6E] hover:bg-[#F8FBFA] cursor-pointer"
          >
            <div>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF4F7] text-[#1E3A5F]">
                <Users className="h-7 w-7" />
              </div>
              <h2 className="mt-5 font-display text-2xl font-bold text-[#0D262B] sm:text-3xl">
                I am family / caregiver (login)
              </h2>
              <p className="mt-2 text-lg leading-relaxed text-[#3F6268]">
                View today&apos;s snapshot, 7-day trends, medicine log, escalation ladder, weekly reports, and settings.
              </p>
            </div>
            <div className="mt-7 inline-flex items-center gap-2 text-lg font-bold text-[#0D262B]">
              <span>Family Portal Login</span>
              <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </div>
          </button>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 border-t border-[#DCE6E3] pt-5 text-xs text-[#557479]">
        <div className="flex items-center gap-2">
          <HeartHandshake className="h-4 w-4 text-[#0F6E6E]" />
          <span>Observations from conversations, not a medical diagnosis.</span>
        </div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#0F6E6E]" />
          <span>Consent-aware sharing · Local autosave enabled</span>
        </div>
      </footer>
    </div>
  );
};
