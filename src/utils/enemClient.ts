import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { FALLBACK_ENEM_QUESTIONS } from '../data/fallbackQuestions';
import {
  DISCIPLINE_OFFSETS,
  normalizeDiscipline,
  normalizeEnemQuestion,
  type RawEnemQuestion,
} from './enemNormalizer';
import {
  expandTopicWithDictionary,
  filterAndRankOfficialQuestionsByKeywords,
  inferDisciplineFromTopic,
  normalizeText,
  sanitizeExpandedKeywords,
  type TopicExpansion,
} from './topicEngine';
import { parseSemanticIndexDocument } from './semanticIndex';
import {
  normalizeFeynmanEvaluation,
  normalizeMasteryTrail,
} from './masteryEngine';
import {
  getSharedDiagnosisFromFirestore,
  getSharedLessonFromFirestore,
  makeSharedDiagnosisDocId,
  readCachedDiagnosisLocal,
  saveSharedDiagnosisToFirestore,
  saveSharedLessonToFirestore,
  writeCachedDiagnosisLocal,
} from './sharedCache';
import {
  normalizeEssayCorrection,
  normalizeExpressParagraphFeedback,
} from './essayEngine';
import type {
  AlternativeLetter,
  ConcreteDiscipline,
  DiagnosticFeedback,
  DisciplineId,
  EnemAlternative,
  EnemExamSummary,
  EnemQuestion,
  EssayCorrectionResult,
  ExpressParagraphBlockType,
  ExpressParagraphFeedback,
  FeynmanEvaluation,
  HandwrittenTranscriptionResult,
  MasteryTrail,
  QuestionClassification,
  QuestionsApiResponse,
  SemanticIndexDocument,
  SemanticIndexItem,
  StudyNoteCategory,
  StudyTermExplanation,
  TriLevel,
} from '../types/enem';

const ENEM_PUBLIC_API = 'https://api.enem.dev/v1';
const DIRECT_TIMEOUT_MS = 5500;
export const MASTERY_MODEL_CHAIN = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.1-flash-lite',
] as const;
export const DIAGNOSTIC_MODEL_CHAIN = [
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
] as const;
export const GEMINI_MODEL_CHAIN = MASTERY_MODEL_CHAIN;
export const CUSTOM_GEMINI_KEY_STORAGE = 'enem_master_gemini_key';
export const MASTERY_LESSONS_CACHE_KEY = 'enem_master_ai_lessons_cache';

const DEFAULT_EXAMS: EnemExamSummary[] = [
  { title: 'ENEM 2023', year: 2023 },
  { title: 'ENEM 2022', year: 2022 },
  { title: 'ENEM 2021', year: 2021 },
  { title: 'ENEM 2020', year: 2020 },
  { title: 'ENEM 2019', year: 2019 },
];

interface CachedEntry<T> {
  data: T;
  expiresAt: number;
}

let examListCache: CachedEntry<EnemExamSummary[]> | null = null;
const questionsCache = new Map<string, CachedEntry<EnemQuestion[]>>();

function getConfiguredApiBase(): string {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) {
    return String(import.meta.env.VITE_API_BASE_URL).trim().replace(/\/+$/, '');
  }
  return '';
}

function sanitizeApiKey(raw?: string | null): string {
  const key = String(raw ?? '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return '';
  return key;
}

export function getBuiltInGeminiKey(): string {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY) {
    return sanitizeApiKey(String(import.meta.env.VITE_GEMINI_API_KEY));
  }
  return '';
}

export function getCustomGeminiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    const stored =
      window.localStorage.getItem(CUSTOM_GEMINI_KEY_STORAGE) ||
      window.localStorage.getItem('gemini_api_key');
    return sanitizeApiKey(stored);
  } catch {
    return '';
  }
}

export function setCustomGeminiKey(rawKey: string): void {
  if (typeof window === 'undefined') return;
  const cleaned = sanitizeApiKey(rawKey);
  try {
    if (cleaned) {
      window.localStorage.setItem(CUSTOM_GEMINI_KEY_STORAGE, cleaned);
    } else {
      window.localStorage.removeItem(CUSTOM_GEMINI_KEY_STORAGE);
      window.localStorage.removeItem('gemini_api_key');
    }
  } catch {
    // Ignora indisponibilidade de storage
  }
}

export function resolveGeminiApiKey(
  envKey: string = getBuiltInGeminiKey(),
  customKey: string = getCustomGeminiKey()
): string {
  const cleanCustom = sanitizeApiKey(customKey);
  if (cleanCustom) return cleanCustom;
  return sanitizeApiKey(envKey);
}

export interface GeminiClientStatus {
  active: boolean;
  source: 'custom' | 'env' | 'proxy' | 'none';
  hasBuiltInKey: boolean;
  hasCustomKey: boolean;
}

export function getGeminiStatus(): GeminiClientStatus {
  const hasProxy = Boolean(getConfiguredApiBase());
  const hasBuiltInKey = Boolean(getBuiltInGeminiKey());
  const hasCustomKey = Boolean(getCustomGeminiKey());

  if (hasCustomKey) {
    return { active: true, source: 'custom', hasBuiltInKey, hasCustomKey };
  }
  if (hasBuiltInKey) {
    return { active: true, source: 'env', hasBuiltInKey, hasCustomKey };
  }
  if (hasProxy) {
    return { active: true, source: 'proxy', hasBuiltInKey, hasCustomKey };
  }
  return { active: false, source: 'none', hasBuiltInKey, hasCustomKey };
}

export function hasGeminiAvailable(): boolean {
  return getGeminiStatus().active;
}

export function resolveApiUrl(path: string, apiBase?: string): string {
  const configured = apiBase !== undefined ? apiBase : getConfiguredApiBase();
  const trimmedBase = configured.trim().replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return trimmedBase ? `${trimmedBase}${normalizedPath}` : normalizedPath;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    const contentType = response.headers.get('content-type') ?? '';
    if (!response.ok || !contentType.includes('application/json')) {
      throw new Error(`Unexpected response (${response.status})`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchExamsList(): Promise<EnemExamSummary[]> {
  if (examListCache && examListCache.expiresAt > Date.now()) {
    return examListCache.data;
  }

  const externalBase = getConfiguredApiBase();
  if (externalBase) {
    try {
      const data = await fetchJsonWithTimeout<{ exams?: EnemExamSummary[] }>(
        resolveApiUrl('/api/enem/exams', externalBase),
        3500
      );
      if (Array.isArray(data.exams) && data.exams.length > 0) {
        examListCache = { data: data.exams, expiresAt: Date.now() + 1000 * 60 * 60 };
        return data.exams;
      }
    } catch {
      // Continua para consulta direta na API pública do ENEM
    }
  }

  try {
    const raw = await fetchJsonWithTimeout<Array<{ title?: string; year?: number }>>(
      `${ENEM_PUBLIC_API}/exams`,
      DIRECT_TIMEOUT_MS
    );
    const exams = raw
      .filter((e): e is { title?: string; year: number } => typeof e.year === 'number' && e.year >= 2015)
      .map((e) => ({ title: e.title || `ENEM ${e.year}`, year: e.year }))
      .sort((a, b) => b.year - a.year)
      .slice(0, 8);
    if (exams.length > 0) {
      examListCache = { data: exams, expiresAt: Date.now() + 1000 * 60 * 60 };
      return exams;
    }
  } catch {
    // Mantém lista padrão
  }

  return DEFAULT_EXAMS;
}

async function fetchQuestionsDirectlyFromPublicApi(
  year: number,
  discipline: DisciplineId
): Promise<EnemQuestion[]> {
  let rawQuestions: RawEnemQuestion[] = [];

  if (discipline === 'all') {
    const offsets = [6, 48, 93, 138];
    const batches = await Promise.allSettled(
      offsets.map((offset) =>
        fetchJsonWithTimeout<{ questions?: RawEnemQuestion[] }>(
          `${ENEM_PUBLIC_API}/exams/${year}/questions?limit=8&offset=${offset}`,
          DIRECT_TIMEOUT_MS
        )
      )
    );

    const perDisciplineLists: RawEnemQuestion[][] = [];
    for (const batch of batches) {
      if (batch.status === 'fulfilled' && Array.isArray(batch.value.questions)) {
        perDisciplineLists.push(batch.value.questions);
      }
    }

    const maxLen = Math.max(0, ...perDisciplineLists.map((list) => list.length));
    for (let i = 0; i < maxLen; i += 1) {
      for (const list of perDisciplineLists) {
        if (list[i]) rawQuestions.push(list[i]);
      }
    }
  } else {
    const validDiscipline = normalizeDiscipline(discipline);
    const offset = DISCIPLINE_OFFSETS[validDiscipline];
    const payload = await fetchJsonWithTimeout<{ questions?: RawEnemQuestion[] }>(
      `${ENEM_PUBLIC_API}/exams/${year}/questions?limit=25&offset=${offset}`,
      DIRECT_TIMEOUT_MS
    );
    rawQuestions = (payload.questions ?? []).filter(
      (q) => normalizeDiscipline(q.discipline) === validDiscipline
    );
  }

  const seenIds = new Set<string>();
  const normalized: EnemQuestion[] = [];
  for (const raw of rawQuestions) {
    const item = normalizeEnemQuestion(raw, year);
    if (item && !seenIds.has(item.id)) {
      seenIds.add(item.id);
      normalized.push(item);
    }
  }

  return normalized;
}

export async function fetchExamQuestions(
  year: number,
  discipline: DisciplineId
): Promise<QuestionsApiResponse> {
  const cacheKey = `${year}:${discipline}`;
  const cached = questionsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      questions: cached.data,
      source: 'api',
      year,
      totalAvailable: cached.data.length,
    };
  }

  const externalBase = getConfiguredApiBase();
  if (externalBase) {
    try {
      const params = new URLSearchParams({ year: String(year), discipline });
      const data = await fetchJsonWithTimeout<QuestionsApiResponse>(
        resolveApiUrl(`/api/enem/questions?${params.toString()}`, externalBase),
        4500
      );
      if (Array.isArray(data.questions) && data.questions.length > 0) {
        if (data.source === 'api') {
          questionsCache.set(cacheKey, {
            data: data.questions,
            expiresAt: Date.now() + 1000 * 60 * 30,
          });
        }
        return data;
      }
    } catch {
      // Continua para a API pública do ENEM
    }
  }

  try {
    const directQuestions = await fetchQuestionsDirectlyFromPublicApi(year, discipline);
    if (directQuestions.length > 0) {
      questionsCache.set(cacheKey, {
        data: directQuestions,
        expiresAt: Date.now() + 1000 * 60 * 30,
      });
      return {
        questions: directQuestions,
        source: 'api',
        year,
        totalAvailable: directQuestions.length,
      };
    }
  } catch {
    // Plano B: 5 questões reais embutidas no app
  }

  const filteredFallback =
    discipline === 'all'
      ? FALLBACK_ENEM_QUESTIONS
      : FALLBACK_ENEM_QUESTIONS.filter((q) => q.discipline === discipline);
  const finalFallback = filteredFallback.length > 0 ? filteredFallback : FALLBACK_ENEM_QUESTIONS;

  return {
    questions: finalFallback,
    source: 'fallback',
    year,
    totalAvailable: finalFallback.length,
    notice:
      'A API pública do ENEM demorou a responder. Carregamos o banco local de questões reais de provas anteriores.',
  };
}

function normalizeTriLevel(raw?: string): TriLevel {
  const lower = (raw ?? '').toLowerCase();
  if (lower.includes('fác') || lower.includes('fac')) return 'Fácil';
  if (lower.includes('dif')) return 'Difícil';
  return 'Médio';
}

export function shouldFallbackGeminiModel(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (
    msg.includes('403') ||
    msg.includes('permission_denied') ||
    msg.includes('api_key_invalid') ||
    msg.includes('api key not valid')
  ) {
    return false;
  }
  return (
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('404') ||
    msg.includes('not_found') ||
    msg.includes('not found') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed')
  );
}

export function buildClientGenerateConfig<T extends Record<string, unknown>>(
  model: string,
  baseConfig?: T
): T | undefined {
  if (!baseConfig) return undefined;
  const next: Record<string, unknown> = { ...baseConfig };
  if (model.startsWith('gemini-4')) {
    if (!next.thinkingConfig) {
      next.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }
  } else {
    delete next.thinkingConfig;
  }
  return next as T;
}

function formatGeminiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return 'Chave da API do Gemini inválida ou sem permissão. Verifique em "Chave IA".';
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return 'Limite de requisições da API do Gemini atingido temporariamente. Tente novamente em instantes.';
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return 'O Gemini está com alta demanda momentânea. Clique em "Tentar novamente" em alguns segundos.';
  }
  return 'Não foi possível concluir a análise do Gemini no momento. Clique em "Tentar novamente".';
}

export async function generateWithModelFallback(
  ai: Pick<GoogleGenAI, 'models'>,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  options?: {
    models?: readonly string[];
    delayMs?: number;
    sleepFn?: (ms: number) => Promise<void>;
  }
) {
  const models = options?.models ?? GEMINI_MODEL_CHAIN;
  const delayMs = options?.delayMs ?? 150;
  const sleepFn =
    options?.sleepFn ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  let lastError: unknown;

  for (let i = 0; i < models.length; i += 1) {
    const model = models[i];
    const config = buildClientGenerateConfig(
      model,
      params.config as Record<string, unknown> | undefined
    ) as typeof params.config;

    try {
      return await ai.models.generateContent({
        ...params,
        model,
        config,
      });
    } catch (err) {
      lastError = err;
      const hasNextModel = i < models.length - 1;
      if (!hasNextModel || !shouldFallbackGeminiModel(err)) {
        throw err;
      }
      if (delayMs > 0) {
        await sleepFn(delayMs);
      }
    }
  }

  throw lastError;
}

function createStaticGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ClassifyPayload {
  questionId: string;
  title: string;
  discipline: string;
  context: string | null;
  alternativesIntroduction: string | null;
  alternatives: EnemAlternative[];
}

export async function classifyQuestionWithGemini(
  payload: ClassifyPayload
): Promise<QuestionClassification> {
  const externalBase = getConfiguredApiBase();
  if (externalBase) {
    const response = await fetch(resolveApiUrl('/api/gemini/classify', externalBase), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      throw new Error('Resposta inválida do servidor de classificação Gemini.');
    }

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Falha ao classificar questão via Gemini.');
    }
    return data as QuestionClassification;
  }

  const ai = createStaticGeminiClient();
  if (!ai) {
    throw new Error('Classificação via IA aguardando chave do Gemini.');
  }

  const altSummary = payload.alternatives
    .map((a) => `${a.letter}) ${a.text ?? '[imagem]'}`)
    .join('\n');

  const prompt = `Classifique esta questão oficial do ENEM segundo a Matriz de Referência do INEP e a Teoria de Resposta ao Item (TRI).

Questão: ${payload.title}
Área: ${payload.discipline}
Texto-base:
${payload.context ?? '(sem texto-base)'}

Enunciado:
${payload.alternativesIntroduction ?? ''}

Alternativas:
${altSummary}

Retorne estritamente em JSON com:
- assunto_especifico: tema curricular específico em português (2 a 5 palavras).
- nivel_tri: exatamente "Fácil", "Médio" ou "Difícil".
- habilidade_inep: formato "H<número> - Competência <número>".`;

  try {
    const response = await generateWithModelFallback(
      ai,
      {
        contents: prompt,
        config: {
          systemInstruction:
            'Você é um especialista sênior em psicometria TRI e na Matriz de Referência oficial do ENEM/INEP. Responda apenas em JSON válido e conciso em português do Brasil.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              assunto_especifico: { type: Type.STRING },
              nivel_tri: { type: Type.STRING },
              habilidade_inep: { type: Type.STRING },
            },
            required: ['assunto_especifico', 'nivel_tri', 'habilidade_inep'],
          },
        },
      },
      { models: DIAGNOSTIC_MODEL_CHAIN }
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<QuestionClassification>;
    return {
      assunto_especifico: parsed.assunto_especifico?.trim() || 'Interpretação e Análise',
      nivel_tri: normalizeTriLevel(parsed.nivel_tri),
      habilidade_inep: parsed.habilidade_inep?.trim() || 'H15 - Competência 4',
      classifiedBy: 'gemini',
    };
  } catch (err) {
    throw new Error(formatGeminiError(err));
  }
}

interface DiagnosePayload {
  year?: number;
  questionIndex?: number;
  title: string;
  discipline: string;
  context: string | null;
  alternativesIntroduction: string | null;
  alternatives: EnemAlternative[];
  correctAlternative: AlternativeLetter;
  selectedLetter: AlternativeLetter;
  isChute: boolean;
  timeSpentSeconds: number;
  nivelTri: TriLevel;
  assuntoEspecifico: string;
}

export async function diagnoseAttemptWithGemini(
  payload: DiagnosePayload
): Promise<DiagnosticFeedback> {
  const diagKey = makeSharedDiagnosisDocId(
    payload.year,
    payload.questionIndex,
    payload.selectedLetter
  );

  // 1. Base local instantânea (Zero consumo extra de IA)
  if (diagKey) {
    const localHit = readCachedDiagnosisLocal(diagKey);
    if (localHit) {
      return localHit;
    }

    // 2. Base global compartilhada no Firestore (Zero consumo extra de IA)
    const sharedHit = await getSharedDiagnosisFromFirestore(diagKey);
    if (sharedHit) {
      writeCachedDiagnosisLocal(diagKey, sharedHit);
      return sharedHit;
    }
  }

  const externalBase = getConfiguredApiBase();
  if (externalBase) {
    const response = await fetch(resolveApiUrl('/api/gemini/diagnose', externalBase), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      throw new Error('Resposta inválida do servidor de diagnóstico Gemini.');
    }

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Erro ao gerar diagnóstico cirúrgico.');
    }
    const result: DiagnosticFeedback = {
      ...(data as DiagnosticFeedback),
      cacheSource: 'ai',
    };
    if (diagKey) {
      writeCachedDiagnosisLocal(diagKey, result);
      if (payload.year && payload.questionIndex) {
        void saveSharedDiagnosisToFirestore(
          diagKey,
          {
            year: payload.year,
            questionIndex: payload.questionIndex,
            selectedLetter: payload.selectedLetter,
            correctAlternative: payload.correctAlternative,
            discipline: normalizeDiscipline(payload.discipline),
            nivelTri: payload.nivelTri,
            assuntoEspecifico: payload.assuntoEspecifico,
          },
          result
        );
      }
    }
    return result;
  }

  const ai = createStaticGeminiClient();
  if (!ai) {
    throw new Error(
      'Nenhuma chave da API do Gemini disponível no momento. Clique em "Chave IA" para informar uma chave opcional.'
    );
  }

  const isCorrect = payload.selectedLetter === payload.correctAlternative;
  const altSummary = payload.alternatives
    .map((a) => `${a.letter}) ${a.text ?? '[imagem]'}`)
    .join('\n');

  const prompt = `Faça um diagnóstico pedagógico cirúrgico de alta performance para um vestibulando do ENEM.

Questão: ${payload.title}
Área: ${payload.discipline}
Assunto: ${payload.assuntoEspecifico}
Nível TRI estimado: ${payload.nivelTri}

Texto-base:
${payload.context ?? '(sem texto-base)'}

Enunciado:
${payload.alternativesIntroduction ?? ''}

Alternativas:
${altSummary}

Dados da tentativa do aluno:
- Gabarito oficial: ${payload.correctAlternative}
- Alternativa marcada pelo aluno: ${payload.selectedLetter} (${isCorrect ? 'ACERTOU' : 'ERROU'})
- Aluno marcou como CHUTE? ${payload.isChute ? 'SIM' : 'NÃO'}
- Tempo gasto na questão: ${payload.timeSpentSeconds} segundos

Instruções obrigatórias (direto ao ponto, sem enrolação, português do Brasil):
1. analise_erro: Se o aluno errou, identifique qual distrator do ENEM na alternativa ${payload.selectedLetter} o induziu ao erro. Se acertou, explique por que ${payload.correctAlternative} neutraliza o principal distrator (e alerte se marcou como chute).
2. alerta_tri: Avalie o impacto na coerência da nota TRI considerando nível (${payload.nivelTri}), acerto/erro, chute (${payload.isChute ? 'sim' : 'não'}) e tempo (${payload.timeSpentSeconds}s).
3. resolucao_passo_a_passo: Lista de 3 a 4 passos curtos e objetivos para resolver com rapidez.
4. conceito_chave: Uma frase curta sintetizando a regra/conceito a memorizar.`;

  try {
    const response = await generateWithModelFallback(
      ai,
      {
        contents: prompt,
        config: {
          systemInstruction:
            'Você é um mentor especialista em aprovação no ENEM e análise de distratores da banca INEP/Cebraspe. Seja cirúrgico, claro, empático e direto ao ponto.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              analise_erro: { type: Type.STRING },
              alerta_tri: { type: Type.STRING },
              resolucao_passo_a_passo: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              conceito_chave: { type: Type.STRING },
            },
            required: ['analise_erro', 'alerta_tri', 'resolucao_passo_a_passo', 'conceito_chave'],
          },
        },
      },
      { models: DIAGNOSTIC_MODEL_CHAIN }
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<DiagnosticFeedback>;
    const result: DiagnosticFeedback = {
      analise_erro: parsed.analise_erro?.trim() || 'Análise de distrator indisponível.',
      alerta_tri: parsed.alerta_tri?.trim() || 'Mantenha a constância nas questões fáceis e médias.',
      resolucao_passo_a_passo:
        Array.isArray(parsed.resolucao_passo_a_passo) && parsed.resolucao_passo_a_passo.length > 0
          ? parsed.resolucao_passo_a_passo
          : ['Releia o comando central do enunciado e relacione diretamente ao texto-base.'],
      conceito_chave:
        parsed.conceito_chave?.trim() || 'Leia o comando antes do texto-base para filtrar distratores.',
      cacheSource: 'ai',
    };

    if (diagKey) {
      writeCachedDiagnosisLocal(diagKey, result);
      if (payload.year && payload.questionIndex) {
        void saveSharedDiagnosisToFirestore(
          diagKey,
          {
            year: payload.year,
            questionIndex: payload.questionIndex,
            selectedLetter: payload.selectedLetter,
            correctAlternative: payload.correctAlternative,
            discipline: normalizeDiscipline(payload.discipline),
            nivelTri: payload.nivelTri,
            assuntoEspecifico: payload.assuntoEspecifico,
          },
          result
        );
      }
    }

    return result;
  } catch (err) {
    throw new Error(formatGeminiError(err));
  }
}

const TOPIC_SCAN_YEARS = [2023, 2022, 2021, 2020, 2019, 2018, 2017] as const;
const MULTI_YEAR_DISCIPLINE_OFFSETS: Record<ConcreteDiscipline, number> = {
  linguagens: 1,
  'ciencias-humanas': 45,
  'ciencias-natureza': 90,
  matematica: 135,
};
const TOPIC_CACHE_STORAGE_KEY = 'enem_master_topic_cache_v1';

const multiYearDisciplineCache = new Map<ConcreteDiscipline, CachedEntry<EnemQuestion[]>>();
const topicExpansionCache = new Map<string, TopicExpansion>();
const topicSearchMemoryCache = new Map<string, TopicSearchResult>();

export interface TopicSearchResult {
  topic: string;
  discipline: ConcreteDiscipline;
  questions: EnemQuestion[];
  expandedKeywords: string[];
  yearsScanned: number[];
  expansionSource: 'gemini' | 'dictionary';
}

function readTopicCacheFromSession(normalizedKey: string): TopicSearchResult | null {
  const inMem = topicSearchMemoryCache.get(normalizedKey);
  if (inMem) return inMem;

  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(TOPIC_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, TopicSearchResult>;
    const entry = map[normalizedKey];
    if (entry && Array.isArray(entry.questions)) {
      topicSearchMemoryCache.set(normalizedKey, entry);
      return entry;
    }
  } catch {
    // Ignora storage indisponível ou corrompido
  }
  return null;
}

function writeTopicCacheToSession(normalizedKey: string, result: TopicSearchResult): void {
  topicSearchMemoryCache.set(normalizedKey, result);
  if (typeof window === 'undefined') return;
  try {
    const raw = window.sessionStorage.getItem(TOPIC_CACHE_STORAGE_KEY);
    const map: Record<string, TopicSearchResult> = raw
      ? (JSON.parse(raw) as Record<string, TopicSearchResult>)
      : {};
    map[normalizedKey] = result;
    // Mantém os últimos 12 tópicos pesquisados no sessionStorage para evitar estourar cota
    const keys = Object.keys(map);
    if (keys.length > 12) {
      delete map[keys[0]];
    }
    window.sessionStorage.setItem(TOPIC_CACHE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignora limite de quota do sessionStorage (cache em memória segue ativo)
  }
}

/**
 * 1. Expansão de Palavras-Chave com Gemini (com fallback automático para dicionário ENEM):
 * Identifica a disciplina exata da API e gera de 8 a 12 termos, expressões e símbolos
 * reais que aparecem nos enunciados do ENEM sobre o assunto pedido.
 */
export async function expandTopicKeywordsWithGemini(rawTopic: string): Promise<TopicExpansion> {
  const topic = rawTopic.trim();
  const cacheKey = normalizeText(topic);
  const cached = topicExpansionCache.get(cacheKey);
  if (cached) return cached;

  const dictionaryFallback = expandTopicWithDictionary(topic);
  const ai = createStaticGeminiClient();
  if (!ai) {
    topicExpansionCache.set(cacheKey, dictionaryFallback);
    return dictionaryFallback;
  }

  const prompt = `Você é um especialista em buscas no banco oficial de provas do ENEM (INEP).
Para o assunto de estudo: "${topic}"

Retorne estritamente em JSON:
1. discipline: a área exata da API do ENEM, sendo obrigatoriamente uma destas 4 strings:
   "matematica", "ciencias-natureza", "ciencias-humanas" ou "linguagens".
2. keywords: uma lista com 8 a 12 termos, palavras-chave curtas e símbolos REAIS que aparecem literalmente nos textos-base e enunciados de questões oficiais do ENEM sobre esse tema.
Exemplos:
- "Porcentagem e Razão" -> ["%", "por cento", "desconto", "acréscimo", "taxa", "proporcional", "razão", "escala", "índice", "fração"]
- "Progressão Aritmética" -> ["progressão", "sequência", "termo", "razão", "constante", "regularidade", "padrão", "anual", "mensal"]
- "Eletroquímica" -> ["pilha", "bateria", "eletrólise", "eletrodo", "cátodo", "ânodo", "oxidação", "redução", "elétrons", "corrosão"]`;

  try {
    const response = await generateWithModelFallback(
      ai,
      {
        contents: prompt,
        config: {
          systemInstruction:
            'Responda apenas em JSON válido. Escolha palavras-chave concretas e frequentes em enunciados reais do ENEM em português do Brasil.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              discipline: { type: Type.STRING },
              keywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['discipline', 'keywords'],
          },
        },
      },
      { models: DIAGNOSTIC_MODEL_CHAIN }
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      discipline?: string;
      keywords?: unknown;
    };

    const allowedDisciplines: ConcreteDiscipline[] = [
      'linguagens',
      'ciencias-humanas',
      'ciencias-natureza',
      'matematica',
    ];
    const parsedDisc = normalizeDiscipline(parsed.discipline);
    const discipline = allowedDisciplines.includes(parsedDisc)
      ? parsedDisc
      : dictionaryFallback.discipline;

    const rawKeywords = Array.isArray(parsed.keywords)
      ? parsed.keywords.filter((item): item is string => typeof item === 'string')
      : [];
    const keywords = sanitizeExpandedKeywords(rawKeywords, topic);

    if (keywords.length >= 4) {
      const expansion: TopicExpansion = {
        discipline,
        keywords,
        source: 'gemini',
      };
      topicExpansionCache.set(cacheKey, expansion);
      return expansion;
    }
  } catch {
    // Recorre silenciosamente ao dicionário semântico local
  }

  topicExpansionCache.set(cacheKey, dictionaryFallback);
  return dictionaryFallback;
}

/**
 * 2. Varredura Paralela em Múltiplos Anos na ENEM API (2017–2023):
 * Busca em paralelo os lotes completos da disciplina solicitada em 7 edições oficiais
 * e mantém em cache na memória para filtragem instantânea.
 */
async function fetchMultiYearDisciplineQuestions(
  discipline: ConcreteDiscipline
): Promise<{ questions: EnemQuestion[]; yearsScanned: number[] }> {
  const cached = multiYearDisciplineCache.get(discipline);
  if (cached && cached.expiresAt > Date.now()) {
    const yearsScanned = Array.from(new Set(cached.data.map((q) => q.year))).sort((a, b) => b - a);
    return { questions: cached.data, yearsScanned };
  }

  const offset = MULTI_YEAR_DISCIPLINE_OFFSETS[discipline];

  const settled = await Promise.allSettled(
    TOPIC_SCAN_YEARS.map(async (year) => {
      const payload = await fetchJsonWithTimeout<{ questions?: RawEnemQuestion[] }>(
        `${ENEM_PUBLIC_API}/exams/${year}/questions?limit=50&offset=${offset}`,
        7000
      );
      const validRaw = (payload.questions ?? []).filter(
        (q) => normalizeDiscipline(q.discipline) === discipline
      );
      const normalized: EnemQuestion[] = [];
      for (const raw of validRaw) {
        const item = normalizeEnemQuestion(raw, year);
        if (item) {
          normalized.push({ ...item, origin: 'official-api' });
        }
      }
      return { year, questions: normalized };
    })
  );

  const seenIds = new Set<string>();
  const allQuestions: EnemQuestion[] = [];
  const yearsScanned: number[] = [];

  for (const outcome of settled) {
    if (outcome.status !== 'fulfilled') continue;
    if (outcome.value.questions.length > 0) {
      yearsScanned.push(outcome.value.year);
    }
    for (const q of outcome.value.questions) {
      if (!seenIds.has(q.id)) {
        seenIds.add(q.id);
        allQuestions.push(q);
      }
    }
  }

  // Inclui também questões reais embutidas da mesma área caso a API externa tenha falhado parcialmente
  if (allQuestions.length === 0) {
    for (const fallbackQ of FALLBACK_ENEM_QUESTIONS) {
      if (fallbackQ.discipline === discipline && !seenIds.has(fallbackQ.id)) {
        seenIds.add(fallbackQ.id);
        allQuestions.push({ ...fallbackQ, origin: 'official-fallback' });
      }
    }
  } else {
    multiYearDisciplineCache.set(discipline, {
      data: allQuestions,
      expiresAt: Date.now() + 1000 * 60 * 45,
    });
  }

  return {
    questions: allQuestions,
    yearsScanned: yearsScanned.sort((a, b) => b - a),
  };
}

/**
 * Motor de Busca Profunda e Semântica do Módulo "Treino por Assunto":
 * - Expande palavras-chave reais de enunciados via Gemini (ou dicionário inteligente local).
 * - Varre em paralelo 7 edições oficiais do ENEM (2017–2023) na api.enem.dev.
 * - Filtra e ordena exclusivamente questões oficiais reais que correspondam ao tema digitado.
 * - Salva o resultado em memória e sessionStorage para navegação instantânea.
 */
export async function searchAndBuildTopicQuestions(rawTopic: string): Promise<TopicSearchResult> {
  const topic = rawTopic.trim();
  const normalizedKey = normalizeText(topic);

  const cachedResult = readTopicCacheFromSession(normalizedKey);
  if (cachedResult) {
    return cachedResult;
  }

  // Dispara expansão semântica + varredura multi-ano em paralelo usando a disciplina inferida
  const heuristicDiscipline = inferDisciplineFromTopic(topic);
  const [expansion, preFetchedPool] = await Promise.all([
    expandTopicKeywordsWithGemini(topic),
    fetchMultiYearDisciplineQuestions(heuristicDiscipline),
  ]);

  const poolResult =
    expansion.discipline === heuristicDiscipline
      ? preFetchedPool
      : await fetchMultiYearDisciplineQuestions(expansion.discipline);

  const ranked = filterAndRankOfficialQuestionsByKeywords(
    poolResult.questions,
    topic,
    expansion.keywords
  );

  const result: TopicSearchResult = {
    topic,
    discipline: expansion.discipline,
    questions: ranked.map((item) => item.question),
    expandedKeywords: expansion.keywords,
    yearsScanned: poolResult.yearsScanned,
    expansionSource: expansion.source,
  };

  // Só persiste no cache se encontrou questões oficiais reais (evita cachear falha transitória de rede)
  if (result.questions.length > 0) {
    writeTopicCacheToSession(normalizedKey, result);
  }

  return result;
}

const SINGLE_QUESTION_CACHE_KEY = 'enem_master_single_q_cache_v1';
const singleQuestionMemoryCache = new Map<string, EnemQuestion>();
const singleQuestionInFlight = new Map<string, Promise<EnemQuestion | null>>();
let semanticIndexPromise: Promise<SemanticIndexDocument | null> | null = null;
let semanticIndexData: SemanticIndexDocument | null = null;

/**
 * Carrega uma única vez o Índice Semântico pré-classificado (`./enem-index.json`)
 * gerado automaticamente pelo GitHub Actions e mantido em `public/enem-index.json`.
 */
export async function loadSemanticIndex(): Promise<SemanticIndexDocument | null> {
  if (semanticIndexData) return semanticIndexData;
  if (semanticIndexPromise) return semanticIndexPromise;

  semanticIndexPromise = (async () => {
    try {
      const response = await fetch('./enem-index.json', {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return null;
      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json') && !contentType.includes('text/plain')) {
        return null;
      }
      const raw = (await response.json()) as unknown;
      const parsed = parseSemanticIndexDocument(raw);
      if (parsed) {
        semanticIndexData = parsed;
      }
      return parsed;
    } catch {
      return null;
    } finally {
      if (!semanticIndexData) {
        semanticIndexPromise = null;
      }
    }
  })();

  return semanticIndexPromise;
}

function readSingleQuestionFromSession(key: string): EnemQuestion | null {
  const mem = singleQuestionMemoryCache.get(key);
  if (mem) return mem;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SINGLE_QUESTION_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, EnemQuestion>;
    const found = map[key];
    if (found && found.id) {
      singleQuestionMemoryCache.set(key, found);
      return found;
    }
  } catch {
    // Ignora storage indisponível
  }
  return null;
}

function writeSingleQuestionToSession(key: string, question: EnemQuestion): void {
  singleQuestionMemoryCache.set(key, question);
  if (typeof window === 'undefined') return;
  try {
    const raw = window.sessionStorage.getItem(SINGLE_QUESTION_CACHE_KEY);
    const map: Record<string, EnemQuestion> = raw
      ? (JSON.parse(raw) as Record<string, EnemQuestion>)
      : {};
    map[key] = question;
    const keys = Object.keys(map);
    if (keys.length > 60) {
      delete map[keys[0]];
    }
    window.sessionStorage.setItem(SINGLE_QUESTION_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignora cota cheia do sessionStorage
  }
}

function attachIndexClassification(
  question: EnemQuestion,
  indexMeta?: SemanticIndexItem,
  isGeminiIndex = false
): EnemQuestion {
  if (!indexMeta) return question;
  return {
    ...question,
    origin: 'official-api',
    classification: {
      assunto_especifico: indexMeta.assuntos[0] || question.classification?.assunto_especifico || 'ENEM Oficial',
      nivel_tri: indexMeta.nivel_tri,
      habilidade_inep: indexMeta.habilidade_inep,
      classifiedBy: isGeminiIndex ? 'gemini' : 'baseline',
    },
  };
}

/**
 * Busca instantaneamente o enunciado oficial completo pelo endpoint direto:
 * `https://api.enem.dev/v1/exams/{year}/questions/{index}` com cache em memória e sessionStorage.
 */
export async function fetchOfficialQuestionByYearAndIndex(
  year: number,
  index: number,
  indexMeta?: SemanticIndexItem,
  isGeminiIndex = false
): Promise<EnemQuestion | null> {
  const cacheKey = `${year}-${index}`;
  const cached = readSingleQuestionFromSession(cacheKey);
  if (cached) {
    return attachIndexClassification(cached, indexMeta, isGeminiIndex);
  }

  const pending = singleQuestionInFlight.get(cacheKey);
  if (pending) {
    const resolved = await pending;
    return resolved ? attachIndexClassification(resolved, indexMeta, isGeminiIndex) : null;
  }

  const request = (async () => {
    try {
      const raw = await fetchJsonWithTimeout<RawEnemQuestion>(
        `${ENEM_PUBLIC_API}/exams/${year}/questions/${index}`,
        DIRECT_TIMEOUT_MS
      );
      const normalized = normalizeEnemQuestion(raw, year);
      if (!normalized) return null;
      const official: EnemQuestion = { ...normalized, origin: 'official-api' };
      writeSingleQuestionToSession(cacheKey, official);
      return official;
    } catch {
      return null;
    } finally {
      singleQuestionInFlight.delete(cacheKey);
    }
  })();

  singleQuestionInFlight.set(cacheKey, request);
  const resolved = await request;
  return resolved ? attachIndexClassification(resolved, indexMeta, isGeminiIndex) : null;
}

/**
 * Pré-carrega silenciosamente a próxima questão do índice em segundo plano
 * para que o clique em "Próxima Questão deste Assunto" seja instantâneo.
 */
export function prefetchOfficialQuestion(
  item: SemanticIndexItem | undefined,
  isGeminiIndex = false
): void {
  if (!item) return;
  void fetchOfficialQuestionByYearAndIndex(item.year, item.index, item, isGeminiIndex);
}

interface CachedMasteryLessonRecord {
  trail: MasteryTrail;
  cachedAt: number;
}

const MAX_CACHED_LESSONS = 30;
const masteryTrailMemoryCache = new Map<string, MasteryTrail>();

function getDefaultLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readCachedMasteryLesson(
  rawTopic: string,
  storage: Pick<Storage, 'getItem'> | null = getDefaultLocalStorage()
): MasteryTrail | null {
  const normalizedKey = normalizeText(rawTopic);
  if (!normalizedKey) return null;

  if (storage === getDefaultLocalStorage()) {
    const mem = masteryTrailMemoryCache.get(normalizedKey);
    if (mem) return mem;
  }

  if (!storage) return null;
  try {
    const raw = storage.getItem(MASTERY_LESSONS_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, CachedMasteryLessonRecord | MasteryTrail>;
    const entry = map[normalizedKey];
    const found =
      entry && typeof entry === 'object' && 'trail' in entry
        ? (entry as CachedMasteryLessonRecord).trail
        : (entry as MasteryTrail | undefined);

    if (found && found.topic && found.stage1 && found.stage2 && found.stage3) {
      const withSource: MasteryTrail = {
        ...found,
        cacheSource: found.cacheSource === 'shared-firestore' ? 'shared-firestore' : 'local-cache',
      };
      if (storage === getDefaultLocalStorage()) {
        masteryTrailMemoryCache.set(normalizedKey, withSource);
      }
      return withSource;
    }
  } catch {
    // Ignora storage indisponível ou corrompido
  }
  return null;
}

export function writeCachedMasteryLesson(
  rawTopic: string,
  trail: MasteryTrail,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = getDefaultLocalStorage(),
  maxEntries: number = MAX_CACHED_LESSONS
): void {
  const normalizedKey = normalizeText(rawTopic);
  if (!normalizedKey) return;

  if (storage === getDefaultLocalStorage()) {
    masteryTrailMemoryCache.set(normalizedKey, trail);
  }

  if (!storage) return;
  try {
    const raw = storage.getItem(MASTERY_LESSONS_CACHE_KEY);
    const parsed: Record<string, CachedMasteryLessonRecord> = raw
      ? (JSON.parse(raw) as Record<string, CachedMasteryLessonRecord>)
      : {};

    parsed[normalizedKey] = {
      trail,
      cachedAt: Date.now(),
    };

    const keys = Object.keys(parsed);
    if (keys.length > maxEntries) {
      const oldestKeys = keys
        .sort((a, b) => (parsed[a]?.cachedAt ?? 0) - (parsed[b]?.cachedAt ?? 0))
        .slice(0, keys.length - maxEntries);
      for (const oldKey of oldestKeys) {
        delete parsed[oldKey];
      }
    }

    storage.setItem(MASTERY_LESSONS_CACHE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignora cota cheia do localStorage (cache em memória segue ativo)
  }
}

/**
 * Gera a Trilha de Domínio Cognitivo em 4 Etapas com arquitetura sustentável
 * ("Gere uma vez, reutilize para sempre"):
 * 1) Verifica `localStorage` (`enem_master_ai_lessons_cache`)
 * 2) Verifica a coleção global compartilhada `shared_lessons` no Firebase Firestore
 * 3) Apenas se for um tema inédito (ou regeneração explícita), chama o Gemini e salva
 *    no cache local e na base compartilhada do Firestore.
 */
export async function generateMasteryTrailWithGemini(
  rawTopic: string,
  disciplineHint?: ConcreteDiscipline,
  options?: { forceRefresh?: boolean }
): Promise<MasteryTrail> {
  const topic = rawTopic.trim();

  if (!options?.forceRefresh) {
    const cached = readCachedMasteryLesson(topic);
    if (cached) return cached;

    const shared = await getSharedLessonFromFirestore(topic);
    if (shared) {
      writeCachedMasteryLesson(topic, shared);
      return shared;
    }
  }

  const ai = createStaticGeminiClient();
  if (!ai) {
    throw new Error(
      'Nenhuma chave da API do Gemini disponível no momento. Clique em "Chave IA" no topo para informar uma chave opcional.'
    );
  }

  const prompt = `Crie uma Trilha de Domínio Cognitivo com máxima profundidade pedagógica para um vestibulando brasileiro dominar de verdade o tema do ENEM: "${topic}".
${disciplineHint ? `Área provável do ENEM: ${disciplineHint}.` : ''}

Aplique neurociência da aprendizagem (Intuição profunda antes da formalização, Analogia vívida, Desconstrução sem decoreba, Exemplo detalhado passo a passo e Recuperação Ativa). Escreva em português do Brasil, de forma clara, rigorosa, rica em conexões reais e focada na banca do INEP.

Retorne estritamente o JSON seguindo o schema:
- topic: nome limpo do assunto em português.
- discipline: exatamente uma de "matematica", "ciencias-natureza", "ciencias-humanas" ou "linguagens".
- tagline: 1 frase de impacto explicando por que dominar este assunto rende pontos estratégicos na nota TRI do ENEM.
- stage1 (Mapa Mental & Intuição):
  - intuition: explicação intuitiva rica e sem jargões vazios (3 a 4 frases bem construídas) revelando O PORQUÊ desse assunto existir, qual problema real ele resolve e qual lógica governa o tema.
  - everydayAnalogy: { title, description } uma analogia concreta e memorável do cotidiano brasileiro conectada diretamente ao mecanismo do tema.
  - mentalMapNodes: exatamente 4 nós { concept, connection } construindo a cadeia lógica completa da ideia-base até a leitura de enunciados do ENEM.
  - howEnemCharges: { pattern (como o INEP contextualiza, quais formatos de texto/gráfico/fonte usa e qual competência cobra), classicTrap (descreva especificamente as armadilhas clássicas e distratores recorrentes da banca que derrubam a maioria dos candidatos) }.
- stage2 (Pilares & Fórmulas sem Decoreba):
  - pillars: exatamente 3 pilares/fórmulas essenciais { title, expression (fórmula limpa ou princípio sintético), explanation (explicação profunda do porquê cada relação funciona, sem decoreba), parts: lista de 2 a 4 itens { symbol, meaning } destrinchando cada variável, termo ou mecanismo peça por peça }.
  - workedExample: { scenario (enunciado completo estilo ENEM com dados numéricos concretos para Exatas/Natureza ou contexto histórico/documental específico com datas, atores e processos para Humanas/Linguagens), steps (4 passos detalhados e comentados, mostrando cada cálculo intermediário ou raciocínio interpretativo linha a linha, sem numeração no texto), finalAnswer (resultado final exato e lição prática para reconhecer variações desse problema na prova) }.
- stage3 (Check-up de Recuperação Ativa):
  - recallQuestions: exatamente 2 perguntas conceituais inteligentes (estilo mini-desafio que testa raciocínio profundo e desarma pegadinhas clássicas do INEP), cada uma com:
    - question
    - options: 4 alternativas plausíveis com letter ("A", "B", "C", "D") e text
    - correctLetter ("A", "B", "C" ou "D")
    - feedbackCorrect (reforço conceitual explicando por que essa lógica vence o distrator)
    - feedbackWrong (correção didática explicando exatamente qual armadilha do ENEM causou o erro e como raciocinar certo)
  - feynmanPrompt: um desafio objetivo pedindo ao aluno que explique com suas próprias palavras (em até 2 linhas) o mecanismo central do tema como se ensinasse um amigo.`;

  try {
    const response = await generateWithModelFallback(
      ai,
      {
        contents: prompt,
        config: {
          systemInstruction:
            'Você é um professor mestre em aprendizagem acelerada, neurociência cognitiva e matriz oficial do ENEM/INEP. Entregue máxima profundidade pedagógica com clareza cristalina, exemplos numéricos ou históricos concretos e armadilhas reais da banca. Responda estritamente em JSON válido em português do Brasil.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING },
              discipline: { type: Type.STRING },
              tagline: { type: Type.STRING },
              stage1: {
                type: Type.OBJECT,
                properties: {
                  intuition: { type: Type.STRING },
                  everydayAnalogy: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                    },
                    required: ['title', 'description'],
                  },
                  mentalMapNodes: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        concept: { type: Type.STRING },
                        connection: { type: Type.STRING },
                      },
                      required: ['concept', 'connection'],
                    },
                  },
                  howEnemCharges: {
                    type: Type.OBJECT,
                    properties: {
                      pattern: { type: Type.STRING },
                      classicTrap: { type: Type.STRING },
                    },
                    required: ['pattern', 'classicTrap'],
                  },
                },
                required: ['intuition', 'everydayAnalogy', 'mentalMapNodes', 'howEnemCharges'],
              },
              stage2: {
                type: Type.OBJECT,
                properties: {
                  pillars: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        expression: { type: Type.STRING },
                        explanation: { type: Type.STRING },
                        parts: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              symbol: { type: Type.STRING },
                              meaning: { type: Type.STRING },
                            },
                            required: ['symbol', 'meaning'],
                          },
                        },
                      },
                      required: ['title', 'expression', 'explanation', 'parts'],
                    },
                  },
                  workedExample: {
                    type: Type.OBJECT,
                    properties: {
                      scenario: { type: Type.STRING },
                      steps: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      finalAnswer: { type: Type.STRING },
                    },
                    required: ['scenario', 'steps', 'finalAnswer'],
                  },
                },
                required: ['pillars', 'workedExample'],
              },
              stage3: {
                type: Type.OBJECT,
                properties: {
                  recallQuestions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        question: { type: Type.STRING },
                        options: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              letter: { type: Type.STRING },
                              text: { type: Type.STRING },
                            },
                            required: ['letter', 'text'],
                          },
                        },
                        correctLetter: { type: Type.STRING },
                        feedbackCorrect: { type: Type.STRING },
                        feedbackWrong: { type: Type.STRING },
                      },
                      required: [
                        'question',
                        'options',
                        'correctLetter',
                        'feedbackCorrect',
                        'feedbackWrong',
                      ],
                    },
                  },
                  feynmanPrompt: { type: Type.STRING },
                },
                required: ['recallQuestions', 'feynmanPrompt'],
              },
            },
            required: ['topic', 'discipline', 'tagline', 'stage1', 'stage2', 'stage3'],
          },
        },
      },
      { models: MASTERY_MODEL_CHAIN }
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as unknown;
    const normalized: MasteryTrail = {
      ...normalizeMasteryTrail(parsed, topic, disciplineHint),
      cacheSource: 'ai',
    };
    writeCachedMasteryLesson(topic, normalized);
    void saveSharedLessonToFirestore(topic, normalized);
    return normalized;
  } catch (err) {
    throw new Error(formatGeminiError(err));
  }
}

/**
 * Avalia em tempo real a explicação do aluno na Técnica de Feynman (2 linhas) via Gemini
 * priorizando o modelo ágil e econômico (`gemini-3.1-flash-lite` -> `gemini-3.8-flash`).
 */
export async function evaluateFeynmanExplanationWithGemini(params: {
  topic: string;
  discipline: ConcreteDiscipline;
  prompt: string;
  studentExplanation: string;
}): Promise<FeynmanEvaluation> {
  const ai = createStaticGeminiClient();
  if (!ai) {
    throw new Error(
      'Nenhuma chave da API do Gemini disponível no momento. Clique em "Chave IA" para informar uma chave opcional.'
    );
  }

  const evaluationPrompt = `Avalie com rigor acolhedor e precisão didática a explicação do vestibulando na Técnica de Feynman.

Assunto ENEM: ${params.topic}
Área: ${params.discipline}
Desafio proposto: ${params.prompt}

Explicação escrita pelo aluno:
"${params.studentExplanation.trim()}"

Retorne estritamente em JSON:
- status: exatamente "solid" (raciocínio sólido e correto), "partial" (ideia certa mas incompleta ou imprecisa) ou "gap" (confusão conceitual ou resposta evasiva).
- headline: título curto (3 a 7 palavras) resumindo a avaliação.
- whatYouNailed: 1 a 2 frases destacando o que o aluno compreendeu bem (ou o esforço inicial).
- gapOrRefinement: 1 a 2 frases apontando a lacuna exata ou o ajuste fino que eleva o domínio para nota 900+ no ENEM.
- suggestedModelAnswer: versão enxuta de 2 linhas de como explicar esse conceito com perfeição.`;

  try {
    const response = await generateWithModelFallback(
      ai,
      {
        contents: evaluationPrompt,
        config: {
          systemInstruction:
            'Você é um tutor especialista em Técnica de Feynman e preparação de elite para o ENEM. Seja honesto, objetivo, encorajador e nunca invente erros inexistentes.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              status: { type: Type.STRING },
              headline: { type: Type.STRING },
              whatYouNailed: { type: Type.STRING },
              gapOrRefinement: { type: Type.STRING },
              suggestedModelAnswer: { type: Type.STRING },
            },
            required: ['status', 'headline', 'whatYouNailed', 'gapOrRefinement', 'suggestedModelAnswer'],
          },
        },
      },
      { models: DIAGNOSTIC_MODEL_CHAIN }
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as unknown;
    return normalizeFeynmanEvaluation(parsed);
  } catch (err) {
    throw new Error(formatGeminiError(err));
  }
}

/**
 * Correção Oficial de Redação ENEM nas 5 Competências do INEP via Gemini.
 * Prioriza `gemini-3.1-flash-lite` com fallback automático para `gemini-3.8-flash`
 * usando `responseSchema` em JSON estrito.
 */
export async function gradeEssayWithGemini(params: {
  theme: string;
  essayTitle?: string;
  essayText: string;
  motivatingSummary?: string;
}): Promise<EssayCorrectionResult> {
  const ai = createStaticGeminiClient();
  if (!ai) {
    throw new Error(
      'Nenhuma chave da API do Gemini disponível no momento. Clique em "Chave IA" no topo para informar sua chave e corrigir a redação.'
    );
  }

  const trimmedTheme = params.theme.trim();
  const trimmedEssay = params.essayText.trim();
  const trimmedTitle = params.essayTitle?.trim() ?? '';

  const prompt = `Você é uma banca examinadora oficial de correção da Redação do ENEM (INEP).
Avalie rigorosamente, mas de forma clara, didática e motivadora, a redação dissertativo-argumentativa abaixo segundo a grade oficial das 5 Competências do INEP.

TEMA PROPOSTO:
"${trimmedTheme}"
${params.motivatingSummary ? `\nSÍNTESE DOS TEXTOS MOTIVADORES:\n${params.motivatingSummary}\n` : ''}
${trimmedTitle ? `TÍTULO ESCOLHIDO PELO ESTUDANTE: "${trimmedTitle}"\n` : ''}
REDAÇÃO DO ESTUDANTE:
"""
${trimmedEssay}
"""

REGRAS ESTRITAS DA BANCA INEP:
1. Cada competência (C1, C2, C3, C4, C5) deve receber EXATAMENTE uma destas notas: 0, 40, 80, 120, 160 ou 200.
2. C1: Domínio da norma culta escrita (ortografia, acentuação, crase, concordância, regência, pontuação e sintaxe).
3. C2: Compreensão integral do tema (sem tangenciamento), estrutura dissertativo-argumentativa e uso produtivo de repertório sociocultural legitimado.
4. C3: Projeto de texto estratégico, defesa de tese consistente, desenvolvimento dos argumentos (causas/consequências) sem lacunas.
5. C4: Coesão textual (operadores argumentativos entre parágrafos e entre períodos, retomada referencial sem repetições excessivas).
6. C5: Proposta de intervenção respeitando os direitos humanos com os 5 elementos completos e articulados: Agente, Ação, Meio/Modo, Efeito/Finalidade e Detalhamento.
7. Em cada competência, forneça:
   - acertos: 1 a 2 frases objetivas citando o que o aluno já executou bem (seja específico ao texto).
   - comoChegar200: 1 a 2 frases práticas dizendo exatamente o que ajustar ou acrescentar para atingir (ou manter) os 200 pontos.
8. Em "rewrites" (Sugestão de Reescrita Cirúrgica): selecione de 1 a 2 trechos LITERALMENTE presentes na redação do estudante que tenham maior potencial de ganho de nota e entregue:
   - trechoOriginal: cópia fiel do trecho escrito pelo aluno.
   - versaoElevada: versão reescrita com vocabulário formal, coesão refinada e força argumentativa nível 960–1000.
   - motivo: 1 frase curta explicando qual competência ganha pontos com aquela melhoria.
9. Em "generalSummary": 2 frases diretas e encorajadoras resumindo o panorama geral da redação e a maior alavanca de nota para o próximo treino.`;

  try {
    const response = await generateWithModelFallback(
      ai,
      {
        contents: prompt,
        config: {
          systemInstruction:
            'Você é um corretor sênior da banca oficial do ENEM/INEP. Seja justo, coerente com os níveis 0/40/80/120/160/200, objetivo e didático. Nunca invente trechos que o aluno não escreveu em trechoOriginal. Responda estritamente em JSON válido em português do Brasil.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              generalSummary: { type: Type.STRING },
              competencies: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    score: { type: Type.INTEGER },
                    acertos: { type: Type.STRING },
                    comoChegar200: { type: Type.STRING },
                  },
                  required: ['id', 'score', 'acertos', 'comoChegar200'],
                },
              },
              rewrites: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    trechoOriginal: { type: Type.STRING },
                    versaoElevada: { type: Type.STRING },
                    motivo: { type: Type.STRING },
                  },
                  required: ['trechoOriginal', 'versaoElevada', 'motivo'],
                },
              },
            },
            required: ['generalSummary', 'competencies', 'rewrites'],
          },
        },
      },
      { models: DIAGNOSTIC_MODEL_CHAIN }
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as unknown;
    return normalizeEssayCorrection(parsed, DIAGNOSTIC_MODEL_CHAIN[0]);
  } catch (err) {
    throw new Error(formatGeminiError(err));
  }
}

/**
 * Explicação rápida e pedagógica sob demanda de uma palavra, termo técnico ou conceito
 * encontrado durante a resolução de uma questão do ENEM.
 * Só é acionada quando o estudante clica explicitamente no botão de auxílio.
 */
export async function explainStudyTermWithGemini(params: {
  term: string;
  category: StudyNoteCategory;
  discipline: ConcreteDiscipline;
  topic?: string;
  contextSnippet?: string;
}): Promise<StudyTermExplanation> {
  const ai = createStaticGeminiClient();
  if (!ai) {
    throw new Error(
      'Nenhuma chave da API do Gemini disponível no momento. Você pode escrever a definição com suas próprias palavras ou configurar a chave IA.'
    );
  }

  const trimmedTerm = params.term.trim();
  const contextLine = params.contextSnippet?.trim()
    ? `\nTrecho ou contexto da questão: "${params.contextSnippet.trim()}"`
    : '';
  const topicLine = params.topic?.trim() ? `\nAssunto da questão: ${params.topic.trim()}` : '';

  const prompt = `Explique de forma clara, simples e memorável para um estudante do Ensino Médio se preparando para o ENEM:

Termo/ideia: "${trimmedTerm}"
Tipo de anotação: ${params.category}
Área ENEM: ${params.discipline}${topicLine}${contextLine}

Retorne estritamente em JSON:
- meaning: explicação direta em 1 a 2 frases em português acessível (sem jargão desnecessário), pronta para o aluno entender e adaptar com suas próprias palavras.
- enemTip: 1 frase curta mostrando como o ENEM costuma cobrar ou usar esse termo/conceito nas provas.`;

  try {
    const response = await generateWithModelFallback(
      ai,
      {
        contents: prompt,
        config: {
          systemInstruction:
            'Você é um professor de cursinho ENEM didático e objetivo. Explique termos e conceitos de forma clara, precisa e sem enrolação em português do Brasil.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              meaning: { type: Type.STRING },
              enemTip: { type: Type.STRING },
            },
            required: ['meaning', 'enemTip'],
          },
        },
      },
      { models: DIAGNOSTIC_MODEL_CHAIN }
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<StudyTermExplanation>;
    const meaning = typeof parsed.meaning === 'string' ? parsed.meaning.trim() : '';
    const enemTip = typeof parsed.enemTip === 'string' ? parsed.enemTip.trim() : '';

    if (!meaning) {
      throw new Error('A IA não retornou uma explicação clara. Tente novamente.');
    }

    return {
      meaning: meaning.slice(0, 1200),
      enemTip: enemTip.slice(0, 380),
    };
  } catch (err) {
    throw new Error(formatGeminiError(err));
  }
}

const EXPRESS_BLOCK_SPECS: Record<
  ExpressParagraphBlockType,
  {
    name: string;
    rubric: string;
    checklistItems: string[];
  }
> = {
  intro: {
    name: 'Introdução (Bloco 01)',
    rubric:
      'Avalie: (1) Repertório sociocultural produtivo ou contextualização legitimada; (2) Apresentação explícita do recorte temático na realidade brasileira; (3) Tese clara anunciando dois argumentos/causas (D1 e D2); (4) Fluidez e norma culta (C1/C2/C3).',
    checklistItems: [
      'Contextualização / Repertório produtivo',
      'Recorte temático explícito',
      'Tese clara com projeto de texto (A1 + A2)',
      'Norma culta e coesão intraparágrafo',
    ],
  },
  development: {
    name: 'Parágrafo de Desenvolvimento (D1 ou D2)',
    rubric:
      'Avalie: (1) Conectivo interparágrafo adequado na abertura (C4); (2) Tópico frasal objetivo anunciando o argumento; (3) Repertório legitimado e articulado ao argumento (C2); (4) Aprofundamento autoral de causa e consequência sem lacunas (C3); (5) Fechamento crítico do parágrafo.',
    checklistItems: [
      'Conectivo interparágrafo na abertura (C4)',
      'Tópico frasal claro',
      'Repertório ou comprovação articulada (C2)',
      'Análise crítica de causa/consequência (C3)',
    ],
  },
  c5: {
    name: 'Conclusão & Proposta de Intervenção (Competência 5)',
    rubric:
      'Avalie rigorosamente a Competência 5 e a coesão conclusiva: (1) Conectivo conclusivo na abertura (Portanto, Logo, Dessa forma...); (2) Presença explícita dos 5 elementos da C5: Agente, Ação, Meio/Modo, Efeito/Finalidade e Detalhamento válido; (3) Respeito aos direitos humanos e coerência com o tema.',
    checklistItems: [
      'Conectivo conclusivo (C4)',
      'Agente (Quem executa)',
      'Ação (O que será feito)',
      'Meio / Modo (Como será feito)',
      'Efeito / Finalidade (Para quê)',
      'Detalhamento (Explicação extra de um elemento)',
    ],
  },
};

/**
 * Correção focada para o Modo "Treino Express de Parágrafo" (10 minutos).
 * Prioriza `gemini-3.1-flash-lite` com fallback automático para `gemini-3.8-flash`.
 */
export async function gradeExpressParagraphWithGemini(params: {
  theme: string;
  blockType: ExpressParagraphBlockType;
  paragraphText: string;
  motivatingSummary?: string;
}): Promise<ExpressParagraphFeedback> {
  const ai = createStaticGeminiClient();
  if (!ai) {
    throw new Error(
      'Nenhuma chave da API do Gemini disponível no momento. Clique em "Chave IA" no topo para corrigir seu parágrafo.'
    );
  }

  const spec = EXPRESS_BLOCK_SPECS[params.blockType];
  const prompt = `Você é um corretor sênior da banca do ENEM (INEP) avaliando um TREINO EXPRESS DE PARÁGRAFO ISOLADO.

TIPO DE PARÁGRAFO TREINADO: ${spec.name}
TEMA SORTEADO: "${params.theme.trim()}"
${params.motivatingSummary ? `\nTEXTOS MOTIVADORES:\n${params.motivatingSummary}\n` : ''}
PARÁGRAFO ESCRITO PELO ESTUDANTE:
"""
${params.paragraphText.trim()}
"""

CRITÉRIOS DESTE BLOCO:
${spec.rubric}

ITENS OBRIGATÓRIOS PARA O ARRAY "checklist" (retorne exatamente estes itens, marcando present=true ou false com 1 frase curta em detail):
${spec.checklistItems.map((item, idx) => `${idx + 1}. ${item}`).join('\n')}

REGRAS DE NOTA:
- "score" deve ser EXATAMENTE um valor da escala INEP de 0 a 200: 0, 40, 80, 120, 160 ou 200.
- "summary": 1 a 2 frases objetivas resumindo o nível do parágrafo.
- "pontosFortes": o que já está no padrão Nota 1000 neste parágrafo.
- "comoMelhorar": o ajuste mais cirúrgico para subir para 200 pontos neste bloco.
- "versaoNota200": reescreva o parágrafo do aluno preservando a ideia central dele, elevando-o ao padrão Nota 200 (6 a 8 linhas bem articuladas).`;

  try {
    const response = await generateWithModelFallback(
      ai,
      {
        contents: prompt,
        config: {
          systemInstruction:
            'Você é um corretor especialista em Redação ENEM (INEP). Avalie exclusivamente o parágrafo enviado com rigor técnico, clareza e empatia. Responda estritamente em JSON válido em português do Brasil.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.INTEGER },
              summary: { type: Type.STRING },
              checklist: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    present: { type: Type.BOOLEAN },
                    detail: { type: Type.STRING },
                  },
                  required: ['label', 'present', 'detail'],
                },
              },
              pontosFortes: { type: Type.STRING },
              comoMelhorar: { type: Type.STRING },
              versaoNota200: { type: Type.STRING },
            },
            required: [
              'score',
              'summary',
              'checklist',
              'pontosFortes',
              'comoMelhorar',
              'versaoNota200',
            ],
          },
        },
      },
      { models: DIAGNOSTIC_MODEL_CHAIN }
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as unknown;
    return normalizeExpressParagraphFeedback(parsed, params.blockType, DIAGNOSTIC_MODEL_CHAIN[0]);
  } catch (err) {
    throw new Error(formatGeminiError(err));
  }
}

/**
 * Transcrição Multimodal de Foto da Redação Escrita à Mão via Visão Gemini.
 * Prioriza `gemini-3.1-flash-lite` com fallback automático para `gemini-3.8-flash`.
 */
export async function transcribeHandwrittenEssayWithGemini(params: {
  imageBase64: string;
  mimeType: string;
  theme?: string;
}): Promise<HandwrittenTranscriptionResult> {
  const ai = createStaticGeminiClient();
  if (!ai) {
    throw new Error(
      'Nenhuma chave da API do Gemini disponível no momento. Clique em "Chave IA" no topo para ler e corrigir fotos do caderno.'
    );
  }

  const prompt = `Transcreva com máxima fidelidade a redação escrita à mão presente na imagem (folha de caderno ou folha de redação estilo ENEM).
${params.theme ? `Tema esperado da proposta: "${params.theme.trim()}"\n` : ''}
REGRAS DE TRANSCRIÇÃO FIEL PARA CORREÇÃO INEP:
1. Transcreva EXATAMENTE o que o estudante escreveu — NÃO corrija erros de ortografia, acentuação, pontuação ou concordância durante a transcrição (pois a banca precisa avaliar a C1 real do estudante).
2. Preserve a divisão real de parágrafos separando cada parágrafo com uma linha em branco (\\n\\n). Una palavras quebradas por translineação (hífen no fim da linha do caderno) em sua forma normal.
3. Ignore números de linhas na margem, cabeçalhos impressos da folha ou rasuras riscadas.
4. Se houver um título claro centralizado no topo da redação, coloque-o em "essayTitle"; caso contrário retorne string vazia "".
5. Em "legibilityNote", escreva uma observação curta (1 frase) apenas se houver algum trecho borrado, cortado ou de difícil leitura; se a foto estiver legível, retorne string vazia "".
6. Se a imagem não contiver texto manuscrito ou redação legível, retorne "transcribedText" vazio e explique em "legibilityNote".`;

  try {
    const response = await generateWithModelFallback(
      ai,
      {
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  data: params.imageBase64,
                  mimeType: params.mimeType,
                },
              },
              {
                text: prompt,
              },
            ],
          },
        ],
        config: {
          systemInstruction:
            'Você é um transcritor óptico especializado em manuscritos escolares em português do Brasil (folhas de redação ENEM). Transcreva com fidelidade literal sem alterar erros gramaticais do estudante. Responda estritamente em JSON válido.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              essayTitle: { type: Type.STRING },
              transcribedText: { type: Type.STRING },
              legibilityNote: { type: Type.STRING },
            },
            required: ['essayTitle', 'transcribedText', 'legibilityNote'],
          },
        },
      },
      { models: DIAGNOSTIC_MODEL_CHAIN }
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<HandwrittenTranscriptionResult>;
    const transcribedText =
      typeof parsed.transcribedText === 'string' ? parsed.transcribedText.trim() : '';
    const essayTitle = typeof parsed.essayTitle === 'string' ? parsed.essayTitle.trim() : '';
    const legibilityNote =
      typeof parsed.legibilityNote === 'string' ? parsed.legibilityNote.trim() : '';

    if (!transcribedText) {
      throw new Error(
        legibilityNote ||
          'Não foi possível identificar uma redação legível nessa foto. Tente fotografar a folha inteira em local iluminado.'
      );
    }

    return {
      essayTitle: essayTitle.slice(0, 140),
      transcribedText,
      legibilityNote: legibilityNote.slice(0, 280),
      modelUsed: DIAGNOSTIC_MODEL_CHAIN[0],
    };
  } catch (err) {
    throw new Error(formatGeminiError(err));
  }
}
