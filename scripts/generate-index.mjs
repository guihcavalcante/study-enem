#!/usr/bin/env node
/**
 * Script 100% automatizado de geração do Índice Semântico Pré-Classificado do ENEM.
 *
 * - Baixa todas as questões oficiais disponíveis em https://api.enem.dev/v1/exams (2009–2023),
 *   paginando de 50 em 50.
 * - Classifica os enunciados em lotes de 50 questões via Gemini (@google/genai) com saída
 *   estruturada JSON (`year`, `index`, `area`, `assuntos`, `nivel_tri`, `habilidade_inep`).
 * - Resiliência contra erros 503/429: até 6 tentativas por lote com backoff exponencial e
 *   fallback automático de modelo (`gemini-4-hydrogen` -> `gemini-3.1-flash-lite` -> `gemini-2.5-flash`).
 * - Salvamento incremental atômico (checkpoint imediato em `public/enem-index.json` após CADA lote)
 *   e retomada automática sem reclassificar questões já presentes no índice (use `--force` para zerar).
 */

import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_PATH = path.resolve(__dirname, '..', 'public', 'enem-index.json');

const ENEM_API_BASE = 'https://api.enem.dev/v1';
const MIN_YEAR = 2009;
const MAX_YEAR = 2023;
const PAGE_LIMIT = 50;
const GEMINI_BATCH_SIZE = 50;
const MODEL_NAME = process.env.GEMINI_INDEX_MODEL?.trim() || 'gemini-4-hydrogen';
const FALLBACK_MODELS = (
  process.env.GEMINI_FALLBACK_MODELS || 'gemini-3.1-flash-lite,gemini-2.5-flash'
)
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);
const MAX_BATCH_ATTEMPTS = 6;
const BASE_RETRY_DELAY_MS = 2000;
const MAX_RETRY_DELAY_MS = 32000;
const INTER_BATCH_DELAY_MS = 500;
const ENEM_PAGE_DELAY_MS = 100;
const FORCE_REBUILD = process.argv.includes('--force');

const VALID_AREAS = new Set([
  'linguagens',
  'ciencias-humanas',
  'ciencias-natureza',
  'matematica',
]);
const VALID_LETTERS = new Set(['A', 'B', 'C', 'D', 'E']);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildModelSchedule(
  primaryModel = MODEL_NAME,
  fallbackModels = FALLBACK_MODELS,
  maxAttempts = MAX_BATCH_ATTEMPTS
) {
  const uniqueModels = [];
  for (const candidate of [primaryModel, ...fallbackModels]) {
    const clean = String(candidate ?? '').trim();
    if (clean && !uniqueModels.includes(clean)) {
      uniqueModels.push(clean);
    }
  }
  if (uniqueModels.length === 0) {
    uniqueModels.push('gemini-4-hydrogen');
  }

  // Distribui as tentativas em blocos de 2 por modelo (ex.: 2x principal, 2x fallback 1, 2x fallback 2)
  const schedule = [];
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const modelIndex = Math.min(Math.floor(attempt / 2), uniqueModels.length - 1);
    schedule.push(uniqueModels[modelIndex]);
  }
  return schedule;
}

export function isNotFoundError(err) {
  const msg = String(err instanceof Error ? err.message : err).toLowerCase();
  const status = Number(err?.status ?? err?.code ?? 0);
  return status === 404 || msg.includes('404') || msg.includes('not_found') || msg.includes('not found');
}

export function isTransientRateOrOverloadError(err) {
  const msg = String(err instanceof Error ? err.message : err).toLowerCase();
  const status = Number(err?.status ?? err?.code ?? 0);
  return (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 504 ||
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('etimedout') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed')
  );
}

export function computeBackoffMs(attempt, jitterMs = Math.floor(Math.random() * 500)) {
  const exp = BASE_RETRY_DELAY_MS * Math.pow(2, Math.max(0, attempt));
  return Math.min(MAX_RETRY_DELAY_MS, exp) + Math.max(0, jitterMs);
}

export function buildGenerateConfig(model, baseConfig) {
  const config = { ...baseConfig };
  // Gemini 4 usa ThinkingLevel.HIGH por padrão; LOW reduz drasticamente a latência na classificação em lote.
  // Modelos Gemini 2.5 e 3.1-flash-lite não precisam (ou não suportam) thinkingLevel explícito aqui.
  if (String(model).startsWith('gemini-4')) {
    config.thinkingConfig = {
      thinkingLevel: ThinkingLevel.LOW,
    };
  }
  return config;
}

function normalizeDiscipline(raw) {
  const value = String(raw ?? '').trim().toLowerCase();
  if (value === 'linguagens') return 'linguagens';
  if (value === 'ciencias-humanas') return 'ciencias-humanas';
  if (value === 'ciencias-natureza') return 'ciencias-natureza';
  if (value === 'matematica') return 'matematica';
  if (value.includes('human')) return 'ciencias-humanas';
  if (value.includes('natur')) return 'ciencias-natureza';
  if (value.includes('mat')) return 'matematica';
  return 'linguagens';
}

function normalizeTriLevel(raw) {
  const lower = String(raw ?? '').toLowerCase();
  if (lower.includes('fác') || lower.includes('fac')) return 'Fácil';
  if (lower.includes('dif')) return 'Difícil';
  return 'Médio';
}

function sanitizeAssuntos(rawList) {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const clean = [];
  for (const item of rawList) {
    const text = String(item ?? '').replace(/\s+/g, ' ').trim();
    if (text.length < 2 || text.length > 60) continue;
    const key = text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push(text);
    if (clean.length >= 4) break;
  }
  return clean;
}

function buildItemKey(year, index) {
  return `${year}-${index}`;
}

async function fetchJsonWithRetry(url, retries = 4) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (response.status === 429 || response.status >= 500) {
        throw new Error(`HTTP ${response.status}`);
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} em ${url}`);
      }
      return await response.json();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        const waitMs = 1000 * Math.pow(2, attempt);
        await sleep(waitMs);
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

async function loadExistingGeminiItems() {
  if (FORCE_REBUILD) return new Map();
  try {
    const raw = await readFile(OUTPUT_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return new Map();
    // Só reaproveita itens que já foram classificados pelo Gemini (ignora bootstrap heurístico)
    if (typeof parsed.model !== 'string' || !parsed.model.startsWith('gemini')) {
      return new Map();
    }
    const map = new Map();
    for (const item of parsed.items) {
      if (
        typeof item?.year === 'number' &&
        typeof item?.index === 'number' &&
        VALID_AREAS.has(item?.area) &&
        Array.isArray(item?.assuntos) &&
        item.assuntos.length > 0
      ) {
        map.set(buildItemKey(item.year, item.index), item);
      }
    }
    return map;
  } catch {
    return new Map();
  }
}

async function fetchAvailableYears() {
  const exams = await fetchJsonWithRetry(`${ENEM_API_BASE}/exams`);
  if (!Array.isArray(exams)) {
    throw new Error('Resposta inesperada de /v1/exams');
  }
  return exams
    .map((e) => Number(e?.year))
    .filter((y) => Number.isInteger(y) && y >= MIN_YEAR && y <= MAX_YEAR)
    .sort((a, b) => b - a);
}

async function fetchAllQuestionsForYear(year) {
  const byIndex = new Map();
  let offset = 0;

  while (true) {
    const url = `${ENEM_API_BASE}/exams/${year}/questions?limit=${PAGE_LIMIT}&offset=${offset}`;
    const payload = await fetchJsonWithRetry(url);
    const list = Array.isArray(payload?.questions) ? payload.questions : [];

    if (list.length === 0) break;

    for (const raw of list) {
      const idx = Number(raw?.index);
      const correct = String(raw?.correctAlternative ?? '').trim().toUpperCase();
      const alts = Array.isArray(raw?.alternatives) ? raw.alternatives : [];
      if (!Number.isInteger(idx) || idx <= 0) continue;
      if (!VALID_LETTERS.has(correct) || alts.length < 5) continue;

      // Mantém 1 entrada canônica por (year, index) alinhada ao endpoint /exams/{year}/questions/{index}
      if (!byIndex.has(idx)) {
        byIndex.set(idx, {
          year,
          index: idx,
          area: normalizeDiscipline(raw.discipline),
          context: String(raw.context ?? '').replace(/\s+/g, ' ').trim(),
          alternativesIntroduction: String(raw.alternativesIntroduction ?? '')
            .replace(/\s+/g, ' ')
            .trim(),
        });
      }
    }

    const hasMore = Boolean(payload?.metadata?.hasMore);
    if (!hasMore || list.length < PAGE_LIMIT) break;
    offset += PAGE_LIMIT;
    await sleep(ENEM_PAGE_DELAY_MS);
  }

  return Array.from(byIndex.values()).sort((a, b) => a.index - b.index);
}

export async function classifyBatchWithGemini(
  ai,
  batch,
  options = {}
) {
  const schedule = buildModelSchedule(
    options.primaryModel ?? MODEL_NAME,
    options.fallbackModels ?? FALLBACK_MODELS,
    options.maxAttempts ?? MAX_BATCH_ATTEMPTS
  );
  const sleepFn = options.sleepFn ?? sleep;

  const compactItems = batch.map((q) => {
    const stem = `${q.context} ${q.alternativesIntroduction}`
      .replace(/!\[[^\]]*\]\([^)]+\)/g, '[imagem]')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 460);

    return {
      year: q.year,
      index: q.index,
      area: q.area,
      enunciado: stem,
    };
  });

  const prompt = `Classifique rigorosamente cada uma das ${compactItems.length} questões oficiais do ENEM abaixo segundo a Matriz de Referência do INEP e o currículo padrão de vestibulares brasileiros.

Para CADA questão, retorne exatamente:
- year: ano inteiro idêntico ao de entrada
- index: número inteiro da questão idêntico ao de entrada
- area: exatamente uma de ["linguagens", "ciencias-humanas", "ciencias-natureza", "matematica"]
- assuntos: lista de 2 a 4 sub-assuntos específicos padronizados em português do Brasil (ex: ["Porcentagem e Razão", "Proporcionalidade"], ["Era Vargas", "Estado Novo"], ["Eletroquímica", "Pilhas e Baterias"], ["Figuras de Linguagem", "Interpretação de Texto"]). Use nomes canônicos e consistentes entre questões do mesmo tema.
- nivel_tri: exatamente "Fácil", "Médio" ou "Difícil"
- habilidade_inep: formato "H<número> - Competência <número>"

Questões do lote:
${JSON.stringify(compactItems)}`;

  const baseConfig = {
    systemInstruction:
      'Você é um especialista sênior em taxonomia curricular do ENEM, Matriz INEP e psicometria TRI. Responda estritamente no schema JSON solicitado, preservando todos os pares (year, index) enviados.',
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              year: { type: Type.INTEGER },
              index: { type: Type.INTEGER },
              area: { type: Type.STRING },
              assuntos: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              nivel_tri: { type: Type.STRING },
              habilidade_inep: { type: Type.STRING },
            },
            required: [
              'year',
              'index',
              'area',
              'assuntos',
              'nivel_tri',
              'habilidade_inep',
            ],
          },
        },
      },
      required: ['items'],
    },
  };

  let lastError;
  const unavailableModels = new Set();

  for (let attempt = 0; attempt < schedule.length; attempt += 1) {
    const currentModel = schedule[attempt];
    if (unavailableModels.has(currentModel)) {
      continue;
    }

    try {
      const response = await ai.models.generateContent({
        model: currentModel,
        contents: prompt,
        config: buildGenerateConfig(currentModel, baseConfig),
      });

      const parsed = JSON.parse((response.text ?? '{"items":[]}').trim());
      if (!Array.isArray(parsed?.items)) {
        throw new Error('JSON sem array items');
      }

      const inputLookup = new Map(batch.map((q) => [buildItemKey(q.year, q.index), q]));
      const results = [];

      for (const rawItem of parsed.items) {
        const key = buildItemKey(Number(rawItem?.year), Number(rawItem?.index));
        const original = inputLookup.get(key);
        if (!original) continue;

        const assuntos = sanitizeAssuntos(rawItem.assuntos);
        if (assuntos.length === 0) continue;

        const areaCandidate = normalizeDiscipline(rawItem.area);
        results.push({
          year: original.year,
          index: original.index,
          area: VALID_AREAS.has(areaCandidate) ? areaCandidate : original.area,
          assuntos,
          nivel_tri: normalizeTriLevel(rawItem.nivel_tri),
          habilidade_inep:
            String(rawItem.habilidade_inep ?? '').trim() || 'H15 - Competência 4',
        });
      }

      return { items: results, modelUsed: currentModel };
    } catch (err) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);

      if (isNotFoundError(err)) {
        unavailableModels.add(currentModel);
      }

      const nextAttemptIdx = schedule.findIndex(
        (m, idx) => idx > attempt && !unavailableModels.has(m)
      );
      if (nextAttemptIdx === -1) {
        break;
      }

      const nextModel = schedule[nextAttemptIdx];
      const switchingModel = nextModel !== currentModel;
      const waitMs = isNotFoundError(err)
        ? 300
        : computeBackoffMs(attempt, options.jitterMs);

      const errorKind = isTransientRateOrOverloadError(err)
        ? '503/429 ou instabilidade'
        : isNotFoundError(err)
          ? 'modelo indisponível (404)'
          : 'erro de resposta';

      console.warn(
        `[Aviso] Falha no lote com ${currentModel} (${errorKind}, tentativa ${attempt + 1}/${schedule.length}): ${errMsg}. ` +
          (switchingModel
            ? `Alternando para fallback ${nextModel} em ${waitMs}ms...`
            : `Nova tentativa em ${waitMs}ms...`)
      );
      await sleepFn(waitMs);
    }
  }

  throw lastError ?? new Error('Falha ao classificar lote após todas as tentativas.');
}

async function saveCompactIndex(itemsMap) {
  const items = Array.from(itemsMap.values()).sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    return a.index - b.index;
  });

  const payload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    model: MODEL_NAME,
    totalQuestions: items.length,
    items,
  };

  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  const tempPath = `${OUTPUT_PATH}.tmp`;
  await writeFile(tempPath, JSON.stringify(payload), 'utf8');
  await rename(tempPath, OUTPUT_PATH);
  return payload.totalQuestions;
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error(
      'Erro: variável de ambiente GEMINI_API_KEY não definida. Configure o secret GEMINI_API_KEY no GitHub Actions ou no ambiente local.'
    );
    process.exit(1);
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const schedulePreview = Array.from(new Set(buildModelSchedule()));
  console.log(
    `[ENEM Indexer] Iniciando indexação (${MIN_YEAR}–${MAX_YEAR}) · Modelo principal: ${MODEL_NAME} · Fallbacks: ${schedulePreview.slice(1).join(', ') || 'nenhum'} · Máx. tentativas/lote: ${MAX_BATCH_ATTEMPTS}`
  );

  const indexedMap = await loadExistingGeminiItems();
  if (indexedMap.size > 0) {
    console.log(`[ENEM Indexer] ${indexedMap.size} questões já classificadas carregadas do cache.`);
  }

  const years = await fetchAvailableYears();
  console.log(`[ENEM Indexer] Edições disponíveis: ${years.join(', ')}`);

  let newlyClassified = 0;

  try {
    for (const year of years) {
      console.log(
        `\n[ENEM ${year}] Baixando questões oficiais (paginação de ${PAGE_LIMIT} em ${PAGE_LIMIT})...`
      );
      const questions = await fetchAllQuestionsForYear(year);
      const pending = questions.filter((q) => !indexedMap.has(buildItemKey(q.year, q.index)));

      console.log(
        `[ENEM ${year}] ${questions.length} válidas encontradas · ${pending.length} pendentes de classificação.`
      );

      for (let i = 0; i < pending.length; i += GEMINI_BATCH_SIZE) {
        const batch = pending.slice(i, i + GEMINI_BATCH_SIZE);
        const batchNum = Math.floor(i / GEMINI_BATCH_SIZE) + 1;
        const totalBatches = Math.ceil(pending.length / GEMINI_BATCH_SIZE);

        console.log(
          `[ENEM ${year}] Classificando lote ${batchNum}/${totalBatches} (${batch.length} questões)...`
        );

        const { items: classified, modelUsed } = await classifyBatchWithGemini(ai, batch);
        for (const entry of classified) {
          indexedMap.set(buildItemKey(entry.year, entry.index), entry);
          newlyClassified += 1;
        }

        // Checkpoint atômico imediato a cada lote concluído
        const totalSaved = await saveCompactIndex(indexedMap);
        console.log(
          `[Checkpoint] Salvo public/enem-index.json (${totalSaved} questões no total · +${classified.length} neste lote via ${modelUsed}).`
        );
        await sleep(INTER_BATCH_DELAY_MS);
      }
    }
  } catch (err) {
    if (indexedMap.size > 0 && newlyClassified > 0) {
      const preserved = await saveCompactIndex(indexedMap);
      console.error(
        `\n[ENEM Indexer] Execução interrompida após erro persistente da API, mas ${preserved} questões (${newlyClassified} novas nesta execução) foram preservadas com segurança em public/enem-index.json.`
      );
    }
    throw err;
  }

  const totalSaved = await saveCompactIndex(indexedMap);
  console.log(
    `\n[ENEM Indexer] Concluído! ${totalSaved} questões oficiais indexadas (${newlyClassified} novas) salvas em public/enem-index.json.`
  );
}

const isDirectRun =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  main().catch((err) => {
    console.error('[ENEM Indexer] Falha fatal:', err);
    process.exit(1);
  });
}
