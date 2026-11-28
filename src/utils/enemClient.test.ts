import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEnemQuestion } from './enemNormalizer';
import { resolveApiUrl } from './enemClient';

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
