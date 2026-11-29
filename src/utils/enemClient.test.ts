import test from 'node:test';
import assert from 'node:assert/strict';
import { ThinkingLevel } from '@google/genai';
import { normalizeEnemQuestion } from './enemNormalizer';
import {
  buildClientGenerateConfig,
  DIAGNOSTIC_MODEL_CHAIN,
  generateWithModelFallback,
  MASTERY_LESSONS_CACHE_KEY,
  MASTERY_MODEL_CHAIN,
  readCachedMasteryLesson,
  resolveApiUrl,
  resolveGeminiApiKey,
  shouldFallbackGeminiModel,
  writeCachedMasteryLesson,
} from './enemClient';
import { normalizeMasteryTrail } from './masteryEngine';

test('resolveApiUrl keeps relative paths locally and prefixes external VITE_API_BASE_URL cleanly', () => {
  assert.equal(resolveApiUrl('/api/gemini/diagnose', ''), '/api/gemini/diagnose');
  assert.equal(
    resolveApiUrl('/api/gemini/diagnose', 'https://enem-api.example.com/'),
    'https://enem-api.example.com/api/gemini/diagnose'
  );
  assert.equal(
    resolveApiUrl('api/enem/exams', 'https://enem-api.example.com///'),
    'https://enem-api.example.com/api/enem/exams'
  );
});

test('resolveGeminiApiKey uses VITE_GEMINI_API_KEY automatically and lets custom localStorage key override', () => {
  assert.equal(resolveGeminiApiKey('env-key-123', ''), 'env-key-123');
  assert.equal(resolveGeminiApiKey('env-key-123', 'custom-key-456'), 'custom-key-456');
  assert.equal(resolveGeminiApiKey('MY_GEMINI_API_KEY', ''), '');
  assert.equal(resolveGeminiApiKey('', 'custom-key-456'), 'custom-key-456');
});

test('buildClientGenerateConfig sets ThinkingLevel.LOW for gemini-4 and strips thinkingConfig for fallbacks', () => {
  const base = {
    responseMimeType: 'application/json',
    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
  };
  const cfg4 = buildClientGenerateConfig('gemini-4-hydrogen', base);
  const cfg38 = buildClientGenerateConfig('gemini-3.8-flash', base);
  const cfg31 = buildClientGenerateConfig('gemini-3.1-flash-lite', base);

  assert.equal(cfg4?.thinkingConfig?.thinkingLevel, ThinkingLevel.LOW);
  assert.equal(cfg38?.thinkingConfig, undefined);
  assert.equal(cfg31?.thinkingConfig, undefined);
});

test('shouldFallbackGeminiModel triggers on 429/503/404 and does not trigger on 403 invalid key', () => {
  assert.equal(shouldFallbackGeminiModel(new Error('503 UNAVAILABLE: high demand')), true);
  assert.equal(shouldFallbackGeminiModel(new Error('429 RESOURCE_EXHAUSTED')), true);
  assert.equal(shouldFallbackGeminiModel(new Error('404 NOT_FOUND')), true);
  assert.equal(shouldFallbackGeminiModel(new Error('403 API_KEY_INVALID')), false);
});

test('MASTERY_MODEL_CHAIN falls back in order: gemini-4-hydrogen -> gemini-3.8-flash -> gemini-3.1-flash-lite', async () => {
  assert.deepEqual(
    [...MASTERY_MODEL_CHAIN],
    ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.1-flash-lite']
  );

  const triedModels: string[] = [];
  const fakeAi = {
    models: {
      async generateContent(req: { model: string }) {
        triedModels.push(req.model);
        if (req.model === 'gemini-4-hydrogen') {
          throw new Error('503 UNAVAILABLE: high demand');
        }
        if (req.model === 'gemini-3.8-flash') {
          throw new Error('429 RESOURCE_EXHAUSTED');
        }
        return { text: '{"ok":true}' };
      },
    },
  };

  const res = await generateWithModelFallback(
    fakeAi as never,
    { contents: 'trilha de dominio' },
    { models: MASTERY_MODEL_CHAIN, delayMs: 0 }
  );

  assert.equal(res.text, '{"ok":true}');
  assert.deepEqual(triedModels, [...MASTERY_MODEL_CHAIN]);
});

test('DIAGNOSTIC_MODEL_CHAIN uses gemini-3.1-flash-lite first with fallback to gemini-3.8-flash and gemini-4-hydrogen', async () => {
  assert.deepEqual(
    [...DIAGNOSTIC_MODEL_CHAIN],
    ['gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen']
  );

  const triedModels: string[] = [];
  const fakeAi = {
    models: {
      async generateContent(req: { model: string }) {
        triedModels.push(req.model);
        if (req.model === 'gemini-3.1-flash-lite') {
          throw new Error('429 RESOURCE_EXHAUSTED');
        }
        if (req.model === 'gemini-3.8-flash') {
          throw new Error('503 UNAVAILABLE');
        }
        return { text: '{"diagnostico":true}' };
      },
    },
  };

  const res = await generateWithModelFallback(
    fakeAi as never,
    { contents: 'diagnostico questao' },
    { models: DIAGNOSTIC_MODEL_CHAIN, delayMs: 0 }
  );

  assert.equal(res.text, '{"diagnostico":true}');
  assert.deepEqual(triedModels, [...DIAGNOSTIC_MODEL_CHAIN]);
});

test('localStorage lessons cache stores, reads accent-insensitively, overwrites on regenerate, and prunes oldest', () => {
  const store = new Map<string, string>();
  const fakeStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };

  const paTrailV1 = normalizeMasteryTrail({ topic: 'Progressão Aritmética', tagline: 'Versão 1' }, 'PA');
  const paTrailV2 = normalizeMasteryTrail({ topic: 'Progressão Aritmética', tagline: 'Versão 2' }, 'PA');
  const ecoTrail = normalizeMasteryTrail({ topic: 'Ecologia', tagline: 'Biomas' }, 'Ecologia');
  const vargasTrail = normalizeMasteryTrail({ topic: 'Era Vargas', tagline: 'Estado Novo' }, 'Era Vargas');

  writeCachedMasteryLesson('Progressão Aritmética', paTrailV1, fakeStorage, 2);
  assert.ok(store.has(MASTERY_LESSONS_CACHE_KEY));
  assert.equal(readCachedMasteryLesson('progressao aritmetica', fakeStorage)?.tagline, 'Versão 1');

  // Overwrite on regenerate
  writeCachedMasteryLesson('Progressão Aritmética', paTrailV2, fakeStorage, 2);
  assert.equal(readCachedMasteryLesson('Progressão Aritmética', fakeStorage)?.tagline, 'Versão 2');

  // LRU pruning when exceeding maxEntries=2
  writeCachedMasteryLesson('Ecologia', ecoTrail, fakeStorage, 2);
  writeCachedMasteryLesson('Era Vargas', vargasTrail, fakeStorage, 2);
  const rawMap = JSON.parse(store.get(MASTERY_LESSONS_CACHE_KEY) || '{}') as Record<string, unknown>;
  assert.equal(Object.keys(rawMap).length, 2);
  assert.equal(readCachedMasteryLesson('Era Vargas', fakeStorage)?.tagline, 'Estado Novo');
});

test('normalizeEnemQuestion validates and normalizes raw api.enem.dev payload', () => {
  const normalized = normalizeEnemQuestion(
    {
      title: 'Questão 140 - ENEM 2023',
      index: 140,
      year: 2023,
      discipline: 'matematica',
      context: 'Uma loja aplicou desconto de 20% em um produto de R$ 200,00.',
      alternativesIntroduction: 'Qual o valor final?',
      correctAlternative: 'b',
      alternatives: [
        { letter: 'A', text: 'R$ 150,00', file: null, isCorrect: false },
        { letter: 'B', text: 'R$ 160,00', file: null, isCorrect: true },
        { letter: 'C', text: 'R$ 170,00', file: null, isCorrect: false },
        { letter: 'D', text: 'R$ 180,00', file: null, isCorrect: false },
        { letter: 'E', text: 'R$ 190,00', file: null, isCorrect: false },
      ],
    },
    2023
  );

  assert.ok(normalized);
  assert.equal(normalized.id, 'enem-2023-matematica-140-pt');
  assert.equal(normalized.correctAlternative, 'B');
  assert.equal(normalized.classification?.nivel_tri, 'Fácil');
  assert.equal(normalized.isSniperTopic, true);
});

test('normalizeEnemQuestion rejects incomplete questions with fewer than 5 alternatives', () => {
  const invalid = normalizeEnemQuestion(
    {
      title: 'Incompleta',
      context: 'Texto qualquer suficientemente longo para passar.',
      alternatives: [{ letter: 'A', text: 'Única', file: null, isCorrect: true }],
    },
    2023
  );
  assert.equal(invalid, null);
});
