import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { FALLBACK_ENEM_QUESTIONS } from './src/data/fallbackQuestions';
import { getBaselineClassification, isHighIncidenceSniperQuestion } from './src/utils/triEngine';
import type {
  AlternativeLetter,
  ConcreteDiscipline,
  DiagnosticFeedback,
  EnemExamSummary,
  EnemQuestion,
  QuestionClassification,
  TriLevel,
} from './src/types/enem';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const ENEM_API_BASE = 'https://api.enem.dev/v1';
const ENEM_TIMEOUT_MS = 5500;
const GEMINI_MODEL = 'gemini-4-hydrogen';

const VALID_DISCIPLINES: readonly ConcreteDiscipline[] = [
  'linguagens',
  'ciencias-humanas',
  'ciencias-natureza',
  'matematica',
];

const DISCIPLINE_OFFSETS: Record<ConcreteDiscipline, number> = {
  linguagens: 6,
  'ciencias-humanas': 46,
  'ciencias-natureza': 91,
  matematica: 136,
};

interface CachedEntry<T> {
  data: T;
  expiresAt: number;
}

const examListCache: { entry: CachedEntry<EnemExamSummary[]> | null } = { entry: null };
const questionsCache = new Map<string, CachedEntry<EnemQuestion[]>>();
const classificationCache = new Map<string, QuestionClassification>();

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface RawEnemAlternative {
  letter?: string;
  text?: string | null;
  file?: string | null;
  isCorrect?: boolean;
}

interface RawEnemQuestion {
  title?: string;
  index?: number;
  discipline?: string;
  language?: string | null;
  year?: number;
  context?: string | null;
  files?: string[];
  correctAlternative?: string;
  alternativesIntroduction?: string | null;
  alternatives?: RawEnemAlternative[];
}

function normalizeDiscipline(raw?: string): ConcreteDiscipline {
  if (raw && (VALID_DISCIPLINES as readonly string[]).includes(raw)) {
    return raw as ConcreteDiscipline;
  }
  return 'linguagens';
}

function normalizeLetter(raw?: string): AlternativeLetter {
  const upper = (raw ?? 'A').toUpperCase();
  if (upper === 'A' || upper === 'B' || upper === 'C' || upper === 'D' || upper === 'E') {
    return upper;
  }
  return 'A';
}

function normalizeQuestion(raw: RawEnemQuestion, fallbackYear: number): EnemQuestion | null {
  if (!raw || !Array.isArray(raw.alternatives) || raw.alternatives.length < 5) {
    return null;
  }

  const hasReadableStem = Boolean(
    (raw.context && raw.context.trim().length > 10) ||
      (raw.alternativesIntroduction && raw.alternativesIntroduction.trim().length > 10)
  );
  if (!hasReadableStem) {
    return null;
  }

  const hasReadableAlternatives = raw.alternatives.every(
    (alt) => Boolean(alt.text && alt.text.trim().length > 0) || Boolean(alt.file)
  );
  if (!hasReadableAlternatives) {
    return null;
  }

  const year = typeof raw.year === 'number' ? raw.year : fallbackYear;
  const index = typeof raw.index === 'number' ? raw.index : 0;
  const discipline = normalizeDiscipline(raw.discipline);
  const correctAlternative = normalizeLetter(raw.correctAlternative);
  const id = `enem-${year}-${discipline}-${index}-${raw.language ?? 'pt'}`;

  const question: EnemQuestion = {
    id,
    title: raw.title || `Questão ${index} - ENEM ${year}`,
    index,
    year,
    discipline,
    language: raw.language ?? null,
    context: raw.context ?? null,
    files: Array.isArray(raw.files) ? raw.files : [],
    alternativesIntroduction: raw.alternativesIntroduction ?? null,
    correctAlternative,
    alternatives: raw.alternatives.slice(0, 5).map((alt) => ({
      letter: normalizeLetter(alt.letter),
      text: alt.text ?? null,
      file: alt.file ?? null,
      isCorrect: Boolean(alt.isCorrect) || normalizeLetter(alt.letter) === correctAlternative,
    })),
  };

  const cachedCls = classificationCache.get(id);
  question.classification = cachedCls ?? getBaselineClassification(question);
  question.isSniperTopic = isHighIncidenceSniperQuestion(question, question.classification);

  return question;
}

async function fetchExamQuestionsFromApi(
  year: number,
  discipline: string
): Promise<EnemQuestion[]> {
  const cacheKey = `${year}:${discipline}`;
  const existing = questionsCache.get(cacheKey);
  if (existing && existing.expiresAt > Date.now()) {
    return existing.data.map((q) => ({
      ...q,
      classification: classificationCache.get(q.id) ?? q.classification,
    }));
  }

  let rawQuestions: RawEnemQuestion[] = [];

  if (discipline === 'all') {
    const offsets = [6, 48, 93, 138];
    const batches = await Promise.allSettled(
      offsets.map((offset) =>
        fetchJsonWithTimeout<{ questions?: RawEnemQuestion[] }>(
          `${ENEM_API_BASE}/exams/${year}/questions?limit=8&offset=${offset}`,
          ENEM_TIMEOUT_MS
        )
      )
    );

    const perDisciplineLists: RawEnemQuestion[][] = [];
    for (const batch of batches) {
      if (batch.status === 'fulfilled' && Array.isArray(batch.value.questions)) {
        perDisciplineLists.push(batch.value.questions);
      }
    }

    // Intercalar questões das 4 áreas para uma experiência variada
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
      `${ENEM_API_BASE}/exams/${year}/questions?limit=25&offset=${offset}`,
      ENEM_TIMEOUT_MS
    );
    rawQuestions = (payload.questions ?? []).filter(
      (q) => normalizeDiscipline(q.discipline) === validDiscipline
    );
  }

  const seenIds = new Set<string>();
  const normalized: EnemQuestion[] = [];
  for (const raw of rawQuestions) {
    const item = normalizeQuestion(raw, year);
    if (item && !seenIds.has(item.id)) {
      seenIds.add(item.id);
      normalized.push(item);
    }
  }

  if (normalized.length > 0) {
    questionsCache.set(cacheKey, {
      data: normalized,
      expiresAt: Date.now() + 1000 * 60 * 30,
    });
  }

  return normalized;
}

function normalizeTriLevel(raw?: string): TriLevel {
  const lower = (raw ?? '').toLowerCase();
  if (lower.includes('fác') || lower.includes('fac')) return 'Fácil';
  if (lower.includes('dif')) return 'Difícil';
  return 'Médio';
}

function isTransientGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('fetch failed')
  );
}

async function generateWithRetry(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  const delays = [500, 1200];
  let lastError: unknown;

  for (let attempt = 0; attempt <= delays.length; attempt += 1) {
    // On final retry after repeated 503 overload, try fast flash-lite model for availability
    const model =
      attempt === delays.length && lastError && String(lastError).includes('503')
        ? 'gemini-3.1-flash-lite'
        : GEMINI_MODEL;

    const config =
      model === 'gemini-3.1-flash-lite' && params.config
        ? { ...params.config, thinkingConfig: undefined }
        : params.config;

    try {
      return await ai.models.generateContent({
        ...params,
        model,
        config,
      });
    } catch (err) {
      lastError = err;
      if (!isTransientGeminiError(err) || attempt === delays.length) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }

  throw lastError;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message:
        'Chave da API do Gemini inválida ou sem permissão. Verifique GEMINI_API_KEY em Settings > Secrets.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Limite de requisições da API do Gemini atingido temporariamente. Aguarde alguns segundos e tente novamente.',
    };
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return {
      status: 503,
      message:
        'O servidor do Gemini está com alta demanda momentânea. Clique em "Tentar novamente" em alguns segundos.',
    };
  }
  return {
    status: 502,
    message: 'Não foi possível concluir a análise do Gemini no momento. Tente novamente.',
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const allowedCorsOrigin = process.env.CORS_ORIGIN?.trim();
  if (allowedCorsOrigin) {
    app.use('/api', (req, res, next) => {
      res.setHeader('Access-Control-Allow-Origin', allowedCorsOrigin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
    });
  }

  app.get('/api/enem/exams', async (_req, res) => {
    const fallbackExams: EnemExamSummary[] = [
      { title: 'ENEM 2023', year: 2023 },
      { title: 'ENEM 2022', year: 2022 },
      { title: 'ENEM 2021', year: 2021 },
      { title: 'ENEM 2020', year: 2020 },
      { title: 'ENEM 2019', year: 2019 },
    ];

    try {
      if (examListCache.entry && examListCache.entry.expiresAt > Date.now()) {
        res.json({ exams: examListCache.entry.data, source: 'api' });
        return;
      }

      const raw = await fetchJsonWithTimeout<Array<{ title: string; year: number }>>(
        `${ENEM_API_BASE}/exams`,
        ENEM_TIMEOUT_MS
      );
      const exams = raw
        .filter((e) => typeof e.year === 'number' && e.year >= 2015)
        .map((e) => ({ title: e.title || `ENEM ${e.year}`, year: e.year }))
        .sort((a, b) => b.year - a.year)
        .slice(0, 8);

      const finalExams = exams.length > 0 ? exams : fallbackExams;
      examListCache.entry = {
        data: finalExams,
        expiresAt: Date.now() + 1000 * 60 * 60,
      };
      res.json({ exams: finalExams, source: 'api' });
    } catch {
      res.json({ exams: fallbackExams, source: 'fallback' });
    }
  });

  app.get('/api/enem/questions', async (req, res) => {
    const yearParam = Number(req.query.year) || 2023;
    const disciplineParam = typeof req.query.discipline === 'string' ? req.query.discipline : 'all';
    const forceFallback = req.query.mode === 'fallback';

    if (!forceFallback) {
      try {
        const apiQuestions = await fetchExamQuestionsFromApi(yearParam, disciplineParam);
        if (apiQuestions.length > 0) {
          res.json({
            questions: apiQuestions,
            source: 'api',
            year: yearParam,
            totalAvailable: apiQuestions.length,
          });
          return;
        }
      } catch {
        // Continua para o Plano B com questões reais embutidas
      }
    }

    const filteredFallback =
      disciplineParam === 'all'
        ? FALLBACK_ENEM_QUESTIONS
        : FALLBACK_ENEM_QUESTIONS.filter((q) => q.discipline === disciplineParam);

    res.json({
      questions: filteredFallback.length > 0 ? filteredFallback : FALLBACK_ENEM_QUESTIONS,
      source: 'fallback',
      year: yearParam,
      totalAvailable: filteredFallback.length > 0 ? filteredFallback.length : FALLBACK_ENEM_QUESTIONS.length,
      notice:
        'A API pública do ENEM demorou a responder. Carregamos o banco local de questões reais de provas anteriores.',
    });
  });

  app.post('/api/gemini/classify', async (req, res) => {
    const { questionId, title, discipline, context, alternativesIntroduction, alternatives } =
      req.body ?? {};

    if (!questionId || typeof questionId !== 'string') {
      res.status(400).json({ error: 'questionId é obrigatório.' });
      return;
    }

    const cached = classificationCache.get(questionId);
    if (cached) {
      res.json(cached);
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY não configurada no servidor. Configure a chave em Settings > Secrets para ativar a classificação automática por IA.',
      });
      return;
    }

    const altSummary = Array.isArray(alternatives)
      ? alternatives
          .map((a: { letter?: string; text?: string }) => `${a.letter}) ${a.text ?? '[imagem]'}`)
          .join('\n')
      : '';

    const prompt = `Classifique esta questão oficial do ENEM segundo a Matriz de Referência do INEP e a Teoria de Resposta ao Item (TRI).

Questão: ${title ?? ''}
Área: ${discipline ?? ''}
Texto-base:
${context ?? '(sem texto-base)'}

Enunciado:
${alternativesIntroduction ?? ''}

Alternativas:
${altSummary}

Retorne estritamente em JSON com:
- assunto_especifico: tema curricular específico em português (2 a 5 palavras, ex: "Ecologia", "Porcentagem", "Era Vargas", "Interpretação de Texto", "Eletrodinâmica").
- nivel_tri: exatamente "Fácil", "Médio" ou "Difícil" conforme complexidade cognitiva típica da TRI do ENEM.
- habilidade_inep: formato "H<número> - Competência <número>" (ex: "H21 - Competência 5").`;

    try {
      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction:
            'Você é um especialista sênior em psicometria TRI e na Matriz de Referência oficial do ENEM/INEP. Responda apenas em JSON válido e conciso em português do Brasil.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              assunto_especifico: {
                type: Type.STRING,
                description: 'Tema curricular específico da questão em 2 a 5 palavras.',
              },
              nivel_tri: {
                type: Type.STRING,
                description: 'Nível de dificuldade TRI: Fácil, Médio ou Difícil.',
              },
              habilidade_inep: {
                type: Type.STRING,
                description: 'Código da habilidade e competência INEP, ex: H21 - Competência 5.',
              },
            },
            required: ['assunto_especifico', 'nivel_tri', 'habilidade_inep'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<QuestionClassification>;
      const result: QuestionClassification = {
        assunto_especifico: parsed.assunto_especifico?.trim() || 'Interpretação e Análise',
        nivel_tri: normalizeTriLevel(parsed.nivel_tri),
        habilidade_inep: parsed.habilidade_inep?.trim() || 'H15 - Competência 4',
        classifiedBy: 'gemini',
      };

      classificationCache.set(questionId, result);
      res.json(result);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/gemini/diagnose', async (req, res) => {
    const {
      title,
      discipline,
      context,
      alternativesIntroduction,
      alternatives,
      correctAlternative,
      selectedLetter,
      isChute,
      timeSpentSeconds,
      nivelTri,
      assuntoEspecifico,
    } = req.body ?? {};

    if (!correctAlternative || !selectedLetter) {
      res.status(400).json({ error: 'Gabarito e alternativa marcada são obrigatórios.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY não configurada no servidor. Configure a chave em Settings > Secrets para gerar o diagnóstico cirúrgico.',
      });
      return;
    }

    const isCorrect = selectedLetter === correctAlternative;
    const altSummary = Array.isArray(alternatives)
      ? alternatives
          .map((a: { letter?: string; text?: string }) => `${a.letter}) ${a.text ?? '[imagem]'}`)
          .join('\n')
      : '';

    const prompt = `Faça um diagnóstico pedagógico cirúrgico de alta performance para um vestibulando do ENEM.

Questão: ${title ?? ''}
Área: ${discipline ?? ''}
Assunto: ${assuntoEspecifico ?? 'Não informado'}
Nível TRI estimado: ${nivelTri ?? 'Médio'}

Texto-base:
${context ?? '(sem texto-base)'}

Enunciado:
${alternativesIntroduction ?? ''}

Alternativas:
${altSummary}

Dados da tentativa do aluno:
- Gabarito oficial: ${correctAlternative}
- Alternativa marcada pelo aluno: ${selectedLetter} (${isCorrect ? 'ACERTOU' : 'ERROU'})
- Aluno marcou como CHUTE? ${isChute ? 'SIM' : 'NÃO'}
- Tempo gasto na questão: ${Number(timeSpentSeconds) || 0} segundos

Instruções obrigatórias (direto ao ponto, sem enrolação, português do Brasil):
1. analise_erro: Se o aluno errou, identifique exatamente qual pegadinha/distrator do ENEM (ex: extrapolação, redução, contradição, tangenciamento, erro de cálculo/sinal, inversão de causa-efeito) na alternativa ${selectedLetter} o induziu ao erro. Se o aluno acertou, explique por que a alternativa ${correctAlternative} neutraliza o principal distrator da questão (e alerte se houve risco por ter marcado como chute).
2. alerta_tri: Avalie o impacto na coerência da nota TRI considerando o nível (${nivelTri ?? 'Médio'}), o acerto/erro, se foi chute (${isChute ? 'sim' : 'não'}) e o tempo gasto (${Number(timeSpentSeconds) || 0}s — acima de 180s compromete o ritmo de prova).
3. resolucao_passo_a_passo: Lista de 3 a 4 passos curtos, objetivos e diretos para resolver a questão com rapidez no dia da prova.
4. conceito_chave: Uma frase curta sintetizando a regra/conceito que o aluno deve memorizar.`;

    try {
      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction:
            'Você é um mentor especialista em aprovação no ENEM e análise de distratores da banca INEP/Cebraspe. Seja cirúrgico, claro, empático e direto ao ponto.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              analise_erro: {
                type: Type.STRING,
                description: 'Análise direta do distrator ou pegadinha do ENEM.',
              },
              alerta_tri: {
                type: Type.STRING,
                description: 'Alerta objetivo de coerência TRI, chute e gestão de tempo.',
              },
              resolucao_passo_a_passo: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 a 4 passos curtos e diretos da resolução.',
              },
              conceito_chave: {
                type: Type.STRING,
                description: 'Síntese memorável de 1 frase do conceito cobrado.',
              },
            },
            required: ['analise_erro', 'alerta_tri', 'resolucao_passo_a_passo', 'conceito_chave'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<DiagnosticFeedback>;
      const diagnostic: DiagnosticFeedback = {
        analise_erro: parsed.analise_erro?.trim() || 'Análise de distrator indisponível.',
        alerta_tri: parsed.alerta_tri?.trim() || 'Mantenha a constância nas questões fáceis e médias.',
        resolucao_passo_a_passo:
          Array.isArray(parsed.resolucao_passo_a_passo) && parsed.resolucao_passo_a_passo.length > 0
            ? parsed.resolucao_passo_a_passo
            : ['Releia o comando central do enunciado e relacione diretamente ao texto-base.'],
        conceito_chave:
          parsed.conceito_chave?.trim() || 'Leia o comando antes do texto-base para filtrar distratores.',
      };

      res.json(diagnostic);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ENEM Master AI server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
