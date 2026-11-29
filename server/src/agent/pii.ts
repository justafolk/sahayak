export interface PiiMaskResult {
  maskedText: string;
  maskedCount: number;
  types: string[];
}

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

function normalizeDigits(input: string): string {
  return input.replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d] ?? d);
}

// 12 to 16 digits with optional spaces or dashes (e.g. 4111 2222 3333 1234 or 4111222233331234)
const CARD_RE = /(?<!\d)(?:[0-9०-९][ -]?){11,15}[0-9०-९](?!\d)/g;

// OTP followed by 4-8 digits (en / hi / mr phrasings like "OTP is 483921", "ओटीपी 483921 है", "माझा ओटीपी ४८३९२१ आहे")
const OTP_AFTER_KEYWORD_RE =
  /(\b(?:otp|one[\s-]?time[\s-]?password|verification\s*code)\b|ओटीपी|वन\s*टाइम\s*पासवर्ड)(\s*(?:is|hai|ahe|aahe|है|आहे|:|-|number|नंबर|कोड)?\s*)([0-9०-९]{4,8})(?![0-9०-९])/gi;

// 4-8 digits followed by OTP keyword (e.g. "483921 is my OTP", "483921 मेरा ओटीपी है")
const OTP_BEFORE_KEYWORD_RE =
  /(?<![0-9०-९])([0-9०-९]{4,8})(\s*(?:is\s+my|mera|maza|माझा|मेरा)?\s*(?:\botp\b|ओटीपी))/gi;

// Password phrasings: "password is X", "password: X", "पासवर्ड X है", "पासवर्ड आहे X", "मेरा पासवर्ड X है"
const PASSWORD_AFTER_RE =
  /(\b(?:password|passcode|pin)\b|पासवर्ड|पिन)(\s*(?:is|hai|ahe|aahe|है|आहे|:|=)?\s*)([^\s,।.!?]{2,})/gi;

/**
 * Mask sensitive PII (12-16 digit card numbers, 4-8 digit OTPs, and passwords)
 * across English, Hindi, and Marathi phrasings before storage or display.
 */
export function maskPii(text: string): PiiMaskResult {
  if (!text) {
    return { maskedText: text, maskedCount: 0, types: [] };
  }

  let maskedText = text;
  let maskedCount = 0;
  const types = new Set<string>();

  // 1. Mask 12-16 digit card numbers
  maskedText = maskedText.replace(CARD_RE, (match) => {
    const digitsOnly = normalizeDigits(match).replace(/\D/g, '');
    if (digitsOnly.length < 12 || digitsOnly.length > 16) {
      return match;
    }
    maskedCount += 1;
    types.add('card_number');
    const last4 = digitsOnly.slice(-4);
    return `•••• •••• •••• ${last4}`;
  });

  // 2. Mask OTPs (keyword before digits)
  maskedText = maskedText.replace(
    OTP_AFTER_KEYWORD_RE,
    (_match, keyword: string, connector: string) => {
      maskedCount += 1;
      types.add('otp');
      return `${keyword}${connector}••••••`;
    },
  );

  // 2b. Mask OTPs (digits before keyword)
  maskedText = maskedText.replace(
    OTP_BEFORE_KEYWORD_RE,
    (_match, _digits: string, suffix: string) => {
      maskedCount += 1;
      types.add('otp');
      return `••••••${suffix}`;
    },
  );

  // 3. Mask passwords (avoid re-masking already masked ••••••)
  maskedText = maskedText.replace(
    PASSWORD_AFTER_RE,
    (fullMatch, keyword: string, connector: string, secret: string) => {
      if (/^•+$/.test(secret)) {
        return fullMatch;
      }
      // Avoid swallowing Hindi/Marathi copula if user wrote "पासवर्ड है secret123" vs "पासवर्ड secret123 है"
      if (['है', 'आहे', 'hai', 'ahe'].includes(secret.toLowerCase())) {
        return fullMatch;
      }
      maskedCount += 1;
      types.add('password');
      return `${keyword}${connector}••••••`;
    },
  );

  return {
    maskedText,
    maskedCount,
    types: Array.from(types),
  };
}
