import { describe, expect, it } from 'vitest';
import { detectLanguage, getSttLocale } from './lang.js';

describe('detectLanguage', () => {
  const cases: Array<{
    text: string;
    expectedLang: 'en' | 'hi' | 'mr' | 'hinglish';
    expectedScript: 'latin' | 'devanagari';
    codeMixed?: boolean;
  }> = [
    // English (5)
    {
      text: 'My internet is not working and the red light is on.',
      expectedLang: 'en',
      expectedScript: 'latin',
      codeMixed: false,
    },
    {
      text: 'Can I open the router with a screwdriver?',
      expectedLang: 'en',
      expectedScript: 'latin',
      codeMixed: false,
    },
    {
      text: 'Yes, that is correct.',
      expectedLang: 'en',
      expectedScript: 'latin',
      codeMixed: false,
    },
    {
      text: 'I want to talk to a human agent please.',
      expectedLang: 'en',
      expectedScript: 'latin',
      codeMixed: false,
    },
    {
      text: 'Please speak slower, I did not catch that.',
      expectedLang: 'en',
      expectedScript: 'latin',
      codeMixed: false,
    },

    // Hindi Devanagari (5)
    {
      text: 'मेरा इंटरनेट नहीं चल रहा है।',
      expectedLang: 'hi',
      expectedScript: 'devanagari',
      codeMixed: false,
    },
    {
      text: 'लाइट लाल जल रही है और कुछ काम नहीं कर रहा।',
      expectedLang: 'hi',
      expectedScript: 'devanagari',
      codeMixed: false,
    },
    {
      text: 'हाँ, यह हो गया है।',
      expectedLang: 'hi',
      expectedScript: 'devanagari',
      codeMixed: false,
    },
    {
      text: 'मुझे इंसान से बात करनी है।',
      expectedLang: 'hi',
      expectedScript: 'devanagari',
      codeMixed: false,
    },
    {
      text: 'कृपया धीरे बोलिए, मुझे समझ नहीं आया।',
      expectedLang: 'hi',
      expectedScript: 'devanagari',
      codeMixed: false,
    },

    // Marathi Devanagari & Romanised (6)
    {
      text: 'माझं इंटरनेट बंद आहे, लाल दिवा लागला आहे.',
      expectedLang: 'mr',
      expectedScript: 'devanagari',
    },
    { text: 'मला माणसाशी बोलायचं आहे.', expectedLang: 'mr', expectedScript: 'devanagari' },
    {
      text: 'हो, ते झालं आहे आणि दिवा हिरवा दिसतोय.',
      expectedLang: 'mr',
      expectedScript: 'devanagari',
    },
    {
      text: 'माझा राउटर चालत नाही आणि लाल दिवा लागला.',
      expectedLang: 'mr',
      expectedScript: 'devanagari',
    },
    {
      text: 'maza internet band ahe, lal diva lagla ahe',
      expectedLang: 'mr',
      expectedScript: 'latin',
    },
    {
      text: 'mala manasashi bolaycha ahe, madat kara',
      expectedLang: 'mr',
      expectedScript: 'latin',
    },

    // Hinglish Romanised & Devanagari code-mixed (6)
    {
      text: 'WiFi nahi chal raha, laal light jal rahi hai.',
      expectedLang: 'hinglish',
      expectedScript: 'latin',
      codeMixed: true,
    },
    {
      text: 'ab chal raha hai, internet working hai',
      expectedLang: 'hinglish',
      expectedScript: 'latin',
      codeMixed: true,
    },
    {
      text: 'mera bill galat aaya hai, refund chahiye',
      expectedLang: 'hinglish',
      expectedScript: 'latin',
      codeMixed: true,
    },
    {
      text: 'mujhe human agent se baat karni hai',
      expectedLang: 'hinglish',
      expectedScript: 'latin',
      codeMixed: true,
    },
    {
      text: 'मेरा WiFi नहीं चल रहा है, red light जल रही है',
      expectedLang: 'hinglish',
      expectedScript: 'devanagari',
      codeMixed: true,
    },
    {
      text: 'router reset kar diya, ab green light aa rahi hai',
      expectedLang: 'hinglish',
      expectedScript: 'latin',
      codeMixed: true,
    },
  ];

  it('correctly classifies >= 20 utterances across en, hi, mr, and hinglish', () => {
    expect(cases.length).toBeGreaterThanOrEqual(20);
    for (const c of cases) {
      const res = detectLanguage(c.text);
      expect(res.lang, `failed lang for "${c.text}"`).toBe(c.expectedLang);
      expect(res.script, `failed script for "${c.text}"`).toBe(c.expectedScript);
      if (c.codeMixed !== undefined) {
        expect(res.codeMixed, `failed codeMixed for "${c.text}"`).toBe(c.codeMixed);
      }
      expect(res.confidence).toBeGreaterThanOrEqual(0.6);
    }
  });

  it('returns low confidence for ambiguous or noise inputs', () => {
    expect(detectLanguage('[noise]').confidence).toBeLessThan(0.6);
    expect(detectLanguage('...').confidence).toBeLessThan(0.6);
  });

  it('maps detected language to STT locale', () => {
    expect(getSttLocale('mr')).toBe('mr-IN');
    expect(getSttLocale('en')).toBe('en-IN');
    expect(getSttLocale('hi')).toBe('hi-IN');
    expect(getSttLocale('hinglish')).toBe('hi-IN');
  });
});
