const PLACEHOLDER_KEY = 'your-openrouter-key-here';
const PLACEHOLDER_MODEL = 'provider/model-name';

export interface RuntimeStatus {
  brain: 'scripted' | 'llm';
  llmKeySet: boolean;
  llmModel: string | null;
  visionMode: 'demo-photos' | 'llm';
  features: {
    freeFormPdfExtraction: boolean;
    liveVision: boolean;
    openEndedLlm: boolean;
    autoTranslation: boolean;
  };
}

/**
 * Compute runtime capability status without exposing any secret values.
 */
export function getRuntimeStatus(): RuntimeStatus {
  const rawKey = (process.env.OPENROUTER_API_KEY ?? '').trim();
  const rawModel = (process.env.LLM_MODEL ?? '').trim();
  const rawVisionModel = (process.env.LLM_VISION_MODEL ?? '').trim();

  const keyValid = rawKey.length > 0 && rawKey !== PLACEHOLDER_KEY;
  const modelValid = rawModel.length > 0 && rawModel !== PLACEHOLDER_MODEL;
  const llmEnabled = keyValid && modelValid;

  const activeVisionModel = rawVisionModel || (modelValid ? rawModel : '');
  const visionEnabled = keyValid && activeVisionModel.length > 0;

  return {
    brain: llmEnabled ? 'llm' : 'scripted',
    llmKeySet: keyValid,
    llmModel: llmEnabled ? rawModel : null,
    visionMode: visionEnabled ? 'llm' : 'demo-photos',
    features: {
      freeFormPdfExtraction: llmEnabled,
      liveVision: visionEnabled,
      openEndedLlm: llmEnabled,
      autoTranslation: llmEnabled,
    },
  };
}
