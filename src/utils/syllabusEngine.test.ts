import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSyllabusProgress,
  countSyllabusTopicsInIndex,
  ENEM_SYLLABUS,
  findMatchingSyllabusTopicIds,
  resolveCompletedSyllabusIds,
} from './syllabusEngine';
import type { MasteredTopicEntry, SemanticIndexItem } from '../types/enem';

test('ENEM_SYLLABUS covers all 4 areas, sub-disciplines, and 80/20 high-incidence topics with unique IDs', () => {
  const ids = new Set(ENEM_SYLLABUS.map((t) => t.id));
  assert.equal(ids.size, ENEM_SYLLABUS.length);
  assert.ok(ENEM_SYLLABUS.length >= 40);

  const areas = new Set(ENEM_SYLLABUS.map((t) => t.area));
  assert.deepEqual(
    areas,
    new Set(['matematica', 'ciencias-natureza', 'ciencias-humanas', 'linguagens'])
  );

  const subs = new Set(ENEM_SYLLABUS.map((t) => t.subDiscipline));
  for (const required of ['fisica', 'quimica', 'biologia', 'historia', 'geografia', 'filosofia', 'sociologia', 'literatura', 'gramatica-interpretacao']) {
    assert.ok(subs.has(required as never), `missing sub-discipline ${required}`);
  }

  const highCount = ENEM_SYLLABUS.filter((t) => t.highIncidence).length;
  assert.ok(highCount >= 20, 'should flag core 80/20 high-incidence topics');
});

test('countSyllabusTopicsInIndex counts unique official questions per syllabus topic scoped by area', () => {
  const sampleItems: SemanticIndexItem[] = [
    {
      year: 2023,
      index: 140,
      area: 'matematica',
      assuntos: ['Porcentagem', 'Razão e Proporção'],
      nivel_tri: 'Fácil',
      habilidade_inep: 'H15',
    },
    {
      year: 2022,
      index: 151,
      area: 'matematica',
      assuntos: ['Porcentagem', 'Descontos e Acréscimos'],
      nivel_tri: 'Fácil',
      habilidade_inep: 'H23',
    },
    {
      year: 2022,
      index: 113,
      area: 'ciencias-natureza',
      assuntos: ['Eletroquímica', 'Oxirredução'],
      nivel_tri: 'Fácil',
      habilidade_inep: 'H15',
    },
    {
      year: 2022,
      index: 81,
      area: 'ciencias-humanas',
      assuntos: ['Era Vargas', 'DIP'],
      nivel_tri: 'Fácil',
      habilidade_inep: 'H18',
    },
  ];

  const counts = countSyllabusTopicsInIndex(sampleItems);
  const pctTopic = ENEM_SYLLABUS.find((t) => t.title.includes('Porcentagem'));
  const eletroTopic = ENEM_SYLLABUS.find((t) => t.title.includes('Eletroquímica'));
  const vargasTopic = ENEM_SYLLABUS.find((t) => t.title.includes('Era Vargas'));

  assert.ok(pctTopic && eletroTopic && vargasTopic);
  assert.equal(counts[pctTopic.id], 2);
  assert.equal(counts[eletroTopic.id], 1);
  assert.equal(counts[vargasTopic.id], 1);
});

test('resolveCompletedSyllabusIds merges manual checks and Trilhas de Domínio history while honoring dismissals', () => {
  const vargasTopic = ENEM_SYLLABUS.find((t) => t.title.includes('Era Vargas'))!;
  const eletroTopic = ENEM_SYLLABUS.find((t) => t.title.includes('Eletroquímica'))!;

  const mastered: MasteredTopicEntry[] = [
    {
      topicKey: 'era_vargas',
      topic: 'Era Vargas',
      discipline: 'ciencias-humanas',
      xpEarned: 150,
      recallScore: 2,
      feynmanCompleted: true,
      feynmanSolid: true,
      masteredAt: Date.now(),
    },
  ];

  assert.ok(findMatchingSyllabusTopicIds('Era Vargas').includes(vargasTopic.id));

  const merged = resolveCompletedSyllabusIds([eletroTopic.id], mastered);
  assert.equal(merged.has(eletroTopic.id), true);
  assert.equal(merged.has(vargasTopic.id), true);

  const withDismissal = resolveCompletedSyllabusIds([eletroTopic.id], mastered, [vargasTopic.id]);
  assert.equal(withDismissal.has(eletroTopic.id), true);
  assert.equal(withDismissal.has(vargasTopic.id), false);
});

test('calculateSyllabusProgress computes overall, 80/20, area, and sub-discipline percentages accurately', () => {
  const mathTopics = ENEM_SYLLABUS.filter((t) => t.area === 'matematica');
  const completed = new Set(mathTopics.map((t) => t.id));

  const progress = calculateSyllabusProgress(completed);
  assert.equal(progress.byArea.matematica.percent, 100);
  assert.equal(progress.byArea['ciencias-natureza'].percent, 0);
  assert.equal(progress.overall.completed, mathTopics.length);
  assert.equal(progress.overall.total, ENEM_SYLLABUS.length);
  assert.ok(progress.highIncidence.completed > 0);
});
