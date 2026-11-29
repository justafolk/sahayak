import { Router } from 'express';
import type Database from 'better-sqlite3';
import { computeDHash } from '../agent/vision.js';

interface DemoPhotoRow {
  id: string;
  filename: string;
  phash: string;
  kind: string;
  result_json: string;
}

/**
 * Demo photo & /dev/photos routes.
 * Mount at `/api` so it serves `GET /api/demo-photos` and `POST /api/dev/photos`.
 */
export function createDemoRouter(db: Database.Database): Router {
  const router = Router();

  router.get('/demo-photos', (_req, res) => {
    const rows = db
      .prepare('SELECT id, filename, phash, kind, result_json FROM demo_photos ORDER BY id')
      .all() as DemoPhotoRow[];

    const photos = rows.map((row) => ({
      id: row.id,
      filename: row.filename,
      kind: row.kind,
      phash: row.phash,
      thumbnailUrl: `/demo-assets/photos/${row.filename}`,
      result: JSON.parse(row.result_json) as unknown,
    }));

    res.json({ photos });
  });

  router.post('/dev/photos', async (req, res) => {
    const body = req.body as { demoId?: unknown; imageBase64?: unknown } | undefined;
    const demoId = typeof body?.demoId === 'string' ? body.demoId.trim() : '';
    const imageBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';

    if (!demoId || !imageBase64) {
      res.status(400).json({ error: 'demoId and imageBase64 are required' });
      return;
    }

    const existing = db.prepare('SELECT id FROM demo_photos WHERE id = ?').get(demoId) as
      | { id: string }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: `Demo photo "${demoId}" not found` });
      return;
    }

    try {
      const commaIdx = imageBase64.indexOf(',');
      const clean =
        imageBase64.startsWith('data:') && commaIdx !== -1
          ? imageBase64.slice(commaIdx + 1)
          : imageBase64;
      const buffer = Buffer.from(clean, 'base64');
      const phash = await computeDHash(buffer);

      db.prepare('UPDATE demo_photos SET phash = ? WHERE id = ?').run(phash, demoId);
      res.json({ ok: true, demoId, phash });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to process image',
      });
    }
  });

  return router;
}
