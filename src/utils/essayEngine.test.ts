import assert from 'node:assert/strict';
import test from 'node:test';
import {
  C5_INTERVENTION_CHECKLIST,
  CURATED_ESSAY_PROPOSALS,
  ESSAY_AXIS_LABELS,
  ESSAY_CONNECTORS,
  ESSAY_REPERTOIRES,
} from '../data/essayResources';
import { ESSAY_XRAY_SAMPLES } from '../data/essayXraySamples';
import {
  analyzeEssaySilently,
  analyzeInterparagraphConnectors,
  analyzeWordRepetitions,
  assembleGuidedEssay,
  clampInepCompetencyScore,
  computeCompetencyEvolution,
  computeEssayHistoryStats,
  countCheckedC5Elements,
  countEssayWords,
  createEmptyGuidedDraft,
  estimateEssayLines,
  getEssayLengthStatus,
  normalizeEssayCorrection,
  normalizeExpressParagraphFeedback,
  pickRandomEssayProposal,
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

test('Raio-X Nota 1000 library has 5 complete 4-paragraph essays covering repertorio, tese, conectivo, and all 5 C5 elements', () => {
  assert.equal(ESSAY_XRAY_SAMPLES.length, 5);
  const years = new Set(ESSAY_XRAY_SAMPLES.map((s) => s.year));
  assert.equal(years.size, 5);

  for (const sample of ESSAY_XRAY_SAMPLES) {
    assert.equal(sample.paragraphs.length, 4, `Essay ${sample.id} must have 4 paragraphs`);
    const allSegments = sample.paragraphs.flatMap((p) => p.segments);
    const highlights = new Set(allSegments.map((seg) => seg.highlight).filter(Boolean));
    assert.ok(highlights.has('repertorio'), `${sample.id} missing repertorio`);
    assert.ok(highlights.has('tese'), `${sample.id} missing tese`);
    assert.ok(highlights.has('conectivo'), `${sample.id} missing conectivo`);
    assert.ok(highlights.has('c5'), `${sample.id} missing c5`);

    const c5Segments = allSegments.filter((seg) => seg.highlight === 'c5');
    assert.equal(c5Segments.length, 5, `${sample.id} must annotate all 5 C5 elements`);
  }
});

test('analyzeWordRepetitions flags significant >4-char words repeated 3+ times while ignoring short words and stopwords', () => {
  const sampleText =
    'A sociedade brasileira enfrenta desafios na sociedade contemporânea porque a sociedade ainda negligencia a educação. Embora o governo atue, portanto, sobre e entre os dados, o governo precisa rever o modelo porque o governo falha na fiscalização.';

  const alerts = analyzeWordRepetitions(sampleText);
  const words = alerts.map((a) => a.normalized);

  assert.ok(words.includes('sociedade'), 'Expected sociedade (3x) to be flagged');
  assert.ok(words.includes('governo'), 'Expected governo (3x) to be flagged');
  assert.ok(!words.includes('porque'), 'Stopword porque should be ignored');
  assert.ok(!words.includes('sobre'), 'Stopword sobre should be ignored');
  assert.ok(!words.includes('entre'), 'Stopword entre should be ignored');
  assert.ok(!words.includes('ainda'), 'Stopword ainda should be ignored');
  assert.equal(alerts.find((a) => a.normalized === 'sociedade')?.count, 3);
});

test('analyzeInterparagraphConnectors checks D1, D2, and Conclusão openings accurately', () => {
  const checks = analyzeInterparagraphConnectors({
    intro: 'A Constituição Federal garante direitos sociais a todos os cidadãos.',
    dev1: 'Em primeiro plano, observa-se a omissão estatal no financiamento público.',
    dev2: 'A falta de debate escolar também amplia o problema no cotidiano.',
    conclusion: '',
  });

  assert.equal(checks.find((c) => c.block === 'dev1')?.status, 'ok');
  assert.equal(checks.find((c) => c.block === 'dev1')?.matchedConnector, 'Em primeiro plano');
  assert.equal(checks.find((c) => c.block === 'dev2')?.status, 'missing');
  assert.equal(checks.find((c) => c.block === 'conclusion')?.status, 'empty');

  const fullOk = analyzeEssaySilently({
    intro: 'A educação básica é fundamental.',
    dev1: 'Primeiramente, cumpre analisar o subfinanciamento histórico.',
    dev2: 'Ademais, a desigualdade digital aprofunda o abismo entre estudantes.',
    conclusion: 'Portanto, cabe ao Ministério da Educação ampliar o investimento.',
  });
  assert.ok(fullOk.connectorChecks.every((c) => c.status === 'ok'));
});

test('computeCompetencyEvolution computes C1..C5 averages and flags lowest-average competency', () => {
  const mkEntry = (
    id: string,
    gradedAt: number,
    scores: [number, number, number, number, number]
  ): GradedEssayEntry => ({
    id,
    proposalId: 'p1',
    theme: 'Tema ENEM',
    essayTitle: '',
    axisLabel: 'Sociedade',
    mode: 'guided',
    essayText: 'Texto',
    wordCount: 240,
    estimatedLines: 26,
    gradedAt,
    correction: {
      totalScore: scores.reduce((a, b) => a + b, 0),
      generalSummary: 'Resumo',
      competencies: (['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((compId, idx) => ({
        id: compId,
        title: compId,
        score: scores[idx] as 0 | 40 | 80 | 120 | 160 | 200,
        acertos: 'ok',
        comoChegar200: 'melhorar',
      })),
      rewrites: [],
    },
  });

  const evolution = computeCompetencyEvolution([
    mkEntry('e1', 1000, [160, 200, 160, 160, 120]),
    mkEntry('e2', 2000, [160, 200, 160, 200, 120]),
  ]);

  assert.equal(evolution.weakest?.id, 'C5');
  assert.equal(evolution.weakest?.average, 120);
  assert.equal(evolution.strongest?.id, 'C2');
  assert.equal(evolution.strongest?.average, 200);
  assert.equal(evolution.stats.find((s) => s.id === 'C4')?.average, 180);
});

test('normalizeExpressParagraphFeedback snaps INEP score and preserves checklist items', () => {
  const feedback = normalizeExpressParagraphFeedback(
    {
      score: 158,
      summary: 'Boa proposta com 4 de 5 elementos.',
      checklist: [
        { label: 'Agente', present: true, detail: 'Ministério da Educação' },
        { label: 'Detalhamento', present: false, detail: 'Faltou especificar o agente ou o meio.' },
      ],
      pontosFortes: 'Clareza na ação proposta.',
      comoMelhorar: 'Adicione um aposto explicativo detalhando o agente.',
      versaoNota200: 'Portanto, urge que o Ministério da Educação — órgão gestor do ensino nacional — promova...',
    },
    'c5',
    'gemini-3.1-flash-lite'
  );

  assert.equal(feedback.score, 160);
  assert.equal(feedback.blockType, 'c5');
  assert.equal(feedback.checklist.length, 2);
  assert.equal(feedback.checklist[1].present, false);

  const drawn = pickRandomEssayProposal(CURATED_ESSAY_PROPOSALS[0].id);
  assert.notEqual(drawn.id, CURATED_ESSAY_PROPOSALS[0].id);
});

