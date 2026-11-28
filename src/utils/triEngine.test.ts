import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateStreak,
  calculateTriEstimate,
  filterQuestions,
  formatDuration,
  getTimerSeverity,
  isHighIncidenceSniperQuestion,
  parseEnemContextBlocks,
  splitStemSegments,
} from './triEngine';
import { FALLBACK_ENEM_QUESTIONS } from '../data/fallbackQuestions';
import type { AttemptRecord } from '../types/enem';

test('getTimerSeverity switches to warning at 2 minutes and danger at 3 minutes', () => {
  assert.equal(getTimerSeverity(0), 'normal');
  assert.equal(getTimerSeverity(119), 'normal');
  assert.equal(getTimerSeverity(120), 'warning');
  assert.equal(getTimerSeverity(179), 'warning');
  assert.equal(getTimerSeverity(180), 'danger');
  assert.equal(getTimerSeverity(245), 'danger');
});

test('formatDuration renders mm:ss cleanly', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatDuration(180), '03:00');
  assert.equal(formatDuration(-5), '00:00');
});

test('calculateTriEstimate rewards coherent accuracy and penalizes easy misses with hard chutes', () => {
  const coherentAttempts: AttemptRecord[] = [
    {
      questionId: 'q1',
      discipline: 'matematica',
      nivelTri: 'Fácil',
      selectedLetter: 'B',
      correctAlternative: 'B',
      isCorrect: true,
      isChute: false,
      timeSpentSeconds: 70,
      timestamp: 1,
    },
    {
      questionId: 'q2',
      discipline: 'ciencias-natureza',
      nivelTri: 'Médio',
      selectedLetter: 'A',
      correctAlternative: 'A',
      isCorrect: true,
      isChute: false,
      timeSpentSeconds: 95,
      timestamp: 2,
    },
  ];

  const incoherentAttempts: AttemptRecord[] = [
    {
      questionId: 'q1',
      discipline: 'matematica',
      nivelTri: 'Fácil',
      selectedLetter: 'A',
      correctAlternative: 'B',
      isCorrect: false,
      isChute: false,
      timeSpentSeconds: 130,
      timestamp: 1,
    },
    {
      questionId: 'q3',
      discipline: 'ciencias-natureza',
      nivelTri: 'Difícil',
      selectedLetter: 'E',
      correctAlternative: 'E',
      isCorrect: true,
      isChute: true,
      timeSpentSeconds: 45,
      timestamp: 2,
    },
  ];

  const coherent = calculateTriEstimate(coherentAttempts);
  const incoherent = calculateTriEstimate(incoherentAttempts);

  assert.ok(coherent.score > incoherent.score);
  assert.equal(coherent.coherenceStatus, 'Excelente');
  assert.ok(incoherent.coherencePercent < coherent.coherencePercent);
});

test('calculateStreak counts consecutive correct answers from the latest attempt', () => {
  const mk = (isCorrect: boolean, id: string): AttemptRecord => ({
    questionId: id,
    discipline: 'linguagens',
    nivelTri: 'Médio',
    selectedLetter: 'A',
    correctAlternative: isCorrect ? 'A' : 'B',
    isCorrect,
    isChute: false,
    timeSpentSeconds: 60,
    timestamp: Date.now(),
  });

  assert.equal(calculateStreak([mk(true, '1'), mk(false, '2'), mk(true, '3'), mk(true, '4')]), 2);
  assert.equal(calculateStreak([mk(true, '1'), mk(false, '2')]), 0);
});

test('filterQuestions filters accurately by discipline, TRI level, and Sniper Mode', () => {
  const mathOnly = filterQuestions(FALLBACK_ENEM_QUESTIONS, {}, {
    discipline: 'matematica',
    triLevel: 'all',
    sniperMode: false,
  });
  assert.equal(mathOnly.length, 1);
  assert.equal(mathOnly[0].discipline, 'matematica');

  const easyOnly = filterQuestions(FALLBACK_ENEM_QUESTIONS, {}, {
    discipline: 'all',
    triLevel: 'Fácil',
    sniperMode: false,
  });
  assert.equal(easyOnly.length, 2);

  assert.equal(isHighIncidenceSniperQuestion(FALLBACK_ENEM_QUESTIONS[0]), true);
});

test('parseEnemContextBlocks extracts images safely and strips broken-image placeholders', () => {
  const raw =
    'Parágrafo 1\n\n![](https://enem.dev/broken-image.svg)\n\n![Gráfico](https://enem.dev/2023/q1.png)\n\nParágrafo 2';
  const blocks = parseEnemContextBlocks(raw, ['https://enem.dev/2023/q1.png']);

  assert.equal(blocks.length, 3);
  assert.deepEqual(blocks[0], { type: 'paragraph', text: 'Parágrafo 1' });
  assert.deepEqual(blocks[1], {
    type: 'image',
    url: 'https://enem.dev/2023/q1.png',
    alt: 'Gráfico',
  });
  assert.deepEqual(blocks[2], { type: 'paragraph', text: 'Parágrafo 2' });
});

test('splitStemSegments separates passage, source citation, and final command', () => {
  const combined =
    'A sessão do COI aprovou mudança no lema.\nDisponível em: https://ge.globo.com\nDe acordo com o texto, o objetivo foi';
  const segments = splitStemSegments(combined, true);
  assert.deepEqual(segments, [
    { kind: 'passage', text: 'A sessão do COI aprovou mudança no lema.' },
    { kind: 'source', text: 'Disponível em: https://ge.globo.com' },
    { kind: 'command', text: 'De acordo com o texto, o objetivo foi' },
  ]);
});
