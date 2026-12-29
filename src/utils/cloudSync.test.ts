import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hydrateGradedEssayFromFirestore,
  hydrateStudyNoteFromFirestore,
  isValidBlueprintId,
  makeSafeDocId,
  mergeAttempts,
  mergeGradedEssays,
  mergeReviewRadar,
  mergeSavedErrors,
  mergeStudyNotes,
  mergeTargetCourse,
  mergeWeeklyFocus,
} from './cloudSync';
import { FALLBACK_ENEM_QUESTIONS } from '../data/fallbackQuestions';
import type {
  AttemptRecord,
  GradedEssayEntry,
  ReviewRadarEntry,
  SavedErrorEntry,
  TargetCourseConfig,
  WeeklyFocusItem,
} from '../types/enem';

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

test('mergeWeeklyFocus deduplicates by topicId, sorts newest first, and caps at 4 active items', () => {
  const makeItem = (id: string, addedAt: number): WeeklyFocusItem => ({
    topicId: id,
    title: `Tópico ${id}`,
    searchQuery: `Tópico ${id}`,
    area: 'matematica',
    subDisciplineLabel: 'Matemática',
    highIncidence: true,
    addedAt,
  });

  const merged = mergeWeeklyFocus(
    [makeItem('t1', 100), makeItem('t2', 200), makeItem('t3', 300)],
    [makeItem('t1', 150), makeItem('t4', 400), makeItem('t5', 500)]
  );
  assert.equal(merged.length, 4);
  assert.deepEqual(
    merged.map((m) => m.topicId),
    ['t5', 't4', 't3', 't2']
  );
});

test('mergeReviewRadar preserves the freshest study timestamp per topic', () => {
  const older: ReviewRadarEntry = {
    topicId: 'mat-pa',
    title: 'Progressão Aritmética',
    searchQuery: 'Progressão Aritmética',
    area: 'matematica',
    subDisciplineLabel: 'Matemática',
    lastStudiedAt: 1000,
    nextReviewAt: 2000,
    cycleStage: 1,
    intervalDays: 2,
    lastAccuracy: null,
    needsReinforcement: false,
    reviewCount: 0,
  };
  const newer: ReviewRadarEntry = {
    ...older,
    lastStudiedAt: 5000,
    nextReviewAt: 6000,
    cycleStage: 2,
    intervalDays: 7,
    lastAccuracy: 80,
    reviewCount: 1,
  };

  const merged = mergeReviewRadar([older], [newer]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].cycleStage, 2);
  assert.equal(merged[0].lastAccuracy, 80);
});

test('mergeTargetCourse selects the most recently updated target course config', () => {
  const localCfg: TargetCourseConfig = {
    sisuProfile: 'medicina',
    examDateIso: '2026-11-08',
    updatedAt: 2000,
  };
  const cloudCfg: TargetCourseConfig = {
    sisuProfile: 'direito',
    examDateIso: '2026-11-08',
    updatedAt: 1000,
  };
  assert.equal(mergeTargetCourse(localCfg, cloudCfg).sisuProfile, 'medicina');
  assert.equal(mergeTargetCourse(cloudCfg, localCfg).sisuProfile, 'medicina');
});

test('mergeGradedEssays deduplicates by id and hydrateGradedEssayFromFirestore restores valid INEP scores', () => {
  const hydrated = hydrateGradedEssayFromFirestore('essay_1', {
    proposalId: 'inep-2023-trabalho-cuidado',
    theme: 'Trabalho de cuidado no Brasil',
    essayTitle: 'Cuidado Invisível',
    axisLabel: 'Sociedade & Desigualdade',
    mode: 'guided',
    essayText: 'Parágrafo completo da redação.',
    wordCount: 240,
    estimatedLines: 25,
    generalSummary: 'Excelente progressão.',
    competencies: [
      { id: 'C1', score: 160, acertos: 'Bom domínio.', comoChegar200: 'Revisar vírgulas.' },
      { id: 'C2', score: 200, acertos: 'Ótimo repertório.', comoChegar200: 'Manter.' },
      { id: 'C3', score: 200, acertos: 'Projeto sólido.', comoChegar200: 'Manter.' },
      { id: 'C4', score: 160, acertos: 'Bons conectivos.', comoChegar200: 'Variar operadores.' },
      { id: 'C5', score: 200, acertos: '5 elementos completos.', comoChegar200: 'Manter.' },
    ],
    rewrites: [
      {
        trechoOriginal: 'Isso é muito ruim.',
        versaoElevada: 'Tal cenário aprofunda a vulnerabilidade social.',
        motivo: 'Eleva o registro formal (C1).',
      },
    ],
    gradedAt: 5000,
  });

  assert.equal(hydrated.correction.totalScore, 920);
  assert.equal(hydrated.correction.rewrites.length, 1);

  const older: GradedEssayEntry = { ...hydrated, gradedAt: 2000 };
  const second: GradedEssayEntry = { ...hydrated, id: 'essay_2', gradedAt: 8000 };
  const merged = mergeGradedEssays([older, second], [hydrated]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'essay_2');
  assert.equal(merged[1].gradedAt, 5000);
});

test('mergeStudyNotes deduplicates by id, prefers freshest update, and hydrates Firestore payloads cleanly', () => {
  const hydrated = hydrateStudyNoteFromFirestore('note_1', {
    category: 'vocabulario',
    term: 'Hegemonia',
    meaning: 'Liderança cultural ou política.',
    contextSnippet: 'Apareceu na questão sobre indústria cultural.',
    discipline: 'ciencias-humanas',
    topic: 'Sociologia',
    questionId: '2023-12',
    questionTitle: 'Questão 12 - ENEM 2023',
    mastered: true,
    reviewCount: 2,
    createdAtClient: 1000,
    updatedAtClient: 5000,
    lastReviewedAt: 4500,
  });

  assert.equal(hydrated.category, 'vocabulario');
  assert.equal(hydrated.mastered, true);
  assert.equal(hydrated.lastReviewedAt, 4500);

  const staleLocal = { ...hydrated, meaning: 'Versão antiga', updatedAt: 2000 };
  const secondNote = { ...hydrated, id: 'note_2', term: 'Eutrofização', updatedAt: 8000 };
  const merged = mergeStudyNotes([staleLocal, secondNote], [hydrated]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'note_2');
  assert.equal(merged[1].meaning, 'Liderança cultural ou política.');
});

