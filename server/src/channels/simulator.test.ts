import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { AgentEngine } from '../agent/engine.js';
import { TraceBus } from '../agent/trace.js';
import { initDatabase } from '../db/migrate.js';
import { WhatsAppSimulatorAdapter } from './simulator.js';
import {
  mapTwilioWebhookToInbound,
  mapWhatsAppCloudWebhookToInbound,
  WhatsAppBusinessStub,
} from './whatsapp.js';

describe('WhatsAppSimulatorAdapter & ChannelAdapter', () => {
  let db: Database.Database;
  let traceBus: TraceBus;
  let engine: AgentEngine;
  let adapter: WhatsAppSimulatorAdapter;

  beforeEach(() => {
    db = initDatabase(':memory:');
    traceBus = new TraceBus(db);
    engine = new AgentEngine(db, traceBus);
    adapter = new WhatsAppSimulatorAdapter(engine);
  });

  afterEach(() => {
    db.close();
  });

  it('drives NetBridge Call 1 (Hinglish, solved) through WhatsAppSimulatorAdapter.receive()', async () => {
    const { sessionId } = engine.createSession('netbridge', 'whatsapp-sim');
    expect(adapter.name).toBe('whatsapp-sim');

    // 1. Symptom in Hinglish (e.g. voice note transcript + audioRef)
    await adapter.receive({
      sessionId,
      channel: 'whatsapp-sim',
      text: 'WiFi nahi chal raha, laal light jal rahi hai',
      audioRef: 'blob:voice-note-1',
      attachments: [],
    });
    const r1 = adapter.getLastOutbound(sessionId);
    expect(r1?.ui.state).toBe('IDENTIFY_PRODUCT');
    expect(r1?.ui.lang).toBe('hinglish');
    expect(r1?.replies[0]?.voiceNote?.text).toBeTruthy();
    expect(r1?.replies[0]?.voiceNote?.durationSec).toBeGreaterThanOrEqual(2);

    // 2. Router label photo
    await adapter.receive({
      sessionId,
      channel: 'whatsapp-sim',
      attachments: ['router_label'],
      demoPhotoId: 'router_label',
    });
    const r2 = adapter.getLastOutbound(sessionId);
    expect(r2?.ui.state).toBe('NEED_VISUAL');
    expect(r2?.replies[0]?.kbCardIds).toContain('card_nb_product_hx200');

    // 3. Router LEDs photo (INTERNET red)
    await adapter.receive({
      sessionId,
      channel: 'whatsapp-sim',
      attachments: ['router_internet_red'],
      demoPhotoId: 'router_internet_red',
    });
    const r3 = adapter.getLastOutbound(sessionId);
    expect(r3?.ui.state).toBe('VISION_CONFIRM');
    expect(r3?.replies[0]?.kbCardIds).toContain('card_nb_ind_internet');

    // 4. Confirm facts -> Step 1 of restart_router
    await adapter.receive({
      sessionId,
      channel: 'whatsapp-sim',
      text: 'haan',
      attachments: [],
    });
    const r4 = adapter.getLastOutbound(sessionId);
    expect(r4?.ui.state).toBe('STEP_1');
    expect(r4?.replies[0]?.kbCardIds).toContain('card_nb_flow_restart');

    // 5..7 Steps 2, 3, 4
    for (const expectedState of ['STEP_2', 'STEP_3', 'STEP_4'] as const) {
      await adapter.receive({
        sessionId,
        channel: 'whatsapp-sim',
        text: 'ho gaya',
        attachments: [],
      });
      const stepOut = adapter.getLastOutbound(sessionId);
      expect(stepOut?.ui.state).toBe(expectedState);
      expect(stepOut?.replies[0]?.kbCardIds).toContain('card_nb_flow_restart');
    }

    // 8. Final verification -> SOLVED
    await adapter.receive({
      sessionId,
      channel: 'whatsapp-sim',
      text: 'ab chal raha hai',
      attachments: [],
    });
    const finalOut = adapter.getLastOutbound(sessionId);
    expect(finalOut?.ui.state).toBe('SOLVED');
    expect(finalOut?.replies[0]?.kbCardIds).toContain('card_nb_flow_restart');
    expect(adapter.getOutbox(sessionId)).toHaveLength(8);
  });

  it('maps Meta WhatsApp Cloud and Twilio webhook payloads to InboundMessage and exposes unwired stub', async () => {
    const cloudMsg = mapWhatsAppCloudWebhookToInbound(
      {
        object: 'whatsapp_business_account',
        entry: [
          {
            changes: [
              {
                value: {
                  messages: [
                    {
                      from: '919876543210',
                      id: 'wamid.HBgMOTE5ODc2',
                      type: 'image',
                      image: { id: 'media_123', caption: 'Laal light jal rahi hai' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      },
      'sess_wa_1',
    );

    expect(cloudMsg).toEqual({
      sessionId: 'sess_wa_1',
      channel: 'whatsapp-live',
      text: 'Laal light jal rahi hai',
      audioRef: undefined,
      attachments: ['media_123'],
      externalMessageId: 'wamid.HBgMOTE5ODc2',
      from: '919876543210',
    });

    const twilioMsg = mapTwilioWebhookToInbound(
      {
        MessageSid: 'SM123',
        From: 'whatsapp:+919876543210',
        Body: 'WiFi band hai',
        MediaUrl0: 'https://api.twilio.com/media/1',
        MediaContentType0: 'audio/ogg',
      },
      'sess_tw_1',
    );

    expect(twilioMsg).toEqual({
      sessionId: 'sess_tw_1',
      channel: 'twilio',
      text: 'WiFi band hai',
      audioRef: 'https://api.twilio.com/media/1',
      attachments: [],
      externalMessageId: 'SM123',
      from: 'whatsapp:+919876543210',
    });

    const stub = new WhatsAppBusinessStub();
    expect(stub.name).toBe('whatsapp-live');
    await expect(stub.receive(cloudMsg!)).resolves.toBeUndefined();
  });
});
