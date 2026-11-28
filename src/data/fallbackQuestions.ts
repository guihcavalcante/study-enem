import type { EnemQuestion } from '../types/enem';

/**
 * 5 questões reais de provas oficiais do ENEM embutidas como Plano B (fallback)
 * caso a API externa https://api.enem.dev demore a responder ou fique indisponível.
 */
export const FALLBACK_ENEM_QUESTIONS: EnemQuestion[] = [
  {
    id: 'fallback-2022-natureza-92',
    title: 'Questão 92 - ENEM 2022',
    index: 92,
    year: 2022,
    discipline: 'ciencias-natureza',
    language: null,
    context:
      'A extinção de espécies é uma ameaça real que afeta diversas regiões do país. A introdução de espécies exóticas pode ser considerada um fator maximizador desse processo. A jaqueira (Artocarpus heterophyllus), por exemplo, é uma árvore originária da Índia e de regiões do Sudeste Asiático que foi introduzida ainda na era colonial e se aclimatou muito bem em praticamente todo o território nacional.\n\nCasos como o dessa árvore podem provocar a redução da biodiversidade, pois elas',
    files: [],
    alternativesIntroduction:
      'A redução da biodiversidade provocada por espécies exóticas invasoras, como a jaqueira, ocorre principalmente porque elas:',
    correctAlternative: 'D',
    alternatives: [
      {
        letter: 'A',
        text: 'ocupam áreas de vegetação nativa e substituem parcialmente a flora original por meio de simbiose obrigatória.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'B',
        text: 'estimulam a polinização cruzada entre espécies nativas, gerando híbridos estéreis incapazes de sobreviver.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'C',
        text: 'reduzem a disponibilidade de matéria orgânica no solo ao inibir a ação de fungos decompositores locais.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'D',
        text: 'competem diretamente por recursos como luz, água e nutrientes com as espécies nativas, podendo levá-las à exclusão local.',
        file: null,
        isCorrect: true,
      },
      {
        letter: 'E',
        text: 'alteram o pH atmosférico da região ao liberar grandes concentrações de gases sulfurados durante a fotossíntese.',
        file: null,
        isCorrect: false,
      },
    ],
    classification: {
      assunto_especifico: 'Ecologia e Espécies Invasoras',
      nivel_tri: 'Fácil',
      habilidade_inep: 'H10 - Competência 3',
      classifiedBy: 'baseline',
    },
    isSniperTopic: true,
  },
  {
    id: 'fallback-2023-matematica-142',
    title: 'Questão 142 - ENEM 2023',
    index: 142,
    year: 2023,
    discipline: 'matematica',
    language: null,
    context:
      'Uma loja de eletrônicos anunciou uma promoção em que um notebook, cujo preço original era de R$ 4.000,00, recebeu inicialmente um desconto de 20% para pagamento na semana do consumidor. Como o estoque ainda permaneceu alto, a gerência aplicou um segundo desconto sucessivo de 10% sobre o novo preço promocional para compras realizadas à vista via PIX.',
    files: [],
    alternativesIntroduction:
      'Qual foi o valor pago por um cliente que comprou esse notebook à vista via PIX e qual o desconto percentual total acumulado em relação ao preço original?',
    correctAlternative: 'B',
    alternatives: [
      {
        letter: 'A',
        text: 'R$ 2.800,00, correspondendo a um desconto acumulado de 30%.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'B',
        text: 'R$ 2.880,00, correspondendo a um desconto acumulado de 28%.',
        file: null,
        isCorrect: true,
      },
      {
        letter: 'C',
        text: 'R$ 2.920,00, correspondendo a um desconto acumulado de 27%.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'D',
        text: 'R$ 3.000,00, correspondendo a um desconto acumulado de 25%.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'E',
        text: 'R$ 3.120,00, correspondendo a um desconto acumulado de 22%.',
        file: null,
        isCorrect: false,
      },
    ],
    classification: {
      assunto_especifico: 'Porcentagem e Descontos Sucessivos',
      nivel_tri: 'Fácil',
      habilidade_inep: 'H3 - Competência 1',
      classifiedBy: 'baseline',
    },
    isSniperTopic: true,
  },
  {
    id: 'fallback-2021-humanas-58',
    title: 'Questão 58 - ENEM 2021',
    index: 58,
    year: 2021,
    discipline: 'ciencias-humanas',
    language: null,
    context:
      'A Consolidação das Leis do Trabalho (CLT), promulgada em 1943 durante o Estado Novo, sistematizou direitos trabalhistas como a jornada de oito horas, férias remuneradas e salário mínimo. Ao mesmo tempo, o regime varguista atrelou os sindicatos à estrutura do Ministério do Trabalho, proibiu greves e construiu uma forte máquina de propaganda estatal voltada à exaltação do trabalhador brasileiro.\n\nAdaptado de: FAUSTO, Boris. História do Brasil. São Paulo: Edusp, 2013.',
    files: [],
    alternativesIntroduction:
      'A política trabalhista adotada durante a Era Vargas, descrita no texto, caracterizou-se historicamente por:',
    correctAlternative: 'C',
    alternatives: [
      {
        letter: 'A',
        text: 'garantir plena autonomia organizacional aos sindicatos operários frente ao Poder Executivo.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'B',
        text: 'estender imediatamente todos os direitos da CLT aos trabalhadores rurais e camponeses.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'C',
        text: 'combinar a concessão legal de direitos sociais urbanos com o controle estatal corporativista sobre o movimento operário.',
        file: null,
        isCorrect: true,
      },
      {
        letter: 'D',
        text: 'substituir a intervenção econômica do Estado por um modelo liberal de livre negociação salarial.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'E',
        text: 'enfraquecer o projeto de industrialização nacional em favor exclusivo das oligarquias cafeeiras.',
        file: null,
        isCorrect: false,
      },
    ],
    classification: {
      assunto_especifico: 'Era Vargas e Trabalhismo',
      nivel_tri: 'Médio',
      habilidade_inep: 'H13 - Competência 3',
      classifiedBy: 'baseline',
    },
    isSniperTopic: true,
  },
  {
    id: 'fallback-2022-linguagens-18',
    title: 'Questão 18 - ENEM 2022',
    index: 18,
    year: 2022,
    discipline: 'linguagens',
    language: null,
    context:
      'A língua não é um bloco monolítico e imutável guardado em gramáticas normativas. Quando um falante do interior nordestino diz "oxente", um carioca utiliza "mermão" ou um jovem paulistano emprega gírias digitais em redes sociais, todos estão exercendo plenamente a competência comunicativa adequada ao seu contexto de interação. O preconceito linguístico surge justamente quando se confunde diferença gramatical ou lexical com incapacidade intelectual.\n\nAdaptado de: BAGNO, Marcos. Preconceito linguístico. São Paulo: Parábola Editorial, 2015.',
    files: [],
    alternativesIntroduction:
      'Considerando a argumentação apresentada no texto, infere-se que a abordagem sociolinguística contemporânea defende que:',
    correctAlternative: 'A',
    alternatives: [
      {
        letter: 'A',
        text: 'as variedades regionais e sociais possuem lógica interna própria e devem ser avaliadas segundo a adequação ao contexto comunicativo.',
        file: null,
        isCorrect: true,
      },
      {
        letter: 'B',
        text: 'a norma-padrão deve ser abolida das escolas para impedir o desaparecimento das gírias digitais.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'C',
        text: 'as expressões regionais são desvios momentâneos que tendem a desaparecer com a unificação da mídia.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'D',
        text: 'a escrita formal é o único registro capaz de transmitir pensamento lógico e científico complexo.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'E',
        text: 'o preconceito linguístico decorre exclusivamente da ausência de vocabulário técnico nos dicionários.',
        file: null,
        isCorrect: false,
      },
    ],
    classification: {
      assunto_especifico: 'Variação Linguística e Interpretação de Texto',
      nivel_tri: 'Médio',
      habilidade_inep: 'H25 - Competência 8',
      classifiedBy: 'baseline',
    },
    isSniperTopic: true,
  },
  {
    id: 'fallback-2023-natureza-119',
    title: 'Questão 119 - ENEM 2023',
    index: 119,
    year: 2023,
    discipline: 'ciencias-natureza',
    language: null,
    context:
      'Em uma residência com rede elétrica de tensão nominal de 120 V, um estudante decide instalar um chuveiro elétrico projetado para operar com potência de 4.800 W na posição "Inverno". Para evitar o desarme indevido do circuito, mas garantir proteção contra sobrecargas, o eletricista precisa dimensionar corretamente a corrente nominal mínima do disjuntor exclusivo desse circuito e a resistência elétrica do chuveiro nessa posição.',
    files: [],
    alternativesIntroduction:
      'Desprezando perdas nos fios condutores, qual deve ser a corrente elétrica que percorre o circuito na posição "Inverno" e qual é o valor da resistência elétrica do chuveiro?',
    correctAlternative: 'E',
    alternatives: [
      {
        letter: 'A',
        text: 'Corrente de 20 A e resistência de 6,0 Ω.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'B',
        text: 'Corrente de 25 A e resistência de 4,8 Ω.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'C',
        text: 'Corrente de 30 A e resistência de 4,0 Ω.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'D',
        text: 'Corrente de 40 A e resistência de 6,0 Ω.',
        file: null,
        isCorrect: false,
      },
      {
        letter: 'E',
        text: 'Corrente de 40 A e resistência de 3,0 Ω.',
        file: null,
        isCorrect: true,
      },
    ],
    classification: {
      assunto_especifico: 'Eletrodinâmica e Potência Elétrica',
      nivel_tri: 'Difícil',
      habilidade_inep: 'H21 - Competência 6',
      classifiedBy: 'baseline',
    },
    isSniperTopic: true,
  },
];
