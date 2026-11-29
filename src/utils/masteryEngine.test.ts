import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_MASTERY_XP,
  FEYNMAN_BONUS_XP,
  calculateMasteryXp,
  calculateTotalMasteryXp,
  groupHighIncidenceTopicsByArea,
  makeMasteryTopicKey,
  normalizeFeynmanEvaluation,
  normalizeMasteryTrail,
} from './masteryEngine';
import { mergeMasteredTopics } from './cloudSync';
import type { IndexedTopicSummary, MasteredTopicEntry } from '../types/enem';

test('makeMasteryTopicKey generates stable Firestore-safe slugs', () => {
  assert.equal(makeMasteryTopicKey('Progressão Aritmética'), 'progressao_aritmetica');
  assert.equal(makeMasteryTopicKey('  Porcentagem & Razão! '), 'porcentagem_razao');
  assert.match(makeMasteryTopicKey('Ética / Filosofia Política'), /^[a-zA-Z0-9_-]{1,128}$/);
  assert.equal(makeMasteryTopicKey('   '), 'assunto_enem');
});

test('calculateMasteryXp awards base XP + recall accuracy bonus + Feynman bonus', () => {
  assert.equal(calculateMasteryXp(0, false), BASE_MASTERY_XP);
  assert.equal(calculateMasteryXp(1, false), BASE_MASTERY_XP + 10);
  assert.equal(calculateMasteryXp(2, false), BASE_MASTERY_XP + 20);
  assert.equal(calculateMasteryXp(2, true), BASE_MASTERY_XP + 20 + FEYNMAN_BONUS_XP);
  assert.equal(calculateMasteryXp(99, true), BASE_MASTERY_XP + 20 + FEYNMAN_BONUS_XP);
});

test('calculateTotalMasteryXp sums positive XP across entries', () => {
  const entries: MasteredTopicEntry[] = [
    {
      topicKey: 'progressao_aritmetica',
      topic: 'Progressão Aritmética',
      discipline: 'matematica',
      xpEarned: 170,
      recallScore: 2,
      feynmanCompleted: true,
      feynmanSolid: true,
      masteredAt: 1000,
    },
    {
      topicKey: 'eletroquimica',
      topic: 'Eletroquímica',
      discipline: 'ciencias-natureza',
      xpEarned: 110,
      recallScore: 1,
      feynmanCompleted: false,
      feynmanSolid: false,
      masteredAt: 2000,
    },
  ];
  assert.equal(calculateTotalMasteryXp(entries), 280);
});

test('groupHighIncidenceTopicsByArea groups catalog items and falls back cleanly for missing areas', () => {
  const catalog: IndexedTopicSummary[] = [
    { topic: 'Porcentagem', area: 'matematica', count: 42, minYear: 2015, maxYear: 2023 },
    { topic: 'Geometria Espacial', area: 'matematica', count: 38, minYear: 2015, maxYear: 2023 },
    { topic: 'Ecologia', area: 'ciencias-natureza', count: 50, minYear: 2015, maxYear: 2023 },
  ];

  const grouped = groupHighIncidenceTopicsByArea(catalog, 4);
  assert.equal(grouped.matematica.length, 2);
  assert.equal(grouped.matematica[0].topic, 'Porcentagem');
  assert.equal(grouped['ciencias-natureza'][0].count, 50);
  // Missing areas in partial catalog receive curated fallback topics
  assert.equal(grouped['ciencias-humanas'].length, 4);
  assert.equal(grouped.linguagens.length, 4);
});

test('normalizeMasteryTrail safely sanitizes Gemini JSON and strips step numbering prefixes', () => {
  const raw = {
    topic: 'Progressão Aritmética',
    discipline: 'matematica',
    tagline: 'Crescimento constante que cai todo ano.',
    stage1: {
      intuition: 'É somar sempre o mesmo passo.',
      everydayAnalogy: { title: 'Degraus', description: 'Cada degrau sobe igual.' },
      mentalMapNodes: [
        { concept: 'Razão r', connection: 'Diferença constante entre termos vizinhos.' },
      ],
      howEnemCharges: {
        pattern: 'Tabelas de crescimento mensal.',
        classicTrap: 'Esquecer de subtrair 1 em (n - 1).',
      },
    },
    stage2: {
      pillars: [
        {
          title: 'Termo Geral',
          expression: 'a_n = a_1 + (n - 1) * r',
          explanation: 'Você parte do primeiro termo e dá (n - 1) saltos de tamanho r.',
          parts: [
            { symbol: 'a_1', meaning: 'Primeiro termo' },
            { symbol: 'r', meaning: 'Razão constante' },
          ],
        },
      ],
      workedExample: {
        scenario: 'Economia de R$ 50 no 1º mês, aumentando R$ 10 por mês.',
        steps: ['1. Identifique a_1 = 50 e r = 10.', '2) Aplique para n = 6.'],
        finalAnswer: 'R$ 100 no 6º mês.',
      },
    },
    stage3: {
      recallQuestions: [
        {
          question: 'Se a razão r é negativa, a PA é:',
          options: [
            { letter: 'A', text: 'Crescente' },
            { letter: 'B', text: 'Decrescente' },
            { letter: 'C', text: 'Constante' },
            { letter: 'D', text: 'Geométrica' },
          ],
          correctLetter: 'b',
          feedbackCorrect: 'Correto! Somar um valor negativo reduz os termos.',
          feedbackWrong: 'Com r < 0, cada termo é menor que o anterior.',
        },
      ],
      feynmanPrompt: 'Explique por que multiplicamos r por (n - 1).',
    },
  };

  const trail = normalizeMasteryTrail(raw, 'PA');
  assert.equal(trail.topic, 'Progressão Aritmética');
  assert.equal(trail.discipline, 'matematica');
  assert.equal(trail.stage2.workedExample.steps[0], 'Identifique a_1 = 50 e r = 10.');
  assert.equal(trail.stage2.workedExample.steps[1], 'Aplique para n = 6.');
  assert.equal(trail.stage3.recallQuestions[0].correctLetter, 'B');
  assert.equal(trail.stage3.recallQuestions[0].options.length, 4);
});

test('normalizeFeynmanEvaluation normalizes status aliases cleanly', () => {
  const solid = normalizeFeynmanEvaluation({ status: 'sólido', headline: 'Mandou bem' });
  assert.equal(solid.status, 'solid');
  assert.equal(solid.headline, 'Mandou bem');

  const gap = normalizeFeynmanEvaluation({ status: 'lacuna' });
  assert.equal(gap.status, 'gap');
  assert.ok(gap.suggestedModelAnswer.length > 0);
});

test('mergeMasteredTopics preserves highest XP and Feynman flags across local and cloud', () => {
  const local: MasteredTopicEntry[] = [
    {
      topicKey: 'era_vargas',
      topic: 'Era Vargas',
      discipline: 'ciencias-humanas',
      xpEarned: 170,
      recallScore: 2,
      feynmanCompleted: true,
      feynmanSolid: true,
      masteredAt: 2000,
    },
  ];
  const cloud: MasteredTopicEntry[] = [
    {
      topicKey: 'era_vargas',
      topic: 'Era Vargas',
      discipline: 'ciencias-humanas',
      xpEarned: 110,
      recallScore: 1,
      feynmanCompleted: false,
      feynmanSolid: false,
      masteredAt: 1000,
    },
    {
      topicKey: 'ecologia',
      topic: 'Ecologia',
      discipline: 'ciencias-natureza',
      xpEarned: 120,
      recallScore: 2,
      feynmanCompleted: false,
      feynmanSolid: false,
      masteredAt: 1500,
    },
  ];

  const merged = mergeMasteredTopics(local, cloud);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].topicKey, 'era_vargas');
  assert.equal(merged[0].xpEarned, 170);
  assert.equal(merged[0].feynmanCompleted, true);
  assert.equal(merged[1].topicKey, 'ecologia');
});
