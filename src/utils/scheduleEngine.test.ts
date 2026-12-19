import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWeightedAreaSequence,
  calculateEnemCountdown,
  createDefaultScheduleConfig,
  formatDurationMinutes,
  generateWeeklySchedule,
  getDefaultEnemExamDateIso,
  getFirstSundayOfNovemberIso,
  SISU_PROFILES,
} from './scheduleEngine';
import { ENEM_SYLLABUS } from './syllabusEngine';

test('getFirstSundayOfNovemberIso and getDefaultEnemExamDateIso compute exact ENEM Sunday dates', () => {
  // Nov 1, 2026 is a Sunday -> 2026-11-01
  assert.equal(getFirstSundayOfNovemberIso(2026), '2026-11-01');
  // Nov 1, 2027 is a Monday -> first Sunday is Nov 7, 2027
  assert.equal(getFirstSundayOfNovemberIso(2027), '2027-11-07');

  // On March 15, 2026 -> returns 2026-11-01
  assert.equal(getDefaultEnemExamDateIso(new Date(2026, 2, 15)), '2026-11-01');
  // On Dec 19, 2026 (after Nov 1, 2026) -> rolls cleanly to 2027-11-07
  assert.equal(getDefaultEnemExamDateIso(new Date(2026, 11, 19)), '2027-11-07');
});

test('calculateEnemCountdown calculates exact weeks and remaining days deterministically', () => {
  const now = new Date(2026, 9, 11); // Oct 11, 2026
  const countdown = calculateEnemCountdown('2026-11-01', now);
  assert.equal(countdown.daysRemaining, 21);
  assert.equal(countdown.weeksRemaining, 3);
  assert.equal(countdown.remainingDaysAfterWeeks, 0);
  assert.equal(countdown.isPast, false);
});

test('buildWeightedAreaSequence prioritizes higher SISU weights proportionally', () => {
  const medSlots = buildWeightedAreaSequence(SISU_PROFILES.medicina.weights, 18, 0);
  const natCount = medSlots.filter((a) => a === 'ciencias-natureza').length;
  const humCount = medSlots.filter((a) => a === 'ciencias-humanas').length;
  assert.ok(natCount > humCount, `expected Natureza (${natCount}) > Humanas (${humCount}) for Medicina`);

  const engSlots = buildWeightedAreaSequence(SISU_PROFILES.engenharias.weights, 18, 0);
  const mathCount = engSlots.filter((a) => a === 'matematica').length;
  const linCount = engSlots.filter((a) => a === 'linguagens').length;
  assert.ok(mathCount > linCount, `expected Matemática (${mathCount}) > Linguagens (${linCount}) for Engenharias`);
});

test('generateWeeklySchedule excludes completed syllabus topics, prioritizes 80/20, and shifts on Recalcular Rota', () => {
  const baseDate = new Date(2026, 4, 11); // Monday May 11, 2026
  const config = {
    ...createDefaultScheduleConfig(baseDate),
    sisuProfile: 'engenharias' as const,
    availableDays: [1, 3, 5] as Array<0 | 1 | 2 | 3 | 4 | 5 | 6>,
    dailyHours: 2,
  };

  const completed = new Set<string>([ENEM_SYLLABUS[0].id, ENEM_SYLLABUS[1].id]);
  const schedule1 = generateWeeklySchedule(config, completed, 3, ENEM_SYLLABUS, baseDate);

  assert.equal(schedule1.todayIsStudyDay, true);
  assert.equal(schedule1.todayMissions.length, 3);
  assert.equal(schedule1.weeklyHoursTotal, 6);
  assert.equal(schedule1.pendingTopicsCount, ENEM_SYLLABUS.length - 2);

  // Completed topics must NOT appear in scheduled tasks
  const allScheduledIds = schedule1.days
    .flatMap((d) => d.tasks)
    .map((t) => t.topicId)
    .filter(Boolean);
  assert.equal(allScheduledIds.includes(ENEM_SYLLABUS[0].id), false);
  assert.equal(allScheduledIds.includes(ENEM_SYLLABUS[1].id), false);

  // Recalcular Rota (rotationOffset + 1) changes upcoming mission order deterministically
  const schedule2 = generateWeeklySchedule(
    { ...config, rotationOffset: 1 },
    completed,
    3,
    ENEM_SYLLABUS,
    baseDate
  );
  assert.notEqual(schedule1.todayMissions[0]?.id, schedule2.todayMissions[0]?.id);
});

test('generateWeeklySchedule surfaces next study day missions cleanly when today is a rest day', () => {
  const sunday = new Date(2026, 4, 10); // Sunday
  const config = {
    ...createDefaultScheduleConfig(sunday),
    availableDays: [1, 2, 3, 4, 5] as Array<0 | 1 | 2 | 3 | 4 | 5 | 6>,
    dailyHours: 1.5,
  };
  const schedule = generateWeeklySchedule(config, new Set(), 0, ENEM_SYLLABUS, sunday);
  assert.equal(schedule.todayIsStudyDay, false);
  assert.equal(schedule.nextStudyDayLabel, 'Segunda-feira');
  assert.equal(schedule.todayMissions.length, 2);
  assert.equal(formatDurationMinutes(90), '1h30');
});
