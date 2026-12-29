import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFlashcardDeck,
  computeStudyNotesStats,
  createStudyNoteEntry,
  extractCleanSelectionSnippet,
  filterStudyNotes,
  getNotesForQuestion,
  recordFlashcardOutcome,
} from './studyNotesEngine';

test('extractCleanSelectionSnippet sanitizes punctuation/whitespace and rejects empty or oversized selections', () => {
  assert.equal(extractCleanSelectionSnippet('  "hegemonia"  '), 'hegemonia');
  assert.equal(extractCleanSelectionSnippet('estequiometria,'), 'estequiometria');
  assert.equal(extractCleanSelectionSnippet('a'), null);
  assert.equal(extractCleanSelectionSnippet('   '), null);
  assert.equal(extractCleanSelectionSnippet('x'.repeat(145)), null);
});

test('createStudyNoteEntry produces trimmed fields with safe defaults', () => {
  const note = createStudyNoteEntry({
    id: 'note_test_1',
    category: 'vocabulario',
    term: '  Hegemonia  ',
    meaning: '  Predomínio cultural ou político de um grupo.  ',
    contextSnippet: '  Apareceu no texto sobre indústria cultural.  ',
    discipline: 'ciencias-humanas',
    topic: 'Sociologia Contemporânea',
    questionId: '2023-12',
    questionTitle: 'Questão 12 - ENEM 2023',
    now: 1700000000000,
  });

  assert.equal(note.id, 'note_test_1');
  assert.equal(note.term, 'Hegemonia');
  assert.equal(note.meaning, 'Predomínio cultural ou político de um grupo.');
  assert.equal(note.mastered, false);
  assert.equal(note.reviewCount, 0);
  assert.equal(note.lastReviewedAt, null);
});

test('filterStudyNotes filters by category, discipline, status, and accent-insensitive query', () => {
  const n1 = createStudyNoteEntry({
    id: 'n1',
    category: 'vocabulario',
    term: 'Eutrofização',
    meaning: 'Excesso de nutrientes na água que gera proliferação de algas.',
    discipline: 'ciencias-natureza',
    topic: 'Ecologia',
    now: 1000,
  });
  const n2 = {
    ...createStudyNoteEntry({
      id: 'n2',
      category: 'pegadinha',
      term: 'Pediu o desconto, não o valor final',
      meaning: 'Ler a última frase do enunciado antes de marcar.',
      discipline: 'matematica',
      topic: 'Porcentagem',
      now: 2000,
    }),
    mastered: true,
  };

  assert.equal(filterStudyNotes([n1, n2], { category: 'vocabulario' }).length, 1);
  assert.equal(filterStudyNotes([n1, n2], { discipline: 'matematica' }).length, 1);
  assert.equal(filterStudyNotes([n1, n2], { status: 'pending' })[0].id, 'n1');
  assert.equal(filterStudyNotes([n1, n2], { status: 'mastered' })[0].id, 'n2');
  // Accent-insensitive search
  assert.equal(filterStudyNotes([n1, n2], { query: 'eutrofizacao' })[0].id, 'n1');
  assert.equal(filterStudyNotes([n1, n2], { query: 'enunciado' })[0].id, 'n2');
});

test('buildFlashcardDeck prioritizes unmastered notes and least-reviewed items first', () => {
  const mastered = {
    ...createStudyNoteEntry({
      id: 'm1',
      category: 'conceito',
      term: 'Lei de Ohm',
      meaning: 'U = R * i',
      discipline: 'ciencias-natureza',
      now: 100,
    }),
    mastered: true,
    reviewCount: 0,
  };
  const reviewedTwice = {
    ...createStudyNoteEntry({
      id: 'p2',
      category: 'vocabulario',
      term: 'Anacronismo',
      meaning: 'Erro cronológico.',
      discipline: 'ciencias-humanas',
      now: 200,
    }),
    reviewCount: 2,
    lastReviewedAt: 500,
  };
  const freshUnreviewed = createStudyNoteEntry({
    id: 'p1',
    category: 'vocabulario',
    term: 'Hegemonia',
    meaning: 'Liderança ideológica.',
    discipline: 'ciencias-humanas',
    now: 300,
  });

  const pendingDeck = buildFlashcardDeck([mastered, reviewedTwice, freshUnreviewed]);
  assert.deepEqual(
    pendingDeck.map((n) => n.id),
    ['p1', 'p2']
  );

  const fullDeck = buildFlashcardDeck([mastered, reviewedTwice, freshUnreviewed], {
    includeMastered: true,
  });
  assert.deepEqual(
    fullDeck.map((n) => n.id),
    ['p1', 'p2', 'm1']
  );
});

test('recordFlashcardOutcome updates reviewCount, mastered flag, and timestamps; computeStudyNotesStats summarizes accurately', () => {
  const n1 = createStudyNoteEntry({
    id: 'n1',
    category: 'vocabulario',
    term: 'Metonímia',
    meaning: 'Substituição por relação de proximidade.',
    discipline: 'linguagens',
    questionId: 'q-10',
    now: 1000,
  });
  const n2 = createStudyNoteEntry({
    id: 'n2',
    category: 'pegadinha',
    term: 'Unidade em mL vs L',
    meaning: 'Converter antes de dividir.',
    discipline: 'ciencias-natureza',
    questionId: 'q-10',
    now: 1500,
  });

  assert.equal(getNotesForQuestion([n1, n2], 'q-10').length, 2);

  const res = recordFlashcardOutcome([n1, n2], 'n1', true, 5000);
  assert.equal(res.updated?.mastered, true);
  assert.equal(res.updated?.reviewCount, 1);
  assert.equal(res.updated?.lastReviewedAt, 5000);

  const stats = computeStudyNotesStats(res.next);
  assert.equal(stats.total, 2);
  assert.equal(stats.masteredCount, 1);
  assert.equal(stats.pendingCount, 1);
  assert.equal(stats.vocabCount, 1);
  assert.equal(stats.trapCount, 1);
  assert.equal(stats.masteryPercent, 50);
});
