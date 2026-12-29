import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AlternativeLetter,
  AttemptRecord,
  ConcreteDiscipline,
  DiagnosticFeedback,
  EnemAlternative,
  EssayWritingMode,
  GradedEssayEntry,
  MasteredTopicEntry,
  ReviewCycleStage,
  ReviewRadarEntry,
  SavedErrorEntry,
  SisuProfileId,
  StudyNoteCategory,
  StudyNoteEntry,
  TargetCourseConfig,
  TriLevel,
  WeeklyFocusItem,
} from '../types/enem';
import { makeMasteryTopicKey } from './masteryEngine';
import { MAX_WEEKLY_FOCUS_TOPICS } from './learningCycleEngine';
import { getDefaultEnemExamDateIso } from './scheduleEngine';
import { normalizeEssayCorrection } from './essayEngine';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function makeSafeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : 'item';
}

export function isValidBlueprintId(id: string): boolean {
  return SAFE_ID_REGEX.test(id);
}

function clampString(value: string | null | undefined, maxLength: number): string {
  if (!value) return '';
  return value.length > maxLength ? value.slice(0, maxLength) : value;
}

export function makeAttemptDocId(attempt: Pick<AttemptRecord, 'questionId' | 'timestamp'>): string {
  return makeSafeDocId(`${attempt.questionId}_${Math.floor(attempt.timestamp)}`);
}

export function makeSavedErrorDocId(questionId: string): string {
  return makeSafeDocId(questionId);
}

export function makeMasteredTopicDocId(topicOrKey: string): string {
  return makeSafeDocId(makeMasteryTopicKey(topicOrKey));
}

export function makeGradedEssayDocId(essayId: string): string {
  return makeSafeDocId(essayId);
}

export function makeStudyNoteDocId(noteId: string): string {
  return makeSafeDocId(noteId);
}

export function mergeStudyNotes(
  localNotes: StudyNoteEntry[],
  cloudNotes: StudyNoteEntry[]
): StudyNoteEntry[] {
  const byId = new Map<string, StudyNoteEntry>();
  for (const raw of [...cloudNotes, ...localNotes]) {
    const id = makeStudyNoteDocId(raw.id);
    const normalized: StudyNoteEntry = { ...raw, id };
    const existing = byId.get(id);
    if (!existing) {
      byId.set(id, normalized);
      continue;
    }
    if (
      normalized.updatedAt > existing.updatedAt ||
      (normalized.updatedAt === existing.updatedAt &&
        normalized.reviewCount > existing.reviewCount)
    ) {
      byId.set(id, normalized);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 250);
}

export function mergeGradedEssays(
  localEssays: GradedEssayEntry[],
  cloudEssays: GradedEssayEntry[]
): GradedEssayEntry[] {
  const byId = new Map<string, GradedEssayEntry>();
  for (const entry of [...cloudEssays, ...localEssays]) {
    const existing = byId.get(entry.id);
    if (!existing || entry.gradedAt > existing.gradedAt) {
      byId.set(entry.id, entry);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.gradedAt - a.gradedAt)
    .slice(0, 60);
}

/**
 * Mescla tentativas locais (LocalStorage) e na nuvem (Firestore) sem duplicar registros.
 */
export function mergeAttempts(
  localAttempts: AttemptRecord[],
  cloudAttempts: AttemptRecord[]
): AttemptRecord[] {
  const byKey = new Map<string, AttemptRecord>();

  for (const item of [...cloudAttempts, ...localAttempts]) {
    const key = `${item.questionId}:${item.timestamp}`;
    if (!byKey.has(key)) {
      byKey.set(key, item);
    }
  }

  return Array.from(byKey.values())
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-200);
}

/**
 * Mescla Caderno de Erros local e da nuvem preservando diagnósticos mais completos e datas recentes.
 */
export function mergeSavedErrors(
  localErrors: SavedErrorEntry[],
  cloudErrors: SavedErrorEntry[]
): SavedErrorEntry[] {
  const byQuestionId = new Map<string, SavedErrorEntry>();

  for (const entry of [...cloudErrors, ...localErrors]) {
    const existing = byQuestionId.get(entry.question.id);
    if (!existing) {
      byQuestionId.set(entry.question.id, entry);
      continue;
    }

    const existingHasDiag = Boolean(existing.diagnostic?.analise_erro);
    const incomingHasDiag = Boolean(entry.diagnostic?.analise_erro);

    if (!existingHasDiag && incomingHasDiag) {
      byQuestionId.set(entry.question.id, entry);
    } else if (existingHasDiag === incomingHasDiag && entry.savedAt > existing.savedAt) {
      byQuestionId.set(entry.question.id, entry);
    }
  }

  return Array.from(byQuestionId.values()).sort((a, b) => b.savedAt - a.savedAt);
}

/**
 * Mescla assuntos dominados do LocalStorage e Firestore preservando maior XP, conclusão Feynman e data recente.
 */
export function mergeMasteredTopics(
  localTopics: MasteredTopicEntry[],
  cloudTopics: MasteredTopicEntry[]
): MasteredTopicEntry[] {
  const byKey = new Map<string, MasteredTopicEntry>();

  for (const raw of [...cloudTopics, ...localTopics]) {
    const key = makeMasteredTopicDocId(raw.topicKey || raw.topic);
    const normalized: MasteredTopicEntry = { ...raw, topicKey: key };
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, normalized);
      continue;
    }

    byKey.set(key, {
      topicKey: key,
      topic: normalized.masteredAt >= existing.masteredAt ? normalized.topic : existing.topic,
      discipline:
        normalized.masteredAt >= existing.masteredAt ? normalized.discipline : existing.discipline,
      xpEarned: Math.max(existing.xpEarned, normalized.xpEarned),
      recallScore: Math.max(existing.recallScore, normalized.recallScore),
      feynmanCompleted: existing.feynmanCompleted || normalized.feynmanCompleted,
      feynmanSolid: existing.feynmanSolid || normalized.feynmanSolid,
      masteredAt: Math.max(existing.masteredAt, normalized.masteredAt),
    });
  }

  return Array.from(byKey.values()).sort((a, b) => b.masteredAt - a.masteredAt);
}

/**
 * Mescla o Foco da Semana local e da nuvem, deduplicando por topicId e limitando a 4 ativos.
 */
export function mergeWeeklyFocus(
  localItems: WeeklyFocusItem[],
  cloudItems: WeeklyFocusItem[]
): WeeklyFocusItem[] {
  const byId = new Map<string, WeeklyFocusItem>();
  for (const raw of [...cloudItems, ...localItems]) {
    const id = makeSafeDocId(raw.topicId);
    const normalized: WeeklyFocusItem = { ...raw, topicId: id };
    const existing = byId.get(id);
    if (!existing || normalized.addedAt > existing.addedAt) {
      byId.set(id, normalized);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.addedAt - a.addedAt)
    .slice(0, MAX_WEEKLY_FOCUS_TOPICS);
}

/**
 * Mescla o Radar de Revisão preservando o registro mais recente (lastStudiedAt / reviewCount) por tópico.
 */
export function mergeReviewRadar(
  localEntries: ReviewRadarEntry[],
  cloudEntries: ReviewRadarEntry[]
): ReviewRadarEntry[] {
  const byId = new Map<string, ReviewRadarEntry>();
  for (const raw of [...cloudEntries, ...localEntries]) {
    const id = makeSafeDocId(raw.topicId);
    const normalized: ReviewRadarEntry = { ...raw, topicId: id };
    const existing = byId.get(id);
    if (!existing) {
      byId.set(id, normalized);
      continue;
    }
    if (
      normalized.lastStudiedAt > existing.lastStudiedAt ||
      (normalized.lastStudiedAt === existing.lastStudiedAt &&
        normalized.reviewCount > existing.reviewCount)
    ) {
      byId.set(id, normalized);
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.nextReviewAt - b.nextReviewAt);
}

/**
 * Mescla a configuração de Curso Alvo preservando a atualização mais recente.
 */
export function mergeTargetCourse(
  localConfig: TargetCourseConfig,
  cloudConfig: TargetCourseConfig | null
): TargetCourseConfig {
  if (!cloudConfig) return localConfig;
  const localUpdated = typeof localConfig.updatedAt === 'number' ? localConfig.updatedAt : 0;
  const cloudUpdated = typeof cloudConfig.updatedAt === 'number' ? cloudConfig.updatedAt : 0;
  return cloudUpdated > localUpdated ? cloudConfig : localConfig;
}

export function buildWeeklyFocusFirestorePayload(uid: string, item: WeeklyFocusItem) {
  const topicId = makeSafeDocId(item.topicId);
  return {
    uid: makeSafeDocId(uid),
    topicId,
    title: clampString(item.title, 160) || 'Assunto ENEM',
    searchQuery: clampString(item.searchQuery || item.title, 160) || 'Assunto ENEM',
    area: item.area,
    subDisciplineLabel: clampString(item.subDisciplineLabel, 120) || 'ENEM',
    highIncidence: Boolean(item.highIncidence),
    addedAt: Math.max(1, Math.floor(item.addedAt || Date.now())),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function hydrateWeeklyFocusFromFirestore(
  docId: string,
  data: Record<string, unknown>
): WeeklyFocusItem {
  return {
    topicId: typeof data.topicId === 'string' && data.topicId ? data.topicId : docId,
    title: typeof data.title === 'string' && data.title ? data.title : docId,
    searchQuery:
      typeof data.searchQuery === 'string' && data.searchQuery
        ? data.searchQuery
        : typeof data.title === 'string'
        ? data.title
        : docId,
    area: (String(data.area ?? 'matematica') as ConcreteDiscipline),
    subDisciplineLabel:
      typeof data.subDisciplineLabel === 'string' && data.subDisciplineLabel
        ? data.subDisciplineLabel
        : 'ENEM',
    highIncidence: Boolean(data.highIncidence),
    addedAt: typeof data.addedAt === 'number' && data.addedAt > 0 ? data.addedAt : Date.now(),
  };
}

export function buildReviewRadarFirestorePayload(uid: string, entry: ReviewRadarEntry) {
  const topicId = makeSafeDocId(entry.topicId);
  const clampedStage: ReviewCycleStage =
    entry.cycleStage === 3 ? 3 : entry.cycleStage === 2 ? 2 : 1;
  const normalizedAccuracy =
    entry.lastAccuracy === null || typeof entry.lastAccuracy !== 'number'
      ? -1
      : Math.max(0, Math.min(100, Math.round(entry.lastAccuracy)));

  return {
    uid: makeSafeDocId(uid),
    topicId,
    title: clampString(entry.title, 160) || 'Assunto ENEM',
    searchQuery: clampString(entry.searchQuery || entry.title, 160) || 'Assunto ENEM',
    area: entry.area,
    subDisciplineLabel: clampString(entry.subDisciplineLabel, 120) || 'ENEM',
    lastStudiedAt: Math.max(1, Math.floor(entry.lastStudiedAt || Date.now())),
    nextReviewAt: Math.max(1, Math.floor(entry.nextReviewAt || Date.now())),
    cycleStage: clampedStage,
    intervalDays: Math.max(1, Math.min(30, Math.floor(entry.intervalDays || 2))),
    lastAccuracy: normalizedAccuracy,
    needsReinforcement: Boolean(entry.needsReinforcement),
    reviewCount: Math.max(0, Math.min(5000, Math.floor(entry.reviewCount || 0))),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function hydrateReviewRadarFromFirestore(
  docId: string,
  data: Record<string, unknown>
): ReviewRadarEntry {
  const rawStage = Number(data.cycleStage ?? 1);
  const cycleStage: ReviewCycleStage = rawStage === 3 ? 3 : rawStage === 2 ? 2 : 1;
  const rawAcc = typeof data.lastAccuracy === 'number' ? data.lastAccuracy : -1;
  return {
    topicId: typeof data.topicId === 'string' && data.topicId ? data.topicId : docId,
    title: typeof data.title === 'string' && data.title ? data.title : docId,
    searchQuery:
      typeof data.searchQuery === 'string' && data.searchQuery
        ? data.searchQuery
        : typeof data.title === 'string'
        ? data.title
        : docId,
    area: (String(data.area ?? 'matematica') as ConcreteDiscipline),
    subDisciplineLabel:
      typeof data.subDisciplineLabel === 'string' && data.subDisciplineLabel
        ? data.subDisciplineLabel
        : 'ENEM',
    lastStudiedAt:
      typeof data.lastStudiedAt === 'number' && data.lastStudiedAt > 0
        ? data.lastStudiedAt
        : Date.now(),
    nextReviewAt:
      typeof data.nextReviewAt === 'number' && data.nextReviewAt > 0
        ? data.nextReviewAt
        : Date.now(),
    cycleStage,
    intervalDays:
      typeof data.intervalDays === 'number' && data.intervalDays >= 1 ? data.intervalDays : 2,
    lastAccuracy: rawAcc >= 0 && rawAcc <= 100 ? rawAcc : null,
    needsReinforcement: Boolean(data.needsReinforcement),
    reviewCount: typeof data.reviewCount === 'number' && data.reviewCount >= 0 ? data.reviewCount : 0,
  };
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_SISU_PROFILES = new Set<SisuProfileId>([
  'medicina',
  'engenharias',
  'direito',
  'negocios',
  'geral',
]);

export function buildStudyPreferenceFirestorePayload(uid: string, config: TargetCourseConfig) {
  const profile: SisuProfileId = VALID_SISU_PROFILES.has(config.sisuProfile)
    ? config.sisuProfile
    : 'geral';
  const examDateIso = ISO_DATE_RE.test(config.examDateIso)
    ? config.examDateIso
    : getDefaultEnemExamDateIso();

  return {
    uid: makeSafeDocId(uid),
    sisuProfile: profile,
    examDateIso,
    updatedAtClient: Math.max(1, Math.floor(config.updatedAt || Date.now())),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function hydrateStudyPreferenceFromFirestore(
  data: Record<string, unknown>
): TargetCourseConfig {
  const rawProfile = String(data.sisuProfile ?? 'geral') as SisuProfileId;
  const sisuProfile: SisuProfileId = VALID_SISU_PROFILES.has(rawProfile) ? rawProfile : 'geral';
  const rawDate = typeof data.examDateIso === 'string' ? data.examDateIso : '';
  return {
    sisuProfile,
    examDateIso: ISO_DATE_RE.test(rawDate) ? rawDate : getDefaultEnemExamDateIso(),
    updatedAt:
      typeof data.updatedAtClient === 'number' && data.updatedAtClient > 0
        ? data.updatedAtClient
        : Date.now(),
  };
}

/**
 * Sanitiza payload de tentativa respeitando exatamente as regras de firebase-blueprint.json.
 */
export function buildAttemptFirestorePayload(uid: string, attempt: AttemptRecord) {
  return {
    uid: makeSafeDocId(uid),
    questionId: makeSafeDocId(attempt.questionId),
    discipline: attempt.discipline,
    nivelTri: attempt.nivelTri,
    selectedLetter: attempt.selectedLetter,
    correctAlternative: attempt.correctAlternative,
    isCorrect: Boolean(attempt.isCorrect),
    isChute: Boolean(attempt.isChute),
    timeSpentSeconds: Math.max(0, Math.min(7200, Math.floor(attempt.timeSpentSeconds))),
    timestamp: Math.max(1, Math.floor(attempt.timestamp)),
    createdAt: serverTimestamp(),
  };
}

/**
 * Sanitiza payload de Caderno de Erros respeitando limites volumétricos do blueprint e firestore.rules.
 */
export function buildSavedErrorFirestorePayload(uid: string, entry: SavedErrorEntry) {
  const normalizedAlts: Array<{
    letter: AlternativeLetter;
    text: string;
    file: string;
    isCorrect: boolean;
  }> = entry.question.alternatives.slice(0, 5).map((alt) => ({
    letter: alt.letter,
    text: clampString(alt.text, 1500),
    file: clampString(alt.file, 500),
    isCorrect: Boolean(alt.isCorrect),
  }));

  while (normalizedAlts.length < 5) {
    const letters: AlternativeLetter[] = ['A', 'B', 'C', 'D', 'E'];
    normalizedAlts.push({
      letter: letters[normalizedAlts.length],
      text: '',
      file: '',
      isCorrect: false,
    });
  }

  const resolucaoSteps = (entry.diagnostic?.resolucao_passo_a_passo ?? [])
    .slice(0, 10)
    .map((s) => clampString(String(s), 600))
    .filter((s) => s.length > 0);

  return {
    uid: makeSafeDocId(uid),
    questionId: makeSafeDocId(entry.question.id),
    savedAt: Math.max(1, Math.floor(entry.savedAt)),
    selectedLetter: entry.selectedLetter,
    correctAlternative: entry.question.correctAlternative,
    isCorrect: Boolean(entry.isCorrect),
    isChute: Boolean(entry.isChute),
    timeSpentSeconds: Math.max(0, Math.min(7200, Math.floor(entry.timeSpentSeconds))),
    questionTitle: clampString(entry.question.title, 200) || 'Questão ENEM',
    questionYear: Math.max(2009, Math.min(2035, Math.floor(entry.question.year || 2023))),
    questionIndex: Math.max(0, Math.min(300, Math.floor(entry.question.index || 0))),
    questionDiscipline: entry.question.discipline,
    questionContext: clampString(entry.question.context, 12000),
    questionIntro: clampString(entry.question.alternativesIntroduction, 4000),
    alternatives: normalizedAlts,
    assuntoEspecifico: clampString(entry.classification.assunto_especifico, 160) || 'Geral',
    nivelTri: entry.classification.nivel_tri,
    habilidadeInep: clampString(entry.classification.habilidade_inep, 120) || 'H1 - Competência 1',
    diagAnaliseErro: clampString(entry.diagnostic?.analise_erro, 4000),
    diagAlertaTri: clampString(entry.diagnostic?.alerta_tri, 4000),
    diagResolucao: resolucaoSteps,
    diagConceitoChave: clampString(entry.diagnostic?.conceito_chave, 1000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

/**
 * Sanitiza payload de assunto dominado respeitando exatamente firebase-blueprint.json e firestore.rules.
 */
export function buildMasteredTopicFirestorePayload(uid: string, entry: MasteredTopicEntry) {
  const topicKey = makeMasteredTopicDocId(entry.topicKey || entry.topic);
  return {
    uid: makeSafeDocId(uid),
    topicKey,
    topic: clampString(entry.topic, 160) || 'Assunto ENEM',
    discipline: entry.discipline,
    xpEarned: Math.max(0, Math.min(1000, Math.floor(entry.xpEarned || 0))),
    recallScore: Math.max(0, Math.min(2, Math.floor(entry.recallScore || 0))),
    feynmanCompleted: Boolean(entry.feynmanCompleted),
    feynmanSolid: Boolean(entry.feynmanSolid),
    masteredAt: Math.max(1, Math.floor(entry.masteredAt || Date.now())),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function hydrateMasteredTopicFromFirestore(
  docId: string,
  data: Record<string, unknown>
): MasteredTopicEntry {
  return {
    topicKey: typeof data.topicKey === 'string' && data.topicKey ? data.topicKey : docId,
    topic: typeof data.topic === 'string' && data.topic ? data.topic : docId,
    discipline: (String(data.discipline ?? 'matematica') as ConcreteDiscipline),
    xpEarned: typeof data.xpEarned === 'number' ? data.xpEarned : 100,
    recallScore: typeof data.recallScore === 'number' ? data.recallScore : 0,
    feynmanCompleted: Boolean(data.feynmanCompleted),
    feynmanSolid: Boolean(data.feynmanSolid),
    masteredAt: typeof data.masteredAt === 'number' ? data.masteredAt : Date.now(),
  };
}

export function hydrateSavedErrorFromFirestore(
  docId: string,
  data: Record<string, unknown>
): SavedErrorEntry {
  const rawAlts = Array.isArray(data.alternatives) ? data.alternatives : [];
  const alternatives: EnemAlternative[] = rawAlts.slice(0, 5).map((item) => {
    const a = (item ?? {}) as Record<string, unknown>;
    return {
      letter: (String(a.letter ?? 'A') as AlternativeLetter),
      text: typeof a.text === 'string' && a.text.length > 0 ? a.text : null,
      file: typeof a.file === 'string' && a.file.length > 0 ? a.file : null,
      isCorrect: Boolean(a.isCorrect),
    };
  });

  const analise = typeof data.diagAnaliseErro === 'string' ? data.diagAnaliseErro : '';
  const alerta = typeof data.diagAlertaTri === 'string' ? data.diagAlertaTri : '';
  const resolucao = Array.isArray(data.diagResolucao)
    ? data.diagResolucao.filter((x): x is string => typeof x === 'string')
    : [];
  const conceito = typeof data.diagConceitoChave === 'string' ? data.diagConceitoChave : '';

  const diagnostic: DiagnosticFeedback | null =
    analise || alerta || resolucao.length > 0
      ? {
          analise_erro: analise,
          alerta_tri: alerta,
          resolucao_passo_a_passo: resolucao,
          conceito_chave: conceito,
        }
      : null;

  const questionId = typeof data.questionId === 'string' ? data.questionId : docId;
  const nivelTri = (String(data.nivelTri ?? 'Médio') as TriLevel);

  return {
    id: docId,
    savedAt: typeof data.savedAt === 'number' ? data.savedAt : Date.now(),
    selectedLetter: (String(data.selectedLetter ?? 'A') as AlternativeLetter),
    isCorrect: Boolean(data.isCorrect),
    isChute: Boolean(data.isChute),
    timeSpentSeconds: typeof data.timeSpentSeconds === 'number' ? data.timeSpentSeconds : 0,
    classification: {
      assunto_especifico:
        typeof data.assuntoEspecifico === 'string' ? data.assuntoEspecifico : 'Geral',
      nivel_tri: nivelTri,
      habilidade_inep:
        typeof data.habilidadeInep === 'string' ? data.habilidadeInep : 'H1 - Competência 1',
      classifiedBy: 'gemini',
    },
    diagnostic,
    question: {
      id: questionId,
      title: typeof data.questionTitle === 'string' ? data.questionTitle : 'Questão ENEM',
      year: typeof data.questionYear === 'number' ? data.questionYear : 2023,
      index: typeof data.questionIndex === 'number' ? data.questionIndex : 0,
      discipline: (String(data.questionDiscipline ?? 'linguagens') as ConcreteDiscipline),
      language: null,
      context:
        typeof data.questionContext === 'string' && data.questionContext.length > 0
          ? data.questionContext
          : null,
      files: [],
      alternativesIntroduction:
        typeof data.questionIntro === 'string' && data.questionIntro.length > 0
          ? data.questionIntro
          : null,
      correctAlternative: (String(data.correctAlternative ?? 'A') as AlternativeLetter),
      alternatives,
    },
  };
}

export async function ensureUserProfile(uid: string, displayName: string): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const path = `users/${safeUid}`;
  const ref = doc(db, 'users', safeUid);

  try {
    const snap = await getDoc(ref);
    const safeName = clampString(displayName, 120);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: safeUid,
        displayName: safeName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.displayName !== safeName) {
      await updateDoc(ref, {
        displayName: safeName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function buildGradedEssayFirestorePayload(uid: string, entry: GradedEssayEntry) {
  const safeUid = makeSafeDocId(uid);
  const normalizedCorrection = normalizeEssayCorrection(entry.correction, entry.correction.modelUsed);

  return {
    uid: safeUid,
    proposalId: clampString(entry.proposalId || 'custom', 100),
    theme: clampString(entry.theme, 300) || 'Tema ENEM',
    essayTitle: clampString(entry.essayTitle, 160),
    axisLabel: clampString(entry.axisLabel, 80) || 'Tema Livre',
    mode: (entry.mode === 'free' ? 'free' : 'guided') as EssayWritingMode,
    essayText: clampString(entry.essayText, 8000),
    wordCount: Math.max(0, Math.min(3000, Math.floor(entry.wordCount || 0))),
    estimatedLines: Math.max(0, Math.min(100, Math.floor(entry.estimatedLines || 0))),
    totalScore: Math.max(0, Math.min(1000, Math.floor(normalizedCorrection.totalScore))),
    generalSummary: clampString(normalizedCorrection.generalSummary, 1000),
    competencies: normalizedCorrection.competencies.slice(0, 5).map((comp) => ({
      id: comp.id,
      score: comp.score,
      acertos: clampString(comp.acertos, 700),
      comoChegar200: clampString(comp.comoChegar200, 700),
    })),
    rewrites: normalizedCorrection.rewrites.slice(0, 2).map((item) => ({
      trechoOriginal: clampString(item.trechoOriginal, 600),
      versaoElevada: clampString(item.versaoElevada, 800),
      motivo: clampString(item.motivo, 500),
    })),
    gradedAt: Math.max(1, Math.floor(entry.gradedAt || Date.now())),
    createdAt: serverTimestamp(),
  };
}

export function hydrateGradedEssayFromFirestore(
  docId: string,
  data: Record<string, unknown>
): GradedEssayEntry {
  const correction = normalizeEssayCorrection({
    generalSummary: typeof data.generalSummary === 'string' ? data.generalSummary : '',
    competencies: Array.isArray(data.competencies) ? data.competencies : [],
    rewrites: Array.isArray(data.rewrites) ? data.rewrites : [],
  });

  return {
    id: docId,
    proposalId: typeof data.proposalId === 'string' ? data.proposalId : 'custom',
    theme: typeof data.theme === 'string' ? data.theme : 'Tema ENEM',
    essayTitle: typeof data.essayTitle === 'string' ? data.essayTitle : '',
    axisLabel: typeof data.axisLabel === 'string' ? data.axisLabel : 'Tema Livre',
    mode: data.mode === 'free' ? 'free' : 'guided',
    essayText: typeof data.essayText === 'string' ? data.essayText : '',
    wordCount: Number(data.wordCount ?? 0),
    estimatedLines: Number(data.estimatedLines ?? 0),
    gradedAt: Number(data.gradedAt ?? Date.now()),
    correction,
  };
}

const VALID_NOTE_CATEGORIES = new Set<StudyNoteCategory>([
  'vocabulario',
  'conceito',
  'pegadinha',
  'insight',
]);

export function buildStudyNoteFirestorePayload(uid: string, entry: StudyNoteEntry) {
  const safeUid = makeSafeDocId(uid);
  const category: StudyNoteCategory = VALID_NOTE_CATEGORIES.has(entry.category)
    ? entry.category
    : 'vocabulario';

  return {
    uid: safeUid,
    category,
    term: clampString(entry.term, 160) || 'Anotação ENEM',
    meaning: clampString(entry.meaning, 1500) || 'Revisar significado',
    contextSnippet: clampString(entry.contextSnippet, 400),
    discipline: entry.discipline,
    topic: clampString(entry.topic, 140),
    questionId: clampString(entry.questionId, 128),
    questionTitle: clampString(entry.questionTitle, 160),
    mastered: Boolean(entry.mastered),
    reviewCount: Math.max(0, Math.min(5000, Math.floor(entry.reviewCount || 0))),
    createdAtClient: Math.max(1, Math.floor(entry.createdAt || Date.now())),
    updatedAtClient: Math.max(1, Math.floor(entry.updatedAt || Date.now())),
    lastReviewedAt:
      typeof entry.lastReviewedAt === 'number' && entry.lastReviewedAt > 0
        ? Math.floor(entry.lastReviewedAt)
        : 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function hydrateStudyNoteFromFirestore(
  docId: string,
  data: Record<string, unknown>
): StudyNoteEntry {
  const rawCategory = String(data.category ?? 'vocabulario') as StudyNoteCategory;
  const category: StudyNoteCategory = VALID_NOTE_CATEGORIES.has(rawCategory)
    ? rawCategory
    : 'vocabulario';
  const rawLastReviewed = typeof data.lastReviewedAt === 'number' ? data.lastReviewedAt : 0;

  return {
    id: docId,
    category,
    term: typeof data.term === 'string' && data.term ? data.term : 'Anotação ENEM',
    meaning: typeof data.meaning === 'string' ? data.meaning : '',
    contextSnippet: typeof data.contextSnippet === 'string' ? data.contextSnippet : '',
    discipline: (String(data.discipline ?? 'linguagens') as ConcreteDiscipline),
    topic: typeof data.topic === 'string' ? data.topic : '',
    questionId: typeof data.questionId === 'string' ? data.questionId : '',
    questionTitle: typeof data.questionTitle === 'string' ? data.questionTitle : '',
    mastered: Boolean(data.mastered),
    reviewCount:
      typeof data.reviewCount === 'number' && data.reviewCount >= 0 ? data.reviewCount : 0,
    createdAt:
      typeof data.createdAtClient === 'number' && data.createdAtClient > 0
        ? data.createdAtClient
        : Date.now(),
    updatedAt:
      typeof data.updatedAtClient === 'number' && data.updatedAtClient > 0
        ? data.updatedAtClient
        : Date.now(),
    lastReviewedAt: rawLastReviewed > 0 ? rawLastReviewed : null,
  };
}

export interface CloudSyncResult {
  attempts: AttemptRecord[];
  savedErrors: SavedErrorEntry[];
  masteredTopics: MasteredTopicEntry[];
  weeklyFocus: WeeklyFocusItem[];
  reviewRadar: ReviewRadarEntry[];
  targetCourse: TargetCourseConfig;
  essays: GradedEssayEntry[];
  studyNotes: StudyNoteEntry[];
  uploadedAttempts: number;
  uploadedErrors: number;
  uploadedMasteredTopics: number;
}

/**
 * Sincronização bidirecional automática ao fazer login/cadastro:
 * 1. Garante o documento raiz /users/{uid}.
 * 2. Baixa tentativas, caderno de erros, assuntos dominados, foco da semana, radar de revisão, curso alvo, redações e anotações.
 * 3. Mescla com o LocalStorage e envia os itens locais ausentes para o Firestore.
 */
export async function syncLocalAndCloudProgress(
  uid: string,
  displayName: string,
  localAttempts: AttemptRecord[],
  localErrors: SavedErrorEntry[],
  localMasteredTopics: MasteredTopicEntry[] = [],
  localWeeklyFocus: WeeklyFocusItem[] = [],
  localReviewRadar: ReviewRadarEntry[] = [],
  localTargetCourse: TargetCourseConfig = {
    sisuProfile: 'geral',
    examDateIso: getDefaultEnemExamDateIso(),
    updatedAt: 1,
  },
  localEssays: GradedEssayEntry[] = [],
  localStudyNotes: StudyNoteEntry[] = []
): Promise<CloudSyncResult> {
  const safeUid = makeSafeDocId(uid);
  await ensureUserProfile(safeUid, displayName);

  const attemptsPath = `users/${safeUid}/attempts`;
  const errorsPath = `users/${safeUid}/savedErrors`;

  let cloudAttempts: AttemptRecord[] = [];
  const cloudAttemptIds = new Set<string>();
  try {
    const q = query(collection(db, 'users', safeUid, 'attempts'), where('uid', '==', safeUid));
    const snap = await getDocs(q);
    cloudAttempts = snap.docs.map((d) => {
      cloudAttemptIds.add(d.id);
      const data = d.data();
      return {
        questionId: String(data.questionId ?? ''),
        discipline: data.discipline as ConcreteDiscipline,
        nivelTri: data.nivelTri as TriLevel,
        selectedLetter: data.selectedLetter as AlternativeLetter,
        correctAlternative: data.correctAlternative as AlternativeLetter,
        isCorrect: Boolean(data.isCorrect),
        isChute: Boolean(data.isChute),
        timeSpentSeconds: Number(data.timeSpentSeconds ?? 0),
        timestamp: Number(data.timestamp ?? Date.now()),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, attemptsPath);
  }

  let cloudErrors: SavedErrorEntry[] = [];
  const cloudErrorMap = new Map<string, SavedErrorEntry>();
  try {
    const q = query(collection(db, 'users', safeUid, 'savedErrors'), where('uid', '==', safeUid));
    const snap = await getDocs(q);
    cloudErrors = snap.docs.map((d) => {
      const hydrated = hydrateSavedErrorFromFirestore(d.id, d.data());
      cloudErrorMap.set(d.id, hydrated);
      return hydrated;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, errorsPath);
  }

  const masteredPath = `users/${safeUid}/masteredTopics`;
  let cloudMastered: MasteredTopicEntry[] = [];
  const cloudMasteredMap = new Map<string, MasteredTopicEntry>();
  try {
    const q = query(collection(db, 'users', safeUid, 'masteredTopics'), where('uid', '==', safeUid));
    const snap = await getDocs(q);
    cloudMastered = snap.docs.map((d) => {
      const hydrated = hydrateMasteredTopicFromFirestore(d.id, d.data());
      cloudMasteredMap.set(d.id, hydrated);
      return hydrated;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, masteredPath);
  }

  const focusPath = `users/${safeUid}/weeklyFocus`;
  let cloudFocus: WeeklyFocusItem[] = [];
  const cloudFocusMap = new Map<string, WeeklyFocusItem>();
  try {
    const q = query(collection(db, 'users', safeUid, 'weeklyFocus'), where('uid', '==', safeUid));
    const snap = await getDocs(q);
    cloudFocus = snap.docs.map((d) => {
      const hydrated = hydrateWeeklyFocusFromFirestore(d.id, d.data());
      cloudFocusMap.set(d.id, hydrated);
      return hydrated;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, focusPath);
  }

  const radarPath = `users/${safeUid}/reviewRadar`;
  let cloudRadar: ReviewRadarEntry[] = [];
  const cloudRadarMap = new Map<string, ReviewRadarEntry>();
  try {
    const q = query(collection(db, 'users', safeUid, 'reviewRadar'), where('uid', '==', safeUid));
    const snap = await getDocs(q);
    cloudRadar = snap.docs.map((d) => {
      const hydrated = hydrateReviewRadarFromFirestore(d.id, d.data());
      cloudRadarMap.set(d.id, hydrated);
      return hydrated;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, radarPath);
  }

  const prefPath = `users/${safeUid}/preferences/study`;
  let cloudTargetCourse: TargetCourseConfig | null = null;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid, 'preferences', 'study'));
    if (snap.exists()) {
      cloudTargetCourse = hydrateStudyPreferenceFromFirestore(snap.data());
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, prefPath);
  }

  const essaysPath = `users/${safeUid}/essays`;
  let cloudEssays: GradedEssayEntry[] = [];
  const cloudEssayIds = new Set<string>();
  try {
    const q = query(collection(db, 'users', safeUid, 'essays'), where('uid', '==', safeUid));
    const snap = await getDocs(q);
    cloudEssays = snap.docs.map((d) => {
      cloudEssayIds.add(d.id);
      return hydrateGradedEssayFromFirestore(d.id, d.data());
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, essaysPath);
  }

  const notesPath = `users/${safeUid}/studyNotes`;
  let cloudStudyNotes: StudyNoteEntry[] = [];
  const cloudStudyNoteMap = new Map<string, StudyNoteEntry>();
  try {
    const q = query(collection(db, 'users', safeUid, 'studyNotes'), where('uid', '==', safeUid));
    const snap = await getDocs(q);
    cloudStudyNotes = snap.docs.map((d) => {
      const hydrated = hydrateStudyNoteFromFirestore(d.id, d.data());
      cloudStudyNoteMap.set(d.id, hydrated);
      return hydrated;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, notesPath);
  }

  // Envia para o Firestore tudo que existia apenas no LocalStorage (Modo Convidado -> Nuvem)
  const batch = writeBatch(db);
  let uploadedAttempts = 0;
  let uploadedErrors = 0;
  let uploadedMasteredTopics = 0;
  let uploadedCycleItems = 0;

  for (const attempt of localAttempts.slice(-150)) {
    const docId = makeAttemptDocId(attempt);
    if (!cloudAttemptIds.has(docId)) {
      batch.set(
        doc(db, 'users', safeUid, 'attempts', docId),
        buildAttemptFirestorePayload(safeUid, attempt)
      );
      uploadedAttempts += 1;
    }
  }

  for (const entry of localErrors.slice(0, 100)) {
    const docId = makeSavedErrorDocId(entry.question.id);
    const existingCloud = cloudErrorMap.get(docId);
    if (!existingCloud) {
      batch.set(
        doc(db, 'users', safeUid, 'savedErrors', docId),
        buildSavedErrorFirestorePayload(safeUid, entry)
      );
      uploadedErrors += 1;
    } else if (!existingCloud.diagnostic && entry.diagnostic) {
      batch.update(doc(db, 'users', safeUid, 'savedErrors', docId), {
        diagAnaliseErro: clampString(entry.diagnostic.analise_erro, 4000),
        diagAlertaTri: clampString(entry.diagnostic.alerta_tri, 4000),
        diagResolucao: entry.diagnostic.resolucao_passo_a_passo
          .slice(0, 10)
          .map((s) => clampString(s, 600)),
        diagConceitoChave: clampString(entry.diagnostic.conceito_chave, 1000),
        savedAt: Math.max(1, Math.floor(entry.savedAt)),
        updatedAt: serverTimestamp(),
      });
      uploadedErrors += 1;
    }
  }

  for (const mastered of localMasteredTopics.slice(0, 100)) {
    const docId = makeMasteredTopicDocId(mastered.topicKey || mastered.topic);
    const existingCloud = cloudMasteredMap.get(docId);
    if (!existingCloud) {
      batch.set(
        doc(db, 'users', safeUid, 'masteredTopics', docId),
        buildMasteredTopicFirestorePayload(safeUid, mastered)
      );
      uploadedMasteredTopics += 1;
    } else if (
      mastered.xpEarned > existingCloud.xpEarned ||
      (mastered.feynmanCompleted && !existingCloud.feynmanCompleted)
    ) {
      batch.update(doc(db, 'users', safeUid, 'masteredTopics', docId), {
        topic: clampString(mastered.topic, 160) || existingCloud.topic,
        discipline: mastered.discipline,
        xpEarned: Math.max(0, Math.min(1000, Math.floor(Math.max(existingCloud.xpEarned, mastered.xpEarned)))),
        recallScore: Math.max(0, Math.min(2, Math.floor(Math.max(existingCloud.recallScore, mastered.recallScore)))),
        feynmanCompleted: existingCloud.feynmanCompleted || mastered.feynmanCompleted,
        feynmanSolid: existingCloud.feynmanSolid || mastered.feynmanSolid,
        masteredAt: Math.max(1, Math.floor(Math.max(existingCloud.masteredAt, mastered.masteredAt))),
        updatedAt: serverTimestamp(),
      });
      uploadedMasteredTopics += 1;
    }
  }

  const mergedFocus = mergeWeeklyFocus(localWeeklyFocus, cloudFocus);
  for (const focusItem of mergedFocus) {
    const docId = makeSafeDocId(focusItem.topicId);
    if (!cloudFocusMap.has(docId)) {
      batch.set(
        doc(db, 'users', safeUid, 'weeklyFocus', docId),
        buildWeeklyFocusFirestorePayload(safeUid, focusItem)
      );
      uploadedCycleItems += 1;
    }
  }

  const mergedRadar = mergeReviewRadar(localReviewRadar, cloudRadar);
  for (const radarEntry of mergedRadar.slice(0, 120)) {
    const docId = makeSafeDocId(radarEntry.topicId);
    const existingCloud = cloudRadarMap.get(docId);
    if (!existingCloud) {
      batch.set(
        doc(db, 'users', safeUid, 'reviewRadar', docId),
        buildReviewRadarFirestorePayload(safeUid, radarEntry)
      );
      uploadedCycleItems += 1;
    } else if (radarEntry.lastStudiedAt > existingCloud.lastStudiedAt) {
      const payload = buildReviewRadarFirestorePayload(safeUid, radarEntry);
      batch.update(doc(db, 'users', safeUid, 'reviewRadar', docId), {
        title: payload.title,
        searchQuery: payload.searchQuery,
        area: payload.area,
        subDisciplineLabel: payload.subDisciplineLabel,
        lastStudiedAt: payload.lastStudiedAt,
        nextReviewAt: payload.nextReviewAt,
        cycleStage: payload.cycleStage,
        intervalDays: payload.intervalDays,
        lastAccuracy: payload.lastAccuracy,
        needsReinforcement: payload.needsReinforcement,
        reviewCount: payload.reviewCount,
        updatedAt: serverTimestamp(),
      });
      uploadedCycleItems += 1;
    }
  }

  const mergedTargetCourse = mergeTargetCourse(localTargetCourse, cloudTargetCourse);
  if (!cloudTargetCourse) {
    batch.set(
      doc(db, 'users', safeUid, 'preferences', 'study'),
      buildStudyPreferenceFirestorePayload(safeUid, mergedTargetCourse)
    );
    uploadedCycleItems += 1;
  } else if ((localTargetCourse.updatedAt ?? 0) > (cloudTargetCourse.updatedAt ?? 0)) {
    const payload = buildStudyPreferenceFirestorePayload(safeUid, mergedTargetCourse);
    batch.update(doc(db, 'users', safeUid, 'preferences', 'study'), {
      sisuProfile: payload.sisuProfile,
      examDateIso: payload.examDateIso,
      updatedAtClient: payload.updatedAtClient,
      updatedAt: serverTimestamp(),
    });
    uploadedCycleItems += 1;
  }

  const mergedEssays = mergeGradedEssays(localEssays, cloudEssays);
  for (const essay of localEssays.slice(0, 40)) {
    const docId = makeGradedEssayDocId(essay.id);
    if (!cloudEssayIds.has(docId)) {
      batch.set(
        doc(db, 'users', safeUid, 'essays', docId),
        buildGradedEssayFirestorePayload(safeUid, essay)
      );
      uploadedCycleItems += 1;
    }
  }

  const mergedStudyNotes = mergeStudyNotes(localStudyNotes, cloudStudyNotes);
  for (const note of mergedStudyNotes.slice(0, 120)) {
    const docId = makeStudyNoteDocId(note.id);
    const existingCloud = cloudStudyNoteMap.get(docId);
    if (!existingCloud) {
      batch.set(
        doc(db, 'users', safeUid, 'studyNotes', docId),
        buildStudyNoteFirestorePayload(safeUid, note)
      );
      uploadedCycleItems += 1;
    } else if (note.updatedAt > existingCloud.updatedAt) {
      const payload = buildStudyNoteFirestorePayload(safeUid, note);
      batch.update(doc(db, 'users', safeUid, 'studyNotes', docId), {
        category: payload.category,
        term: payload.term,
        meaning: payload.meaning,
        contextSnippet: payload.contextSnippet,
        discipline: payload.discipline,
        topic: payload.topic,
        mastered: payload.mastered,
        reviewCount: payload.reviewCount,
        updatedAtClient: payload.updatedAtClient,
        lastReviewedAt: payload.lastReviewedAt,
        updatedAt: serverTimestamp(),
      });
      uploadedCycleItems += 1;
    }
  }

  if (
    uploadedAttempts > 0 ||
    uploadedErrors > 0 ||
    uploadedMasteredTopics > 0 ||
    uploadedCycleItems > 0
  ) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}`);
    }
  }

  return {
    attempts: mergeAttempts(localAttempts, cloudAttempts),
    savedErrors: mergeSavedErrors(localErrors, cloudErrors),
    masteredTopics: mergeMasteredTopics(localMasteredTopics, cloudMastered),
    weeklyFocus: mergedFocus,
    reviewRadar: mergedRadar,
    targetCourse: mergedTargetCourse,
    essays: mergedEssays,
    studyNotes: mergedStudyNotes,
    uploadedAttempts,
    uploadedErrors,
    uploadedMasteredTopics,
  };
}

export async function saveAttemptToCloud(uid: string, attempt: AttemptRecord): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const docId = makeAttemptDocId(attempt);
  const path = `users/${safeUid}/attempts/${docId}`;
  try {
    await setDoc(
      doc(db, 'users', safeUid, 'attempts', docId),
      buildAttemptFirestorePayload(safeUid, attempt)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function upsertSavedErrorToCloud(uid: string, entry: SavedErrorEntry): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const docId = makeSavedErrorDocId(entry.question.id);
  const path = `users/${safeUid}/savedErrors/${docId}`;
  const ref = doc(db, 'users', safeUid, 'savedErrors', docId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, buildSavedErrorFirestorePayload(safeUid, entry));
    } else {
      await updateDoc(ref, {
        diagAnaliseErro: clampString(entry.diagnostic?.analise_erro, 4000),
        diagAlertaTri: clampString(entry.diagnostic?.alerta_tri, 4000),
        diagResolucao: (entry.diagnostic?.resolucao_passo_a_passo ?? [])
          .slice(0, 10)
          .map((s) => clampString(s, 600)),
        diagConceitoChave: clampString(entry.diagnostic?.conceito_chave, 1000),
        savedAt: Math.max(1, Math.floor(entry.savedAt)),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSavedErrorFromCloud(uid: string, questionId: string): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const docId = makeSavedErrorDocId(questionId);
  const path = `users/${safeUid}/savedErrors/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'savedErrors', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearCloudAttempts(uid: string): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const attemptsPath = `users/${safeUid}/attempts`;
  try {
    const q = query(collection(db, 'users', safeUid, 'attempts'), where('uid', '==', safeUid));
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, attemptsPath);
  }
}

export async function upsertMasteredTopicToCloud(
  uid: string,
  entry: MasteredTopicEntry
): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const docId = makeMasteredTopicDocId(entry.topicKey || entry.topic);
  const path = `users/${safeUid}/masteredTopics/${docId}`;
  const ref = doc(db, 'users', safeUid, 'masteredTopics', docId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, buildMasteredTopicFirestorePayload(safeUid, entry));
    } else {
      const prev = snap.data();
      await updateDoc(ref, {
        topic: clampString(entry.topic, 160) || String(prev?.topic ?? 'Assunto ENEM'),
        discipline: entry.discipline,
        xpEarned: Math.max(
          0,
          Math.min(1000, Math.floor(Math.max(Number(prev?.xpEarned ?? 0), entry.xpEarned)))
        ),
        recallScore: Math.max(
          0,
          Math.min(2, Math.floor(Math.max(Number(prev?.recallScore ?? 0), entry.recallScore)))
        ),
        feynmanCompleted: Boolean(prev?.feynmanCompleted) || Boolean(entry.feynmanCompleted),
        feynmanSolid: Boolean(prev?.feynmanSolid) || Boolean(entry.feynmanSolid),
        masteredAt: Math.max(1, Math.floor(entry.masteredAt || Date.now())),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertWeeklyFocusToCloud(uid: string, item: WeeklyFocusItem): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const docId = makeSafeDocId(item.topicId);
  const path = `users/${safeUid}/weeklyFocus/${docId}`;
  const ref = doc(db, 'users', safeUid, 'weeklyFocus', docId);
  try {
    const snap = await getDoc(ref);
    const payload = buildWeeklyFocusFirestorePayload(safeUid, item);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, {
        title: payload.title,
        searchQuery: payload.searchQuery,
        area: payload.area,
        subDisciplineLabel: payload.subDisciplineLabel,
        highIncidence: payload.highIncidence,
        addedAt: payload.addedAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteWeeklyFocusFromCloud(uid: string, topicId: string): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const docId = makeSafeDocId(topicId);
  const path = `users/${safeUid}/weeklyFocus/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'weeklyFocus', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertReviewRadarToCloud(
  uid: string,
  entry: ReviewRadarEntry
): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const docId = makeSafeDocId(entry.topicId);
  const path = `users/${safeUid}/reviewRadar/${docId}`;
  const ref = doc(db, 'users', safeUid, 'reviewRadar', docId);
  try {
    const snap = await getDoc(ref);
    const payload = buildReviewRadarFirestorePayload(safeUid, entry);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, {
        title: payload.title,
        searchQuery: payload.searchQuery,
        area: payload.area,
        subDisciplineLabel: payload.subDisciplineLabel,
        lastStudiedAt: payload.lastStudiedAt,
        nextReviewAt: payload.nextReviewAt,
        cycleStage: payload.cycleStage,
        intervalDays: payload.intervalDays,
        lastAccuracy: payload.lastAccuracy,
        needsReinforcement: payload.needsReinforcement,
        reviewCount: payload.reviewCount,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveTargetCourseToCloud(
  uid: string,
  config: TargetCourseConfig
): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const path = `users/${safeUid}/preferences/study`;
  const ref = doc(db, 'users', safeUid, 'preferences', 'study');
  try {
    const snap = await getDoc(ref);
    const payload = buildStudyPreferenceFirestorePayload(safeUid, config);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, {
        sisuProfile: payload.sisuProfile,
        examDateIso: payload.examDateIso,
        updatedAtClient: payload.updatedAtClient,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveGradedEssayToCloud(uid: string, entry: GradedEssayEntry): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const docId = makeGradedEssayDocId(entry.id);
  const path = `users/${safeUid}/essays/${docId}`;
  try {
    await setDoc(
      doc(db, 'users', safeUid, 'essays', docId),
      buildGradedEssayFirestorePayload(safeUid, entry)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGradedEssayFromCloud(uid: string, essayId: string): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const docId = makeGradedEssayDocId(essayId);
  const path = `users/${safeUid}/essays/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'essays', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertStudyNoteToCloud(uid: string, entry: StudyNoteEntry): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const docId = makeStudyNoteDocId(entry.id);
  const path = `users/${safeUid}/studyNotes/${docId}`;
  const ref = doc(db, 'users', safeUid, 'studyNotes', docId);
  try {
    const snap = await getDoc(ref);
    const payload = buildStudyNoteFirestorePayload(safeUid, entry);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, {
        category: payload.category,
        term: payload.term,
        meaning: payload.meaning,
        contextSnippet: payload.contextSnippet,
        discipline: payload.discipline,
        topic: payload.topic,
        mastered: payload.mastered,
        reviewCount: payload.reviewCount,
        updatedAtClient: payload.updatedAtClient,
        lastReviewedAt: payload.lastReviewedAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStudyNoteFromCloud(uid: string, noteId: string): Promise<void> {
  const safeUid = makeSafeDocId(uid);
  const docId = makeStudyNoteDocId(noteId);
  const path = `users/${safeUid}/studyNotes/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'studyNotes', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

