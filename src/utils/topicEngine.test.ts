import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateQuestionAgainstKeywords,
  expandTopicWithDictionary,
  filterAndRankOfficialQuestionsByKeywords,
  inferDisciplineFromTopic,
  normalizeText,
  scoreQuestionRelevanceToTopic,
} from './topicEngine';
import { FALLBACK_ENEM_QUESTIONS } from '../data/fallbackQuestions';
import type { EnemQuestion } from '../types/enem';

function makeMockQuestion(overrides: Partial<EnemQuestion>): EnemQuestion {
  return {
    id: overrides.id ?? 'mock-1',
    title: overrides.title ?? 'Questão Teste - ENEM 2023',
    index: overrides.index ?? 1,
    year: overrides.year ?? 2023,
    discipline: overrides.discipline ?? 'matematica',
    language: null,
    context: overrides.context ?? '',
    files: [],
    alternativesIntroduction: overrides.alternativesIntroduction ?? '',
    correctAlternative: 'A',
    alternatives: [
      { letter: 'A', text: '10', file: null, isCorrect: true },
      { letter: 'B', text: '20', file: null, isCorrect: false },
      { letter: 'C', text: '30', file: null, isCorrect: false },
      { letter: 'D', text: '40', file: null, isCorrect: false },
      { letter: 'E', text: '50', file: null, isCorrect: false },
    ],
  };
}

test('normalizeText strips accents and lowercases Portuguese strings', () => {
  assert.equal(normalizeText('Progressão Aritmética'), 'progressao aritmetica');
  assert.equal(normalizeText('  Figuras de Linguagem  '), 'figuras de linguagem');
});

test('inferDisciplineFromTopic maps micro-topics to the right ENEM discipline', () => {
  assert.equal(inferDisciplineFromTopic('Progressão Aritmética'), 'matematica');
  assert.equal(inferDisciplineFromTopic('Estequiometria e molaridade'), 'ciencias-natureza');
  assert.equal(inferDisciplineFromTopic('Eletroquímica'), 'ciencias-natureza');
  assert.equal(inferDisciplineFromTopic('Era Vargas e trabalhismo'), 'ciencias-humanas');
  assert.equal(inferDisciplineFromTopic('Figuras de Linguagem'), 'linguagens');
  assert.equal(inferDisciplineFromTopic('Eletrodinâmica'), 'ciencias-natureza');
});

test('expandTopicWithDictionary expands ENEM topics into 8-14 real stem keywords and symbols', () => {
  const pct = expandTopicWithDictionary('Porcentagem e Razão');
  assert.equal(pct.discipline, 'matematica');
  assert.ok(pct.keywords.length >= 8);
  assert.ok(pct.keywords.includes('%'));
  assert.ok(pct.keywords.includes('desconto'));

  const vargas = expandTopicWithDictionary('Era Vargas');
  assert.equal(vargas.discipline, 'ciencias-humanas');
  assert.ok(vargas.keywords.includes('getulio'));
  assert.ok(vargas.keywords.includes('estado novo'));

  const electro = expandTopicWithDictionary('Eletroquímica');
  assert.equal(electro.discipline, 'ciencias-natureza');
  assert.ok(electro.keywords.includes('pilha'));
  assert.ok(electro.keywords.includes('eletrolise'));
});

test('evaluateQuestionAgainstKeywords matches symbols accurately and respects short-token boundaries', () => {
  const pctQuestion = makeMockQuestion({
    context: 'Uma loja anunciou desconto de 25% sobre o valor proporcional à taxa mensal.',
    alternativesIntroduction: 'Qual é a razão final entre os preços?',
  });

  const evalPct = evaluateQuestionAgainstKeywords(pctQuestion, 'Porcentagem e Razão', [
    '%',
    'desconto',
    'proporcional',
    'taxa',
    'razao',
  ]);
  assert.equal(evalPct.matchedKeywords.length, 5);
  assert.ok(evalPct.score >= 12);

  // Short token "pa" must NOT falsely match "para" or "papel"
  const nonPaQuestion = makeMockQuestion({
    context: 'Um estudante comprou papel para desenhar um triângulo equilátero.',
    alternativesIntroduction: 'Qual é a área da figura?',
  });
  const evalPa = evaluateQuestionAgainstKeywords(nonPaQuestion, 'PA', ['pa', 'progressao']);
  assert.equal(evalPa.matchedKeywords.length, 0);
  assert.equal(evalPa.score, 0);
});

test('filterAndRankOfficialQuestionsByKeywords excludes off-topic questions and ranks highest relevance first', () => {
  const highMatch = makeMockQuestion({
    id: 'high',
    year: 2021,
    context: 'Um comerciante aplicou desconto de 20% e depois um acréscimo proporcional à taxa.',
    alternativesIntroduction: 'Qual foi o percentual final?',
  });
  const singleMatch = makeMockQuestion({
    id: 'single',
    year: 2023,
    context: 'A chance de retirar uma bolinha preta é de 25%.',
    alternativesIntroduction: 'Qual é o número mínimo de bolinhas?',
  });
  const offTopic = makeMockQuestion({
    id: 'off',
    year: 2023,
    context: 'Um terreno retangular tem lados medindo 12 metros e 8 metros.',
    alternativesIntroduction: 'Qual é o perímetro do terreno?',
  });

  const expansion = expandTopicWithDictionary('Porcentagem e Razão');
  const ranked = filterAndRankOfficialQuestionsByKeywords(
    [offTopic, singleMatch, highMatch],
    'Porcentagem e Razão',
    expansion.keywords
  );

  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].question.id, 'high');
  assert.equal(ranked[1].question.id, 'single');
  assert.ok(!ranked.some((r) => r.question.id === 'off'));
});

test('scoreQuestionRelevanceToTopic ranks directly matching ENEM questions higher', () => {
  const scores = FALLBACK_ENEM_QUESTIONS.map((q) => ({
    id: q.id,
    discipline: q.discipline,
    score: scoreQuestionRelevanceToTopic(q, 'Porcentagem'),
  })).sort((a, b) => b.score - a.score);

  assert.ok(scores[0].score > 0);
  assert.equal(scores[0].discipline, 'matematica');
});
