import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type Database from 'better-sqlite3';
import { TraceBus } from './agent/trace.js';
import { getRuntimeStatus } from './config/status.js';
import { createCasesRouter } from './routes/cases.js';
import { createCompaniesRouter } from './routes/companies.js';
import { createDemoRouter } from './routes/demo.js';
import { createStudioRouter } from './routes/studio.js';
import { createTraceRouter } from './routes/trace.js';
import { createTurnRouter } from './routes/turn.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface AppContext {
  app: express.Express;
  db: Database.Database;
  traceBus: TraceBus;
}

/**
 * Build the Express application with API routes and static frontend serving.
 */
export function createApp(db: Database.Database, webDistDir?: string): AppContext {
  const app = express();
  const traceBus = new TraceBus(db);

  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'sahayak', timestamp: new Date().toISOString() });
  });

  app.get('/api/status', (_req, res) => {
    res.json(getRuntimeStatus());
  });

  app.use('/api/companies', createCompaniesRouter(db));
  app.use('/api/trace', createTraceRouter(traceBus));
  app.use('/api', createTurnRouter(db, traceBus));
  app.use('/api', createDemoRouter(db));
  app.use('/api', createCasesRouter(db, traceBus));
  app.use('/api', createStudioRouter(db, traceBus));

  const demoAssetsDir = path.resolve(__dirname, '..', '..', '..', 'demo-assets');
  if (fs.existsSync(demoAssetsDir)) {
    app.use('/demo-assets', express.static(demoAssetsDir));
  }

  const resolvedDist = webDistDir ?? path.resolve(__dirname, '..', '..', '..', 'web', 'dist');
  if (fs.existsSync(resolvedDist)) {
    app.use(express.static(resolvedDist));
    app.get(/^(?!\/api\/|\/demo-assets\/).*/, (_req, res) => {
      res.sendFile(path.join(resolvedDist, 'index.html'));
    });
  }

  return { app, db, traceBus };
}
