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
  SavedErrorEntry,
  TriLevel,
} from '../types/enem';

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

export interface CloudSyncResult {
  attempts: AttemptRecord[];
  savedErrors: SavedErrorEntry[];
  uploadedAttempts: number;
  uploadedErrors: number;
}

/**
 * Sincronização bidirecional automática ao fazer login/cadastro:
 * 1. Garante o documento raiz /users/{uid}.
 * 2. Baixa tentativas e caderno de erros da nuvem.
 * 3. Mescla com o LocalStorage e envia os itens locais ausentes para o Firestore.
 */
export async function syncLocalAndCloudProgress(
  uid: string,
  displayName: string,
  localAttempts: AttemptRecord[],
  localErrors: SavedErrorEntry[]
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

  // Envia para o Firestore tudo que existia apenas no LocalStorage (Modo Convidado -> Nuvem)
  const batch = writeBatch(db);
  let uploadedAttempts = 0;
  let uploadedErrors = 0;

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

  if (uploadedAttempts > 0 || uploadedErrors > 0) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}`);
    }
  }

  return {
    attempts: mergeAttempts(localAttempts, cloudAttempts),
    savedErrors: mergeSavedErrors(localErrors, cloudErrors),
    uploadedAttempts,
    uploadedErrors,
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
