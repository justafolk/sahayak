import { Router } from 'express';
import type Database from 'better-sqlite3';
import { AgentEngine } from '../agent/engine.js';
import type { SupportedLang } from '../agent/lang.js';
import type { TraceBus } from '../agent/trace.js';

/**
 * Create session, turn, and KB card lookup routes for the agent engine.
 */
export function createTurnRouter(db: Database.Database, traceBus: TraceBus): Router {
  const router = Router();
  const engine = new AgentEngine(db, traceBus);

  router.post('/session', (req, res) => {
    try {
      const body = (req.body ?? {}) as { companySlug?: string; channel?: string };
      const result = engine.createSession(body.companySlug ?? 'netbridge', body.channel ?? 'call');
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to create session',
      });
    }
  });

  router.post('/turn', (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        sessionId?: string;
        text?: string;
        audioRef?: string;
        attachments?: string[];
        langHint?: SupportedLang;
        demoPhotoId?: string;
        confidence?: number;
      };

      if (!body.sessionId) {
        res.status(400).json({ error: 'sessionId is required' });
        return;
      }

      const result = engine.processTurn({
        sessionId: body.sessionId,
        text: body.text,
        audioRef: body.audioRef,
        attachments: body.attachments,
        langHint: body.langHint,
        demoPhotoId: body.demoPhotoId,
        confidence: body.confidence,
      });

      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Turn processing failed';
      const status = message.includes('Session not found') ? 404 : 400;
      res.status(status).json({ error: message });
    }
  });

  router.get('/kb/cards/:id', (req, res) => {
    const card = db
      .prepare(
        `SELECT k.id, k.company_id AS companyId, k.product_id AS productId, k.type,
                k.title, k.fields_json AS fieldsJson, k.source_page AS sourcePage,
                k.snippet, k.status, k.approver, k.version,
                d.title AS sourceDocTitle
         FROM kb_cards k
         LEFT JOIN documents d ON d.id = k.source_doc_id
         WHERE k.id = ?`,
      )
      .get(req.params.id) as
      | {
          id: string;
          companyId: string;
          productId: string | null;
          type: string;
          title: string;
          fieldsJson: string;
          sourcePage: number | null;
          snippet: string;
          status: string;
          approver: string | null;
          version: number;
          sourceDocTitle: string | null;
        }
      | undefined;

    if (!card) {
      res.status(404).json({ error: 'KB card not found' });
      return;
    }

    res.json({
      card: {
        ...card,
        fields: JSON.parse(card.fieldsJson),
      },
    });
  });

  return router;
}
