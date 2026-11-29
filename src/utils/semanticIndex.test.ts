import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTopicCatalog,
  filterAutocompleteSuggestions,
  parseSemanticIndexDocument,
  querySemanticIndex,
} from './semanticIndex';
import type { SemanticIndexItem } from '../types/enem';

const SAMPLE_ITEMS: SemanticIndexItem[] = [
  {
    year: 2023,
    index: 167,
    area: 'matematica',
    assuntos: ['Porcentagem e Razão', 'Proporcionalidade'],
    nivel_tri: 'Fácil',
    habilidade_inep: 'H3 - Competência 1',
  },
  {
    year: 2022,
    index: 163,
    area: 'matematica',
    assuntos: ['Porcentagem e Razão', 'Média Aritmética'],
    nivel_tri: 'Médio',
    habilidade_inep: 'H3 - Competência 1',
  },
  {
    year: 2021,
    index: 69,
    area: 'ciencias-humanas',
    assuntos: ['Era Vargas', 'Estado Novo'],
    nivel_tri: 'Médio',
    habilidade_inep: 'H15 - Competência 3',
  },
  {
    year: 2021,
    index: 133,
    area: 'ciencias-natureza',
    assuntos: ['Eletroquímica', 'Pilhas e Baterias'],
    nivel_tri: 'Médio',
    habilidade_inep: 'H21 - Competência 6',
  },
];

test('parseSemanticIndexDocument validates structure and deduplicates year-index pairs', () => {
  const doc = parseSemanticIndexDocument({
    version: 1,
    generatedAt: '2026-11-28T00:00:00Z',
    model: 'gemini-2.5-flash',
    items: [...SAMPLE_ITEMS, SAMPLE_ITEMS[0], { year: 'invalid', index: 0 }],
  });

  assert.ok(doc);
  assert.equal(doc.totalQuestions, 4);
  assert.equal(doc.model, 'gemini-2.5-flash');
});

test('buildTopicCatalog aggregates exact question counts and dominant areas sorted by incidence', () => {
  const catalog = buildTopicCatalog(SAMPLE_ITEMS);
  assert.equal(catalog[0].topic, 'Porcentagem e Razão');
  assert.equal(catalog[0].count, 2);
  assert.equal(catalog[0].area, 'matematica');
  assert.equal(catalog[0].minYear, 2022);
  assert.equal(catalog[0].maxYear, 2023);
});

test('filterAutocompleteSuggestions matches accent-insensitively and prioritizes prefix matches', () => {
  const catalog = buildTopicCatalog(SAMPLE_ITEMS);

  const pct = filterAutocompleteSuggestions(catalog, 'porcent');
  assert.equal(pct.length, 1);
  assert.equal(pct[0].topic, 'Porcentagem e Razão');
  assert.equal(pct[0].count, 2);

  const electro = filterAutocompleteSuggestions(catalog, 'eletroquimica');
  assert.equal(electro.length, 1);
  assert.equal(electro[0].topic, 'Eletroquímica');
});

test('querySemanticIndex returns exact matching items ordered by specificity and recency', () => {
  const matches = querySemanticIndex(SAMPLE_ITEMS, 'Porcentagem e Razão');
  assert.equal(matches.length, 2);
  assert.equal(matches[0].year, 2023);
  assert.equal(matches[1].year, 2022);

  const vargas = querySemanticIndex(SAMPLE_ITEMS, 'vargas');
  assert.equal(vargas.length, 1);
  assert.equal(vargas[0].index, 69);

  const none = querySemanticIndex(SAMPLE_ITEMS, 'assunto inexistente xyz');
  assert.equal(none.length, 0);
});
