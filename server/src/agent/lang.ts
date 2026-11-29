export type SupportedLang = 'en' | 'hi' | 'mr' | 'hinglish';
export type ScriptType = 'latin' | 'devanagari';

export interface LangDetectionResult {
  lang: SupportedLang;
  script: ScriptType;
  confidence: number;
  codeMixed: boolean;
}

const DEVANAGARI_RE = /[\u0900-\u097F]/g;
const LATIN_WORD_RE = /[a-zA-Z]{2,}/g;

const MARATHI_DEVANAGARI_MARKERS = [
  'आहे',
  'नाही',
  'माझा',
  'माझं',
  'माझी',
  'काय',
  'झालं',
  'झाले',
  'करा',
  'चालत नाही',
  'चालत',
  'दिवा',
  'दिवे',
  'बंद',
  'माणसाशी',
  'बोलायचं',
  'मला',
  'तुमची',
  'तुमच्या',
  'अडचण',
  'हिरवा',
  'दिसतोय',
  'लागला',
  'थांबा',
  'बरोबर',
  'पुन्हा',
  'पाहिजे',
  'सांगा',
  'सगळे',
  'होय',
  'तपासा',
];

const MARATHI_ROMAN_MARKERS = [
  'ahe',
  'aahe',
  'maza',
  'mazha',
  'majha',
  'kay',
  'zala',
  'jhala',
  'chalat nahi',
  'chalat',
  'diva',
  'manasashi',
  'bolaycha',
  'mala',
  'tumhi',
  'hirva',
  'distoy',
  'lagla',
  'barobar',
  'hoil',
  'madat',
  'sangaa',
];

const HINDI_DEVANAGARI_MARKERS = [
  'है',
  'हैं',
  'नहीं',
  'रहा',
  'रही',
  'रहे',
  'जल रही',
  'जल रहा',
  'कर दो',
  'करें',
  'मेरा',
  'मेरी',
  'क्या',
  'हो गया',
  'चल रहा',
  'दिक्कत',
  'इंसान',
  'बात करनी',
  'मदद',
  'बताइए',
  'देखें',
  'जी',
  'हाँ',
  'हां',
  'मुझे',
  'कैसे',
  'क्यों',
  'बोल रहा',
  'निकाल',
];

const HINDI_ROMAN_MARKERS = [
  'hai',
  'hain',
  'nahi',
  'nahin',
  'raha',
  'rahi',
  'rahe',
  'ho gaya',
  'hogaya',
  'jal rahi',
  'chal raha',
  'kar do',
  'kardo',
  'mera',
  'meri',
  'kya',
  'dikkat',
  'baat',
  'insaan',
  'insan',
  'madad',
  'haan',
  'han',
  'mujhe',
  'aap',
  'kaise',
  'kyu',
  'kyon',
  'laal',
  'ab',
  'karni',
  'karna',
  'rukiye',
  'chalu',
  'bataiye',
  'galat',
  'aaya',
];

const ENGLISH_MARKERS = [
  'the',
  'is',
  'are',
  'not',
  'working',
  'my',
  'router',
  'internet',
  'light',
  'red',
  'please',
  'help',
  'hello',
  'yes',
  'no',
  'done',
  'open',
  'billing',
  'refund',
  'speak',
  'human',
  'agent',
  'can',
  'what',
  'why',
  'how',
  'error',
  'power',
  'off',
  'on',
  'blinking',
  'steady',
  'reset',
  'login',
  'sync',
  'stuck',
  'slow',
  'slower',
  'bill',
  'wrong',
  'machine',
  'washing',
];

const TECH_ENGLISH_WORDS = new Set([
  'wifi',
  'wi-fi',
  'router',
  'internet',
  'light',
  'red',
  'green',
  'power',
  'pon',
  'los',
  'lan',
  'otp',
  'password',
  'billing',
  'bill',
  'refund',
  'error',
  'sync',
  'login',
  'sso',
  'app',
  'dth',
  'signal',
  'adapter',
  'cable',
  'fibre',
  'fiber',
  'reset',
  'button',
  'e3',
  'ue',
  'hx200',
  'hx-200',
  'model',
]);

function countMarkerHits(lowerText: string, markers: string[]): number {
  let score = 0;
  for (const marker of markers) {
    if (marker.includes(' ')) {
      if (lowerText.includes(marker)) {
        score += 2;
      }
    } else if (/^[\u0900-\u097F]+$/.test(marker)) {
      if (lowerText.includes(marker)) {
        score += 1.5;
      }
    } else {
      const wordRe = new RegExp(`\\b${marker}\\b`, 'i');
      if (wordRe.test(lowerText)) {
        score += 1.5;
      }
    }
  }
  return score;
}

/**
 * Map a detected language to the preferred Web Speech STT locale.
 */
export function getSttLocale(lang: SupportedLang): 'en-IN' | 'hi-IN' | 'mr-IN' {
  if (lang === 'mr') return 'mr-IN';
  if (lang === 'en') return 'en-IN';
  return 'hi-IN';
}

/**
 * Detect language (en, hi, mr, hinglish) and script (latin, devanagari)
 * using Unicode range inspection followed by lexicon scoring.
 */
export function detectLanguage(text: string): LangDetectionResult {
  const trimmed = text.trim();
  if (!trimmed || /^\[.*\]$/.test(trimmed)) {
    return { lang: 'en', script: 'latin', confidence: 0.3, codeMixed: false };
  }

  const devaMatches = trimmed.match(DEVANAGARI_RE) ?? [];
  const latinWords = trimmed.match(LATIN_WORD_RE) ?? [];
  const latinChars = latinWords.join('').length;

  const script: ScriptType =
    devaMatches.length > 0 && devaMatches.length >= latinChars ? 'devanagari' : 'latin';

  const lower = trimmed.toLowerCase();
  const mrScore =
    script === 'devanagari'
      ? countMarkerHits(lower, MARATHI_DEVANAGARI_MARKERS)
      : countMarkerHits(lower, MARATHI_ROMAN_MARKERS);

  const hiScore =
    script === 'devanagari'
      ? countMarkerHits(lower, HINDI_DEVANAGARI_MARKERS)
      : countMarkerHits(lower, HINDI_ROMAN_MARKERS);

  const enScore = countMarkerHits(lower, ENGLISH_MARKERS);

  const hasTechEnglish = latinWords.some((w) => TECH_ENGLISH_WORDS.has(w.toLowerCase()));
  const hasAnyEnglish = latinWords.length > 0 && enScore > 0;

  if (script === 'devanagari') {
    const codeMixed = latinWords.length > 0 && (hasTechEnglish || hasAnyEnglish);
    if (mrScore > hiScore && mrScore > 0) {
      const margin = mrScore - hiScore;
      const confidence = Math.min(0.98, 0.72 + margin * 0.08);
      return { lang: 'mr', script: 'devanagari', confidence, codeMixed };
    }
    if (hiScore > 0) {
      const margin = hiScore - mrScore;
      const confidence = Math.min(0.98, 0.72 + margin * 0.08);
      return {
        lang: codeMixed ? 'hinglish' : 'hi',
        script: 'devanagari',
        confidence,
        codeMixed,
      };
    }
    // Devanagari with no strong marker hit -> low confidence
    return {
      lang: codeMixed ? 'hinglish' : 'hi',
      script: 'devanagari',
      confidence: 0.45,
      codeMixed,
    };
  }

  // Latin script
  if (mrScore > hiScore && mrScore >= 1.5) {
    const confidence = Math.min(0.95, 0.7 + (mrScore - hiScore) * 0.08);
    return { lang: 'mr', script: 'latin', confidence, codeMixed: hasAnyEnglish };
  }

  if (hiScore >= 1.5) {
    const isMixed = hasAnyEnglish || hasTechEnglish;
    const confidence = Math.min(0.96, 0.72 + hiScore * 0.06);
    return {
      lang: isMixed ? 'hinglish' : 'hi',
      script: 'latin',
      confidence,
      codeMixed: isMixed,
    };
  }

  if (enScore >= 1.5) {
    const confidence = Math.min(0.97, 0.75 + enScore * 0.05);
    return { lang: 'en', script: 'latin', confidence, codeMixed: false };
  }

  // Fallback for very short or ambiguous Latin input
  if (latinWords.length > 0) {
    return { lang: 'en', script: 'latin', confidence: 0.5, codeMixed: false };
  }

  return { lang: 'en', script: 'latin', confidence: 0.35, codeMixed: false };
}
