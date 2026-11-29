import type { ConcreteDiscipline, EnemQuestion } from '../types/enem';

export interface SuggestedTopic {
  label: string;
  discipline: ConcreteDiscipline;
}

export interface TopicExpansion {
  discipline: ConcreteDiscipline;
  keywords: string[];
  source: 'gemini' | 'dictionary';
}

export interface RankedTopicQuestion {
  question: EnemQuestion;
  score: number;
  matchedKeywords: string[];
}

export const SUGGESTED_TOPICS: readonly SuggestedTopic[] = [
  { label: 'Porcentagem e Razão', discipline: 'matematica' },
  { label: 'Progressão Aritmética', discipline: 'matematica' },
  { label: 'Probabilidade e Estatística', discipline: 'matematica' },
  { label: 'Estequiometria', discipline: 'ciencias-natureza' },
  { label: 'Eletroquímica', discipline: 'ciencias-natureza' },
  { label: 'Ecologia', discipline: 'ciencias-natureza' },
  { label: 'Eletrodinâmica', discipline: 'ciencias-natureza' },
  { label: 'Era Vargas', discipline: 'ciencias-humanas' },
  { label: 'Ditadura Militar', discipline: 'ciencias-humanas' },
  { label: 'Globalização e Geopolítica', discipline: 'ciencias-humanas' },
  { label: 'Figuras de Linguagem', discipline: 'linguagens' },
  { label: 'Variação Linguística', discipline: 'linguagens' },
];

const STOPWORDS = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'em',
  'na',
  'no',
  'nas',
  'nos',
  'e',
  'ou',
  'para',
  'por',
  'com',
  'um',
  'uma',
  'a',
  'o',
  'as',
  'os',
  'ao',
  'aos',
  'sobre',
  'enem',
  'questao',
  'questoes',
]);

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface TopicDictionaryEntry {
  discipline: ConcreteDiscipline;
  triggers: readonly string[];
  keywords: readonly string[];
}

/**
 * Dicionário inteligente de expansão semântica para fallback local (sem chave Gemini),
 * contendo termos, expressões e símbolos reais que aparecem nos enunciados oficiais do ENEM.
 */
const TOPIC_KEYWORD_DICTIONARY: readonly TopicDictionaryEntry[] = [
  // MATEMÁTICA
  {
    discipline: 'matematica',
    triggers: ['porcentagem', 'percentual', 'razao', 'proporcao', 'regra de tres', 'escala', 'juros'],
    keywords: [
      '%',
      'por cento',
      'percentual',
      'desconto',
      'acrescimo',
      'aumento',
      'taxa',
      'proporcional',
      'razao',
      'escala',
      'indice',
      'fracao',
    ],
  },
  {
    discipline: 'matematica',
    triggers: ['progressao aritmetica', 'pa', 'sequencia', 'progressao'],
    keywords: [
      'progressao',
      'aritmetica',
      'sequencia',
      'termo',
      'constante',
      'regularidade',
      'padrao',
      'sucessivos',
      'consecutivos',
      'anual',
      'mensal',
      'acrescimo fixo',
    ],
  },
  {
    discipline: 'matematica',
    triggers: ['progressao geometrica', 'pg', 'exponencial'],
    keywords: [
      'progressao geometrica',
      'exponencial',
      'duplica',
      'dobra',
      'triplica',
      'metade',
      'fator',
      'potencia',
      'sequencia',
      'crescimento',
    ],
  },
  {
    discipline: 'matematica',
    triggers: ['probabilidade', 'estatistica', 'media', 'mediana', 'moda', 'combinatoria', 'permutacao', 'arranjo'],
    keywords: [
      'probabilidade',
      'ao acaso',
      'sorteio',
      'aleatoriamente',
      'media',
      'mediana',
      'moda',
      'desvio',
      'tabela',
      'combinacao',
      'possibilidades',
      'chances',
    ],
  },
  {
    discipline: 'matematica',
    triggers: ['geometria', 'area', 'volume', 'cilindro', 'cone', 'esfera', 'prisma', 'piramide', 'triangulo', 'circunferencia'],
    keywords: [
      'area',
      'volume',
      'perimetro',
      'cilindro',
      'cone',
      'esfera',
      'prisma',
      'triangulo',
      'retangulo',
      'circunferencia',
      'raio',
      'diametro',
    ],
  },
  {
    discipline: 'matematica',
    triggers: ['funcao', 'equacao', 'grafico', 'parabola', 'quadratica', 'afim', 'logaritmo'],
    keywords: [
      'funcao',
      'grafico',
      'equacao',
      'parabola',
      'maximo',
      'minimo',
      'variavel',
      'eixo',
      'logaritmo',
      'curva',
      'expressao',
      'coeficiente',
    ],
  },
  {
    discipline: 'matematica',
    triggers: ['trigonometria', 'seno', 'cosseno', 'tangente', 'angulo'],
    keywords: [
      'angulo',
      'seno',
      'cosseno',
      'tangente',
      'triangulo retangulo',
      'inclinacao',
      'graus',
      'hipotenusa',
      'cateto',
      'rampa',
    ],
  },

  // CIÊNCIAS DA NATUREZA
  {
    discipline: 'ciencias-natureza',
    triggers: ['estequiometria', 'mol', 'molaridade', 'massa molar', 'reacao quimica', 'rendimento'],
    keywords: [
      'mol',
      'massa molar',
      'g/mol',
      'estequiometria',
      'reagente',
      'produto',
      'rendimento',
      'concentracao',
      'solucao',
      'reacao',
      'combustao',
      'equacao quimica',
    ],
  },
  {
    discipline: 'ciencias-natureza',
    triggers: ['eletroquimica', 'pilha', 'bateria', 'eletrolise', 'oxirreducao', 'redox', 'corrosao'],
    keywords: [
      'pilha',
      'bateria',
      'eletrolise',
      'eletrodo',
      'catodo',
      'anodo',
      'oxidacao',
      'reducao',
      'eletrons',
      'corrosao',
      'potencial',
      'oxirreducao',
    ],
  },
  {
    discipline: 'ciencias-natureza',
    triggers: ['ecologia', 'meio ambiente', 'bioma', 'cadeia alimentar', 'ecossistema', 'sustentabilidade', 'efeito estufa'],
    keywords: [
      'ecossistema',
      'especies',
      'cadeia alimentar',
      'bioma',
      'biodiversidade',
      'poluicao',
      'carbono',
      'desmatamento',
      'solo',
      'decomposicao',
      'nutrientes',
      'ambiental',
    ],
  },
  {
    discipline: 'ciencias-natureza',
    triggers: ['eletrodinamica', 'eletricidade', 'circuito', 'resistor', 'ohm', 'corrente eletrica', 'potencia eletrica'],
    keywords: [
      'corrente eletrica',
      'resistor',
      'resistencia',
      'tensao',
      'voltagem',
      'circuito',
      'potencia',
      'kwh',
      'lampada',
      'chuveiro',
      'volts',
      'amperes',
    ],
  },
  {
    discipline: 'ciencias-natureza',
    triggers: ['cinematica', 'dinamica', 'leis de newton', 'velocidade', 'aceleracao', 'forca', 'mecanica', 'energia'],
    keywords: [
      'velocidade',
      'aceleracao',
      'forca',
      'atrito',
      'gravidade',
      'energia cinetica',
      'energia potencial',
      'm/s',
      'massa',
      'movimento',
      'trajetoria',
      'impulso',
    ],
  },
  {
    discipline: 'ciencias-natureza',
    triggers: ['termodinamica', 'calorimetria', 'calor', 'temperatura', 'termologia'],
    keywords: [
      'calor',
      'temperatura',
      'termica',
      'termico',
      'conducao',
      'conveccao',
      'irradiacao',
      'ebulicao',
      'fusao',
      '°c',
      'calorias',
      'isolante',
    ],
  },
  {
    discipline: 'ciencias-natureza',
    triggers: ['ondulatoria', 'onda', 'som', 'acustica', 'optica', 'luz', 'espelho', 'lente'],
    keywords: [
      'onda',
      'frequencia',
      'comprimento de onda',
      'hz',
      'som',
      'sonora',
      'luz',
      'reflexao',
      'refracao',
      'lente',
      'espelho',
      'espectro',
    ],
  },
  {
    discipline: 'ciencias-natureza',
    triggers: ['genetica', 'dna', 'rna', 'citologia', 'celula', 'evolucao', 'darwin', 'imunologia', 'vacina'],
    keywords: [
      'dna',
      'rna',
      'gene',
      'genetica',
      'celula',
      'proteina',
      'mutacao',
      'selecao natural',
      'evolucao',
      'anticorpo',
      'vacina',
      'cromossomo',
    ],
  },
  {
    discipline: 'ciencias-natureza',
    triggers: ['quimica organica', 'organica', 'hidrocarboneto', 'polimero', 'acido', 'base', 'ph'],
    keywords: [
      'ph',
      'acido',
      'acidez',
      'alcalino',
      'carbono',
      'molecula',
      'hidrocarboneto',
      'polimero',
      'alcool',
      'ester',
      'composto organico',
      'polaridade',
    ],
  },

  // CIÊNCIAS HUMANAS
  {
    discipline: 'ciencias-humanas',
    triggers: ['era vargas', 'vargas', 'estado novo', 'getulio', 'trabalhismo', 'clt'],
    keywords: [
      'vargas',
      'getulio',
      'estado novo',
      'trabalhismo',
      'trabalhador',
      'sindicato',
      'clt',
      'dip',
      '1930',
      '1937',
      '1945',
      'populismo',
    ],
  },
  {
    discipline: 'ciencias-humanas',
    triggers: ['ditadura militar', 'ditadura', 'regime militar', 'golpe de 1964', 'ai-5', 'censura'],
    keywords: [
      'ditadura',
      'militar',
      '1964',
      'ai-5',
      'censura',
      'repressao',
      'anistia',
      'redemocratizacao',
      'diretas',
      'autoritarismo',
      'oposicao',
      'regime',
    ],
  },
  {
    discipline: 'ciencias-humanas',
    triggers: ['globalizacao', 'geopolitica', 'neoliberalismo', 'comercio internacional', 'blocos economicos', 'guerra fria'],
    keywords: [
      'globalizacao',
      'global',
      'transnacional',
      'multinacional',
      'mercado',
      'fronteira',
      'geopolitica',
      'fluxo',
      'capital',
      'integracao',
      'comercio',
      'blocos',
    ],
  },
  {
    discipline: 'ciencias-humanas',
    triggers: ['escravidao', 'brasil colonia', 'colonia', 'abolicionismo', 'quilombo', 'imperio'],
    keywords: [
      'escravo',
      'escravidao',
      'escravizado',
      'colonia',
      'colonial',
      'engenho',
      'senhor',
      'quilombo',
      'abolicao',
      'africano',
      'indigena',
      'coroa',
    ],
  },
  {
    discipline: 'ciencias-humanas',
    triggers: ['revolucao industrial', 'industrializacao', 'urbanizacao', 'migracao', 'agronegocio', 'clima', 'relevo'],
    keywords: [
      'industria',
      'industrial',
      'fabrica',
      'urbano',
      'urbanizacao',
      'metropole',
      'migracao',
      'campo',
      'agraria',
      'territorio',
      'espaco',
      'producao',
    ],
  },
  {
    discipline: 'ciencias-humanas',
    triggers: ['filosofia', 'sociologia', 'iluminismo', 'democracia', 'cidadania', 'direitos humanos', 'etica', 'kant', 'marx', 'platao', 'aristoteles'],
    keywords: [
      'filosofia',
      'razao',
      'etica',
      'politica',
      'democracia',
      'cidadania',
      'direito',
      'estado',
      'sociedade',
      'liberdade',
      'justica',
      'poder',
    ],
  },

  // LINGUAGENS
  {
    discipline: 'linguagens',
    triggers: ['figuras de linguagem', 'metafora', 'ironia', 'metonimia', 'hiperbole', 'antitese', 'paradoxo'],
    keywords: [
      'metafora',
      'ironia',
      'metonimia',
      'antitese',
      'hiperbole',
      'personificacao',
      'sentido figurado',
      'recurso expressivo',
      'expressividade',
      'efeito de sentido',
      'linguagem figurada',
      'ambiguidade',
    ],
  },
  {
    discipline: 'linguagens',
    triggers: ['variacao linguistica', 'variedade linguistica', 'preconceito linguistico', 'norma culta', 'giria', 'regionalismo'],
    keywords: [
      'variacao',
      'variedade',
      'linguistica',
      'norma',
      'falante',
      'oralidade',
      'coloquial',
      'regional',
      'giria',
      'preconceito',
      'lingua',
      'registro',
    ],
  },
  {
    discipline: 'linguagens',
    triggers: ['interpretacao de texto', 'compreensao', 'genero textual', 'intertextualidade', 'funcoes da linguagem', 'coesao', 'coerencia'],
    keywords: [
      'texto',
      'leitor',
      'argumento',
      'discurso',
      'genero',
      'interlocutor',
      'enunciado',
      'estrategia',
      'persuasao',
      'comunicacao',
      'linguagem',
      'narrador',
    ],
  },
  {
    discipline: 'linguagens',
    triggers: ['modernismo', 'literatura', 'romantismo', 'realismo', 'barroco', 'poema', 'poesia', 'arte', 'vanguardas'],
    keywords: [
      'poema',
      'poetico',
      'verso',
      'eu lirico',
      'literatura',
      'modernismo',
      'obra',
      'artista',
      'estetica',
      'narrativa',
      'personagem',
      'cronica',
    ],
  },
];

const DISCIPLINE_TOPIC_KEYWORDS: Record<ConcreteDiscipline, readonly string[]> = {
  matematica: [
    'matematica',
    'progressao',
    'aritmetica',
    'geometrica',
    'pa',
    'pg',
    'porcentagem',
    'percentual',
    'juros',
    'razao',
    'proporcao',
    'regra de tres',
    'funcao',
    'equacao',
    'inequacao',
    'logaritmo',
    'exponencial',
    'trigonometria',
    'seno',
    'cosseno',
    'geometria',
    'area',
    'volume',
    'cilindro',
    'cone',
    'esfera',
    'triangulo',
    'pitagoras',
    'probabilidade',
    'combinatoria',
    'permutacao',
    'arranjo',
    'estatistica',
    'media',
    'mediana',
    'moda',
    'desvio',
    'matriz',
    'grafico',
    'escala',
  ],
  'ciencias-natureza': [
    'estequiometria',
    'eletroquimica',
    'quimica',
    'fisica',
    'biologia',
    'ecologia',
    'cadeia alimentar',
    'bioma',
    'genetica',
    'mendel',
    'dna',
    'rna',
    'citologia',
    'celula',
    'evolucao',
    'darwin',
    'fisiologia',
    'imunologia',
    'vacina',
    'botanica',
    'eletrodinamica',
    'eletricidade',
    'circuito',
    'ohm',
    'potencia',
    'cinematica',
    'dinamica',
    'newton',
    'energia',
    'termodinamica',
    'calorimetria',
    'ondulatoria',
    'optica',
    'eletromagnetismo',
    'acido',
    'base',
    'ph',
    'solucao',
    'molaridade',
    'organica',
    'hidrocarboneto',
    'pilha',
    'eletrolise',
    'termoquimica',
    'equilibrio quimico',
    'radioatividade',
  ],
  'ciencias-humanas': [
    'historia',
    'geografia',
    'filosofia',
    'sociologia',
    'vargas',
    'ditadura',
    'republica',
    'imperio',
    'colonia',
    'escravidao',
    'abolicao',
    'revolucao',
    'industrial',
    'francesa',
    'guerra fria',
    'segunda guerra',
    'primeira guerra',
    'nazismo',
    'fascismo',
    'feudalismo',
    'renascimento',
    'iluminismo',
    'cidadania',
    'democracia',
    'constituicao',
    'direitos humanos',
    'globalizacao',
    'geopolitica',
    'urbanizacao',
    'migracao',
    'clima',
    'relevo',
    'hidrografia',
    'agronegocio',
    'cartografia',
    'platao',
    'aristoteles',
    'kant',
    'nietzsche',
    'marx',
    'weber',
    'durkheim',
    'foucault',
    'bauman',
    'cultura',
    'patrimonio',
    'indigena',
  ],
  linguagens: [
    'linguagens',
    'portugues',
    'literatura',
    'interpretacao',
    'texto',
    'figuras de linguagem',
    'metafora',
    'ironia',
    'metonimia',
    'variacao linguistica',
    'norma culta',
    'genero textual',
    'tipologia',
    'coesao',
    'coerencia',
    'intertextualidade',
    'funcoes da linguagem',
    'modernismo',
    'romantismo',
    'realismo',
    'barroco',
    'arcadismo',
    'machado de assis',
    'drummond',
    'clarice',
    'poema',
    'cronica',
    'charge',
    'tirinha',
    'publicidade',
    'arte',
    'artes',
    'vanguardas',
    'educacao fisica',
    'esporte',
    'ingles',
    'espanhol',
    'comunicacao',
  ],
};

/**
 * Infere a área oficial do ENEM mais provável para qualquer assunto livre digitado pelo aluno.
 */
export function inferDisciplineFromTopic(topic: string): ConcreteDiscipline {
  const normalized = normalizeText(topic);
  if (!normalized) return 'linguagens';

  let bestDiscipline: ConcreteDiscipline = 'linguagens';
  let bestScore = 0;

  for (const [discipline, keywords] of Object.entries(DISCIPLINE_TOPIC_KEYWORDS) as Array<
    [ConcreteDiscipline, readonly string[]]
  >) {
    let score = 0;
    for (const keyword of keywords) {
      if (keyword.length <= 2) {
        const regex = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(keyword)}(?=$|[^a-z0-9])`, 'i');
        if (regex.test(normalized)) {
          score += 3;
        }
      } else if (normalized.includes(keyword)) {
        score += keyword.includes(' ') ? 5 : 3;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestDiscipline = discipline;
    }
  }

  return bestDiscipline;
}

/**
 * Deduplica e higieniza a lista de palavras-chave expandidas mantendo símbolos úteis (%, °C, pH, m/s).
 */
export function sanitizeExpandedKeywords(rawKeywords: string[], rawTopic: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const pushTerm = (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    const key = normalizeText(trimmed);
    if (!key) return;
    // Ignora stopwords puras, mas preserva símbolos como "%" ou "°C"
    const isSymbol = /[^a-z0-9\s]/.test(key);
    if (!isSymbol && (key.length < 2 || STOPWORDS.has(key))) return;
    if (seen.has(key)) return;
    seen.add(key);
    result.push(trimmed);
  };

  for (const kw of rawKeywords) {
    pushTerm(kw);
  }

  // Inclui termos significativos digitados diretamente pelo aluno
  const topicTokens = normalizeText(rawTopic)
    .split(/[^a-z0-9%°/+-]+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
  for (const token of topicTokens) {
    pushTerm(token);
  }

  return result.slice(0, 14);
}

/**
 * Fallback semântico inteligente baseado em dicionário ENEM quando o Gemini não está disponível.
 */
export function expandTopicWithDictionary(topic: string): TopicExpansion {
  const normalized = normalizeText(topic);
  const inferredDiscipline = inferDisciplineFromTopic(topic);

  const matchedEntries: Array<{ entry: TopicDictionaryEntry; score: number }> = [];
  for (const entry of TOPIC_KEYWORD_DICTIONARY) {
    let score = 0;
    for (const trigger of entry.triggers) {
      if (trigger.length <= 2) {
        const regex = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(trigger)}(?=$|[^a-z0-9])`, 'i');
        if (regex.test(normalized)) {
          score += 5;
        }
      } else if (normalized.includes(trigger)) {
        score += trigger.includes(' ') ? 8 : 5;
      } else {
        // Checa se o usuário digitou parte relevante do gatilho (>= 5 letras)
        const words = normalized.split(/[^a-z0-9]+/).filter((w) => w.length >= 5 && !STOPWORDS.has(w));
        if (words.some((w) => trigger.includes(w))) {
          score += 2;
        }
      }
    }
    if (score > 0) {
      matchedEntries.push({ entry, score });
    }
  }

  matchedEntries.sort((a, b) => b.score - a.score);

  const chosenDiscipline =
    matchedEntries.length > 0 ? matchedEntries[0].entry.discipline : inferredDiscipline;

  const collected: string[] = [];
  for (const item of matchedEntries.slice(0, 2)) {
    if (item.entry.discipline === chosenDiscipline) {
      collected.push(...item.entry.keywords);
    }
  }

  const keywords = sanitizeExpandedKeywords(collected, topic);

  return {
    discipline: chosenDiscipline,
    keywords,
    source: 'dictionary',
  };
}

function matchesKeywordInStem(rawStem: string, normalizedStem: string, rawKeyword: string): boolean {
  const trimmed = rawKeyword.trim();
  if (!trimmed) return false;

  // Símbolos puros como "%" ou "Ω"
  if (/^[^a-zA-Z0-9\u00C0-\u017F]+$/.test(trimmed)) {
    return rawStem.includes(trimmed);
  }

  const normalizedKw = normalizeText(trimmed);
  if (!normalizedKw) return false;

  // Termos com símbolos/unidades (ex: "°c", "m/s", "g/mol", "ai-5", "1964")
  if (/[^a-z0-9\s]/.test(normalizedKw)) {
    return normalizedStem.includes(normalizedKw);
  }

  // Expressões compostas (2+ palavras)
  if (normalizedKw.includes(' ')) {
    const regex = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(normalizedKw)}(?=$|[^a-z0-9])`);
    return regex.test(normalizedStem);
  }

  // Siglas ou tokens curtos (<= 3 chars, ex: "mol", "ph", "dna", "pa", "clt"): exige fronteira exata
  if (normalizedKw.length <= 3) {
    const regex = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(normalizedKw)}(?=$|[^a-z0-9])`);
    return regex.test(normalizedStem);
  }

  // Palavras padrão (>= 4 chars): exige início de palavra (cobre plural/flexões sem falso positivo no meio de outra palavra)
  const prefixRegex = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(normalizedKw)}`);
  return prefixRegex.test(normalizedStem);
}

/**
 * Avalia e pontua uma questão oficial do ENEM exclusivamente pelo seu enunciado
 * (`context` e `alternativesIntroduction`) contra a lista de palavras-chave expandidas.
 */
export function evaluateQuestionAgainstKeywords(
  question: EnemQuestion,
  topic: string,
  expandedKeywords: readonly string[]
): RankedTopicQuestion {
  const rawStem = `${question.context ?? ''}\n${question.alternativesIntroduction ?? ''}`;
  const normalizedStem = normalizeText(rawStem);
  const normalizedTopic = normalizeText(topic);

  const matchedKeywords: string[] = [];
  let score = 0;

  if (normalizedTopic.length >= 4 && normalizedStem.includes(normalizedTopic)) {
    score += 6;
  }

  const seenNormalized = new Set<string>();
  for (const kw of expandedKeywords) {
    const normKw = normalizeText(kw);
    if (!normKw || seenNormalized.has(normKw)) continue;
    seenNormalized.add(normKw);

    if (matchesKeywordInStem(rawStem, normalizedStem, kw)) {
      matchedKeywords.push(kw);
      // Expressões compostas e termos longos têm peso maior de especificidade
      const weight = normKw.includes(' ') ? 4 : normKw.length >= 6 ? 3 : 2;
      score += weight;
    }
  }

  return {
    question,
    score,
    matchedKeywords,
  };
}

/**
 * Filtra estritamente as questões oficiais que contêm ao menos 1 palavra-chave do tema
 * no enunciado (`context` ou `alternativesIntroduction`) e ordena por maior relevância.
 */
export function filterAndRankOfficialQuestionsByKeywords(
  questions: readonly EnemQuestion[],
  topic: string,
  expandedKeywords: readonly string[]
): RankedTopicQuestion[] {
  const ranked: RankedTopicQuestion[] = [];

  for (const question of questions) {
    const evaluation = evaluateQuestionAgainstKeywords(question, topic, expandedKeywords);
    if (evaluation.matchedKeywords.length > 0 && evaluation.score > 0) {
      ranked.push(evaluation);
    }
  }

  ranked.sort((a, b) => {
    if (b.matchedKeywords.length !== a.matchedKeywords.length) {
      return b.matchedKeywords.length - a.matchedKeywords.length;
    }
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return b.question.year - a.question.year;
  });

  return ranked;
}

/**
 * Pontua a aderência lexical rápida de uma questão real do ENEM ao assunto digitado.
 */
export function scoreQuestionRelevanceToTopic(question: EnemQuestion, topic: string): number {
  const expansion = expandTopicWithDictionary(topic);
  return evaluateQuestionAgainstKeywords(question, topic, expansion.keywords).score;
}
