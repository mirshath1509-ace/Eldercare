import React, { useState } from 'react';
import { Lock, ArrowLeft, ShieldAlert } from 'lucide-react';
import { DEMO_FAMILY_PIN } from '../data/defaults';

interface FamilyLoginGateProps {
  defaultFamilyName: string;
  elderName: string;
  elderId: string;
  onLoginSuccess: (familyName: string, linkedElderIds: string[]) => void;
  onBackHome: () => void;
}

export const FamilyLoginGate: React.FC<FamilyLoginGateProps> = ({
  defaultFamilyName,
  elderName,
  elderId,
  onLoginSuccess,
  onBackHome,
}) => {
  const [familyName, setFamilyName] = useState(defaultFamilyName || 'Priya Menon');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim() !== DEMO_FAMILY_PIN) {
      setError(`Incorrect PIN. For this demo, enter PIN ${DEMO_FAMILY_PIN}.`);
      return;
    }
    setError(null);
    onLoginSuccess(familyName.trim() || 'Family Caregiver', [elderId]);
  };

  return (
    <div className="min-h-screen bg-[#F5F8F7] px-4 py-10 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-[#D4E2DF] bg-white p-6 sm:p-8 shadow-sm">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#496A70] hover:text-[#0D262B] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to role selection</span>
        </button>

        <div className="mt-5 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E4F1EE] text-[#0F6E6E]">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#B45309]">Demo login only</p>
            <h1 className="text-xl font-bold text-[#0D262B]">Family & Caregiver Login</h1>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-3.5 text-xs leading-relaxed text-[#78350F]">
          <div className="flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#B45309]" />
            <span>
              <strong>Demo login only:</strong> Firebase Authentication is not configured in this workspace. Enter demo PIN <strong className="font-mono-tabular">{DEMO_FAMILY_PIN}</strong> to access linked elder <strong>{elderName}</strong>.
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="family-name" className="block text-sm font-semibold text-[#1B3A40]">
              Your Name (Family / Caregiver)
            </label>
            <input
              id="family-name"
              type="text"
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#C9DAD7] px-3.5 py-2 text-sm text-[#0D262B] focus:border-[#0F6E6E] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="demo-pin" className="block text-sm font-semibold text-[#1B3A40]">
              Family PIN
            </label>
            <input
              id="demo-pin"
              type="password"
              inputMode="numeric"
              placeholder={`Enter ${DEMO_FAMILY_PIN}`}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#C9DAD7] px-3.5 py-2 text-sm font-mono-tabular text-[#0D262B] focus:border-[#0F6E6E] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-[#0F6E6E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0B5757] cursor-pointer"
          >
            Sign in to Family Portal
          </button>
        </form>
      </div>
    </div>
  );
};
