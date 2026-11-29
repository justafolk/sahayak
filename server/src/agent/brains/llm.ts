import { getRuntimeStatus } from '../../config/status.js';
import type { TraceBus } from '../trace.js';

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content:
    | string
    | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }>;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
}

export interface LlmToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface LlmChatResult {
  message: LlmMessage;
  finishReason?: string;
}

export interface LLMClient {
  chat(input: {
    messages: LlmMessage[];
    tools?: LlmToolDefinition[];
    model: string;
  }): Promise<LlmChatResult>;
}

/**
 * Thin OpenAI-compatible client targeting OpenRouter via plain fetch.
 * No vendor SDK and no hardcoded model IDs.
 */
export class OpenRouterClient implements LLMClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options?: { apiKey?: string; baseUrl?: string; fetchImpl?: typeof fetch }) {
    this.apiKey = (options?.apiKey ?? process.env.OPENROUTER_API_KEY ?? '').trim();
    this.baseUrl = (
      options?.baseUrl ??
      process.env.OPENROUTER_BASE_URL ??
      'https://openrouter.ai/api/v1'
    ).replace(/\/+$/, '');
    this.fetchImpl = options?.fetchImpl ?? fetch;
  }

  async chat(input: {
    messages: LlmMessage[];
    tools?: LlmToolDefinition[];
    model: string;
  }): Promise<LlmChatResult> {
    const body = JSON.stringify({
      model: input.model,
      messages: input.messages,
      ...(input.tools && input.tools.length > 0 ? { tools: input.tools } : {}),
    });

    let lastError: Error | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.apiKey}`,
            'HTTP-Referer': 'https://sahayak.local',
            'X-Title': 'Sahayak',
          },
          body,
          signal: AbortSignal.timeout(20_000),
        });

        if (response.status === 429 || response.status >= 500) {
          lastError = new Error(`OpenRouter HTTP ${response.status}`);
          continue;
        }

        if (!response.ok) {
          const text = await response.text();
          throw new Error(`OpenRouter error ${response.status}: ${text}`);
        }

        const data = (await response.json()) as {
          choices?: Array<{ message?: LlmMessage; finish_reason?: string }>;
        };
        const choice = data.choices?.[0];
        if (!choice?.message) {
          throw new Error('OpenRouter returned empty choices');
        }
        return { message: choice.message, finishReason: choice.finish_reason };
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (attempt === 0 && lastError.message.startsWith('OpenRouter HTTP')) {
          continue;
        }
        throw lastError;
      }
    }

    throw lastError ?? new Error('OpenRouter request failed');
  }
}

export const SAHAYAK_TOOLS_SCHEMA: LlmToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'search_kb',
      description: 'Search verified knowledge base cards for the active company.',
      parameters: {
        type: 'object',
        properties: { query: { type: 'string' } },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'apply_rule',
      description: 'Consult company escalation and resolution rules for a category.',
      parameters: {
        type: 'object',
        properties: { category: { type: 'string' } },
        required: ['category'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'escalate_to_human',
      description: 'Create a human support case and hand off the conversation.',
      parameters: {
        type: 'object',
        properties: { reason: { type: 'string' } },
        required: ['reason'],
      },
    },
  },
];

/**
 * Run an LLMBrain turn with up to 6 tool rounds, falling back cleanly on any error.
 */
export async function runLlmTurn(options: {
  client: LLMClient;
  traceBus: TraceBus;
  sessionId: string;
  companyName: string;
  companyTone: string;
  rulesSummary: string;
  userText: string;
  lang: string;
  executeTool: (name: string, args: Record<string, unknown>) => Promise<unknown>;
}): Promise<{ text: string; kbCardIds: string[] } | null> {
  const status = getRuntimeStatus();
  if (status.brain !== 'llm' || !status.llmModel) {
    return null;
  }

  const messages: LlmMessage[] = [
    {
      role: 'system',
      content: [
        `You are Sahayak, support assistant for ${options.companyName}. Tone: ${options.companyTone}.`,
        `Rules: ${options.rulesSummary}.`,
        'Answer only from search_kb results.',
        'Ask one short question or give one step at a time.',
        `Reply in the user's language and script (${options.lang}).`,
        'Refuse risky steps (opening router, inspecting fibre) and escalate immediately.',
      ].join(' '),
    },
    { role: 'user', content: options.userText },
  ];

  const citedIds: string[] = [];

  try {
    for (let round = 0; round < 6; round++) {
      const res = await options.client.chat({
        model: status.llmModel,
        messages,
        tools: SAHAYAK_TOOLS_SCHEMA,
      });

      const toolCalls = res.message.tool_calls ?? [];
      if (toolCalls.length === 0) {
        const content = typeof res.message.content === 'string' ? res.message.content.trim() : '';
        if (!content) return null;
        return { text: content, kbCardIds: citedIds };
      }

      messages.push(res.message);
      for (const call of toolCalls) {
        const args = JSON.parse(call.function.arguments || '{}') as Record<string, unknown>;
        const result = await options.executeTool(call.function.name, args);
        if (call.function.name === 'search_kb' && Array.isArray(result)) {
          for (const card of result as Array<{ id?: string }>) {
            if (card.id) citedIds.push(card.id);
          }
        }
        messages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: JSON.stringify(result),
        });
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isToolUnsupported = /tool|function/i.test(msg);
    options.traceBus.emit({
      sessionId: options.sessionId,
      type: 'error',
      name: 'llm_fallback',
      input: status.llmModel,
      output: isToolUnsupported
        ? "Model doesn't support tool calling, using scripted flow"
        : 'LLM unavailable, using scripted flow',
      narration: {
        en: isToolUnsupported
          ? "Model doesn't support tool calling, using scripted flow"
          : 'LLM unavailable, using scripted flow',
      },
    });
    return null;
  }

  return null;
}
