import type { TurnOutput } from '../agent/brains/scripted.js';
import type { SupportedLang } from '../agent/lang.js';

/**
 * Supported communication channels routed through the shared AgentEngine.
 */
export type ChannelName = 'call' | 'whatsapp-sim' | 'whatsapp-live' | 'twilio';

/**
 * Normalized inbound message passed from any channel adapter to the AgentEngine.
 * The engine never needs to know which transport produced the message.
 */
export interface InboundMessage {
  sessionId: string;
  channel: ChannelName;
  text?: string;
  audioRef?: string;
  attachments: string[];
  langHint?: SupportedLang;
  demoPhotoId?: string;
  confidence?: number;
  externalMessageId?: string;
  from?: string;
}

/**
 * Voice-note metadata attached to channel replies that render audio + text.
 */
export interface VoiceNotePayload {
  text: string;
  lang: SupportedLang;
  rate: number;
  durationSec: number;
}

/**
 * Single reply item emitted by the AgentEngine for outbound delivery.
 */
export interface OutboundReplyPart {
  display: string;
  tts: string;
  translation_en: string;
  lang: SupportedLang;
  kbCardIds: string[];
  voiceNote?: VoiceNotePayload;
}

/**
 * Normalized outbound payload delivered by a ChannelAdapter.
 */
export interface OutboundMessage {
  sessionId: string;
  channel: ChannelName;
  replies: OutboundReplyPart[];
  ui: TurnOutput['ui'];
  at: string;
}

/**
 * Channel transport abstraction shared by Voice Call, WhatsApp Simulator,
 * WhatsApp Business API, and Twilio adapters.
 */
export interface ChannelAdapter {
  readonly name: ChannelName;
  receive(msg: InboundMessage): Promise<void>;
  send(sessionId: string, out: OutboundMessage): Promise<void>;
}
