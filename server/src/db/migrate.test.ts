import { describe, expect, it } from 'vitest';
import { initDatabase } from './migrate.js';
import { TraceBus } from '../agent/trace.js';

describe('SQLite schema and seed', () => {
  it('seeds all three companies, demo photos, and NetBridge conflict idempotently', () => {
    const db = initDatabase(':memory:');

    const companies = db.prepare('SELECT slug, status FROM companies ORDER BY slug').all() as Array<{
      slug: string;
      status: string;
    }>;
    expect(companies).toEqual([
      { slug: 'netbridge', status: 'draft' },
      { slug: 'tasknest', status: 'live' },
      { slug: 'washwell', status: 'live' },
    ]);

    const demoCount = db.prepare('SELECT COUNT(*) AS count FROM demo_photos').get() as {
      count: number;
    };
    expect(demoCount.count).toBe(9);

    const openConflicts = db
      .prepare("SELECT id FROM conflicts WHERE company_id = 'comp_netbridge' AND status = 'open'")
      .all() as Array<{ id: string }>;
    expect(openConflicts).toHaveLength(1);
    expect(openConflicts[0].id).toBe('conf_nb_reset_pin');

    const nbCards = db
      .prepare("SELECT COUNT(*) AS count FROM kb_cards WHERE company_id = 'comp_netbridge'")
      .get() as { count: number };
    expect(nbCards.count).toBe(26);

    db.close();
  });

  it('persists and replays trace events for an active session', () => {
    const db = initDatabase(':memory:');
    db.prepare(
      `INSERT INTO sessions (id, company_id, channel, started_at) VALUES ('s_test', 'comp_netbridge', 'call', '2026-01-15T10:00:00Z')`,
    ).run();

    const bus = new TraceBus(db);
    const received: string[] = [];
    const unsubscribe = bus.subscribe('s_test', (evt) => received.push(evt.name));

    bus.emit({
      sessionId: 's_test',
      type: 'heard',
      name: 'stt_final',
      input: 'WiFi nahi chal raha',
      output: 'Understood Hinglish',
      confidence: 0.92,
      narration: { en: 'Understood Hinglish' },
    });

    unsubscribe();
    expect(received).toEqual(['stt_final']);

    const persisted = bus.listForSession('s_test');
    expect(persisted).toHaveLength(1);
    expect(persisted[0].name).toBe('stt_final');

    db.close();
  });
});
