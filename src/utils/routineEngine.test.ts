import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateEnemRoutine,
  getEffectiveRoutineWeights,
  getPriorityAreasForRoutine,
} from './routineEngine';
import { ENEM_SYLLABUS } from './syllabusEngine';
import type { TargetCourseConfig } from '../types/enem';

test('generateEnemRoutine covers every syllabus topic in calm 3-4 topic weeks without asking for hours', () => {
  const config: TargetCourseConfig = {
    sisuProfile: 'geral',
    examDateIso: '2026-11-01',
    updatedAt: 1000,
  };
  const now = new Date(2026, 2, 1); // March 1 (~35 weeks before ENEM)
  const routine = generateEnemRoutine(config, new Set(), now);

  assert.equal(routine.topicsPerWeek, 3);
  assert.ok(routine.weeks.length >= 16);

  const flattened = routine.weeks.flatMap((w) => w.topics);
  assert.equal(flattened.length, ENEM_SYLLABUS.length);
  const uniqueIds = new Set(flattened.map((t) => t.id));
  assert.equal(uniqueIds.size, ENEM_SYLLABUS.length);

  for (const week of routine.weeks) {
    assert.ok(
      week.topics.length >= 2 && week.topics.length <= 4,
      `Expected calm week size (2-4), got ${week.topics.length} in week ${week.weekNumber}`
    );
  }
});

test('generateEnemRoutine schedules ALL high-incidence 80/20 topics before complementary topics', () => {
  const config: TargetCourseConfig = {
    sisuProfile: 'medicina',
    examDateIso: '2026-11-01',
    updatedAt: 1000,
  };
  const routine = generateEnemRoutine(config, new Set(), new Date(2026, 4, 1));
  const flattened = routine.weeks.flatMap((w) => w.topics);

  const firstComplementaryIdx = flattened.findIndex((t) => !t.highIncidence);
  const lastHighIncidenceIdx = flattened.reduce(
    (last, t, idx) => (t.highIncidence ? idx : last),
    -1
  );

  assert.ok(firstComplementaryIdx > lastHighIncidenceIdx);
});

test('generateEnemRoutine gives higher early frequency to Medicina and Manual Priority areas', () => {
  const medConfig: TargetCourseConfig = {
    sisuProfile: 'medicina',
    examDateIso: '2026-11-01',
    updatedAt: 1000,
  };
  const medRoutine = generateEnemRoutine(medConfig, new Set(), new Date(2026, 2, 1));
  const medFirst4Weeks = medRoutine.weeks.slice(0, 4).flatMap((w) => w.topics);
  const medNatCount = medFirst4Weeks.filter((t) => t.area === 'ciencias-natureza').length;
  const medLingCount = medFirst4Weeks.filter((t) => t.area === 'linguagens').length;
  assert.ok(medNatCount > medLingCount, 'Medicina should prioritize Natureza over Linguagens early');

  const manualHumConfig: TargetCourseConfig = {
    sisuProfile: 'geral',
    manualPriorityArea: 'ciencias-humanas',
    examDateIso: '2026-11-01',
    updatedAt: 1000,
  };
  assert.deepEqual(getPriorityAreasForRoutine(manualHumConfig), ['ciencias-humanas']);
  assert.equal(getEffectiveRoutineWeights(manualHumConfig)['ciencias-humanas'], 6);

  const manualRoutine = generateEnemRoutine(manualHumConfig, new Set(), new Date(2026, 2, 1));
  const week1DistinctAreas = new Set(manualRoutine.weeks[0].topics.map((t) => t.area));
  assert.ok(
    week1DistinctAreas.size >= 2,
    'Week 1 should smoothly interleave prioritized area with another area'
  );
  const manualFirst4Weeks = manualRoutine.weeks.slice(0, 4).flatMap((w) => w.topics);
  const humCount = manualFirst4Weeks.filter((t) => t.area === 'ciencias-humanas').length;
  const matCount = manualFirst4Weeks.filter((t) => t.area === 'matematica').length;
  assert.ok(humCount > matCount, 'Manual priority Humanas should lead early weeks');
});

test('generateEnemRoutine scales gently to 4 topics/week when exam is closer than 21 weeks', () => {
  const config: TargetCourseConfig = {
    sisuProfile: 'engenharias',
    examDateIso: '2026-11-01',
    updatedAt: 1000,
  };
  const closeDate = new Date(2026, 6, 15); // ~15 weeks before ENEM
  const routine = generateEnemRoutine(config, new Set(), closeDate);
  assert.equal(routine.topicsPerWeek, 4);
  assert.equal(routine.weeks[0].topics.length, 4);
});

test('generateEnemRoutine tracks per-week completion accurately', () => {
  const config: TargetCourseConfig = {
    sisuProfile: 'geral',
    examDateIso: '2026-11-01',
    updatedAt: 1000,
  };
  const initial = generateEnemRoutine(config, new Set(), new Date(2026, 2, 1));
  const week1Ids = new Set(initial.weeks[0].topics.map((t) => t.id));
  const updated = generateEnemRoutine(config, week1Ids, new Date(2026, 2, 1));

  assert.equal(updated.weeks[0].isCompleted, true);
  assert.equal(updated.weeks[0].completedCount, updated.weeks[0].totalCount);
  assert.equal(updated.weeks[1].isCompleted, false);
});
