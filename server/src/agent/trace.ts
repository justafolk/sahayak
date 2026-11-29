import { EventEmitter } from 'node:events';
import crypto from 'node:crypto';
import type Database from 'better-sqlite3';

export type TraceEventType =
  | 'heard'
  | 'thought'
  | 'tool'
  | 'said'
  | 'rule'
  | 'error'
  | 'handoff';

export interface TraceEvent {
  id: string;
  sessionId: string;
  tMs: number;
  type: TraceEventType;
  name: string;
  input?: string;
  output?: string;
  kbCardId?: string;
  kbRef?: string;
  confidence?: number;
  narration: { en: string; hi?: string; mr?: string };
  at: string;
}

export type TraceListener = (event: TraceEvent) => void;

/**
 * In-memory SSE trace bus backed by SQLite persistence for active sessions.
 */
export class TraceBus {
  private readonly emitter = new EventEmitter();
  private readonly db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
    this.emitter.setMaxListeners(100);
  }

  /**
   * Emit a trace event to subscribers and persist it when the session exists.
   */
  emit(
    input: Omit<TraceEvent, 'id' | 'at' | 'tMs'> & { tMs?: number },
  ): TraceEvent {
    const event: TraceEvent = {
      ...input,
      id: `evt_${crypto.randomUUID().slice(0, 8)}`,
      tMs: input.tMs ?? Date.now(),
      at: new Date().toISOString(),
    };

    const sessionExists = this.db
      .prepare('SELECT 1 FROM sessions WHERE id = ?')
      .get(event.sessionId);

    if (sessionExists) {
      this.db
        .prepare(
          `INSERT INTO trace_events (id, session_id, t_ms, type, name, input, output, kb_card_id, confidence, at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          event.id,
          event.sessionId,
          event.tMs,
          event.type,
          event.name,
          event.input ?? null,
          event.output ?? null,
          event.kbCardId ?? null,
          event.confidence ?? null,
          event.at,
        );
    }

    this.emitter.emit(`session:${event.sessionId}`, event);
    return event;
  }

  /**
   * List persisted trace events for a session ordered chronologically.
   */
  listForSession(sessionId: string): TraceEvent[] {
    const rows = this.db
      .prepare(
        `SELECT id, session_id, t_ms, type, name, input, output, kb_card_id, confidence, at
         FROM trace_events WHERE session_id = ? ORDER BY t_ms ASC, rowid ASC`,
      )
      .all(sessionId) as Array<{
      id: string;
      session_id: string;
      t_ms: number;
      type: TraceEventType;
      name: string;
      input: string | null;
      output: string | null;
      kb_card_id: string | null;
      confidence: number | null;
      at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      sessionId: row.session_id,
      tMs: row.t_ms,
      type: row.type,
      name: row.name,
      input: row.input ?? undefined,
      output: row.output ?? undefined,
      kbCardId: row.kb_card_id ?? undefined,
      confidence: row.confidence ?? undefined,
      narration: { en: row.output ?? row.name },
      at: row.at,
    }));
  }

  /**
   * Subscribe to live trace events for a given sessionId.
   */
  subscribe(sessionId: string, listener: TraceListener): () => void {
    const channel = `session:${sessionId}`;
    this.emitter.on(channel, listener);
    return () => {
      this.emitter.off(channel, listener);
    };
  }
}
