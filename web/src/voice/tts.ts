export type TtsLang = 'en' | 'hi' | 'mr' | 'hinglish';

export interface TtsSpeakOptions {
  text: string;
  lang: TtsLang;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onNotice?: (notice: string | null) => void;
}

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function pickVoice(
  voices: SpeechSynthesisVoice[],
  lang: TtsLang,
): { voice: SpeechSynthesisVoice | null; locale: string; notice: string | null } {
  if (lang === 'mr') {
    const mrVoice = voices.find((v) => v.lang.toLowerCase().startsWith('mr'));
    if (mrVoice) {
      return { voice: mrVoice, locale: 'mr-IN', notice: null };
    }
    const hiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
    if (hiVoice) {
      return {
        voice: hiVoice,
        locale: 'hi-IN',
        notice: 'Marathi voice not installed on this device; reading Devanagari with Hindi voice.',
      };
    }
    return {
      voice: null,
      locale: 'mr-IN',
      notice: 'Marathi voice not installed on this device; showing captions.',
    };
  }

  if (lang === 'hi' || lang === 'hinglish') {
    const hiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
    if (hiVoice) {
      return { voice: hiVoice, locale: 'hi-IN', notice: null };
    }
    const enInVoice = voices.find((v) => v.lang.toLowerCase() === 'en-in');
    return {
      voice: enInVoice ?? null,
      locale: 'hi-IN',
      notice: hiVoice ? null : 'Hindi voice unavailable on this device; showing captions.',
    };
  }

  const enIn = voices.find((v) => v.lang.toLowerCase() === 'en-in');
  const enAny = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  return {
    voice: enIn ?? enAny ?? null,
    locale: 'en-IN',
    notice: null,
  };
}

export function cancelSpeech(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakText(opts: TtsSpeakOptions): void {
  if (!isTtsSupported() || !opts.text.trim()) {
    opts.onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices();
    const picked = pickVoice(voices, opts.lang);
    opts.onNotice?.(picked.notice);

    if (!picked.voice && voices.length === 0) {
      // No voices installed in headless/browser environment — never block flow
      opts.onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(opts.text);
    utterance.lang = picked.locale;
    if (picked.voice) {
      utterance.voice = picked.voice;
    }
    utterance.rate = opts.rate ?? 1.0;

    utterance.onstart = () => {
      opts.onStart?.();
    };
    utterance.onend = () => {
      opts.onEnd?.();
    };
    utterance.onerror = () => {
      opts.onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
  } catch {
    opts.onEnd?.();
  }
}
