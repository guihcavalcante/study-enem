import assert from 'node:assert/strict';
import test from 'node:test';
import {
  C5_INTERVENTION_CHECKLIST,
  CURATED_ESSAY_PROPOSALS,
  ESSAY_AXIS_LABELS,
  ESSAY_CONNECTORS,
  ESSAY_REPERTOIRES,
} from '../data/essayResources';
import {
  assembleGuidedEssay,
  clampInepCompetencyScore,
  computeEssayHistoryStats,
  countCheckedC5Elements,
  countEssayWords,
  createEmptyGuidedDraft,
  estimateEssayLines,
  getEssayLengthStatus,
  normalizeEssayCorrection,
  splitTextIntoGuidedBlocks,
} from './essayEngine';
import type { GradedEssayEntry } from '../types/enem';

test('curated proposals bank has exactly 10 complete ENEM-style proposals with unique IDs', () => {
  assert.equal(CURATED_ESSAY_PROPOSALS.length, 10);
  const ids = new Set(CURATED_ESSAY_PROPOSALS.map((p) => p.id));
  assert.equal(ids.size, 10);

  for (const proposal of CURATED_ESSAY_PROPOSALS) {
    assert.ok(proposal.title.length >= 25, `Proposal title too short: ${proposal.id}`);
    assert.ok(proposal.axis in ESSAY_AXIS_LABELS, `Invalid axis on ${proposal.id}`);
    assert.ok(proposal.motivatingTexts.length >= 2, `Missing motivating texts on ${proposal.id}`);
    for (const text of proposal.motivatingTexts) {
      assert.ok(text.excerpt.length >= 40);
      assert.ok(text.source.length >= 3);
    }
  }
});

test('static Arsenal Nota 1000 includes all 4 connector stages, repertoires across all axes, and all 5 C5 elements', () => {
  assert.ok(ESSAY_CONNECTORS.introducao.length >= 5);
  assert.ok(ESSAY_CONNECTORS.desenvolvimento1.length >= 5);
  assert.ok(ESSAY_CONNECTORS.desenvolvimento2.length >= 5);
  assert.ok(ESSAY_CONNECTORS.conclusao.length >= 5);

  const coveredAxes = new Set(ESSAY_REPERTOIRES.map((item) => item.axis));
  for (const axis of Object.keys(ESSAY_AXIS_LABELS)) {
    assert.ok(coveredAxes.has(axis as keyof typeof ESSAY_AXIS_LABELS), `Missing repertoire for axis ${axis}`);
  }

  const c5Ids = C5_INTERVENTION_CHECKLIST.map((item) => item.id);
  assert.deepEqual(c5Ids, ['agente', 'acao', 'meio', 'efeito', 'detalhamento']);
});

test('estimateEssayLines and getEssayLengthStatus reflect ENEM 8-to-30 line window', () => {
  assert.equal(estimateEssayLines(''), 0);
  assert.equal(getEssayLengthStatus(''), 'empty');

  const shortText = 'A Constituição Federal garante direitos sociais básicos no Brasil.';
  assert.equal(estimateEssayLines(shortText), 1);
  assert.equal(getEssayLengthStatus(shortText), 'too-short');

  // 4 well-formed paragraphs of ~320 chars each (~20 lines total)
  const paragraph =
    'A Constituição Federal de 1988 assegura a dignidade da pessoa humana como fundamento da República, mas a persistência de desigualdades estruturais impede a efetivação plena de direitos sociais básicos na realidade brasileira contemporânea, exigindo respostas articuladas entre Estado e sociedade civil.';
  const idealEssay = [paragraph, paragraph, paragraph, paragraph].join('\n\n');
  const idealLines = estimateEssayLines(idealEssay);
  assert.ok(idealLines >= 16 && idealLines <= 26, `Unexpected line estimate: ${idealLines}`);
  assert.equal(getEssayLengthStatus(idealEssay), 'ideal');

  const hugeEssay = Array.from({ length: 12 }, () => paragraph).join('\n\n');
  assert.ok(estimateEssayLines(hugeEssay) > 30);
  assert.equal(getEssayLengthStatus(hugeEssay), 'too-long');
});

test('assembleGuidedEssay and splitTextIntoGuidedBlocks round-trip cleanly', () => {
  const draft = createEmptyGuidedDraft();
  draft.intro = 'Introdução contextualizada com tese clara.';
  draft.dev1 = 'Primeiro argumento com repertório legitimado.';
  draft.dev2 = 'Segundo argumento articulado com conectivo aditivo.';
  draft.conclusion = 'Proposta de intervenção completa com cinco elementos.';

  const assembled = assembleGuidedEssay(draft);
  assert.equal(countEssayWords(assembled), 23);

  const split = splitTextIntoGuidedBlocks(assembled);
  assert.deepEqual(split, {
    intro: draft.intro,
    dev1: draft.dev1,
    dev2: draft.dev2,
    conclusion: draft.conclusion,
  });

  draft.c5Checklist.agente = true;
  draft.c5Checklist.acao = true;
  draft.c5Checklist.meio = true;
  assert.equal(countCheckedC5Elements(draft.c5Checklist), 3);
});

test('clampInepCompetencyScore strictly snaps to official INEP scale {0, 40, 80, 120, 160, 200}', () => {
  assert.equal(clampInepCompetencyScore(-20), 0);
  assert.equal(clampInepCompetencyScore(19), 0);
  assert.equal(clampInepCompetencyScore(20), 40);
  assert.equal(clampInepCompetencyScore(155), 160);
  assert.equal(clampInepCompetencyScore(180), 200);
  assert.equal(clampInepCompetencyScore(240), 200);
  assert.equal(clampInepCompetencyScore('160'), 160);
  assert.equal(clampInepCompetencyScore(Number.NaN), 120);
});

test('normalizeEssayCorrection recomputes exact totalScore from C1..C5 and preserves surgical rewrites', () => {
  const normalized = normalizeEssayCorrection(
    {
      totalScore: 999, // intentionally wrong; must be recomputed from competencies
      generalSummary: 'Texto coeso com boa progressão temática.',
      competencies: [
        { id: 'C1', score: 162, acertos: 'Boa concordância.', comoChegar200: 'Revisar crase.' },
        { id: 'C2', score: 200, acertos: 'Repertório produtivo.', comoChegar200: 'Manter nível.' },
        { id: 'C3', score: 158, acertos: 'Projeto claro.', comoChegar200: 'Aprofundar D2.' },
        { id: 'C4', score: 200, acertos: 'Ótimos conectivos.', comoChegar200: 'Manter variação.' },
        { id: 'C5', score: 121, acertos: 'Agente e ação claros.', comoChegar200: 'Adicionar detalhamento.' },
      ],
      rewrites: [
        {
          trechoOriginal: 'O governo tem que fazer algo sobre isso.',
          versaoElevada: 'Cabe ao Ministério da Educação implementar políticas estruturantes para mitigar o entrave.',
          motivo: 'Substitui expressão coloquial e especifica agente e ação formalmente.',
        },
      ],
    },
    'gemini-3.1-flash-lite'
  );

  assert.equal(normalized.competencies.length, 5);
  assert.deepEqual(
    normalized.competencies.map((c) => c.score),
    [160, 200, 160, 200, 120]
  );
  assert.equal(normalized.totalScore, 840);
  assert.equal(normalized.rewrites.length, 1);
  assert.equal(normalized.modelUsed, 'gemini-3.1-flash-lite');
});

test('computeEssayHistoryStats summarizes best score, average, and delta accurately', () => {
  const empty = computeEssayHistoryStats([]);
  assert.equal(empty.totalGraded, 0);
  assert.equal(empty.latestDelta, null);

  const mkEntry = (id: string, score: number, gradedAt: number): GradedEssayEntry => ({
    id,
    proposalId: 'p1',
    theme: 'Tema teste',
    essayTitle: '',
    axisLabel: 'Educação & Cultura',
    mode: 'guided',
    essayText: 'Texto de exemplo.',
    wordCount: 150,
    estimatedLines: 22,
    gradedAt,
    correction: {
      totalScore: score,
      generalSummary: 'Resumo',
      competencies: [],
      rewrites: [],
    },
  });

  const stats = computeEssayHistoryStats([
    mkEntry('e1', 760, 1000),
    mkEntry('e2', 880, 2000),
    mkEntry('e3', 920, 3000),
  ]);

  assert.equal(stats.totalGraded, 3);
  assert.equal(stats.bestScore, 920);
  assert.equal(stats.latestScore, 920);
  assert.equal(stats.latestDelta, 40);
  assert.equal(stats.averageScore, 853);
});
