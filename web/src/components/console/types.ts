export interface VisionFact {
  key: string;
  value: string;
  confidence: number;
  bbox?: number[];
}

export interface EscalationBrief {
  companySlug: string;
  companyName: string;
  channel: string;
  lang: string;
  script: string;
  product: string | null;
  summary: string;
  facts: Array<{ key: string; value: string; confidence?: number }>;
  images: Array<{ photoId: string; facts: VisionFact[] }>;
  stepsTried: Array<{ step: string; outcome: 'done' | 'not_done' | 'pending' }>;
  kbCards: Array<{ id: string; title: string; sourceRef: string }>;
  sentiment: 'frustrated' | 'neutral' | 'calm';
  confidence: number;
  suggestedNextAction: string;
  resolutionSummary?: string;
}

export interface CaseSummary {
  id: string;
  sessionId: string;
  status: 'open' | 'taken' | 'resolved';
  urgency: number;
  assignedAgent: string | null;
  createdAt: string;
  channel: string;
  lang: string;
  companySlug: string;
  companyName: string;
  product: string | null;
  summary: string;
  sentiment: 'frustrated' | 'neutral' | 'calm';
  brief: EscalationBrief;
}

export interface CaseMessage {
  id: string;
  sender: 'user' | 'agent' | 'human';
  text_masked: string;
  translation_en: string | null;
  audio_ref: string | null;
  lang: string;
  at: string;
}

export interface DashboardStats {
  resolvedByAi: number;
  escalated: number;
  openCases: number;
  topIssues: Array<{ issue: string; count: number }>;
  languagesUsed: Array<{ lang: string; count: number }>;
}

export interface QuickReply {
  id: string;
  label: string;
  en: string;
  hi: string;
  mr: string;
}

export const QUICK_REPLIES: QuickReply[] = [
  {
    id: 'joined',
    label: 'Joined',
    en: 'Hello, I am a support specialist taking over your case now.',
    hi: 'नमस्ते, मैं सपोर्ट विशेषज्ञ हूँ और अब आपकी केस संभाल रहा हूँ।',
    mr: 'नमस्कार, मी सपोर्ट तज्ज्ञ आहे आणि आता तुमची केस पाहत आहे.',
  },
  {
    id: 'tech_visit',
    label: 'Technician visit',
    en: 'We are scheduling a technician visit to inspect your line.',
    hi: 'हम आपकी लाइन की जांच के लिए तकनीशियन भेज रहे हैं।',
    mr: 'तुमच्या लाईनची तपासणी करण्यासाठी आम्ही तंत्रज्ञ पाठवत आहोत.',
  },
  {
    id: 'slot_confirm',
    label: 'Confirm slot',
    en: 'Will tomorrow between 10 AM and 1 PM work for the visit?',
    hi: 'क्या कल सुबह 10 से दोपहर 1 बजे के बीच का समय ठीक रहेगा?',
    mr: 'उद्या सकाळी १० ते दुपारी १ ही वेळ तुमच्यासाठी सोयीची आहे का?',
  },
  {
    id: 'safety_reminder',
    label: 'Safety reminder',
    en: 'Please do not open the device or touch the fibre cable.',
    hi: 'कृपया डिवाइस न खोलें और फाइबर केबल को हाथ न लगाएं।',
    mr: 'कृपया डिव्हाइस उघडू नका आणि फायबर केबलला हात लावू नका.',
  },
  {
    id: 'power_check',
    label: 'Power check',
    en: 'Please confirm the power adapter is firmly plugged in.',
    hi: 'कृपया जांच लें कि पावर एडॉप्टर ठीक से लगा हुआ है।',
    mr: 'कृपया पॉवर अ‍ॅडॉप्टर नीट लावले आहे का ते तपासा.',
  },
  {
    id: 'area_outage',
    label: 'Area outage',
    en: 'There is a maintenance outage in your area; service will resume soon.',
    hi: 'आपके क्षेत्र में मेंटेनेंस चल रहा है, सेवा जल्द शुरू होगी।',
    mr: 'तुमच्या भागात दुरुस्तीचे काम सुरू आहे, सेवा लवकरच सुरू होईल.',
  },
  {
    id: 'ticket_shared',
    label: 'Ticket shared',
    en: 'Your priority ticket is logged and you will receive SMS updates.',
    hi: 'आपका प्रायोरिटी टिकट दर्ज हो गया है, आपको SMS अपडेट मिलेंगे।',
    mr: 'तुमची प्रायोरिटी तक्रार नोंदवली आहे, तुम्हाला SMS अपडेट मिळतील.',
  },
  {
    id: 'billing_review',
    label: 'Billing review',
    en: 'I am checking your billing account and will update you shortly.',
    hi: 'मैं आपका बिलिंग खाता जांच रहा हूँ और अभी जानकारी देता हूँ।',
    mr: 'मी तुमचे बिलिंग खाते तपासत आहे आणि लगेच माहिती देतो.',
  },
  {
    id: 'confirm_working',
    label: 'Confirm working',
    en: 'Is your connection working normally now?',
    hi: 'क्या आपका कनेक्शन अब सामान्य रूप से चल रहा है?',
    mr: 'तुमचे कनेक्शन आता व्यवस्थित सुरू आहे का?',
  },
  {
    id: 'closing',
    label: 'Closing',
    en: 'Thank you for your patience. Reach out anytime if you need help.',
    hi: 'धैर्य रखने के लिए धन्यवाद। किसी भी मदद के लिए कभी भी संपर्क करें।',
    mr: 'संयम ठेवल्याबद्दल धन्यवाद. मदतीसाठी कधीही संपर्क साधा.',
  },
];

export function sortCases(list: CaseSummary[]): CaseSummary[] {
  return [...list].sort((a, b) => {
    if (b.urgency !== a.urgency) return b.urgency - a.urgency;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function langBadgeLabel(lang: string): string {
  switch (lang) {
    case 'mr':
      return 'MR';
    case 'hi':
      return 'HI';
    case 'hinglish':
      return 'HINGLISH';
    default:
      return 'EN';
  }
}

export function getQuickReplyText(reply: QuickReply, lang: string): string {
  if (lang === 'mr') return reply.mr;
  if (lang === 'hi' || lang === 'hinglish') return reply.hi;
  return reply.en;
}

export function statusPillClass(status: CaseSummary['status']): string {
  if (status === 'resolved') return 'border-emerald-200 bg-emerald-50 text-emerald-900';
  if (status === 'taken') {
    return 'border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-hover)]';
  }
  return 'border-amber-200 bg-amber-50 text-amber-950';
}

export function urgencyBadgeClass(urgency: number): string {
  if (urgency >= 4) return 'bg-red-100 text-red-900';
  if (urgency === 3) return 'bg-amber-100 text-amber-950';
  return 'bg-[var(--bg-muted)] text-[var(--ink-primary)]';
}
