import { afterEach, describe, expect, it } from 'vitest';
import { getRuntimeStatus } from './status.js';

describe('getRuntimeStatus', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('defaults to scripted brain and demo-photos when no keys are set', () => {
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.LLM_MODEL;
    delete process.env.LLM_VISION_MODEL;

    const status = getRuntimeStatus();
    expect(status.brain).toBe('scripted');
    expect(status.llmKeySet).toBe(false);
    expect(status.llmModel).toBeNull();
    expect(status.visionMode).toBe('demo-photos');
  });

  it('treats .env.example placeholder values as unset', () => {
    process.env.OPENROUTER_API_KEY = 'your-openrouter-key-here';
    process.env.LLM_MODEL = 'provider/model-name';

    const status = getRuntimeStatus();
    expect(status.brain).toBe('scripted');
    expect(status.llmKeySet).toBe(false);
    expect(status.visionMode).toBe('demo-photos');
  });

  it('enables llm brain and vision when real key and model are configured', () => {
    process.env.OPENROUTER_API_KEY = 'sk-or-test-real-key';
    process.env.LLM_MODEL = 'openai/gpt-4o-mini';

    const status = getRuntimeStatus();
    expect(status.brain).toBe('llm');
    expect(status.llmKeySet).toBe(true);
    expect(status.llmModel).toBe('openai/gpt-4o-mini');
    expect(status.visionMode).toBe('llm');
  });
});
