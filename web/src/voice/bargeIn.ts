import { cancelSpeech } from './tts';

export interface BargeInOptions {
  isAgentSpeaking: () => boolean;
  onBargeInTriggered: (interimText?: string) => void;
}

/**
 * Coordinates barge-in: if the user speaks (>= 2 interim words or speech start)
 * while TTS is playing, speechSynthesis is cancelled immediately.
 */
export class BargeInGuard {
  private triggeredForCurrentUtterance = false;

  constructor(private readonly opts: BargeInOptions) {}

  reset(): void {
    this.triggeredForCurrentUtterance = false;
  }

  handleInterim(text: string): boolean {
    if (!this.opts.isAgentSpeaking() || this.triggeredForCurrentUtterance) {
      return false;
    }
    const words = text.trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      this.trigger(text);
      return true;
    }
    return false;
  }

  handleSpeechStart(): boolean {
    if (!this.opts.isAgentSpeaking() || this.triggeredForCurrentUtterance) {
      return false;
    }
    this.trigger();
    return true;
  }

  private trigger(interimText?: string): void {
    this.triggeredForCurrentUtterance = true;
    cancelSpeech();
    this.opts.onBargeInTriggered(interimText);
  }
}
