import type {
  AlertEvent,
  CheckInChecklistItem,
  CheckInTopicId,
  ConsentSettings,
  DailyLogEntry,
  ElderProfile,
  EmailJsConfig,
  EscalationState,
  FamilySmsMessage,
  MedicineStatusEntry,
  SupportedLanguage,
  WeeklyReportData,
} from '../types';

export const SPEECH_LANG_CODES: Record<SupportedLanguage, string> = {
  English: 'en-IN',
  Tamil: 'ta-IN',
  Hindi: 'hi-IN',
  Telugu: 'te-IN',
  Malayalam: 'ml-IN',
};

export const CHECKLIST_TOPIC_ORDER: CheckInTopicId[] = [
  'meals',
  'medicines',
  'sleep',
  'pain',
  'mood',
  'loneliness',
];

export const DEFAULT_CHECKLIST: CheckInChecklistItem[] = [
  { id: 'meals', label: 'Breakfast / Meals', answered: false },
  { id: 'medicines', label: 'Daily Medicines', answered: false },
  { id: 'sleep', label: 'Sleep Quality', answered: false },
  { id: 'pain', label: 'Pain or Symptoms', answered: false },
  { id: 'mood', label: 'Overall Mood', answered: false },
  { id: 'loneliness', label: 'Social / Loneliness', answered: false },
];

export const TOPIC_QUICK_REPLIES: Record<
  SupportedLanguage,
  Record<CheckInTopicId | 'complete', string[]>
> = {
  English: {
    meals: ['Yes, I had breakfast', 'I only had tea so far', 'I did not feel like eating'],
    medicines: ['Yes, I took my morning medicines', 'I missed one tablet today', 'I am about to take them now'],
    sleep: ['I slept well last night', 'My sleep was light and broken', 'I barely slept at all'],
    pain: ['No pain today, I feel fine', 'My knees ache a little', 'I feel dizzy or unwell'],
    mood: ['I feel peaceful and cheerful', 'I feel okay, just quiet', 'I feel a bit low today'],
    loneliness: ['I spoke with my neighbor today', 'I miss my family a lot today', 'I feel lonely at home'],
    complete: ['Thank you, talk tomorrow!', 'I feel cared for, goodbye'],
  },
  Tamil: {
    meals: ['ஆம், காலை உணவு சாப்பிட்டேன்', 'டீ மட்டும் குடித்தேன்', 'இன்று பசி இல்லை'],
    medicines: ['ஆம், காலை மருந்து எடுத்துக்கொண்டேன்', 'ஒரு மாத்திரை மறந்துவிட்டேன்', 'இப்போது எடுக்கப்போகிறேன்'],
    sleep: ['நன்றாக தூங்கினேன்', 'நடுவில் விழிப்பு வந்தது', 'தூக்கம் சரியாக வரவில்லை'],
    pain: ['வலி எதுவும் இல்லை', 'கால் மூட்டு லேசாக வலிக்கிறது', 'கொஞ்சம் தலைசுற்றல் உள்ளது'],
    mood: ['மனது சந்தோஷமாக உள்ளது', 'பரவாயில்லை, அமைதியாக உள்ளது', 'இன்று மனது சற்று சோர்வாக உள்ளது'],
    loneliness: ['பக்கத்து வீட்டாருடன் பேசினேன்', 'குடும்பத்தை மிகவும் மிஸ் செய்கிறேன்', 'வீட்டில் தனிமையாக உணர்கிறேன்'],
    complete: ['நன்றி, நாளை பேசுவோம்!', 'மகிழ்ச்சி, போய் வருகிறேன்'],
  },
  Hindi: {
    meals: ['हाँ, मैंने नाश्ता कर लिया', 'अभी सिर्फ चाय पी है', 'आज खाने का मन नहीं था'],
    medicines: ['हाँ, सुबह की दवाई ले ली है', 'एक गोली लेना भूल गई', 'अभी दवाई लेने जा रही हूँ'],
    sleep: ['रात में अच्छी नींद आई', 'नींद बार-बार टूटती रही', 'बहुत कम नींद आई'],
    pain: ['कोई दर्द नहीं है, ठीक हूँ', 'घुटनों में हल्का दर्द है', 'थोड़ा चक्कर या कमजोरी है'],
    mood: ['आज मन खुश और शांत है', 'ठीक हूँ, बस शांत दिन है', 'आज मन थोड़ा उदास है'],
    loneliness: ['पड़ोसी से बात हुई थी', 'आज परिवार की बहुत याद आ रही है', 'घर में अकेलापन लग रहा है'],
    complete: ['धन्यवाद, कल फिर बात करेंगे!', 'अच्छा लगा, नमस्ते'],
  },
  Telugu: {
    meals: ['అవును, ఉదయం అల్పాహారం తిన్నాను', 'ఇప్పటివరకు టీ మాత్రమే తాగాను', 'ఈరోజు ఆకలిగా లేదు'],
    medicines: ['అవును, ఉదయం మందులు వేసుకున్నాను', 'ఒక మాత్ర మర్చిపోయాను', 'ఇప్పుడు వేసుకోబోతున్నాను'],
    sleep: ['రాత్రి బాగా నిద్రపట్టింది', 'నిద్ర మధ్యలో మెలకువ వచ్చింది', 'సరిగ్గా నిద్ర పట్టలేదు'],
    pain: ['నొప్పి ఏమీ లేదు, బాగున్నాను', 'మోకాళ్ళు కొంచెం నొప్పిగా ఉన్నాయి', 'కొంచెం నీరసంగా ఉంది'],
    mood: ['ఈరోజు చాలా సంతోషంగా ఉన్నాను', 'పర్వాలేదు, ప్రశాంతంగా ఉంది', 'మనసు కొంచెం దిగులుగా ఉంది'],
    loneliness: ['పక్కింటి వారితో మాట్లాడాను', 'కుటుంబాన్ని చాలా మిస్ అవుతున్నాను', 'ఇంట్లో ఒంటరిగా అనిపిస్తోంది'],
    complete: ['ధన్యవాదాలు, రేపు మాట్లాడుకుందాం!', 'సరే, ఉంటాను'],
  },
  Malayalam: {
    meals: ['അതെ, പ്രഭാതഭക്ഷണം കഴിച്ചു', 'ഇതുവരെ ചായ മാത്രമേ കുടിച്ചുള്ളൂ', 'ഇന്ന് വിശപ്പില്ല'],
    medicines: ['അതെ, രാവിലത്തെ മരുന്ന് കഴിച്ചു', 'ഒരു ഗുളിക കഴിക്കാൻ മറന്നു', 'ഇപ്പോൾ കഴിക്കാൻ പോവുകയാണ്'],
    sleep: ['രാത്രി നന്നായി ഉറങ്ങി', 'ഉറക്കം ഇടയ്ക്കിടെ മുറിഞ്ഞു', 'ശരിയായി ഉറങ്ങിയില്ല'],
    pain: ['വേദനയൊന്നുമില്ല, സുഖമാണ്', 'കാൽമുട്ടിന് ചെറിയ വേദനയുണ്ട്', 'കുറച്ച് ക്ഷീണവും തലകറക്കവും ഉണ്ട്'],
    mood: ['ഇന്ന് മനസ്സിന് സന്തോഷമുണ്ട്', 'കുഴപ്പമില്ല, ശാന്തമാണ്', 'ഇന്ന് മനസ്സിന് അല്പം വിഷമമുണ്ട്'],
    loneliness: ['അയൽക്കാരുമായി സംസാരിച്ചു', 'കുടുംബത്തെ ഒരുപാട് ഓർക്കുന്നു', 'വീട്ടിൽ ഒറ്റപ്പെടൽ തോന്നുന്നു'],
    complete: ['നന്ദി, നാളെ സംസാരിക്കാം!', 'സന്തോഷം, വിട'],
  },
};

export const LANGUAGE_LABELS: Record<
  SupportedLanguage,
  {
    native: string;
    greetingTemplate: (name: string) => string;
    placeholder: string;
    micPrompt: string;
    listeningText: string;
    speakLabel: string;
    helpLabel: string;
    completeGreeting: (name: string) => string;
  }
> = {
  English: {
    native: 'English',
    greetingTemplate: (name) =>
      `Good morning ${name}, did you have your breakfast today?`,
    placeholder: 'Type your reply here...',
    micPrompt: 'Tap to Speak',
    listeningText: 'Listening... speak now',
    speakLabel: 'Read Aloud',
    helpLabel: 'HELP (Emergency)',
    completeGreeting: (name) =>
      `Thank you so much for sharing with me today, ${name}. I have noted everything safely for your family. Have a peaceful rest of your day!`,
  },
  Tamil: {
    native: 'தமிழ்',
    greetingTemplate: (name) =>
      `காலை வணக்கம் ${name}, இன்று காலை உணவு சாப்பிட்டீர்களா?`,
    placeholder: 'உங்கள் பதிலை இங்கே தட்டச்சு செய்யவும்...',
    micPrompt: 'பேச தட்டவும்',
    listeningText: 'கேட்கிறேன்... இப்போது பேசுங்கள்',
    speakLabel: 'உரக்க வாசி',
    helpLabel: 'உதவி (அவசரம்)',
    completeGreeting: (name) =>
      `இன்று என்னுடன் பேசியதற்கு மிக்க நன்றி ${name}. உங்கள் விவரங்களை குடும்பத்தினருக்காக பாதுகாப்பாக பதிவு செய்துவிட்டேன். இனிய நாளாக அமையட்டும்!`,
  },
  Hindi: {
    native: 'हिन्दी',
    greetingTemplate: (name) =>
      `सुप्रभात ${name}, क्या आपने आज सुबह का नाश्ता किया?`,
    placeholder: 'अपना उत्तर यहाँ लिखें...',
    micPrompt: 'बोलने के लिए दबाएं',
    listeningText: 'सुन रहा हूँ... अब बोलिए',
    speakLabel: 'सुनें',
    helpLabel: 'मदद (आपातकाल)',
    completeGreeting: (name) =>
      `आज बात करने के लिए बहुत धन्यवाद ${name}। मैंने सब कुछ सुरक्षित नोट कर लिया है। आपका दिन शुभ और शांत रहे!`,
  },
  Telugu: {
    native: 'తెలుగు',
    greetingTemplate: (name) =>
      `శుభోదయం ${name}, ఈరోజు ఉదయం అల్పాహారం తిన్నారా?`,
    placeholder: 'మీ సమాధానం ఇక్కడ టైప్ చేయండి...',
    micPrompt: 'మాట్లాడటానికి నొక్కండి',
    listeningText: 'వింటున్నాను... ఇప్పుడు మాట్లాడండి',
    speakLabel: 'వినండి',
    helpLabel: 'సహాయం (అత్యవసరం)',
    completeGreeting: (name) =>
      `ఈరోజు నాతో మాట్లాడినందుకు చాలా ధన్యవాదాలు ${name}. మీ వివరాలన్నీ మీ కుటుంబం కోసం భద్రంగా నమోదు చేశాను. మీ రోజు ప్రశాంతంగా ఉండాలని కోరుకుంటున్నాను!`,
  },
  Malayalam: {
    native: 'മലയാളം',
    greetingTemplate: (name) =>
      `സുപ്രഭാതം ${name}, ഇന്ന് രാവിലെ പ്രഭാതഭക്ഷണം കഴിച്ചോ?`,
    placeholder: 'നിങ്ങളുടെ മറുപടി ഇവിടെ ടൈപ്പ് ചെയ്യുക...',
    micPrompt: 'സംസാരിക്കാൻ അമർത്തുക',
    listeningText: 'കേൾക്കുന്നു... ഇപ്പോൾ സംസാരിക്കൂ',
    speakLabel: 'കേൾപ്പിക്കുക',
    helpLabel: 'സഹായം (അടിയന്തരം)',
    completeGreeting: (name) =>
      `ഇന്ന് എന്നോട് സംസാരിച്ചതിന് വളരെ നന്ദി ${name}. എല്ലാ വിവരങ്ങളും കുടുംബത്തിനായി സുരക്ഷിതമായി രേഖപ്പെടുത്തിയിട്ടുണ്ട്. നല്ലൊരു ദിവസം ആശംസിക്കുന്നു!`,
  },
};

export const DEFAULT_ELDER_PROFILE: ElderProfile = {
  id: 'elder-amma',
  name: 'Amma (Lakshmi)',
  phone: '+91 98400 11223',
  preferredLanguage: 'English',
  familyReportLanguage: 'English',
  wakeTime: '06:30',
  breakfastTime: '08:00',
  lunchTime: '13:00',
  dinnerTime: '20:00',
  medicines: [
    {
      id: 'med-1',
      name: 'Metformin 500mg',
      time: '08:00',
      dosage: '1 tablet after breakfast',
      description: 'White oval tablet in silver blister strip',
    },
    {
      id: 'med-2',
      name: 'Amlodipine 5mg',
      time: '09:00',
      dosage: '1 tablet morning',
      description: 'Small round white tablet in blue-white strip',
    },
    {
      id: 'med-3',
      name: 'Vitamin D3',
      time: '13:00',
      dosage: '1 capsule after lunch',
      description: 'Yellow softgel capsule',
    },
    {
      id: 'med-4',
      name: 'Atorvastatin 10mg',
      time: '20:30',
      dosage: '1 tablet at bedtime',
      description: 'Small white film-coated tablet',
    },
  ],
  primaryChild: {
    name: 'Priya Menon',
    relation: 'Daughter',
    phone: '+91 98401 23456',
    email: 'priya.menon@example.com',
    isEmergency: true,
  },
  backupContact: {
    name: 'Ramesh Uncle',
    relation: 'Next-door Neighbor',
    phone: '+91 98409 87654',
    email: 'ramesh.neighbor@example.com',
    isEmergency: true,
  },
  doctor: {
    name: 'Dr. Kavitha Rao',
    relation: 'Family Physician',
    phone: '+91 44 2498 1122',
    email: 'dr.kavitha@example.com',
    isEmergency: false,
  },
  responsibleFallback: 'backup',
};

export const DEFAULT_CONSENT: ConsentSettings = {
  shareMoodAndMealsWithChild: true,
  shareMedicinesWithDoctor: true,
  shareAlertsWithBackup: true,
  scamShieldAutoAlert: true,
  voiceReadAloud: true,
  cameraVerificationEnabled: true,
};

export const DEFAULT_EMAILJS_CONFIG: EmailJsConfig = {
  serviceId: '',
  templateId: '',
  publicKey: '',
};

export const INITIAL_ESCALATION_STATE: EscalationState = {
  active: false,
  step: 0,
  triggerReason: '',
  startedAt: null,
  nextEscalationAt: null,
  acknowledged: false,
  acknowledgedBy: null,
  acknowledgedAt: null,
  repeatCount: 0,
};

export const DEMO_FAMILY_PIN = '1234';

export function getLocalDateString(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export function buildSampleSevenDayData(profile: ElderProfile): {
  logs: DailyLogEntry[];
  alerts: AlertEvent[];
  smsMessages: FamilySmsMessage[];
} {
  const meds = profile.medicines;
  const makeMedStatus = (takenCount: number): MedicineStatusEntry[] =>
    meds.map((m, idx) => ({
      medicineId: m.id,
      medicineName: m.name,
      scheduledTime: m.time,
      taken: idx < takenCount,
      verificationStatus: idx < takenCount ? 'likely_camera' : 'missed',
      confidence: idx < takenCount ? 0.91 : undefined,
      verificationReason:
        idx < takenCount
          ? 'Likely pill and glass of water observed in frame'
          : 'Dose not confirmed',
      notes: idx < takenCount ? 'Likely taken (camera)' : 'Missed / unverified',
    }));

  const logs: DailyLogEntry[] = [
    {
      id: 'sample-6',
      date: getLocalDateString(6),
      mood: 4,
      meals_eaten: ['Breakfast', 'Lunch', 'Dinner'],
      medicines_taken: makeMedStatus(4),
      sleep_quality: 'good',
      symptoms: [],
      confusion_signs: false,
      scam_mentioned: false,
      distress_level: 'none',
      concern_level: 'green',
      summary: 'Cheerful morning walk, ate all three meals, and verified all medicines.',
      daily_family_message:
        `${profile.name} had a bright, steady day—slept well, ate all meals, and took every medicine. (Observations from conversations, not a medical diagnosis.)`,
      loneliness_noted: false,
      updatedAt: `${getLocalDateString(6)}T09:15:00.000Z`,
    },
    {
      id: 'sample-5',
      date: getLocalDateString(5),
      mood: 4,
      meals_eaten: ['Breakfast', 'Lunch', 'Dinner'],
      medicines_taken: makeMedStatus(4),
      sleep_quality: 'good',
      symptoms: [],
      confusion_signs: false,
      scam_mentioned: false,
      distress_level: 'none',
      concern_level: 'green',
      summary: 'Good energy, spoke with neighbor in the evening, and stayed on schedule.',
      daily_family_message:
        `${profile.name} felt energetic and enjoyed chatting with neighbors. Meals and medicines were all on track. (Observations from conversations, not a medical diagnosis.)`,
      loneliness_noted: false,
      updatedAt: `${getLocalDateString(5)}T09:10:00.000Z`,
    },
    {
      id: 'sample-4',
      date: getLocalDateString(4),
      mood: 3,
      meals_eaten: ['Breakfast', 'Lunch'],
      medicines_taken: makeMedStatus(3),
      sleep_quality: 'fair',
      symptoms: ['Mild knee stiffness'],
      confusion_signs: false,
      scam_mentioned: false,
      distress_level: 'mild',
      concern_level: 'green',
      summary: 'Mentioned mild knee stiffness in the morning and skipped dinner appetite.',
      daily_family_message:
        `${profile.name} noted mild knee stiffness and skipped dinner, though morning and lunch went fine. (Observations from conversations, not a medical diagnosis.)`,
      loneliness_noted: false,
      updatedAt: `${getLocalDateString(4)}T09:20:00.000Z`,
    },
    {
      id: 'sample-3',
      date: getLocalDateString(3),
      mood: 3,
      meals_eaten: ['Lunch'],
      medicines_taken: makeMedStatus(2),
      sleep_quality: 'fair',
      symptoms: ['Mild knee stiffness', 'Low appetite'],
      confusion_signs: false,
      scam_mentioned: false,
      distress_level: 'mild',
      concern_level: 'yellow',
      summary: 'Skipped breakfast, low appetite, and missed evening medicine.',
      daily_family_message:
        `${profile.name} skipped breakfast today and missed afternoon/evening tablets due to low appetite. (Observations from conversations, not a medical diagnosis.)`,
      loneliness_noted: true,
      updatedAt: `${getLocalDateString(3)}T09:30:00.000Z`,
    },
    {
      id: 'sample-2',
      date: getLocalDateString(2),
      mood: 2,
      meals_eaten: ['Lunch'],
      medicines_taken: makeMedStatus(2),
      sleep_quality: 'poor',
      symptoms: ['Fatigue', 'Knee ache'],
      confusion_signs: false,
      scam_mentioned: false,
      distress_level: 'mild',
      concern_level: 'yellow',
      summary: 'Woke up tired after poor sleep, skipped breakfast again, and mentioned feeling lonely.',
      daily_family_message:
        `${profile.name} had restless sleep and skipped breakfast for the second day. She mentioned missing family visits. (Observations from conversations, not a medical diagnosis.)`,
      loneliness_noted: true,
      updatedAt: `${getLocalDateString(2)}T09:05:00.000Z`,
    },
    {
      id: 'sample-1',
      date: getLocalDateString(1),
      mood: 2,
      meals_eaten: ['Lunch'],
      medicines_taken: makeMedStatus(1),
      sleep_quality: 'poor',
      symptoms: ['Fatigue', 'Skipped breakfast'],
      confusion_signs: true,
      scam_mentioned: false,
      distress_level: 'moderate',
      concern_level: 'yellow',
      summary: 'Skipped breakfast 3 days in a row, repeated a question about day of week, missed 3 medicines.',
      daily_family_message:
        `Heads-up: ${profile.name} has skipped breakfast three days in a row and seemed slightly mixed up about her afternoon medicines. (Observations from conversations, not a medical diagnosis.)`,
      loneliness_noted: true,
      updatedAt: `${getLocalDateString(1)}T09:18:00.000Z`,
    },
  ];

  const primaryName = profile.primaryChild.name || profile.backupContact.name;
  const primaryRole = profile.primaryChild.name
    ? profile.primaryChild.relation
    : profile.backupContact.relation;
  const primaryPhone = profile.primaryChild.name
    ? profile.primaryChild.phone
    : profile.backupContact.phone;

  const alerts: AlertEvent[] = [
    {
      id: 'alert-sample-1',
      timestamp: `${getLocalDateString(1)}T09:20:00.000Z`,
      level: 'yellow',
      escalationStep: 2,
      reason: 'Pattern drift detected: Breakfast skipped 3 days in a row & missed evening medicines',
      actionTaken: `Sent caring pattern-drift summary to ${primaryName}`,
      notifiedContacts: [primaryName],
      channel: 'in-app',
      status: 'sent',
    },
    {
      id: 'alert-sample-2',
      timestamp: `${getLocalDateString(2)}T09:08:00.000Z`,
      level: 'yellow',
      escalationStep: 2,
      reason: 'Mood trending downward (4 → 2) with poor sleep and loneliness noted',
      actionTaken: `Sent gentle daily snapshot suggesting a family phone call to ${primaryName}`,
      notifiedContacts: [primaryName],
      channel: 'in-app',
      status: 'sent',
    },
  ];

  const smsMessages: FamilySmsMessage[] = [
    {
      id: 'sms-sample-1',
      timestamp: `${getLocalDateString(1)}T09:20:00.000Z`,
      recipientName: primaryName,
      recipientRole: primaryRole,
      recipientPhone: primaryPhone,
      severity: 'yellow',
      isUrgent: false,
      message: `ElderCare Update for ${profile.name}: She has skipped breakfast 3 days in a row and missed 3 medicines yesterday. Mood is 2/5 and she asked twice what day it was. A warm call from you today could help. Observations from conversations, not a medical diagnosis.`,
    },
  ];

  return { logs, alerts, smsMessages };
}

export const SCRIPTED_TOPIC_QUESTIONS: Record<
  SupportedLanguage,
  Record<CheckInTopicId, string>
> = {
  English: {
    meals: 'Did you get a chance to have your breakfast or a warm drink this morning?',
    medicines: 'Thank you for sharing. Did you take your morning medicines today?',
    sleep: 'How did you sleep last night? Did you get enough rest?',
    pain: 'Are you having any pain, stiffness, or discomfort anywhere today?',
    mood: 'How are your spirits and mood feeling today?',
    loneliness: 'Have you been able to speak with family or a neighbor today, or are you feeling lonely?',
  },
  Tamil: {
    meals: 'இன்று காலை உணவு அல்லது சூடான பானம் ஏதாவது சாப்பிட்டீர்களா?',
    medicines: 'நன்றி. இன்று காலைக்கான மருந்துகளை எடுத்துக்கொண்டீர்களா?',
    sleep: 'நேற்று இரவு நன்றாக தூங்கினீர்களா? போதிய ஓய்வு கிடைத்ததா?',
    pain: 'இன்று உடலில் எங்காவது வலி, சோர்வாகவோ அல்லது அசௌகரியமாகவோ உள்ளதா?',
    mood: 'இன்று உங்கள் மனநிலை எப்படி உள்ளது?',
    loneliness: 'இன்று குடும்பத்தினருடனோ பக்கத்து வீட்டாருடனோ பேசினீர்களா, அல்லது தனிமையாக உணர்கிறீர்களா?',
  },
  Hindi: {
    meals: 'क्या आपने आज सुबह का नाश्ता या कोई गरम चाय-दूध लिया?',
    medicines: 'बताने के लिए धन्यवाद। क्या आपने आज सुबह की अपनी दवाइयाँ ले ली हैं?',
    sleep: 'कल रात आपकी नींद कैसी रही? क्या आपको अच्छी तरह आराम मिला?',
    pain: 'क्या आज शरीर में कहीं दर्द, कमजोरी या कोई तकलीफ महसूस हो रही है?',
    mood: 'आज आपका मन और तबीयत कैसी महसूस हो रही है?',
    loneliness: 'क्या आज परिवार या किसी पड़ोसी से बात हुई, या घर में अकेलापन लग रहा है?',
  },
  Telugu: {
    meals: 'ఈరోజు ఉదయం అల్పాహారం లేదా వేడి పానీయం ఏదైనా తీసుకున్నారా?',
    medicines: 'చెప్పినందుకు ధన్యవాదాలు. ఈరోజు ఉదయం వేసుకోవాల్సిన మందులు వేసుకున్నారా?',
    sleep: 'రాత్రి మీకు నిద్ర ఎలా పట్టింది? బాగా విశ్రాంతి తీసుకున్నారా?',
    pain: 'ఈరోజు శరీరంలో ఎక్కడైనా నొప్పి, నీరసం లేదా అసౌకర్యంగా ఉందా?',
    mood: 'ఈరోజు మీ మనసు మరియు ఉత్సాహం ఎలా ఉన్నాయి?',
    loneliness: 'ఈరోజు కుటుంబ సభ్యులతో లేదా పక్కింటి వారితో మాట్లాడారా, లేక ఒంటరిగా అనిపిస్తోందా?',
  },
  Malayalam: {
    meals: 'ഇന്ന് രാവിലെ പ്രഭാതഭക്ഷണമോ ചൂടുള്ള പാനീയമോ കഴിച്ചോ?',
    medicines: 'നന്ദി. ഇന്ന് രാവിലത്തെ മരുന്നുകൾ കഴിച്ചോ?',
    sleep: 'കഴിഞ്ഞ രാത്രി നന്നായി ഉറങ്ങാൻ സാധിച്ചോ? മതിയായ വിശ്രമം ലഭിച്ചോ?',
    pain: 'ഇന്ന് ശരീരത്തിൽ എവിടെയെങ്കിലും വേദനയോ ക്ഷീണമോ അസ്വസ്ഥതയോ ഉണ്ടോ?',
    mood: 'ഇന്ന് നിങ്ങളുടെ മനസ്സിന് എങ്ങനെയുണ്ട്?',
    loneliness: 'ഇന്ന് കുടുംബാംഗങ്ങളോടോ അയൽക്കാരോടോ സംസാരിച്ചോ, അതോ വീട്ടിൽ ഒറ്റപ്പെടൽ തോന്നുന്നുണ്ടോ?',
  },
};

export const SCRIPTED_SCAM_REPLIES: Record<SupportedLanguage, string> = {
  English:
    'Please do NOT share any OTP, bank details, or PIN with anyone. Hang up that call right away—I have alerted your family for safety.',
  Tamil:
    'தயவுசெய்து OTP, வங்கி விவரங்கள் அல்லது PIN எதையும் யாருக்கும் சொல்லாதீர்கள். உடனே போனை வையுங்கள்—உங்கள் குடும்பத்தினருக்கு தகவல் அனுப்பியுள்ளேன்.',
  Hindi:
    'कृपया किसी को भी OTP, बैंक जानकारी या PIN न बताएं। अभी फोन काट दें—मैंने सुरक्षा के लिए आपके परिवार को सूचना भेज दी है।',
  Telugu:
    'దయచేసి ఎవరికీ OTP, బ్యాంక్ వివరాలు లేదా PIN చెప్పకండి. వెంటనే ఫోన్ కట్ చేయండి—మీ భద్రత కోసం మీ కుటుంబానికి సమాచారం పంపాను.',
  Malayalam:
    'ദയവായി OTP, ബാങ്ക് വിവരങ്ങൾ, PIN എന്നിവ ആരുമായും പങ്കിടരുത്. ഉടൻ ഫോൺ കട്ട് ചെയ്യുക—നിങ്ങളുടെ കുടുംബത്തെ ഇപ്പോൾ തന്നെ അറിയിച്ചിട്ടുണ്ട്.',
};

export const SCRIPTED_EMERGENCY_REPLIES: Record<SupportedLanguage, string> = {
  English:
    'Please stay still and calm—help is on the way. I have alerted your family and emergency contacts right now. Please call 112 if you need immediate medical assistance.',
  Tamil:
    'தயவுசெய்து அமைதியாகவும் பாதுகாப்பாகவும் இருங்கள். உங்கள் குடும்பத்தினருக்கும் அவசர தொடர்புகளுக்கும் உடனே தகவல் அனுப்பியுள்ளேன். அவசர உதவிக்கு 112-ஐ அழைக்கவும்.',
  Hindi:
    'कृपया शांत रहें और हिलें नहीं। मैंने अभी आपके परिवार और आपातकालीन संपर्कों को सूचना भेज दी है। तुरंत सहायता के लिए 112 पर कॉल करें।',
  Telugu:
    'దయచేసి కదలకుండా ప్రశాంతంగా ఉండండి. నేను మీ కుటుంబానికి మరియు అత్యవసర కాంటాక్టులకు ఇప్పుడే సమాచారం పంపాను. తక్షణ సహాయం కోసం 112కు కాల్ చేయండి.',
  Malayalam:
    'ദയവായി ശാന്തമായി ഇരിക്കൂ, അനങ്ങരുത്. ഞാൻ നിങ്ങളുടെ കുടുംബത്തെയും അടിയന്തര കോൺടാക്റ്റുകളെയും ഇപ്പോൾ തന്നെ അറിയിച്ചിട്ടുണ്ട്. അടിയന്തര സഹായത്തിന് 112-ൽ വിളിക്കുക.',
};

export const SCRIPTED_NO_REPLY_PROMPTS: Record<SupportedLanguage, (name: string) => string> = {
  English: (name) => `${name}, just checking gently again—are you awake and doing alright?`,
  Tamil: (name) => `${name}, சற்று மெதுவாக மீண்டும் விசாரிக்கிறேன்—நீங்கள் நலமாக இருக்கிறீர்களா?`,
  Hindi: (name) => `${name}, बस प्यार से फिर पूछ रही हूँ—क्या आप ठीक हैं?`,
  Telugu: (name) => `${name}, మళ్ళీ ప్రేమగా అడుగుతున్నాను—మీరు బాగున్నారా?`,
  Malayalam: (name) => `${name}, സ്നേഹത്തോടെ വീണ്ടും ചോദിക്കുന്നു—നിങ്ങൾ സുഖമായി ഇരിക്കുന്നുണ്ടോ?`,
};

export function buildSampleWeeklyReport(profile: ElderProfile): WeeklyReportData {
  const start = getLocalDateString(6);
  const end = getLocalDateString(1);
  return {
    generatedAt: new Date().toISOString(),
    periodLabel: `${start} to ${end}`,
    reportLanguage: profile.familyReportLanguage,
    headline: `Weekly Care Summary for ${profile.name} (Sample 7-Day Report)`,
    mentalHealthSignals:
      `${profile.name} started the week cheerfully (mood 4/5) but showed a gradual dip to 2/5 over the last two days, mentioning missing family visits and feeling lonely at home.`,
    physicalHealthSignals:
      `She ate all meals early in the week, then reported mild knee stiffness, poor sleep, and skipped breakfast for three consecutive mornings.`,
    medicineAdherence:
      `Early doses were verified via camera, while afternoon and evening doses were missed on recent days alongside low appetite.`,
    trendsAndDrift:
      `Multi-day drift was detected across skipped breakfasts (3 days in a row), declining mood (4 → 2), missed tablets, and one mild confusion note yesterday.`,
    thingsToWatch: [
      `Call ${profile.name} today for a warm catch-up to ease loneliness and gently check on breakfast.`,
      'Confirm evening Atorvastatin and afternoon Vitamin D3 doses until her appetite rebounds.',
      'Ask about her knee stiffness and restless sleep during your next visit.',
    ],
    disclaimer:
      'Pre-written sample weekly report (zero Gemini calls). Observations from conversations, not a medical diagnosis.',
    analysisMode: 'basic',
  };
}
