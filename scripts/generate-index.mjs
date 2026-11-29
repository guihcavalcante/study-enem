#!/usr/bin/env node
/**
 * Script 100% automatizado de geração do Índice Semântico Pré-Classificado do ENEM.
 *
 * - Baixa todas as questões oficiais disponíveis em https://api.enem.dev/v1/exams (2009–2023),
 *   paginando de 50 em 50.
 * - Classifica os enunciados em lotes de 50 questões usando `gemini-2.5-flash` (@google/genai)
 *   com saída estruturada JSON (`year`, `index`, `area`, `assuntos`, `nivel_tri`, `habilidade_inep`).
 * - Suporta execução incremental (reaproveita itens já classificados pelo Gemini em public/enem-index.json;
 *   passe `--force` para reclassificar tudo do zero).
 * - Salva o resultado compactado diretamente em `public/enem-index.json`.
 */

import { GoogleGenAI, Type } from '@google/genai';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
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
const MODEL_NAME = process.env.GEMINI_INDEX_MODEL || 'gemini-4-hydrogen';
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
    await sleep(150);
  }

  return Array.from(byIndex.values()).sort((a, b) => a.index - b.index);
}

async function classifyBatchWithGemini(ai, batch) {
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

  let lastError;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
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
        },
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

      return results;
    } catch (err) {
      lastError = err;
      const waitMs = 2000 * Math.pow(2, attempt);
      console.warn(
        `[Aviso] Falha na classificação do lote (tentativa ${attempt + 1}/4): ${
          err instanceof Error ? err.message : String(err)
        }. Aguardando ${waitMs}ms...`
      );
      await sleep(waitMs);
    }
  }

  throw lastError;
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
  await writeFile(OUTPUT_PATH, JSON.stringify(payload), 'utf8');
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

  console.log(`[ENEM Indexer] Iniciando indexação (${MIN_YEAR}–${MAX_YEAR}) com ${MODEL_NAME}...`);
  const indexedMap = await loadExistingGeminiItems();
  if (indexedMap.size > 0) {
    console.log(`[ENEM Indexer] ${indexedMap.size} questões já classificadas carregadas do cache.`);
  }

  const years = await fetchAvailableYears();
  console.log(`[ENEM Indexer] Edições disponíveis: ${years.join(', ')}`);

  let newlyClassified = 0;

  for (const year of years) {
    console.log(`\n[ENEM ${year}] Baixando questões oficiais (paginação de ${PAGE_LIMIT} em ${PAGE_LIMIT})...`);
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

      const classified = await classifyBatchWithGemini(ai, batch);
      for (const entry of classified) {
        indexedMap.set(buildItemKey(entry.year, entry.index), entry);
        newlyClassified += 1;
      }

      // Checkpoint progressivo a cada lote para resiliência
      await saveCompactIndex(indexedMap);
      await sleep(1200);
    }
  }

  const totalSaved = await saveCompactIndex(indexedMap);
  console.log(
    `\n[ENEM Indexer] Concluído! ${totalSaved} questões oficiais indexadas (${newlyClassified} novas) salvas em public/enem-index.json.`
  );
}

main().catch((err) => {
  console.error('[ENEM Indexer] Falha fatal:', err);
  process.exit(1);
});
