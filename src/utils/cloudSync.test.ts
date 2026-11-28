import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidBlueprintId,
  makeSafeDocId,
  mergeAttempts,
  mergeSavedErrors,
} from './cloudSync';
import { FALLBACK_ENEM_QUESTIONS } from '../data/fallbackQuestions';
import type { AttemptRecord, SavedErrorEntry } from '../types/enem';

test('makeSafeDocId sanitizes untrusted characters and enforces 128-char blueprint limit', () => {
  const dirty = 'enem/2023$invalid!id '.repeat(10);
  const safe = makeSafeDocId(dirty);
  assert.ok(safe.length <= 128);
  assert.equal(isValidBlueprintId(safe), true);
  assert.equal(isValidBlueprintId('bad$id!'), false);
});

test('mergeAttempts deduplicates LocalStorage and cloud records and keeps chronological order', () => {
  const a1: AttemptRecord = {
    questionId: 'q1',
    discipline: 'matematica',
    nivelTri: 'Fácil',
    selectedLetter: 'B',
    correctAlternative: 'B',
    isCorrect: true,
    isChute: false,
    timeSpentSeconds: 60,
    timestamp: 1000,
  };
  const a2: AttemptRecord = {
    ...a1,
    questionId: 'q2',
    timestamp: 2000,
  };

  const merged = mergeAttempts([a2, a1], [a1]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].questionId, 'q1');
  assert.equal(merged[1].questionId, 'q2');
});

test('mergeSavedErrors deduplicates by question ID and prefers entries with full Gemini diagnostic', () => {
  const baseEntry: SavedErrorEntry = {
    id: 'e1',
    savedAt: 1000,
    question: FALLBACK_ENEM_QUESTIONS[0],
    classification: FALLBACK_ENEM_QUESTIONS[0].classification!,
    selectedLetter: 'A',
    isCorrect: false,
    isChute: false,
    timeSpentSeconds: 80,
    diagnostic: null,
  };

  const enrichedEntry: SavedErrorEntry = {
    ...baseEntry,
    id: 'e1-diag',
    savedAt: 900,
    diagnostic: {
      analise_erro: 'Distrator de extrapolação.',
      alerta_tri: 'Atenção na questão fácil.',
      resolucao_passo_a_passo: ['Passo 1'],
      conceito_chave: 'Competição interespecífica.',
    },
  };

  const merged = mergeSavedErrors([enrichedEntry], [baseEntry]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].diagnostic?.analise_erro, 'Distrator de extrapolação.');
});
