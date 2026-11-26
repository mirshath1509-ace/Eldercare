import type {
  AlertEvent,
  ChatMessage,
  CheckInChecklistItem,
  CheckInTopicId,
  ContactPerson,
  DailyLogEntry,
  ElderProfile,
  MedicineStatusEntry,
  PatternFlag,
  WeeklyReportData,
} from '../types';
import { CHECKLIST_TOPIC_ORDER, getLocalDateString } from '../data/defaults';

const SCAM_PATTERNS = [
  /\botp\b/i,
  /one\s*time\s*password/i,
  /bank\s*(details|account|pin|kyc|update|blocked|freeze)/i,
  /\bkyc\b/i,
  /lottery/i,
  /prize\s*money/i,
  /won\s*(a|the)?\s*(lakh|crore|prize|reward)/i,
  /transfer\s*money/i,
  /upi\s*pin/i,
  /cvv/i,
  /credit\s*card\s*number/i,
  /aadhaar/i,
  /pan\s*card\s*block/i,
  /suspicious\s*call/i,
  /unknown\s*caller/i,
  /pay\s*(fine|fee|tax|customs)/i,
  /ओटीपी/,
  /बैंक/,
  /ஓடிபி/,
  /வங்கி/,
  /ఓటీపీ/,
  /బ్యాంక్/,
  /ഒടിപി/,
  /ബാങ്ക്/,
];

const EMERGENCY_PATTERNS = [
  /\bfell\b/i,
  /\bfall\b/i,
  /slipped\s*(and\s*)?(fell|down)/i,
  /can'?t\s*get\s*up/i,
  /chest\s*pain/i,
  /hard\s*to\s*breathe/i,
  /cannot\s*breathe/i,
  /shortness\s*of\s*breath/i,
  /severe\s*pain/i,
  /bleeding/i,
  /dizzy\s*and\s*fell/i,
  /passed\s*out/i,
  /fainted/i,
  /help\s*me/i,
  /गिर\s*गई|गिर\s*गया|सीने\s*में\s*दर्द/,
  /விழுந்து|நெஞ்சு\s*வலி/,
  /పడిపోయాను|ఛాతీ\s*నొప్పి/,
  /വീണു|നെഞ്ചുവേദന/,
];

export function detectScamMention(text: string): boolean {
  return SCAM_PATTERNS.some((rx) => rx.test(text));
}

export function detectEmergencyDistress(text: string): boolean {
  return EMERGENCY_PATTERNS.some((rx) => rx.test(text));
}

export function getResponsiblePrimaryRecipient(profile: ElderProfile): ContactPerson {
  if (profile.primaryChild.name.trim()) {
    return profile.primaryChild;
  }
  if (profile.responsibleFallback === 'doctor' && profile.doctor.name.trim()) {
    return profile.doctor;
  }
  if (profile.backupContact.name.trim()) {
    return profile.backupContact;
  }
  return profile.doctor;
}

export function getBackupRecipient(profile: ElderProfile): ContactPerson {
  if (profile.backupContact.name.trim()) {
    return profile.backupContact;
  }
  return profile.doctor;
}

export function getEmergencyContacts(profile: ElderProfile): ContactPerson[] {
  const candidates = [profile.primaryChild, profile.backupContact, profile.doctor];
  return candidates.filter((c) => c.isEmergency && c.name.trim());
}

export function getNextUnansweredTopic(
  checklist: CheckInChecklistItem[]
): CheckInTopicId | 'complete' {
  for (const id of CHECKLIST_TOPIC_ORDER) {
    const item = checklist.find((c) => c.id === id);
    if (item && !item.answered) {
      return id;
    }
  }
  return 'complete';
}

export function inferTopicFromText(
  text: string,
  currentTopic: CheckInTopicId | 'complete'
): CheckInTopicId[] {
  const found = new Set<CheckInTopicId>();
  const lower = text.toLowerCase();

  if (
    /breakfast|lunch|dinner|ate|eat|food|meal|tea|coffee|hungry|appetite|சாப்பிட்ட|नाश्ता|खाना|తిన్నాను|కడుపు|ഭക്ഷണം|ചായ/.test(
      lower
    )
  ) {
    found.add('meals');
  }
  if (
    /medicine|tablet|pill|dose|capsule|metformin|amlodipine|vitamin|atorvastatin|மருந்து|மாத்திரை|दवाई|गोली|మందులు|మాత్ర|മരുന്ന്|ഗുളിക/.test(
      lower
    )
  ) {
    found.add('medicines');
  }
  if (/sleep|slept|awake|rest|nap|night|தூங்|नींद|सोया|सोई|నిద్ర|ഉറങ്/.test(lower)) {
    found.add('sleep');
  }
  if (/pain|ache|hurt|knee|hip|dizzy|tired|weak|fever|cough|வலி|சோர்வு|दर्द|कमजोरी|నొప్పి|నీరసం|വേദന|ക്ഷീണം/.test(lower)) {
    found.add('pain');
  }
  if (/mood|happy|sad|low|peaceful|good|okay|fine|cheerful|மகிழ்|சந்தோஷ|खुश|उदास|సంతోష|దిగులు|സന്തോഷം|വിഷമം/.test(lower)) {
    found.add('mood');
  }
  if (/lonely|alone|miss|neighbor|friend|talked|family|தனிமை|மிஸ்|अकेला|याद|ఒంటరి|మిస్|ഒറ്റപ്പെടൽ|ഓർക്കുന്നു/.test(lower)) {
    found.add('loneliness');
  }

  // If the user gave a direct answer while we were asking a specific topic, mark that topic too
  if (currentTopic !== 'complete' && text.trim().length >= 2) {
    found.add(currentTopic);
  }

  return Array.from(found);
}

export function detectPatterns(logs: DailyLogEntry[]): PatternFlag[] {
  if (logs.length === 0) return [];
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
  const flags: PatternFlag[] = [];

  let consecutiveLowMeals = 0;
  let maxConsecutiveLowMeals = 0;
  let consecutiveNoBreakfast = 0;
  let maxConsecutiveNoBreakfast = 0;

  for (const log of sorted) {
    const mealsLower = log.meals_eaten.map((m) => m.toLowerCase());
    if (log.meals_eaten.length < 2) {
      consecutiveLowMeals += 1;
      maxConsecutiveLowMeals = Math.max(maxConsecutiveLowMeals, consecutiveLowMeals);
    } else {
      consecutiveLowMeals = 0;
    }
    if (!mealsLower.some((m) => m.includes('breakfast'))) {
      consecutiveNoBreakfast += 1;
      maxConsecutiveNoBreakfast = Math.max(maxConsecutiveNoBreakfast, consecutiveNoBreakfast);
    } else {
      consecutiveNoBreakfast = 0;
    }
  }

  if (maxConsecutiveNoBreakfast >= 3 || maxConsecutiveLowMeals >= 3) {
    flags.push({
      id: 'pattern-meals-3d',
      type: 'meals',
      severity: 'yellow',
      title: 'Repeated skipped meals (3+ days in a row)',
      detail:
        maxConsecutiveNoBreakfast >= 3
          ? `Breakfast was skipped for ${maxConsecutiveNoBreakfast} consecutive days.`
          : `Fewer than 2 meals logged for ${maxConsecutiveLowMeals} consecutive days.`,
    });
  }

  if (sorted.length >= 3) {
    const firstHalf = sorted.slice(0, Math.floor(sorted.length / 2));
    const secondHalf = sorted.slice(Math.floor(sorted.length / 2));
    const avgFirst = firstHalf.reduce((acc, l) => acc + l.mood, 0) / firstHalf.length;
    const avgSecond = secondHalf.reduce((acc, l) => acc + l.mood, 0) / secondHalf.length;
    const latestMood = sorted[sorted.length - 1].mood;
    if ((avgFirst - avgSecond >= 1.0 && latestMood <= 3) || latestMood <= 2) {
      flags.push({
        id: 'pattern-mood-down',
        type: 'mood',
        severity: latestMood <= 1 ? 'red' : 'yellow',
        title: 'Mood trending downward',
        detail: `Average mood shifted from ${avgFirst.toFixed(1)}/5 earlier in the week to ${avgSecond.toFixed(1)}/5 recently (latest: ${latestMood}/5).`,
      });
    }
  }

  const daysWithMissedMeds = sorted.filter((l) =>
    l.medicines_taken.some((m) => !m.taken)
  );
  const totalScheduled = sorted.reduce((acc, l) => acc + l.medicines_taken.length, 0);
  const totalTaken = sorted.reduce(
    (acc, l) => acc + l.medicines_taken.filter((m) => m.taken).length,
    0
  );
  if (daysWithMissedMeds.length >= 3 || (totalScheduled > 0 && totalTaken / totalScheduled < 0.7)) {
    flags.push({
      id: 'pattern-meds-missed',
      type: 'medicines',
      severity: daysWithMissedMeds.length >= 4 ? 'red' : 'yellow',
      title: 'Repeated missed or unverified medicines',
      detail: `Medicines were missed or unverified on ${daysWithMissedMeds.length} of the last ${sorted.length} days (${totalTaken}/${totalScheduled} doses confirmed).`,
    });
  }

  const confusionDays = sorted.filter((l) => l.confusion_signs);
  if (confusionDays.length >= 1) {
    flags.push({
      id: 'pattern-confusion',
      type: 'confusion',
      severity: confusionDays.length >= 2 ? 'red' : 'yellow',
      title: 'Unusual confusion or disorientation noted',
      detail: `Signs of confusion were observed on ${confusionDays.length} recent check-in${confusionDays.length > 1 ? 's' : ''}.`,
    });
  }

  const lonelyDays = sorted.filter((l) => l.loneliness_noted);
  if (lonelyDays.length >= 2) {
    flags.push({
      id: 'pattern-loneliness',
      type: 'loneliness',
      severity: 'yellow',
      title: 'Recurring feelings of loneliness',
      detail: `Loneliness or missing family was mentioned on ${lonelyDays.length} recent days.`,
    });
  }

  return flags;
}

export const NON_DIAGNOSIS_DISCLAIMER =
  'Observations from conversations, not a medical diagnosis.';

export function computeWeeklyReportSignature(params: {
  elderName: string;
  familyReportLanguage: string;
  logs: DailyLogEntry[];
  alerts: AlertEvent[];
}): string {
  const recentLogs = [...params.logs]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-7)
    .map((l) => ({
      date: l.date,
      updatedAt: l.updatedAt,
      mood: l.mood,
      concern: l.concern_level,
      meals: l.meals_eaten,
      meds: l.medicines_taken.map((m) => `${m.medicineId}:${m.taken}:${m.verificationStatus || ''}`),
    }));
  const recentAlertIds = params.alerts.slice(0, 10).map((a) => a.id);
  return JSON.stringify({
    elderName: params.elderName,
    lang: params.familyReportLanguage,
    logs: recentLogs,
    alertIds: recentAlertIds,
  });
}

export function buildBasicExtractionFromTranscript(params: {
  profile: ElderProfile;
  conversation: ChatMessage[];
  activeMeds: MedicineStatusEntry[];
}): DailyLogEntry {
  const todayDate = getLocalDateString(0);
  const elderText = params.conversation
    .filter((m) => m.sender === 'elder')
    .map((m) => m.text)
    .join(' ');
  const lower = elderText.toLowerCase();

  const scamMentioned = detectScamMention(elderText);
  const emergencyMentioned = detectEmergencyDistress(elderText);

  const mealsEaten: string[] = [];
  if (
    /(breakfast|idli|dosa|poha|upma|tea|coffee|காலை|சாப்பிட்டேன்|नाश्ता|अల్పాహారం|తిన్నాను|പ്രഭാതഭക്ഷണം|കഴിച്ചു)/i.test(
      elderText
    ) &&
    !/(did not|not yet|no appetite|skipped|பசி இல்லை|नहीं|आकలి|വിശപ്പില്ല)/i.test(elderText)
  ) {
    mealsEaten.push('Breakfast');
  }
  if (/(lunch|மதியம்|दोपहर|మధ్యాహ్నం|ഉച്ചഭക്ഷണം)/i.test(elderText)) {
    mealsEaten.push('Lunch');
  }
  if (/(dinner|இரவு|रात|రాత్రి|രാത്രി)/i.test(elderText)) {
    mealsEaten.push('Dinner');
  }

  let sleepQuality: DailyLogEntry['sleep_quality'] = 'unknown';
  if (/(slept well|good sleep|நன்றாக தூங்கினேன்|अच्छी नींद|బాగా నిద్ర|നന്നായി ഉറങ്ങി)/i.test(elderText)) {
    sleepQuality = 'good';
  } else if (/(barely slept|poor sleep|தூக்கம்.*வரவில்லை|कम नींद|నిద్ర పట్టలేదు|ഉറങ്ങിയില്ല)/i.test(elderText)) {
    sleepQuality = 'poor';
  } else if (/(light|broken|sleep|நடுவில்|नींद|నిద్ర|ഉറക്ക)/i.test(elderText)) {
    sleepQuality = 'fair';
  }

  const symptoms: string[] = [];
  if (/(knee|மூட்டு|घुटनों|మోకాళ్ళు|കാൽമുട്ടി)/i.test(elderText)) symptoms.push('Knee discomfort');
  if (/(dizzy|தலைசுற்றல்|चक्कर|నీరసం|തലകറക്കം)/i.test(elderText)) symptoms.push('Dizziness / fatigue');
  if (/(pain|ache|வலி|दर्द|నొప్పి|വേദന)/i.test(elderText) && symptoms.length === 0) {
    symptoms.push('Mild discomfort reported');
  }

  const lonelinessNoted = /(lonely|alone|miss|தனிமை|மிஸ்|अकेला|याद|ఒంటరి|మిസ്|ഒറ്റപ്പെടൽ|ഓർക്കുന്നു)/i.test(
    elderText
  );
  const confusionSigns = /(confused|forgot|what day|where am i|மறந்து|भूल|మర్చి|മറന്നു)/i.test(lower);

  let mood = 3;
  if (emergencyMentioned) {
    mood = 1;
  } else if (/(happy|peaceful|cheerful|good|fine|சந்தோஷ|மகிழ்|खुश|शांत|సంతోష|സന്തോഷ)/i.test(elderText)) {
    mood = 4;
  } else if (/(low|sad|tired|lonely|சோர்வாக|தனிமை|उदास|दिगुल|దిగులు|വിഷമം)/i.test(elderText)) {
    mood = 2;
  }

  const tookMedsInText =
    /(took.*medicine|took them|மருந்து எடுத்துக்கொண்டேன்|दवाई ले ली|మందులు వేసుకున్నాను|മരുന്ന് കഴിച്ചു)/i.test(
      elderText
    );
  const missedMedsInText = /(missed|forgot.*tablet|மறந்துவிட்டேன்|भूल गई|మర్చిపోయాను|മറന്നു)/i.test(
    elderText
  );

  const mergedMeds: MedicineStatusEntry[] = params.profile.medicines.map((med, idx) => {
    const existing = params.activeMeds.find((m) => m.medicineId === med.id);
    if (existing && existing.verificationStatus && existing.verificationStatus !== 'pending') {
      return existing;
    }
    const taken = idx === 0 ? tookMedsInText && !missedMedsInText : false;
    return {
      medicineId: med.id,
      medicineName: med.name,
      scheduledTime: med.time,
      taken,
      verificationStatus: taken ? 'self_reported' : 'pending',
      notes: 'Basic mode (not AI-analysed)',
    };
  });

  const distressLevel: DailyLogEntry['distress_level'] = emergencyMentioned
    ? 'severe'
    : scamMentioned || symptoms.length > 0
    ? 'mild'
    : 'none';
  const concernLevel: DailyLogEntry['concern_level'] = emergencyMentioned
    ? 'red'
    : scamMentioned || mood <= 2 || missedMedsInText || sleepQuality === 'poor'
    ? 'yellow'
    : 'green';

  const summary = `Basic summary (not AI-analysed): Mood ${mood}/5, ${
    mealsEaten.length > 0 ? mealsEaten.join(' & ') : 'no meals confirmed'
  }, sleep ${sleepQuality}.`;

  return {
    id: `log-${todayDate}`,
    date: todayDate,
    mood,
    meals_eaten: mealsEaten,
    medicines_taken: mergedMeds,
    sleep_quality: sleepQuality,
    symptoms,
    confusion_signs: confusionSigns,
    scam_mentioned: scamMentioned,
    distress_level: distressLevel,
    concern_level: concernLevel,
    summary,
    daily_family_message: `${params.profile.name} completed today's check-in in basic mode (not AI-analysed). ${summary} ${NON_DIAGNOSIS_DISCLAIMER}`,
    loneliness_noted: lonelinessNoted,
    analysisMode: 'basic',
    updatedAt: new Date().toISOString(),
  };
}

export function buildBasicWeeklyReport(params: {
  profile: ElderProfile;
  logs: DailyLogEntry[];
  patterns: PatternFlag[];
  signature: string;
}): WeeklyReportData {
  const sorted = [...params.logs].sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
  const periodLabel =
    sorted.length > 0
      ? `${sorted[0].date} to ${sorted[sorted.length - 1].date}`
      : 'Last 7 days';
  const avgMood =
    sorted.length > 0
      ? (sorted.reduce((sum, l) => sum + l.mood, 0) / sorted.length).toFixed(1)
      : '3.0';
  const totalScheduled = sorted.reduce((sum, l) => sum + l.medicines_taken.length, 0);
  const totalTaken = sorted.reduce(
    (sum, l) => sum + l.medicines_taken.filter((m) => m.taken).length,
    0
  );
  const adherencePct = totalScheduled > 0 ? Math.round((totalTaken / totalScheduled) * 100) : 0;

  return {
    generatedAt: new Date().toISOString(),
    periodLabel,
    reportLanguage: params.profile.familyReportLanguage,
    headline: `Weekly Care Summary for ${params.profile.name} (basic, not AI-analysed)`,
    mentalHealthSignals: `Average mood across ${sorted.length} logged days is ${avgMood}/5. ${
      sorted.some((l) => l.loneliness_noted)
        ? 'Loneliness or missing family was noted on one or more days.'
        : 'No major loneliness concerns were logged.'
    }`,
    physicalHealthSignals: `Meals and sleep patterns recorded across ${sorted.length} day(s). Symptoms mentioned: ${
      Array.from(new Set(sorted.flatMap((l) => l.symptoms))).join(', ') || 'none reported'
    }.`,
    medicineAdherence: `${totalTaken} of ${totalScheduled} scheduled doses confirmed (${adherencePct}%).`,
    trendsAndDrift:
      params.patterns.length > 0
        ? params.patterns.map((p) => `${p.title}: ${p.detail}`).join(' ')
        : 'No multi-day drift flags detected in local rule checks.',
    thingsToWatch:
      params.patterns.length > 0
        ? params.patterns.map((p) => p.title)
        : ['Continue regular morning check-ins and friendly family calls.'],
    disclaimer: `Generated in basic, not AI-analysed fallback mode. ${NON_DIAGNOSIS_DISCLAIMER}`,
    analysisMode: 'basic',
    sourceSignature: params.signature,
  };
}
