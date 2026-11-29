export type SttLocale = 'hi-IN' | 'mr-IN' | 'en-IN';

export type SttErrorCode = 'not-allowed' | 'no-speech' | 'network' | 'unsupported' | 'unknown';

export interface SttCallbacks {
  onInterim: (text: string, confidence: number) => void;
  onFinal: (text: string, confidence: number) => void;
  onError: (code: SttErrorCode, message: string) => void;
  onSpeechStart?: () => void;
  onStateChange?: (listening: boolean) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike | undefined;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSttSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export class SttController {
  private recognition: SpeechRecognitionLike | null = null;
  private active = false;
  private currentLocale: SttLocale = 'hi-IN';

  constructor(private readonly callbacks: SttCallbacks) {}

  start(locale: SttLocale = this.currentLocale): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.callbacks.onError(
        'unsupported',
        'Web Speech recognition is not supported in this browser. Use type mode or demo chips.',
      );
      return;
    }

    this.currentLocale = locale;
    this.stop();

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = locale;

    rec.onspeechstart = () => {
      this.callbacks.onSpeechStart?.();
    };

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const alt = result?.[0];
        if (!result || !alt) continue;
        const conf =
          typeof alt.confidence === 'number' && alt.confidence > 0 ? alt.confidence : 0.85;
        if (result.isFinal) {
          const text = alt.transcript.trim();
          if (text) {
            this.callbacks.onFinal(text, conf);
          }
        } else {
          interim += alt.transcript;
        }
      }
      if (interim.trim()) {
        this.callbacks.onInterim(interim.trim(), 0.75);
      }
    };

    rec.onerror = (event) => {
      const code = event.error ?? 'unknown';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        this.active = false;
        this.callbacks.onStateChange?.(false);
        this.callbacks.onError(
          'not-allowed',
          'Microphone permission was denied. You can type or use demo chips below.',
        );
      } else if (code === 'no-speech') {
        this.callbacks.onError('no-speech', 'No speech detected.');
      } else if (code === 'network') {
        this.callbacks.onError('network', 'Speech recognition network error.');
      } else if (code !== 'aborted') {
        this.callbacks.onError('unknown', `Speech recognition error: ${code}`);
      }
    };

    rec.onend = () => {
      if (this.active) {
        try {
          rec.start();
        } catch {
          this.active = false;
          this.callbacks.onStateChange?.(false);
        }
      } else {
        this.callbacks.onStateChange?.(false);
      }
    };

    this.recognition = rec;
    this.active = true;
    try {
      rec.start();
      this.callbacks.onStateChange?.(true);
    } catch {
      this.active = false;
      this.callbacks.onStateChange?.(false);
    }
  }

  setLocale(locale: SttLocale): void {
    if (locale === this.currentLocale) return;
    this.currentLocale = locale;
    if (this.active) {
      this.start(locale);
    }
  }

  stop(): void {
    this.active = false;
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.stop();
      } catch {
        // ignore stop errors
      }
      this.recognition = null;
    }
    this.callbacks.onStateChange?.(false);
  }
}
