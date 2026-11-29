import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ThinkingLevel } from '@google/genai';
import {
  buildGenerateConfig,
  buildModelSchedule,
  classifyBatchWithGemini,
  computeBackoffMs,
  isNotFoundError,
  isTransientRateOrOverloadError,
} from './generate-index.mjs';

const SAMPLE_BATCH = [
  {
    year: 2023,
    index: 136,
    area: 'matematica',
    context: 'Uma loja aplicou 20% de desconto seguido de acréscimo de 10%.',
    alternativesIntroduction: 'Qual a variação percentual final?',
  },
];

describe('generate-index resilience & fallback helpers', () => {
  it('builds a 6-attempt model schedule with 2 retries per model', () => {
    const schedule = buildModelSchedule(
      'gemini-4-hydrogen',
      ['gemini-3.1-flash-lite', 'gemini-2.5-flash'],
      6
    );
    assert.deepEqual(schedule, [
      'gemini-4-hydrogen',
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-2.5-flash',
      'gemini-2.5-flash',
    ]);
  });

  it('attaches ThinkingLevel.LOW only for gemini-4 models', () => {
    const base = { responseMimeType: 'application/json' };
    const cfg4 = buildGenerateConfig('gemini-4-hydrogen', base);
    const cfg31 = buildGenerateConfig('gemini-3.1-flash-lite', base);
    const cfg25 = buildGenerateConfig('gemini-2.5-flash', base);

    assert.equal(cfg4.thinkingConfig?.thinkingLevel, ThinkingLevel.LOW);
    assert.equal(cfg31.thinkingConfig, undefined);
    assert.equal(cfg25.thinkingConfig, undefined);
  });

  it('computes capped exponential backoff correctly', () => {
    assert.equal(computeBackoffMs(0, 0), 2000);
    assert.equal(computeBackoffMs(1, 0), 4000);
    assert.equal(computeBackoffMs(2, 0), 8000);
    assert.equal(computeBackoffMs(3, 0), 16000);
    assert.equal(computeBackoffMs(4, 0), 32000);
    assert.equal(computeBackoffMs(5, 0), 32000);
    assert.equal(computeBackoffMs(0, 250), 2250);
  });

  it('detects 503/429 transient overload errors and 404 model not found errors', () => {
    assert.equal(isTransientRateOrOverloadError(new Error('503 UNAVAILABLE: high demand')), true);
    assert.equal(isTransientRateOrOverloadError(new Error('429 RESOURCE_EXHAUSTED')), true);
    assert.equal(isNotFoundError(new Error('404 NOT_FOUND: model not found')), true);
    assert.equal(isNotFoundError(new Error('503 UNAVAILABLE')), false);
  });

  it('rotates to fallback model automatically after repeated 503 errors', async () => {
    const calledModels = [];
    const sleeps = [];

    const mockAi = {
      models: {
        async generateContent({ model }) {
          calledModels.push(model);
          if (model === 'gemini-4-hydrogen') {
            throw new Error('503 UNAVAILABLE: This model is currently experiencing high demand.');
          }
          return {
            text: JSON.stringify({
              items: [
                {
                  year: 2023,
                  index: 136,
                  area: 'matematica',
                  assuntos: ['Porcentagem e Razão', 'Matemática Financeira'],
                  nivel_tri: 'Fácil',
                  habilidade_inep: 'H16 - Competência 4',
                },
              ],
            }),
          };
        },
      },
    };

    const result = await classifyBatchWithGemini(mockAi, SAMPLE_BATCH, {
      sleepFn: async (ms) => {
        sleeps.push(ms);
      },
      jitterMs: 0,
    });

    assert.equal(result.modelUsed, 'gemini-3.1-flash-lite');
    assert.equal(result.items.length, 1);
    assert.deepEqual(calledModels, [
      'gemini-4-hydrogen',
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
    ]);
    assert.deepEqual(sleeps, [2000, 4000]);
  });

  it('skips unavailable 404 model immediately and exhausts 6 attempts on persistent 503', async () => {
    const calledModels = [];
    const mockAi = {
      models: {
        async generateContent({ model }) {
          calledModels.push(model);
          if (model === 'gemini-4-hydrogen') {
            throw new Error('404 NOT_FOUND: model not found');
          }
          throw new Error('503 UNAVAILABLE: high demand');
        },
      },
    };

    await assert.rejects(
      () =>
        classifyBatchWithGemini(mockAi, SAMPLE_BATCH, {
          sleepFn: async () => {},
          jitterMs: 0,
        }),
      /503 UNAVAILABLE/
    );

    // 1x primary (404 -> skip 2nd slot), 2x fallback 1, 2x fallback 2
    assert.deepEqual(calledModels, [
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-2.5-flash',
      'gemini-2.5-flash',
    ]);
  });
});
