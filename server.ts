import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CHAT_MODEL_NAME = 'gemini-3.1-flash-lite';
const FLASH_MODEL_NAME = 'gemini-4-hydrogen';

const LOCAL_TOPIC_TEMPLATES: Record<string, Record<string, string>> = {
  English: {
    meals: 'Did you get a chance to have your breakfast or a warm drink this morning?',
    medicines: 'Thank you for letting me know. Did you take your morning medicines today?',
    sleep: 'How did you sleep last night? Did you get enough rest?',
    pain: 'Are you feeling any pain, stiffness, or discomfort anywhere today?',
    mood: 'How are your spirits and mood feeling today?',
    loneliness: 'Have you spoken with family or a neighbor today, or are you feeling lonely?',
    complete: 'Thank you for sharing with me today. I have saved everything safely for your family. Have a peaceful rest of your day!',
  },
  Tamil: {
    meals: 'இன்று காலை உணவு அல்லது சூடான பானம் ஏதாவது சாப்பிட்டீர்களா?',
    medicines: 'நன்றி. இன்று காலைக்கான மருந்துகளை எடுத்துக்கொண்டீர்களா?',
    sleep: 'நேற்று இரவு நன்றாக தூங்கினீர்களா? போதிய ஓய்வு கிடைத்ததா?',
    pain: 'இன்று உடலில் எங்காவது வலி அல்லது அசௌகரியம் உள்ளதா?',
    mood: 'இன்று உங்கள் மனநிலை எப்படி உள்ளது?',
    loneliness: 'இன்று குடும்பத்தினருடனோ அண்டை வீட்டாருடனோ பேசினீர்களா, அல்லது தனிமையாக உணர்கிறீர்களா?',
    complete: 'இன்று என்னுடன் பேசியதற்கு நன்றி. உங்கள் விவரங்களை குடும்பத்தினருக்காக பாதுகாப்பாக பதிவு செய்துவிட்டேன்!',
  },
  Hindi: {
    meals: 'क्या आपने आज सुबह का नाश्ता या चाय-दूध लिया?',
    medicines: 'धन्यवाद। क्या आपने आज सुबह की अपनी दवाइयाँ ले ली हैं?',
    sleep: 'कल रात आपकी नींद कैसी रही? क्या आपको अच्छी तरह आराम मिला?',
    pain: 'क्या आज शरीर में कहीं दर्द या कोई तकलीफ महसूस हो रही है?',
    mood: 'आज आपका मन और तबीयत कैसी महसूस हो रही है?',
    loneliness: 'क्या आज परिवार या पड़ोसी से बात हुई, या घर में अकेलापन लग रहा है?',
    complete: 'आज बात करने के लिए धन्यवाद। मैंने सब कुछ सुरक्षित नोट कर लिया है। आपका दिन शुभ रहे!',
  },
  Telugu: {
    meals: 'ఈరోజు ఉదయం అల్పాహారం లేదా వేడి పానీయం తీసుకున్నారా?',
    medicines: 'ధన్యవాదాలు. ఈరోజు ఉదయం మందులు వేసుకున్నారా?',
    sleep: 'రాత్రి నిద్ర ఎలా పట్టింది? బాగా విశ్రాంతి తీసుకున్నారా?',
    pain: 'ఈరోజు శరీరంలో ఎక్కడైనా నొప్పి లేదా అసౌకర్యంగా ఉందా?',
    mood: 'ఈరోజు మీ మనసు మరియు ఉత్సాహం ఎలా ఉన్నాయి?',
    loneliness: 'ఈరోజు కుటుంబ సభ్యులతో లేదా పక్కింటి వారితో మాట్లాడారా, లేక ఒంటరిగా అనిపిస్తోందా?',
    complete: 'ఈరోజు నాతో మాట్లాడినందుకు ధన్యవాదాలు. మీ వివరాలన్నీ భద్రంగా నమోదు చేశాను!',
  },
  Malayalam: {
    meals: 'ഇന്ന് രാവിലെ പ്രഭാതഭക്ഷണമോ ചൂടുള്ള പാനീയമോ കഴിച്ചോ?',
    medicines: 'നന്ദി. ഇന്ന് രാവിലത്തെ മരുന്നുകൾ കഴിച്ചോ?',
    sleep: 'കഴിഞ്ഞ രാത്രി നന്നായി ഉറങ്ങാൻ സാധിച്ചോ?',
    pain: 'ഇന്ന് ശരീരത്തിൽ എവിടെയെങ്കിലും വേദനയോ അസ്വസ്ഥതയോ ഉണ്ടോ?',
    mood: 'ഇന്ന് നിങ്ങളുടെ മനസ്സിന് എങ്ങനെയുണ്ട്?',
    loneliness: 'ഇന്ന് കുടുംബാംഗങ്ങളോടോ അയൽക്കാരോടോ സംസാരിച്ചോ, അതോ ഒറ്റപ്പെടൽ തോന്നുന്നുണ്ടോ?',
    complete: 'ഇന്ന് സംസാരിച്ചതിന് നന്ദി. വിവരങ്ങളെല്ലാം കുടുംബത്തിനായി സുരക്ഷിതമായി രേഖപ്പെടുത്തിയിട്ടുണ്ട്!',
  },
};

function getLocalTopicTemplate(language: string, topic: string): string {
  const langMap = LOCAL_TOPIC_TEMPLATES[language] || LOCAL_TOPIC_TEMPLATES.English;
  return langMap[topic] || langMap.complete;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  return trimmed;
}

function parseJsonBestEffort<T>(rawText: string): T {
  const cleaned = stripCodeFences(rawText);
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new SyntaxError('Invalid JSON returned from Gemini');
  }
}

function normalizeForComparison(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isNearlyIdentical(candidate: string, previousMessages: string[]): boolean {
  const normCand = normalizeForComparison(candidate);
  if (!normCand) return false;

  for (const prev of previousMessages.slice(-3)) {
    const normPrev = normalizeForComparison(prev);
    if (!normPrev) continue;
    if (normCand === normPrev) return true;

    const wordsA = new Set(normCand.split(' ').filter(Boolean));
    const wordsB = new Set(normPrev.split(' ').filter(Boolean));
    if (wordsA.size > 0 && wordsB.size > 0) {
      let overlap = 0;
      for (const w of wordsA) {
        if (wordsB.has(w)) overlap += 1;
      }
      const jaccard = overlap / (wordsA.size + wordsB.size - overlap);
      if (jaccard >= 0.72) return true;
    }

    if (normCand.length >= 12 && normPrev.length >= 12) {
      const gramsA = new Set<string>();
      const gramsB = new Set<string>();
      for (let i = 0; i <= normCand.length - 3; i++) gramsA.add(normCand.slice(i, i + 3));
      for (let i = 0; i <= normPrev.length - 3; i++) gramsB.add(normPrev.slice(i, i + 3));
      let gramOverlap = 0;
      for (const g of gramsA) {
        if (gramsB.has(g)) gramOverlap += 1;
      }
      const gramJaccard = gramOverlap / (gramsA.size + gramsB.size - gramOverlap);
      if (gramJaccard >= 0.78) return true;
    }
  }
  return false;
}

function formatFriendlyApiError(err: unknown): {
  status: number;
  message: string;
  quotaExceeded: boolean;
} {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('429') || raw.toLowerCase().includes('quota') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API quota reached temporarily.',
      quotaExceeded: true,
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.toLowerCase().includes('high demand')) {
    return {
      status: 503,
      message: 'Gemini service is temporarily busy. Please try again in a moment.',
      quotaExceeded: false,
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Gemini API key is missing or invalid. Please check Settings > Secrets.',
      quotaExceeded: false,
    };
  }
  return {
    status: 502,
    message: `Gemini API error: ${raw}`,
    quotaExceeded: false,
  };
}

// Single-call Gemini helper: strictly 1 API request per call (never retries in a loop on quota errors)
async function callGeminiJsonSingle<T>(
  ai: GoogleGenAI,
  params: {
    model: string;
    contents: unknown;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
): Promise<{ parsed: T; rawText: string }> {
  const response = await ai.models.generateContent({
    model: params.model,
    contents: params.contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
    config: {
      systemInstruction: params.systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: params.responseSchema as Record<string, unknown>,
    },
  });
  const rawText = response.text ?? '{}';
  return {
    parsed: parseJsonBestEffort<T>(rawText),
    rawText,
  };
}

interface ChatHistoryItem {
  sender: 'agent' | 'elder';
  text: string;
}

interface ChecklistInput {
  id: string;
  label: string;
  answered: boolean;
}

interface MedicineInput {
  id: string;
  name: string;
  time: string;
  dosage?: string;
  description?: string;
}

interface ChatRequestBody {
  elderName?: string;
  language?: string;
  userMessage?: string;
  conversationHistory?: ChatHistoryItem[];
  checklist?: ChecklistInput[];
  previousAgentMessages?: string[];
  medicines?: MedicineInput[];
  isInitialGreeting?: boolean;
  scamDetectedLocally?: boolean;
  emergencyDetectedLocally?: boolean;
}

interface ExtractRequestBody {
  elderName?: string;
  familyReportLanguage?: string;
  conversationHistory?: ChatHistoryItem[];
  medicines?: MedicineInput[];
}

interface WeeklyReportRequestBody {
  elderName?: string;
  familyReportLanguage?: string;
  logs?: Array<Record<string, unknown>>;
  patterns?: Array<{ title: string; detail: string }>;
  alerts?: Array<{ timestamp: string; reason: string; actionTaken: string }>;
}

interface VerifyMedicineRequestBody {
  medicineName?: string;
  medicineDescription?: string;
  dosage?: string;
  frames?: string[];
}

interface GeminiTurn {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

function buildStrictAlternatingContents(
  history: ChatHistoryItem[],
  elderName: string,
  language: string,
  latestGuidance: string
): GeminiTurn[] {
  const turns: GeminiTurn[] = [];

  // Gemini requires the very first content item to have role 'user'
  turns.push({
    role: 'user',
    parts: [
      {
        text: `Start today's daily wellness check-in with ${elderName} in ${language}.`,
      },
    ],
  });

  for (const item of history) {
    const role: 'user' | 'model' = item.sender === 'agent' ? 'model' : 'user';
    const last = turns[turns.length - 1];
    if (last && last.role === role) {
      last.parts[0].text = `${last.parts[0].text}\n${item.text}`;
    } else {
      turns.push({ role, parts: [{ text: item.text }] });
    }
  }

  // Append guidance onto the final user turn (or create a user turn if last was model)
  const lastTurn = turns[turns.length - 1];
  if (lastTurn && lastTurn.role === 'user') {
    lastTurn.parts[0].text = `${lastTurn.parts[0].text}\n\n${latestGuidance}`;
  } else {
    turns.push({
      role: 'user',
      parts: [{ text: latestGuidance }],
    });
  }

  return turns;
}

const app = express();
app.use(express.json({ limit: '12mb' }));

app.post('/api/agent/chat', async (req: Request, res: Response) => {
  const body = (req.body || {}) as ChatRequestBody;
  const elderName = body.elderName || 'Amma';
  const language = body.language || 'English';
  const userMessage = body.userMessage || '';
  const history = Array.isArray(body.conversationHistory) ? body.conversationHistory : [];
  const checklist = Array.isArray(body.checklist) ? body.checklist : [];
  const previousAgentMessages = Array.isArray(body.previousAgentMessages)
    ? body.previousAgentMessages
    : history.filter((m) => m.sender === 'agent').map((m) => m.text).slice(-3);
  const medicines = Array.isArray(body.medicines) ? body.medicines : [];
  const isInitialGreeting = Boolean(body.isInitialGreeting);
  const scamDetectedLocally = Boolean(body.scamDetectedLocally);
  const emergencyDetectedLocally = Boolean(body.emergencyDetectedLocally);

  const medNames = medicines.map((m) => `${m.name} (${m.time})`).join(', ') || 'daily medicines';
  const answeredTopics = checklist.filter((c) => c.answered).map((c) => c.id);
  const unansweredTopics = checklist.filter((c) => !c.answered);
  const nextTopicItem = unansweredTopics[0];
  const nextTopicTarget = nextTopicItem ? nextTopicItem.id : 'complete';

  const systemInstruction = `You are a warm check-in companion talking with ${elderName}, an elderly person living alone.
CRITICAL RULES:
1. Ask about exactly one remaining topic. Never repeat any question already asked. Never say the same sentence twice in a row.
2. Always reply ONLY in ${language} using its native script. Never switch to English, even if the user types in English, unless they change the language in the selector.
3. Keep replies warm, gentle, simple, and short (1 to 3 short sentences). Never diagnose medical conditions.
4. Check-in checklist status:
   - Already answered topics (DO NOT ask about these again): ${answeredTopics.length > 0 ? answeredTopics.join(', ') : 'none yet'}
   - Remaining unanswered topics: ${unansweredTopics.length > 0 ? unansweredTopics.map((u) => `${u.id} (${u.label})`).join(', ') : 'NONE — ALL TOPICS COVERED'}
   - Scheduled medicines for context: ${medNames}
   - ${
     unansweredTopics.length === 0
       ? `ALL 6 TOPICS ARE NOW ANSWERED. Say a warm, caring goodbye in ${language} native script, reassure ${elderName} that their family has today's update, set checkInComplete=true and nextTopic="complete", and do NOT ask any more questions.`
       : `Ask ONLY about this next unanswered topic: "${nextTopicItem.id} (${nextTopicItem.label})". Do NOT go back to any already-answered topic or repeat the opening greeting.`
   }
5. SCAM SHIELD: If ${elderName} mentions an OTP, suspicious call, KYC, bank/UPI PIN, lottery, or payment request, immediately warn them in simple words in ${language} not to share OTP/details and tell them family has been alerted, and set scamWarning=true.
6. EMERGENCY DISTRESS: If ${elderName} mentions a fall, severe pain, chest pain, trouble breathing, or fainting, immediately comfort them calmly in ${language}, tell them family & backup are alerted and recommend calling 112 emergency services, and set emergencyWarning=true.
7. Provide 2 to 3 short quick-reply options in ${language} native script matching ONLY your current question (for "${nextTopicTarget}"). Never include quick-reply options for already-answered topics.`;

  const latestGuidance = isInitialGreeting
    ? `Greet ${elderName} warmly ONCE in ${language} native script and ask ONLY about the first topic: ${nextTopicItem ? nextTopicItem.label : 'Breakfast / Meals'}.`
    : `[System checklist state: answered=${JSON.stringify(answeredTopics)}, remainingUnanswered=${JSON.stringify(
        unansweredTopics.map((u) => u.id)
      )}, localScam=${scamDetectedLocally}, localEmergency=${emergencyDetectedLocally}. Previous 3 companion replies you MUST NOT repeat: ${JSON.stringify(
        previousAgentMessages.slice(-3)
      )}. Respond naturally to ${elderName}'s latest message above, ask about exactly one remaining topic (${nextTopicTarget}) or say a warm goodbye if none remain. Reply ONLY in ${language} native script.]`;

  const geminiContents = isInitialGreeting
    ? [{ role: 'user' as const, parts: [{ text: latestGuidance }] }]
    : buildStrictAlternatingContents(
        // Ensure latest userMessage is included even if client passed prior history
        history.length > 0 &&
          history[history.length - 1].sender === 'elder' &&
          history[history.length - 1].text === userMessage
          ? history
          : [...history, { sender: 'elder', text: userMessage }],
        elderName,
        language,
        latestGuidance
      );

  const debugPrompt = JSON.stringify(
    {
      model: CHAT_MODEL_NAME,
      systemInstruction,
      contents: geminiContents,
    },
    null,
    2
  );

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server (GEMINI_API_KEY).',
      debugPrompt,
      rawResponse: '',
    });
    return;
  }

  const chatSchema = {
    type: Type.OBJECT,
    properties: {
      reply: {
        type: Type.STRING,
        description: `Warm reply ONLY in ${language} native script, asking about the next unanswered topic or saying goodbye.`,
      },
      scamWarning: { type: Type.BOOLEAN },
      emergencyWarning: { type: Type.BOOLEAN },
      answered_topics: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'Topic IDs among meals, medicines, sleep, pain, mood, loneliness answered so far.',
      },
      nextTopic: {
        type: Type.STRING,
        description: 'One of meals, medicines, sleep, pain, mood, loneliness, or complete.',
      },
      checkInComplete: { type: Type.BOOLEAN },
      suggestedQuickReplies: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: `2-3 short quick reply options in ${language} native script matching ONLY the current question.`,
      },
    },
    required: [
      'reply',
      'scamWarning',
      'emergencyWarning',
      'answered_topics',
      'nextTopic',
      'checkInComplete',
      'suggestedQuickReplies',
    ],
  };

  interface ChatModelOutput {
    reply: string;
    scamWarning: boolean;
    emergencyWarning: boolean;
    answered_topics?: string[];
    answeredTopics?: string[];
    nextTopic: string;
    checkInComplete: boolean;
    suggestedQuickReplies: string[];
  }

  try {
    const result = await callGeminiJsonSingle<ChatModelOutput>(ai, {
      model: CHAT_MODEL_NAME,
      contents: geminiContents,
      systemInstruction,
      responseSchema: chatSchema,
    });

    const returnedAnswered = Array.isArray(result.parsed.answered_topics)
      ? result.parsed.answered_topics
      : Array.isArray(result.parsed.answeredTopics)
      ? result.parsed.answeredTopics
      : [];

    let finalReply = result.parsed.reply || getLocalTopicTemplate(language, nextTopicTarget);
    let finalNextTopic = result.parsed.nextTopic || nextTopicTarget;
    let finalComplete = Boolean(result.parsed.checkInComplete);
    let finalQuickReplies = Array.isArray(result.parsed.suggestedQuickReplies)
      ? result.parsed.suggestedQuickReplies.slice(0, 4)
      : [];

    // Local similarity check: if nearly identical to a previous reply, switch to local template without calling Gemini again
    if (
      !isInitialGreeting &&
      previousAgentMessages.length > 0 &&
      isNearlyIdentical(finalReply, previousAgentMessages)
    ) {
      finalReply = getLocalTopicTemplate(language, nextTopicTarget);
      finalNextTopic = nextTopicTarget;
      finalComplete = nextTopicTarget === 'complete';
      finalQuickReplies = [];
    }

    res.json({
      reply: finalReply,
      scamWarning: Boolean(result.parsed.scamWarning || scamDetectedLocally),
      emergencyWarning: Boolean(result.parsed.emergencyWarning || emergencyDetectedLocally),
      answered_topics: returnedAnswered,
      answeredTopics: returnedAnswered,
      nextTopic: finalNextTopic,
      checkInComplete: finalComplete,
      suggestedQuickReplies: finalQuickReplies,
      debugPrompt,
      rawResponse: result.rawText,
    });
  } catch (err) {
    console.error('[ElderCare /api/agent/chat error]', err);
    const formatted = formatFriendlyApiError(err);
    res.status(formatted.status).json({
      error: formatted.message,
      quotaExceeded: formatted.quotaExceeded,
      debugPrompt,
      rawResponse: err instanceof Error ? err.message : String(err),
    });
  }
});

app.post('/api/agent/extract', async (req: Request, res: Response) => {
  const body = (req.body || {}) as ExtractRequestBody;
  const elderName = body.elderName || 'Amma';
  const familyReportLanguage = body.familyReportLanguage || 'English';
  const history = Array.isArray(body.conversationHistory) ? body.conversationHistory : [];
  const medicines = Array.isArray(body.medicines) ? body.medicines : [];

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server.',
    });
    return;
  }

  const transcript = history
    .map((m) => `${m.sender === 'agent' ? 'Companion' : elderName}: ${m.text}`)
    .join('\n');
  const medList = medicines.map((m) => `${m.id}: ${m.name} (scheduled ${m.time})`).join('\n');

  const prompt = `Analyze this daily check-in conversation with ${elderName} and extract structured wellness signals.
Scheduled medicines:
${medList}

Conversation transcript:
${transcript}

Rules:
- Keep all JSON keys strictly in English.
- Write summary and daily_family_message in ${familyReportLanguage}.
- mood: integer 1 (very low/distressed) to 5 (bright/happy). Default 3 if unclear.
- meals_eaten: array of English meal labels confirmed eaten (from "Breakfast", "Lunch", "Dinner", "Snack").
- medicines_taken: array covering EVERY scheduled medicine above, with medicineId, medicineName, taken (true only if confirmed), and brief notes.
- sleep_quality: "good", "fair", "poor", or "unknown".
- symptoms: array of physical symptoms or pain mentioned (empty array if none).
- confusion_signs: boolean.
- scam_mentioned: boolean.
- distress_level: "none", "mild", "moderate", or "severe".
- concern_level: "green", "yellow", or "red".
- summary: concise 1-line observation summary in ${familyReportLanguage}.
- daily_family_message: warm 2-3 sentence daily snapshot message in ${familyReportLanguage}, ending with "Observations from conversations, not a medical diagnosis."
- loneliness_noted: boolean.`;

  try {
    const result = await callGeminiJsonSingle<Record<string, unknown>>(ai, {
      model: CHAT_MODEL_NAME,
      contents: prompt,
      systemInstruction:
        'You are a careful eldercare observation extractor. Return strictly valid JSON matching the schema. Never diagnose.',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          mood: { type: Type.INTEGER },
          meals_eaten: { type: Type.ARRAY, items: { type: Type.STRING } },
          medicines_taken: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                medicineId: { type: Type.STRING },
                medicineName: { type: Type.STRING },
                taken: { type: Type.BOOLEAN },
                notes: { type: Type.STRING },
              },
              required: ['medicineId', 'medicineName', 'taken'],
            },
          },
          sleep_quality: { type: Type.STRING },
          symptoms: { type: Type.ARRAY, items: { type: Type.STRING } },
          confusion_signs: { type: Type.BOOLEAN },
          scam_mentioned: { type: Type.BOOLEAN },
          distress_level: { type: Type.STRING },
          concern_level: { type: Type.STRING },
          summary: { type: Type.STRING },
          daily_family_message: { type: Type.STRING },
          loneliness_noted: { type: Type.BOOLEAN },
        },
        required: [
          'mood',
          'meals_eaten',
          'medicines_taken',
          'sleep_quality',
          'symptoms',
          'confusion_signs',
          'scam_mentioned',
          'distress_level',
          'concern_level',
          'summary',
          'daily_family_message',
        ],
      },
    });
    res.json(result.parsed);
  } catch (err) {
    console.error('[ElderCare /api/agent/extract error]', err);
    const formatted = formatFriendlyApiError(err);
    res.status(formatted.status).json({
      error: formatted.message,
      quotaExceeded: formatted.quotaExceeded,
    });
  }
});

app.post('/api/agent/weekly-report', async (req: Request, res: Response) => {
  const body = (req.body || {}) as WeeklyReportRequestBody;
  const elderName = body.elderName || 'Amma';
  const familyReportLanguage = body.familyReportLanguage || 'English';
  const logs = Array.isArray(body.logs) ? body.logs : [];
  const patterns = Array.isArray(body.patterns) ? body.patterns : [];
  const alerts = Array.isArray(body.alerts) ? body.alerts : [];

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server.',
    });
    return;
  }

  const prompt = `Write a compassionate Weekly Wellness Report for ${elderName}'s family in ${familyReportLanguage} based on the last ${logs.length} daily check-in logs, detected patterns, and alert history. Keep JSON keys strictly in English.

Daily Logs JSON:
${JSON.stringify(logs, null, 2)}

Detected Patterns:
${JSON.stringify(patterns, null, 2)}

Recent Alerts:
${JSON.stringify(alerts, null, 2)}

Requirements:
- Write all text values in ${familyReportLanguage} using warm, plain language.
- Cover mental health signals, physical health signals, medicine adherence, trends & drift, and concrete "things to watch" suggestions.
- Include a clear disclaimer stating this report contains observations from conversations and is NOT a medical diagnosis.`;

  try {
    const result = await callGeminiJsonSingle<Record<string, unknown>>(ai, {
      model: FLASH_MODEL_NAME,
      contents: prompt,
      systemInstruction:
        'You are an eldercare family reporting assistant. Summarize conversation observations empathetically. Never claim to diagnose medical conditions.',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          mentalHealthSignals: { type: Type.STRING },
          physicalHealthSignals: { type: Type.STRING },
          medicineAdherence: { type: Type.STRING },
          trendsAndDrift: { type: Type.STRING },
          thingsToWatch: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          disclaimer: { type: Type.STRING },
        },
        required: [
          'headline',
          'mentalHealthSignals',
          'physicalHealthSignals',
          'medicineAdherence',
          'trendsAndDrift',
          'thingsToWatch',
          'disclaimer',
        ],
      },
    });
    res.json(result.parsed);
  } catch (err) {
    console.error('[ElderCare /api/agent/weekly-report error]', err);
    const formatted = formatFriendlyApiError(err);
    res.status(formatted.status).json({
      error: formatted.message,
      quotaExceeded: formatted.quotaExceeded,
    });
  }
});

app.post('/api/agent/verify-medicine', async (req: Request, res: Response) => {
  const body = (req.body || {}) as VerifyMedicineRequestBody;
  const medicineName = body.medicineName || 'Prescribed medicine';
  const medicineDescription = body.medicineDescription || 'No visual description provided';
  const dosage = body.dosage || '';
  const frames = Array.isArray(body.frames) ? body.frames.slice(0, 4) : [];

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server.',
    });
    return;
  }

  if (frames.length === 0) {
    res.status(400).json({ error: 'No camera or uploaded frames provided for verification.' });
    return;
  }

  const imageParts = frames.map((frame) => {
    const mimeMatch = frame.match(/^data:(image\/\w+);base64,/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const cleaned = frame.replace(/^data:image\/\w+;base64,/, '');
    return {
      inlineData: {
        mimeType,
        data: cleaned,
      },
    };
  });

  const textPart = {
    text: `You are inspecting ${frames.length} image frame(s) from an eldercare medicine check-in.
Expected medicine from Settings: "${medicineName}" (${dosage}; appearance description: "${medicineDescription}").

Evaluate carefully:
1. Does a medicine strip, bottle, or pill matching or plausible for "${medicineName}" appear?
2. Is a pill/tablet/capsule visible in hand or near the mouth?
3. Is water (a glass/cup/bottle) or a swallowing action visible?

Return strictly valid JSON:
- verified: "likely" (if pill/medicine taking with water/swallowing or clear pill+water is visible), "unclear" (if partially visible, blurry, or missing water/pill confirmation), or "not_seen" (if no medicine/pill taking is seen at all).
- confidence: number between 0 and 1.
- reason: one short, plain-language sentence explaining what was observed.`,
  };

  try {
    const result = await callGeminiJsonSingle<{
      verified: 'likely' | 'unclear' | 'not_seen';
      confidence: number;
      reason: string;
    }>(ai, {
      model: FLASH_MODEL_NAME,
      contents: { parts: [...imageParts, textPart] },
      systemInstruction:
        'You are a careful best-effort visual medicine-check assistant. Return strictly valid JSON. Be honest when unclear or not seen.',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          verified: { type: Type.STRING },
          confidence: { type: Type.NUMBER },
          reason: { type: Type.STRING },
        },
        required: ['verified', 'confidence', 'reason'],
      },
    });

    const verifiedVal =
      result.parsed.verified === 'likely' ||
      result.parsed.verified === 'unclear' ||
      result.parsed.verified === 'not_seen'
        ? result.parsed.verified
        : 'unclear';

    res.json({
      verified: verifiedVal,
      confidence: Math.min(1, Math.max(0, Number(result.parsed.confidence) || 0.5)),
      reason: result.parsed.reason || 'Visual check completed.',
    });
  } catch (err) {
    console.error('[ElderCare /api/agent/verify-medicine error]', err);
    const formatted = formatFriendlyApiError(err);
    res.status(formatted.status).json({
      error: formatted.message,
      quotaExceeded: formatted.quotaExceeded,
    });
  }
});

async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ElderCare Companion server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
