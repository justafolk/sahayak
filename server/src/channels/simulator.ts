import type { AgentEngine } from '../agent/engine.js';
import type {
  ChannelAdapter,
  ChannelName,
  InboundMessage,
  OutboundMessage,
  OutboundReplyPart,
} from './adapter.js';

function estimateVoiceNoteSeconds(text: string, slowMode: boolean): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const baseSec = Math.max(2, Math.round(words * 0.45));
  return slowMode ? Math.round(baseSec * 1.25) : baseSec;
}

/**
 * In-process WhatsApp Simulator adapter that routes inbound customer messages
 * through the shared AgentEngine and records outbound voice-note + text replies.
 */
export class WhatsAppSimulatorAdapter implements ChannelAdapter {
  readonly name: ChannelName = 'whatsapp-sim';
  private readonly outbox = new Map<string, OutboundMessage[]>();

  constructor(private readonly engine: AgentEngine) {}

  /**
   * Process an inbound WhatsApp simulator message through AgentEngine and
   * dispatch the resulting replies via {@link send}.
   */
  async receive(msg: InboundMessage): Promise<void> {
    const result = this.engine.processTurn({
      sessionId: msg.sessionId,
      text: msg.text,
      audioRef: msg.audioRef,
      attachments: msg.attachments,
      langHint: msg.langHint,
      demoPhotoId: msg.demoPhotoId,
      confidence: msg.confidence,
    });

    const rate = result.ui.slowMode ? 0.75 : 1.0;
    const replies: OutboundReplyPart[] = result.replies.map((r) => ({
      display: r.display,
      tts: r.tts,
      translation_en: r.translation_en,
      lang: r.lang,
      kbCardIds: r.kbCardIds,
      voiceNote: {
        text: r.tts,
        lang: r.lang,
        rate,
        durationSec: estimateVoiceNoteSeconds(r.tts, result.ui.slowMode),
      },
    }));

    const outbound: OutboundMessage = {
      sessionId: msg.sessionId,
      channel: msg.channel,
      replies,
      ui: result.ui,
      at: new Date().toISOString(),
    };

    await this.send(msg.sessionId, outbound);
  }

  /**
   * Convenience helper for callers/tests that want the outbound message
   * immediately after {@link receive} completes.
   */
  async receiveAndReply(msg: InboundMessage): Promise<OutboundMessage> {
    await this.receive(msg);
    const last = this.getLastOutbound(msg.sessionId);
    if (!last) {
      throw new Error(`No outbound message recorded for session ${msg.sessionId}`);
    }
    return last;
  }

  /**
   * Store an outbound WhatsApp message (voice-note metadata + text) in the simulator outbox.
   */
  async send(sessionId: string, out: OutboundMessage): Promise<void> {
    const existing = this.outbox.get(sessionId) ?? [];
    existing.push(out);
    this.outbox.set(sessionId, existing);
  }

  /**
   * Return all outbound messages sent for a given session.
   */
  getOutbox(sessionId: string): OutboundMessage[] {
    return [...(this.outbox.get(sessionId) ?? [])];
  }

  /**
   * Return the most recent outbound message sent for a given session.
   */
  getLastOutbound(sessionId: string): OutboundMessage | undefined {
    const list = this.outbox.get(sessionId);
    return list && list.length > 0 ? list[list.length - 1] : undefined;
  }

  /**
   * Clear recorded outbound messages for a session.
   */
  clearOutbox(sessionId: string): void {
    this.outbox.delete(sessionId);
  }
}
