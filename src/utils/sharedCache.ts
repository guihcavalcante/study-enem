import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  buildSharedDiagnosisFirestorePayload,
  buildSharedLessonFirestorePayload,
  hydrateSharedDiagnosisFromFirestore,
  hydrateSharedLessonFromFirestore,
  makeSharedLessonDocId,
  type SharedDiagnosisMeta,
} from './sharedCacheCore';
import type { DiagnosticFeedback, MasteryTrail } from '../types/enem';

export * from './sharedCacheCore';

const SHARED_LESSONS_COLLECTION = 'shared_lessons';
const SHARED_DIAGNOSES_COLLECTION = 'shared_diagnoses';

/**
 * Busca uma Trilha de Domínio na base global compartilhada `shared_lessons/{topicKey}`.
 * Nunca lança erro para a UI: em caso de indisponibilidade, offline ou permissão, retorna `null`.
 */
export async function getSharedLessonFromFirestore(
  rawTopic: string
): Promise<MasteryTrail | null> {
  const topicKey = makeSharedLessonDocId(rawTopic);
  if (!topicKey) return null;

  try {
    const snap = await getDoc(doc(db, SHARED_LESSONS_COLLECTION, topicKey));
    if (!snap.exists()) return null;
    return hydrateSharedLessonFromFirestore(snap.data() as Record<string, unknown>, rawTopic);
  } catch {
    // Fallback silencioso para localStorage / geração sob demanda
    return null;
  }
}

/**
 * Salva uma Trilha de Domínio recém-gerada na base global compartilhada `shared_lessons/{topicKey}`.
 * Requer usuário autenticado com e-mail verificado (conforme regras de segurança do Firestore);
 * para visitantes não logados ou falhas de rede, faz fallback silencioso sem quebrar a experiência.
 */
export async function saveSharedLessonToFirestore(
  rawTopic: string,
  trail: MasteryTrail
): Promise<boolean> {
  const topicKey = makeSharedLessonDocId(rawTopic);
  const currentUser = auth.currentUser;
  if (!topicKey || !currentUser || !currentUser.emailVerified) {
    return false;
  }

  try {
    const payload = buildSharedLessonFirestorePayload(currentUser.uid, topicKey, trail);
    await setDoc(doc(db, SHARED_LESSONS_COLLECTION, topicKey), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    // Fallback silencioso: documento já existente (imutável), offline ou bloqueado por regra
    return false;
  }
}

/**
 * Busca um diagnóstico oficial pré-gerado em `shared_diagnoses/{year}-{index}-{letter}`.
 * Nunca lança erro para a UI: retorna `null` em caso de miss ou indisponibilidade.
 */
export async function getSharedDiagnosisFromFirestore(
  diagKey: string
): Promise<DiagnosticFeedback | null> {
  const cleanKey = diagKey.trim();
  if (!cleanKey) return null;

  try {
    const snap = await getDoc(doc(db, SHARED_DIAGNOSES_COLLECTION, cleanKey));
    if (!snap.exists()) return null;
    return hydrateSharedDiagnosisFromFirestore(snap.data() as Record<string, unknown>);
  } catch {
    // Fallback silencioso para localStorage / geração sob demanda
    return null;
  }
}

/**
 * Persiste um diagnóstico recém-gerado em `shared_diagnoses/{year}-{index}-{letter}`
 * para reutilização coletiva pelos próximos estudantes.
 * Faz fallback silencioso se o visitante não estiver autenticado ou se o Firestore estiver offline.
 */
export async function saveSharedDiagnosisToFirestore(
  diagKey: string,
  meta: SharedDiagnosisMeta,
  diagnostic: DiagnosticFeedback
): Promise<boolean> {
  const cleanKey = diagKey.trim();
  const currentUser = auth.currentUser;
  if (!cleanKey || !currentUser || !currentUser.emailVerified) {
    return false;
  }

  try {
    const payload = buildSharedDiagnosisFirestorePayload(
      currentUser.uid,
      cleanKey,
      meta,
      diagnostic
    );
    await setDoc(doc(db, SHARED_DIAGNOSES_COLLECTION, cleanKey), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    // Fallback silencioso: já existe (imutável) ou sem conectividade
    return false;
  }
}
