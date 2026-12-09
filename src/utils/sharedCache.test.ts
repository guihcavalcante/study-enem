import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMasteryTrail } from './masteryEngine';
import {
  buildSharedDiagnosisFirestorePayload,
  buildSharedLessonFirestorePayload,
  buildYoutubeStudyUrl,
  DIAGNOSES_CACHE_STORAGE_KEY,
  hydrateSharedDiagnosisFromFirestore,
  hydrateSharedLessonFromFirestore,
  isSustainableCacheSource,
  makeSharedDiagnosisDocId,
  makeSharedLessonDocId,
  readCachedDiagnosisLocal,
  writeCachedDiagnosisLocal,
} from './sharedCacheCore';
import type { DiagnosticFeedback } from '../types/enem';

test('makeSharedLessonDocId normalizes accents and punctuation into deterministic Firestore IDs', () => {
  assert.equal(makeSharedLessonDocId('Progressão Aritmética'), 'progressao_aritmetica');
  assert.equal(makeSharedLessonDocId('  Eletroquímica & Pilhas  '), 'eletroquimica_pilhas');
  assert.equal(makeSharedLessonDocId(''), '');
});

test('makeSharedDiagnosisDocId builds {year}-{index}-{letter} and rejects invalid inputs', () => {
  assert.equal(makeSharedDiagnosisDocId(2023, 146, 'C'), '2023-146-C');
  assert.equal(makeSharedDiagnosisDocId(2019, 12, 'a'), '2019-12-A');
  assert.equal(makeSharedDiagnosisDocId(2005, 10, 'A'), '');
  assert.equal(makeSharedDiagnosisDocId(2023, 0, 'A'), '');
  assert.equal(makeSharedDiagnosisDocId(2023, 146, 'Z'), '');
  assert.equal(makeSharedDiagnosisDocId(undefined, 146, 'B'), '');
});

test('buildYoutubeStudyUrl encodes ENEM topic cleanly and handles empty topics safely', () => {
  assert.equal(
    buildYoutubeStudyUrl('Progressão Aritmética'),
    'https://www.youtube.com/results?search_query=ENEM+Progress%C3%A3o%20Aritm%C3%A9tica+aula+completa'
  );
  assert.equal(
    buildYoutubeStudyUrl('  Eletroquímica   '),
    'https://www.youtube.com/results?search_query=ENEM+Eletroqu%C3%ADmica+aula+completa'
  );
  assert.equal(
    buildYoutubeStudyUrl('   '),
    'https://www.youtube.com/results?search_query=ENEM+Revis%C3%A3o%20Geral+aula+completa'
  );
});

test('isSustainableCacheSource identifies shared-firestore and local-cache hits only', () => {
  assert.equal(isSustainableCacheSource('shared-firestore'), true);
  assert.equal(isSustainableCacheSource('local-cache'), true);
  assert.equal(isSustainableCacheSource('ai'), false);
  assert.equal(isSustainableCacheSource(undefined), false);
});

test('local diagnosis cache stores, reads, preserves shared-firestore badge, and prunes oldest entries', () => {
  const store = new Map<string, string>();
  const fakeStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };

  const diag1: DiagnosticFeedback = {
    analise_erro: 'Distrator C confunde razão com primeiro termo.',
    alerta_tri: 'Questão fácil exige atenção para preservar a coerência TRI.',
    resolucao_passo_a_passo: ['Identifique a1 e r.', 'Aplique a fórmula do termo geral.'],
    conceito_chave: 'an = a1 + (n - 1) * r.',
    cacheSource: 'shared-firestore',
  };
  const diag2: DiagnosticFeedback = {
    ...diag1,
    analise_erro: 'Distrator B inverte cátodo e ânodo.',
    cacheSource: 'ai',
  };
  const diag3: DiagnosticFeedback = {
    ...diag1,
    analise_erro: 'Distrator D troca século XIX por XX.',
    cacheSource: 'ai',
  };

  writeCachedDiagnosisLocal('2023-146-C', diag1, fakeStorage, 2);
  assert.ok(store.has(DIAGNOSES_CACHE_STORAGE_KEY));
  const read1 = readCachedDiagnosisLocal('2023-146-C', fakeStorage);
  assert.equal(read1?.analise_erro, diag1.analise_erro);
  assert.equal(read1?.cacheSource, 'shared-firestore');

  writeCachedDiagnosisLocal('2023-98-B', diag2, fakeStorage, 2);
  const read2 = readCachedDiagnosisLocal('2023-98-B', fakeStorage);
  assert.equal(read2?.cacheSource, 'local-cache');

  writeCachedDiagnosisLocal('2022-55-D', diag3, fakeStorage, 2);
  const rawMap = JSON.parse(store.get(DIAGNOSES_CACHE_STORAGE_KEY) || '{}') as Record<
    string,
    unknown
  >;
  assert.equal(Object.keys(rawMap).length, 2);
  assert.equal(readCachedDiagnosisLocal('2022-55-D', fakeStorage)?.analise_erro, diag3.analise_erro);
});

test('buildSharedLessonFirestorePayload and hydrateSharedLessonFromFirestore round-trip native maps and clamp lengths', () => {
  const baseTrail = normalizeMasteryTrail(
    {
      topic: 'Eletroquímica',
      discipline: 'ciencias-natureza',
      tagline: 'A'.repeat(600),
    },
    'Eletroquímica',
    'ciencias-natureza'
  );

  const payload = buildSharedLessonFirestorePayload('user-123', 'eletroquimica', baseTrail);
  assert.equal(payload.createdByUid, 'user-123');
  assert.equal(payload.topicKey, 'eletroquimica');
  assert.equal(payload.tagline.length, 400);
  assert.ok(Array.isArray(payload.stage1.mentalMapNodes));
  assert.ok(Array.isArray(payload.stage2.pillars));

  const hydrated = hydrateSharedLessonFromFirestore(
    payload as unknown as Record<string, unknown>,
    'Eletroquímica'
  );
  assert.ok(hydrated);
  assert.equal(hydrated.topic, 'Eletroquímica');
  assert.equal(hydrated.cacheSource, 'shared-firestore');
});

test('buildSharedDiagnosisFirestorePayload and hydrateSharedDiagnosisFromFirestore round-trip cleanly', () => {
  const diag: DiagnosticFeedback = {
    analise_erro: 'A alternativa C esquece de converter porcentagem para fator multiplicativo.',
    alerta_tri: 'Questão fácil: errar derruba a coerência da TRI.',
    resolucao_passo_a_passo: ['Converta 20% em 0,2.', 'Multiplique pelo valor inicial.'],
    conceito_chave: 'Desconto de p% equivale a multiplicar por (1 - p/100).',
  };

  const payload = buildSharedDiagnosisFirestorePayload(
    'user-123',
    '2023-146-C',
    {
      year: 2023,
      questionIndex: 146,
      selectedLetter: 'C',
      correctAlternative: 'B',
      discipline: 'matematica',
      nivelTri: 'Fácil',
      assuntoEspecifico: 'Porcentagem e Razão',
    },
    diag
  );

  assert.equal(payload.diagKey, '2023-146-C');
  assert.equal(payload.year, 2023);
  assert.equal(payload.questionIndex, 146);

  const hydrated = hydrateSharedDiagnosisFromFirestore(
    payload as unknown as Record<string, unknown>
  );
  assert.ok(hydrated);
  assert.equal(hydrated.analise_erro, diag.analise_erro);
  assert.equal(hydrated.cacheSource, 'shared-firestore');
});
