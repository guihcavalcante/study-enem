import { FALLBACK_ENEM_QUESTIONS } from '../data/fallbackQuestions';
import {
  DISCIPLINE_OFFSETS,
  normalizeDiscipline,
  normalizeEnemQuestion,
  type RawEnemQuestion,
} from './enemNormalizer';
import type {
  AlternativeLetter,
  DiagnosticFeedback,
  DisciplineId,
  EnemAlternative,
  EnemExamSummary,
  EnemQuestion,
  QuestionClassification,
  QuestionsApiResponse,
  TriLevel,
} from '../types/enem';

const ENEM_PUBLIC_API = 'https://api.enem.dev/v1';
const DIRECT_TIMEOUT_MS = 5500;

export function resolveApiUrl(path: string, apiBase?: string): string {
  const configured =
    apiBase !== undefined
      ? apiBase
      : typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
      ? String(import.meta.env.VITE_API_BASE_URL)
      : '';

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
  try {
    const data = await fetchJsonWithTimeout<{ exams?: EnemExamSummary[] }>(
      resolveApiUrl('/api/enem/exams'),
      3500
    );
    if (Array.isArray(data.exams) && data.exams.length > 0) {
      return data.exams;
    }
  } catch {
    // Em hospedagem estática (GitHub Pages), consulta a API pública do ENEM diretamente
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
      return exams;
    }
  } catch {
    // Mantém lista padrão
  }

  return [
    { title: 'ENEM 2023', year: 2023 },
    { title: 'ENEM 2022', year: 2022 },
    { title: 'ENEM 2021', year: 2021 },
    { title: 'ENEM 2020', year: 2020 },
    { title: 'ENEM 2019', year: 2019 },
  ];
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
  // 1. Tenta o proxy backend (ativo no AI Studio, dev local ou backend externo configurado em VITE_API_BASE_URL)
  try {
    const params = new URLSearchParams({
      year: String(year),
      discipline,
    });
    const data = await fetchJsonWithTimeout<QuestionsApiResponse>(
      resolveApiUrl(`/api/enem/questions?${params.toString()}`),
      4500
    );
    if (Array.isArray(data.questions) && data.questions.length > 0) {
      return data;
    }
  } catch {
    // 2. Modo estático (GitHub Pages): busca diretamente na API pública do ENEM (CORS habilitado)
  }

  try {
    const directQuestions = await fetchQuestionsDirectlyFromPublicApi(year, discipline);
    if (directQuestions.length > 0) {
      return {
        questions: directQuestions,
        source: 'api',
        year,
        totalAvailable: directQuestions.length,
      };
    }
  } catch {
    // 3. Plano B: 5 questões reais embutidas no app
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
  const response = await fetch(resolveApiUrl('/api/gemini/classify'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'Modo estático (GitHub Pages): conecte um servidor backend via VITE_API_BASE_URL para ativar a classificação Gemini.'
    );
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Falha ao classificar questão via Gemini.');
  }

  return data as QuestionClassification;
}

interface DiagnosePayload {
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
  const response = await fetch(resolveApiUrl('/api/gemini/diagnose'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'Modo estático (GitHub Pages): para gerar diagnósticos cirúrgicos com Gemini, publique o servidor Express (server.ts) e configure VITE_API_BASE_URL nas variáveis do repositório.'
    );
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Erro ao gerar diagnóstico cirúrgico.');
  }

  return data as DiagnosticFeedback;
}
