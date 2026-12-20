import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_WEEKLY_FOCUS_TOPICS,
  addDaysFromStartOfDay,
  addTopicToWeeklyFocus,
  buildInterleavedQuestionQueue,
  buildMicroReviewQueue,
  computeNextSpacedRepetitionStep,
  formatDaysSinceStudied,
  getRadarCycleLabel,
  getRadarOverview,
  getSuggestedFocusTopics,
  isPriorityAreaForCourse,
  recordTopicPerformanceInRadar,
  registerTopicStudiedInRadar,
  removeTopicFromWeeklyFocus,
  summarizeSessionByTopic,
  syllabusTopicToFocusItem,
} from './learningCycleEngine';
import { ENEM_SYLLABUS } from './syllabusEngine';
import type { ReviewRadarEntry, SemanticIndexItem, WeeklyFocusItem } from '../types/enem';

const NOW = new Date(2026, 4, 15, 10, 0, 0).getTime(); // 15 May 2026 10:00 local

test('Weekly Focus enforces max 4 active topics, deduplicates, and removes cleanly', () => {
  let list: WeeklyFocusItem[] = [];
  for (let i = 0; i < 4; i += 1) {
    const res = addTopicToWeeklyFocus(list, syllabusTopicToFocusItem(ENEM_SYLLABUS[i], NOW + i));
    assert.equal(res.status, 'added');
    list = res.next;
  }
  assert.equal(list.length, MAX_WEEKLY_FOCUS_TOPICS);

  // Duplicate attempt
  const dup = addTopicToWeeklyFocus(list, syllabusTopicToFocusItem(ENEM_SYLLABUS[0], NOW));
  assert.equal(dup.status, 'already-active');
  assert.equal(dup.next.length, 4);

  // 5th topic blocked gracefully
  const fifth = addTopicToWeeklyFocus(list, syllabusTopicToFocusItem(ENEM_SYLLABUS[5], NOW));
  assert.equal(fifth.status, 'limit-reached');
  assert.equal(fifth.next.length, 4);

  // Remove opens slot
  const afterRemove = removeTopicFromWeeklyFocus(list, ENEM_SYLLABUS[1].id);
  assert.equal(afterRemove.length, 3);
  const reAdd = addTopicToWeeklyFocus(afterRemove, syllabusTopicToFocusItem(ENEM_SYLLABUS[5], NOW));
  assert.equal(reAdd.status, 'added');
  assert.equal(reAdd.next.length, 4);
});

test('Target course highlights priority areas and ranks High-Incidence suggestions accordingly', () => {
  assert.equal(isPriorityAreaForCourse('ciencias-natureza', 'medicina'), true);
  assert.equal(isPriorityAreaForCourse('ciencias-humanas', 'medicina'), false);
  assert.equal(isPriorityAreaForCourse('matematica', 'geral'), false);

  const medSuggestions = getSuggestedFocusTopics([], new Set(), 'medicina', 6);
  assert.equal(medSuggestions.length, 6);
  assert.equal(medSuggestions[0].area, 'ciencias-natureza');
  assert.equal(medSuggestions[0].highIncidence, true);

  const lawSuggestions = getSuggestedFocusTopics([], new Set(), 'direito', 6);
  assert.equal(lawSuggestions[0].area, 'ciencias-humanas');
});

test('Forgetting Curve Radar progresses 2d -> 7d -> 21d on >=60% and forces 1d reinforcement on <60%', () => {
  const topic = ENEM_SYLLABUS[0];

  // Initial completion from Focus -> Cycle 1 (2 days)
  const initial = registerTopicStudiedInRadar([], {
    topicId: topic.id,
    title: topic.title,
    searchQuery: topic.searchQuery,
    area: topic.area,
    subDisciplineLabel: topic.subDisciplineLabel,
  }, NOW);
  assert.equal(initial.updatedEntry.cycleStage, 1);
  assert.equal(initial.updatedEntry.intervalDays, 2);
  assert.equal(initial.updatedEntry.needsReinforcement, false);
  assert.equal(initial.updatedEntry.nextReviewAt, addDaysFromStartOfDay(NOW, 2));

  // Cycle 1 review with 80% -> advances to Cycle 2 (7 days)
  const afterCycle1 = recordTopicPerformanceInRadar(
    initial.next,
    {
      topicId: topic.id,
      title: topic.title,
      searchQuery: topic.searchQuery,
      area: topic.area,
      subDisciplineLabel: topic.subDisciplineLabel,
      correct: 4,
      total: 5,
    },
    addDaysFromStartOfDay(NOW, 2)
  );
  assert.equal(afterCycle1.accuracyPercent, 80);
  assert.equal(afterCycle1.updatedEntry.cycleStage, 2);
  assert.equal(afterCycle1.updatedEntry.intervalDays, 7);
  assert.equal(afterCycle1.updatedEntry.needsReinforcement, false);

  // Cycle 2 review with 100% -> advances to Cycle 3 (21 days)
  const afterCycle2 = recordTopicPerformanceInRadar(
    afterCycle1.next,
    {
      topicId: topic.id,
      title: topic.title,
      searchQuery: topic.searchQuery,
      area: topic.area,
      subDisciplineLabel: topic.subDisciplineLabel,
      correct: 5,
      total: 5,
    },
    addDaysFromStartOfDay(NOW, 9)
  );
  assert.equal(afterCycle2.updatedEntry.cycleStage, 3);
  assert.equal(afterCycle2.updatedEntry.intervalDays, 21);
  assert.equal(getRadarCycleLabel(afterCycle2.updatedEntry), 'Revisão de 21 dias');

  // Dynamic adjustment: <60% drops back to 1 day + Reforço Necessário
  const afterDrop = recordTopicPerformanceInRadar(
    afterCycle2.next,
    {
      topicId: topic.id,
      title: topic.title,
      searchQuery: topic.searchQuery,
      area: topic.area,
      subDisciplineLabel: topic.subDisciplineLabel,
      correct: 2,
      total: 5,
    },
    addDaysFromStartOfDay(NOW, 30)
  );
  assert.equal(afterDrop.accuracyPercent, 40);
  assert.equal(afterDrop.updatedEntry.cycleStage, 1);
  assert.equal(afterDrop.updatedEntry.intervalDays, 1);
  assert.equal(afterDrop.updatedEntry.needsReinforcement, true);
  assert.equal(getRadarCycleLabel(afterDrop.updatedEntry), 'Reforço de 1 dia');

  // Recovery from reinforcement with >=60% progresses to 7 days and clears reinforcement flag
  const stepAfterRecovery = computeNextSpacedRepetitionStep(afterDrop.updatedEntry, 80);
  assert.equal(stepAfterRecovery.needsReinforcement, false);
  assert.equal(stepAfterRecovery.cycleStage, 2);
  assert.equal(stepAfterRecovery.intervalDays, 7);
});

test('getRadarOverview prioritizes reinforcement items first in dueToday and separates upcoming', () => {
  const entries: ReviewRadarEntry[] = [
    {
      topicId: 't_normal_due',
      title: 'Eletroquímica',
      searchQuery: 'Eletroquímica',
      area: 'ciencias-natureza',
      subDisciplineLabel: 'Química',
      lastStudiedAt: addDaysFromStartOfDay(NOW, -7),
      nextReviewAt: addDaysFromStartOfDay(NOW, 0),
      cycleStage: 2,
      intervalDays: 7,
      lastAccuracy: 80,
      needsReinforcement: false,
      reviewCount: 1,
    },
    {
      topicId: 't_reinforce_due',
      title: 'Progressão Aritmética',
      searchQuery: 'Progressão Aritmética',
      area: 'matematica',
      subDisciplineLabel: 'Álgebra e Funções',
      lastStudiedAt: addDaysFromStartOfDay(NOW, -1),
      nextReviewAt: addDaysFromStartOfDay(NOW, 0),
      cycleStage: 1,
      intervalDays: 1,
      lastAccuracy: 40,
      needsReinforcement: true,
      reviewCount: 1,
    },
    {
      topicId: 't_future',
      title: 'Era Vargas',
      searchQuery: 'Era Vargas',
      area: 'ciencias-humanas',
      subDisciplineLabel: 'História',
      lastStudiedAt: NOW,
      nextReviewAt: addDaysFromStartOfDay(NOW, 7),
      cycleStage: 2,
      intervalDays: 7,
      lastAccuracy: 100,
      needsReinforcement: false,
      reviewCount: 2,
    },
  ];

  const overview = getRadarOverview(entries, NOW);
  assert.equal(overview.dueToday.length, 2);
  assert.equal(overview.dueToday[0].topicId, 't_reinforce_due');
  assert.equal(overview.dueToday[1].topicId, 't_normal_due');
  assert.equal(overview.upcoming.length, 1);
  assert.equal(overview.upcoming[0].topicId, 't_future');
  assert.equal(overview.reinforcementCount, 1);
  assert.equal(formatDaysSinceStudied(entries[0].lastStudiedAt, NOW), 'Estudado há 7 dias');
  assert.equal(formatDaysSinceStudied(entries[1].lastStudiedAt, NOW), 'Estudado há 1 dia');
});

test('buildInterleavedQuestionQueue produces 12-15 unique truly interleaved official items across focus topics', () => {
  const focus = [
    syllabusTopicToFocusItem(ENEM_SYLLABUS[0], NOW), // Razão e Proporção (matematica)
    syllabusTopicToFocusItem(ENEM_SYLLABUS[1], NOW), // Porcentagem (matematica)
    syllabusTopicToFocusItem(ENEM_SYLLABUS[13], NOW), // Cinemática / Física (ciencias-natureza)
  ];

  const mockIndex: SemanticIndexItem[] = [];
  for (let i = 1; i <= 8; i += 1) {
    mockIndex.push({
      year: 2023,
      index: 135 + i,
      area: 'matematica',
      assuntos: ['Razão e Proporção', 'Regra de Três'],
      nivel_tri: 'Fácil',
      habilidade_inep: 'H12 - Competência 3',
    });
    mockIndex.push({
      year: 2022,
      index: 135 + i,
      area: 'matematica',
      assuntos: ['Porcentagem e Razão', 'Juros'],
      nivel_tri: 'Médio',
      habilidade_inep: 'H13 - Competência 3',
    });
    mockIndex.push({
      year: 2021,
      index: 90 + i,
      area: 'ciencias-natureza',
      assuntos: [focus[2].searchQuery, focus[2].title],
      nivel_tri: 'Médio',
      habilidade_inep: 'H20 - Competência 6',
    });
  }

  const queue = buildInterleavedQuestionQueue(focus, mockIndex);
  assert.equal(queue.length, 15);

  // Zero duplicates
  const keys = new Set(queue.map((q) => `${q.year}-${q.index}`));
  assert.equal(keys.size, 15);

  // Strict interleaving: adjacent items never share sourceTopicId
  for (let i = 1; i < queue.length; i += 1) {
    assert.notEqual(queue[i].sourceTopicId, queue[i - 1].sourceTopicId);
  }

  // Micro-review builds exact 5-question battery
  const micro = buildMicroReviewQueue(focus[0], mockIndex, 5);
  assert.equal(micro.length, 5);
  assert.ok(micro.every((item) => item.sourceTopicId === focus[0].topicId));
});

test('summarizeSessionByTopic calculates per-topic accuracy and flags reinforcement below 60%', () => {
  const breakdown = summarizeSessionByTopic(
    [
      { sourceTopicId: 'a', sourceTopicTitle: 'Porcentagem', sourceArea: 'matematica', isCorrect: true },
      { sourceTopicId: 'a', sourceTopicTitle: 'Porcentagem', sourceArea: 'matematica', isCorrect: true },
      { sourceTopicId: 'a', sourceTopicTitle: 'Porcentagem', sourceArea: 'matematica', isCorrect: false },
      { sourceTopicId: 'b', sourceTopicTitle: 'Eletroquímica', sourceArea: 'ciencias-natureza', isCorrect: false },
      { sourceTopicId: 'b', sourceTopicTitle: 'Eletroquímica', sourceArea: 'ciencias-natureza', isCorrect: true },
      { sourceTopicId: 'b', sourceTopicTitle: 'Eletroquímica', sourceArea: 'ciencias-natureza', isCorrect: false },
    ],
    []
  );

  const a = breakdown.find((x) => x.topicId === 'a')!;
  const b = breakdown.find((x) => x.topicId === 'b')!;
  assert.equal(a.accuracyPercent, 67);
  assert.equal(a.needsReinforcement, false);
  assert.equal(a.nextIntervalDays, 2);

  assert.equal(b.accuracyPercent, 33);
  assert.equal(b.needsReinforcement, true);
  assert.equal(b.nextIntervalDays, 1);
});
