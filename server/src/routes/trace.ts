import { Router } from 'express';
import type { TraceBus } from '../agent/trace.js';

/**
 * Create SSE trace stream router.
 */
export function createTraceRouter(traceBus: TraceBus): Router {
  const router = Router();

  router.get('/stream', (req, res) => {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : 'default';

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`event: connected\ndata: ${JSON.stringify({ sessionId })}\n\n`);

    for (const existing of traceBus.listForSession(sessionId)) {
      res.write(`event: trace\ndata: ${JSON.stringify(existing)}\n\n`);
    }

    const unsubscribe = traceBus.subscribe(sessionId, (event) => {
      res.write(`event: trace\ndata: ${JSON.stringify(event)}\n\n`);
    });

    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 15_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
      res.end();
    });
  });

  return router;
}
