import type { ChannelAdapter, ChannelName, InboundMessage, OutboundMessage } from './adapter.js';

/**
 * Subset of Meta WhatsApp Business Cloud API webhook payload (`POST /webhook`).
 *
 * Field mapping to {@link InboundMessage}:
 * - `entry[0].changes[0].value.messages[0].from` -> `InboundMessage.from`
 * - `entry[0].changes[0].value.messages[0].id` -> `InboundMessage.externalMessageId`
 * - `entry[0].changes[0].value.messages[0].text.body` -> `InboundMessage.text`
 * - `entry[0].changes[0].value.messages[0].interactive.button_reply.title`
 *   (or `list_reply.title`) -> `InboundMessage.text`
 * - `entry[0].changes[0].value.messages[0].audio.id` -> `InboundMessage.audioRef`
 *   (resolved via Graph API `GET /v19.0/{media-id}` in live mode)
 * - `entry[0].changes[0].value.messages[0].image.id` / `video.id` -> `InboundMessage.attachments`
 *   plus `image.caption` / `video.caption` -> `InboundMessage.text`
 */
export interface WhatsAppCloudWebhookPayload {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: {
        messaging_product?: string;
        metadata?: {
          display_phone_number?: string;
          phone_number_id?: string;
        };
        messages?: Array<{
          from?: string;
          id?: string;
          timestamp?: string;
          type?: 'text' | 'audio' | 'image' | 'video' | 'interactive' | string;
          text?: { body?: string };
          audio?: { id?: string; mime_type?: string; voice?: boolean };
          image?: { id?: string; mime_type?: string; caption?: string };
          video?: { id?: string; mime_type?: string; caption?: string };
          interactive?: {
            type?: string;
            button_reply?: { id?: string; title?: string };
            list_reply?: { id?: string; title?: string };
          };
        }>;
      };
    }>;
  }>;
}

/**
 * Subset of Twilio WhatsApp webhook form payload (`application/x-www-form-urlencoded`).
 *
 * Field mapping to {@link InboundMessage}:
 * - `From` (e.g. `whatsapp:+9198XXXXXXXX`) -> `InboundMessage.from`
 * - `MessageSid` -> `InboundMessage.externalMessageId`
 * - `Body` -> `InboundMessage.text`
 * - `MediaUrl0` (when `MediaContentType0` starts with `audio/`) -> `InboundMessage.audioRef`
 * - `MediaUrl0` (when `MediaContentType0` starts with `image/` or `video/`) -> `InboundMessage.attachments`
 */
export interface TwilioWhatsAppWebhookPayload {
  MessageSid?: string;
  From?: string;
  To?: string;
  Body?: string;
  NumMedia?: string;
  MediaUrl0?: string;
  MediaContentType0?: string;
}

/**
 * Map a Meta WhatsApp Business Cloud API webhook payload (`entry[0].changes[0].value.messages[0]`)
 * into a channel-agnostic {@link InboundMessage}.
 */
export function mapWhatsAppCloudWebhookToInbound(
  payload: WhatsAppCloudWebhookPayload,
  sessionId: string,
): InboundMessage | null {
  const message = payload.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  if (!message) {
    return null;
  }

  const attachments: string[] = [];
  if (message.image?.id) {
    attachments.push(message.image.id);
  }
  if (message.video?.id) {
    attachments.push(message.video.id);
  }

  const text =
    message.text?.body ??
    message.image?.caption ??
    message.video?.caption ??
    message.interactive?.button_reply?.title ??
    message.interactive?.list_reply?.title;

  return {
    sessionId,
    channel: 'whatsapp-live',
    text: text?.trim() || undefined,
    audioRef: message.audio?.id,
    attachments,
    externalMessageId: message.id,
    from: message.from,
  };
}

/**
 * Map a Twilio WhatsApp webhook payload into a channel-agnostic {@link InboundMessage}.
 */
export function mapTwilioWebhookToInbound(
  payload: TwilioWhatsAppWebhookPayload,
  sessionId: string,
): InboundMessage | null {
  if (!payload.From && !payload.Body && !payload.MediaUrl0) {
    return null;
  }

  const mediaType = payload.MediaContentType0 ?? '';
  const isAudio = mediaType.startsWith('audio/');
  const attachments = payload.MediaUrl0 && !isAudio ? [payload.MediaUrl0] : [];

  return {
    sessionId,
    channel: 'twilio',
    text: payload.Body?.trim() || undefined,
    audioRef: isAudio ? payload.MediaUrl0 : undefined,
    attachments,
    externalMessageId: payload.MessageSid,
    from: payload.From,
  };
}

/**
 * Unwired stub adapter for Meta WhatsApp Business Cloud API.
 *
 * Demonstrates the exact {@link ChannelAdapter} contract without requiring
 * `WHATSAPP_TOKEN` or `WHATSAPP_PHONE_NUMBER_ID` in keyless/simulator mode.
 *
 * When wired in production:
 * - `receive()` is invoked from `POST /api/webhooks/whatsapp` after verifying
 *   `X-Hub-Signature-256` and normalizing `entry[0].changes[0].value.messages[0]`.
 * - `send()` posts `{ messaging_product: 'whatsapp', to, type: 'text' | 'audio', ... }`
 *   to `https://graph.facebook.com/v19.0/{phoneNumberId}/messages`.
 */
export class WhatsAppBusinessStub implements ChannelAdapter {
  readonly name: ChannelName = 'whatsapp-live';

  /**
   * Accept an inbound message normalized from a WhatsApp Business API webhook.
   * No-op stub: live webhook routing is intentionally unwired in simulator mode.
   */
  async receive(_msg: InboundMessage): Promise<void> {
    // Intentionally unwired stub; see WhatsAppSimulatorAdapter for active local flow.
  }

  /**
   * Deliver an outbound voice-note + text reply via WhatsApp Business Cloud API.
   * No-op stub: no external HTTP calls or API keys are used.
   */
  async send(_sessionId: string, _out: OutboundMessage): Promise<void> {
    // Intentionally unwired stub; would call Graph API /messages when configured.
  }
}
