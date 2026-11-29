import { afterEach, describe, expect, it, vi } from 'vitest';
import { initDatabase } from '../../db/migrate.js';
import { TraceBus } from '../trace.js';
import { OpenRouterClient, runLlmTurn, type LLMClient } from './llm.js';

describe('LLMBrain & OpenRouterClient', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('retries once on 5xx and succeeds', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('Server busy', { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { role: 'assistant', content: 'Please restart your router.' } }],
          }),
          { status: 200 },
        ),
      );

    const client = new OpenRouterClient({
      apiKey: 'sk-or-test',
      baseUrl: 'https://openrouter.ai/api/v1',
      fetchImpl: mockFetch,
    });

    const result = await client.chat({
      model: 'openai/gpt-4o-mini',
      messages: [{ role: 'user', content: 'WiFi down' }],
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(result.message.content).toBe('Please restart your router.');
  });

  it('executes tool-calling loop and collects kbCardIds', async () => {
    process.env.OPENROUTER_API_KEY = 'sk-or-real-test';
    process.env.LLM_MODEL = 'openai/gpt-4o-mini';

    const db = initDatabase(':memory:');
    db.prepare(
      `INSERT INTO sessions (id, company_id, channel, started_at) VALUES ('s_llm', 'comp_netbridge', 'call', '2026-01-15T10:00:00Z')`,
    ).run();
    const traceBus = new TraceBus(db);

    const fakeClient: LLMClient = {
      chat: vi
        .fn()
        .mockResolvedValueOnce({
          message: {
            role: 'assistant',
            content: '',
            tool_calls: [
              {
                id: 'tc_1',
                type: 'function',
                function: { name: 'search_kb', arguments: '{"query":"restart"}' },
              },
            ],
          },
        })
        .mockResolvedValueOnce({
          message: {
            role: 'assistant',
            content: 'Unplug the adapter for 30 seconds.',
          },
        }),
    };

    const res = await runLlmTurn({
      client: fakeClient,
      traceBus,
      sessionId: 's_llm',
      companyName: 'NetBridge Broadband',
      companyTone: 'warm',
      rulesSummary: 'always_escalate: billing',
      userText: 'WiFi down',
      lang: 'en',
      executeTool: async () => [{ id: 'card_nb_flow_restart' }],
    });

    expect(res).toEqual({
      text: 'Unplug the adapter for 30 seconds.',
      kbCardIds: ['card_nb_flow_restart'],
    });
    db.close();
  });

  it('emits fallback trace event when model rejects tools', async () => {
    process.env.OPENROUTER_API_KEY = 'sk-or-real-test';
    process.env.LLM_MODEL = 'some/no-tools-model';

    const db = initDatabase(':memory:');
    db.prepare(
      `INSERT INTO sessions (id, company_id, channel, started_at) VALUES ('s_llm_err', 'comp_netbridge', 'call', '2026-01-15T10:00:00Z')`,
    ).run();
    const traceBus = new TraceBus(db);

    const failingClient: LLMClient = {
      chat: vi.fn().mockRejectedValue(new Error('Model does not support tool calling')),
    };

    const res = await runLlmTurn({
      client: failingClient,
      traceBus,
      sessionId: 's_llm_err',
      companyName: 'NetBridge Broadband',
      companyTone: 'warm',
      rulesSummary: 'always_escalate: billing',
      userText: 'WiFi down',
      lang: 'en',
      executeTool: async () => [],
    });

    expect(res).toBeNull();
    const events = traceBus.listForSession('s_llm_err');
    expect(events.some((e) => e.type === 'error' && e.name === 'llm_fallback')).toBe(true);
    db.close();
  });
});
