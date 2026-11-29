import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type Database from 'better-sqlite3';
import { initDatabase } from '../db/migrate.js';
import { createDemoRouter } from './demo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEMO_PHOTOS_DIR = path.resolve(__dirname, '..', '..', '..', 'demo-assets', 'photos');

describe('demo & dev/photos routes', () => {
  let db: Database.Database;
  let baseUrl: string;
  let server: ReturnType<express.Express['listen']>;

  beforeEach(async () => {
    db = initDatabase(':memory:');
    const app = express();
    app.use(express.json({ limit: '5mb' }));
    app.use('/api', createDemoRouter(db));

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
    db.close();
  });

  it('lists all 9 demo photos with thumbnailUrl via GET /api/demo-photos', async () => {
    const res = await fetch(`${baseUrl}/api/demo-photos`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      photos: Array<{ id: string; thumbnailUrl: string; filename: string }>;
    };
    expect(body.photos).toHaveLength(9);
    const internetRed = body.photos.find((p) => p.id === 'router_internet_red');
    expect(internetRed?.thumbnailUrl).toBe('/demo-assets/photos/router_internet_red.svg');
  });

  it('updates phash via POST /api/dev/photos and returns 404 for unknown demoId', async () => {
    const svgBuffer = fs.readFileSync(path.join(DEMO_PHOTOS_DIR, 'router_internet_red.svg'));
    const res = await fetch(`${baseUrl}/api/dev/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        demoId: 'router_internet_red',
        imageBase64: `data:image/svg+xml;base64,${svgBuffer.toString('base64')}`,
      }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; demoId: string; phash: string };
    expect(body.ok).toBe(true);
    expect(body.demoId).toBe('router_internet_red');
    expect(body.phash).toMatch(/^[01]{64}$/);

    const row = db
      .prepare('SELECT phash FROM demo_photos WHERE id = ?')
      .get('router_internet_red') as { phash: string };
    expect(row.phash).toBe(body.phash);

    const missing = await fetch(`${baseUrl}/api/dev/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        demoId: 'does_not_exist',
        imageBase64: svgBuffer.toString('base64'),
      }),
    });
    expect(missing.status).toBe(404);
  });
});
