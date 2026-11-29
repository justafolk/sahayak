import { EventEmitter } from 'node:events';

export interface ConsoleBusEventMap {
  case_created: Record<string, unknown>;
  case_updated: Record<string, unknown>;
  case_message: Record<string, unknown>;
}

/**
 * Shared in-memory event bus for Agent Console SSE notifications.
 */
class ConsoleBus extends EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(100);
  }
}

export const consoleBus = new ConsoleBus();
