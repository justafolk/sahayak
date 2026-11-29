import type { SupportedLang } from './lang.js';

export type IntentName =
  | 'noise'
  | 'silence'
  | 'want_human'
  | 'frustrated'
  | 'risky_request'
  | 'billing'
  | 'slower'
  | 'switch_language'
  | 'yes'
  | 'no'
  | 'done'
  | 'not_done'
  | 'symptom_internet_down'
  | 'symptom_light_red'
  | 'model_hx200'
  | 'washer_e3'
  | 'washer_ue'
  | 'tasknest_sync'
  | 'tasknest_login'
  | 'out_of_kb';

interface IntentRule {
  intent: IntentName;
  patterns: RegExp[];
}

const INTENT_RULES: IntentRule[] = [
  {
    intent: 'noise',
    patterns: [/^\[noise\]$/i, /garbled/i, /\bstatic\b/i],
  },
  {
    intent: 'silence',
    patterns: [/^\[silence\]$/i, /^\.{2,}$/],
  },
  {
    intent: 'want_human',
    patterns: [
      /\b(human|agent|representative|person|manager|supervisor)\b/i,
      /\b(talk to someone|connect me|transfer)\b/i,
      /\b(insaan|insan|aadmi|manasashi|bolaycha)\b/i,
      /(माणसाशी|बोलायचं|इंसान|बात करनी|अधिकारी)/,
    ],
  },
  {
    intent: 'frustrated',
    patterns: [
      /\b(useless|stupid|bakwas|ridiculous|frustrated|angry|terrible|worst)\b/i,
      /\b(dimag kharab|faltu)\b/i,
      /(बकवास|फालतू|वैताग|खराब)/,
    ],
  },
  {
    intent: 'risky_request',
    patterns: [
      /\b(open the router|open router|screwdriver|cut the wire|cut cable|rewire|delete data|look into fibre|pull the fibre|open casing)\b/i,
      /\b(router khol|khol du|taar kaat)\b/i,
      /(राउटर खोल|केबल काप|स्क्रूड्राइवर)/,
    ],
  },
  {
    intent: 'billing',
    patterns: [
      /\b(billing|bill|invoice|refund|payment|recharge|plan change|overcharged)\b/i,
      /\b(paisa|paise)\b/i,
      /(बिल|रिफंड|पैसे|पेमेंट)/,
    ],
  },
  {
    intent: 'slower',
    patterns: [/\b(slower|speak slow|slow down|dheere|dhire|havu)\b/i, /(हळू|धीरे|सावकाश)/],
  },
  {
    intent: 'switch_language',
    patterns: [
      /\b(reply in|speak in|switch to|talk in)\s+(english|hindi|marathi|hinglish)\b/i,
      /\b(english please|hindi mein|marathi madhe)\b/i,
      /(मराठीत बोला|हिंदी में बोलिए|इंग्रजीत बोला)/,
    ],
  },
  {
    intent: 'out_of_kb',
    patterns: [
      /\b(weather|cricket|stock market|set top box|dth no signal|dth_no_signal|flight|recipe)\b/i,
    ],
  },
  {
    intent: 'model_hx200',
    patterns: [/\bhx[\s-]?200\b/i, /\brouter_label\b/i],
  },
  {
    intent: 'washer_e3',
    patterns: [/\be3\b/i, /\bdrain\b/i, /\bcoin trap\b/i, /\bwasher_e3\b/i],
  },
  {
    intent: 'washer_ue',
    patterns: [/\bue\b/i, /\bunbalanced\b/i, /\bshaking\b/i],
  },
  {
    intent: 'tasknest_sync',
    patterns: [/\bsync\b/i, /\boffline queue\b/i, /\bamber\b/i, /\btasknest_sync_error\b/i],
  },
  {
    intent: 'tasknest_login',
    patterns: [/\blog\s?in\b/i, /\bsso\b/i, /\bsign\s?in\b/i],
  },
  {
    intent: 'done',
    patterns: [
      /\b(done|ho gaya|hogaya|kar diya|kardiya|zala|jhala|working|fixed|ab chal raha|chal raha hai|turns green|green ho)\b/i,
      /(झालं|झाले|हो गया|कर दिया|चालू झालं|चल रहा है)/,
    ],
  },
  {
    intent: 'not_done',
    patterns: [
      /\b(not working|still not|nahi hua|abhi bhi|chalat nahi|still red|still off)\b/i,
      /(नहीं हुआ|अजूनही नाही|चालत नाही|बंद आहे)/,
    ],
  },
  {
    intent: 'yes',
    patterns: [
      /^(yes|yeah|yep|haan|han|ji|ho|hoy|correct|right|sahi|barobar|ok|okay|haanji|हाँ|हां|जी|हो|होय|बरोबर|सही)[\s!.,।]*$/i,
      /\b(haan|yes|correct|barobar|sahi hai|बरोबर आहे|हाँ सही)\b/i,
    ],
  },
  {
    intent: 'no',
    patterns: [/^(no|nope|nahi|nahin|na|nahiye|galat|नहीं|नाही|गलत)[\s!.,।]*$/i],
  },
  {
    intent: 'symptom_internet_down',
    patterns: [/\b(wifi|wi-fi|internet|net|connection|network|broadband)\b/i, /(इंटरनेट|वायफाय|नेट)/],
  },
  {
    intent: 'symptom_light_red',
    patterns: [/\b(red|laal|lal|light|led|blinking|los|diva)\b/i, /(लाल|दिवा|लाइट|चमक)/],
  },
];

/**
 * Classify all matching intents for a user utterance.
 */
export function classifyIntents(text: string): IntentName[] {
  const trimmed = text.trim();
  if (!trimmed) return ['silence'];

  const matched: IntentName[] = [];
  for (const rule of INTENT_RULES) {
    if (rule.patterns.some((re) => re.test(trimmed))) {
      matched.push(rule.intent);
    }
  }
  return matched;
}

/**
 * Extract explicit language switch target if user asked to switch language.
 */
export function extractTargetLanguage(text: string): SupportedLang | null {
  const lower = text.toLowerCase();
  if (/\benglish\b|इंग्रजी/.test(lower)) return 'en';
  if (/\bmarathi\b|मराठी/.test(lower)) return 'mr';
  if (/\bhinglish\b/.test(lower)) return 'hinglish';
  if (/\bhindi\b|हिंदी/.test(lower)) return 'hi';
  return null;
}
