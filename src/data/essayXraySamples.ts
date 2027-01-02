import type { EssayXraySample } from '../types/enem';

/**
 * Biblioteca estática "Raio-X Nota 1000" (zero consumo de IA).
 * 5 redações completas modelo Nota 1000 em temas oficiais do ENEM (2019–2023),
 * segmentadas para engenharia reversa interativa de Repertórios (C2), Tese (C3),
 * Conectivos (C4) e os 5 Elementos da Proposta de Intervenção (C5).
 */
export const ESSAY_XRAY_SAMPLES: EssayXraySample[] = [
  {
    id: 'xray-enem-2023-cuidado',
    year: 2023,
    theme: 'Desafios para o enfrentamento da invisibilidade do trabalho de cuidado realizado pela mulher no Brasil',
    axisLabel: 'Sociedade & Desigualdade',
    candidateLabel: 'Modelo Nota 1000 · ENEM 2023',
    structureSummary:
      'Projeto de texto cirúrgico: contrasta a Constituição com a divisão sexual do trabalho, usa Simone de Beauvoir e Gilberto Dimenstein e fecha com C5 completa com detalhamento do agente.',
    paragraphs: [
      {
        role: 'intro',
        label: 'Introdução',
        segments: [
          {
            text: 'A Constituição Federal de 1988, em seu artigo 5º, assegura a igualdade de direitos e deveres entre homens e mulheres',
            highlight: 'repertorio',
            tag: 'Repertório · Constituição',
            comment: 'Abre o texto com repertório legitimado e pertinente (Constituição Federal) para estabelecer o contraste ideal vs. realidade.',
          },
          { text: '. ' },
          {
            text: 'No entanto,',
            highlight: 'conectivo',
            tag: 'Conectivo adversativo',
            comment: 'Operador argumentativo de oposição que faz a transição precisa entre a garantia legal e o problema brasileiro.',
          },
          {
            text: ' na prática contemporânea, a persistência da invisibilidade do trabalho de cuidado exercido majoritariamente por mulheres evidencia que essa isonomia ainda não se concretizou plenamente. ',
          },
          {
            text: 'Tal entrave decorre, sobretudo, da naturalização histórica dos papéis de gênero e da insuficiência de políticas públicas de amparo familiar.',
            highlight: 'tese',
            tag: 'Tese com 2 causas (C3)',
            comment: 'Apresenta claramente o projeto de texto: Causa 1 (naturalização de gênero -> D1) e Causa 2 (omissão estatal -> D2).',
          },
        ],
      },
      {
        role: 'dev1',
        label: 'Desenvolvimento 1',
        segments: [
          {
            text: 'Em primeiro plano,',
            highlight: 'conectivo',
            tag: 'Operador interparágrafo (D1)',
            comment: 'Marca a entrada do primeiro eixo argumentativo com clareza estrutural exigida pela C4.',
          },
          {
            text: ' convém destacar que a cultura patriarcal associa o cuidado doméstico a uma suposta vocação feminina, apagando seu valor econômico. ',
          },
          {
            text: 'Sob essa ótica,',
            highlight: 'conectivo',
            tag: 'Conectivo intraparágrafo',
            comment: 'Articula o tópico frasal ao repertório filosófico sem quebra de fluidez.',
          },
          {
            text: ' a filósofa Simone de Beauvoir, em "O Segundo Sexo", demonstra que o papel social atribuído à mulher não é biológico, mas historicamente construído',
            highlight: 'repertorio',
            tag: 'Repertório · Filosofia',
            comment: 'Repertório produtivo (C2 nota 200): diretamente conectado à causa central defendida no parágrafo.',
          },
          {
            text: '. De maneira análoga, quando a sociedade trata o zelo por crianças e idosos como gesto meramente afetivo, exclui milhões de brasileiras do cálculo produtivo e restringe sua ascensão profissional. ',
          },
          {
            text: 'Logo,',
            highlight: 'conectivo',
            tag: 'Conectivo conclusivo interno',
            comment: 'Fecha o D1 retomando a consequência concreta do primeiro argumento.',
          },
          {
            text: ' enquanto essa herança cultural não for questionada, a sobrecarga feminina permanecerá naturalizada.',
          },
        ],
      },
      {
        role: 'dev2',
        label: 'Desenvolvimento 2',
        segments: [
          {
            text: 'Ademais,',
            highlight: 'conectivo',
            tag: 'Operador interparágrafo (D2)',
            comment: 'Conectivo aditivo clássico de alto valor na Competência 4 para somar o segundo argumento.',
          },
          {
            text: ' a escassez de infraestrutura pública transfere integralmente às famílias — e, em especial, às mulheres — uma responsabilidade que deveria ser coletiva. ',
          },
          {
            text: 'Nesse sentido, o jornalista Gilberto Dimenstein, na obra "O Cidadão de Papel", denuncia que leis brasileiras avançadas frequentemente falham em alcançar quem mais precisa',
            highlight: 'repertorio',
            tag: 'Repertório · Sociologia',
            comment: 'Repertório brasileiro legitimado que fundamenta a crítica à lacuna entre direito previsto e oferta real de creches.',
          },
          {
            text: '. Com efeito, a carência de creches em tempo integral e de centros-dia para idosos obriga muitas trabalhadoras a reduzirem jornadas remuneradas ou abandonarem o mercado formal, perpetuando a vulnerabilidade financeira na velhice. ',
          },
          {
            text: 'Desse modo,',
            highlight: 'conectivo',
            tag: 'Fechamento crítico',
            comment: 'Sintetiza o D2 ligando a omissão estatal diretamente à invisibilidade socioeconômica.',
          },
          {
            text: ' a omissão do poder público agrava a desigualdade de gênero e aprofunda a desvalorização do cuidado.',
          },
        ],
      },
      {
        role: 'conclusion',
        label: 'Conclusão & Proposta C5',
        segments: [
          {
            text: 'Portanto,',
            highlight: 'conectivo',
            tag: 'Operador conclusivo',
            comment: 'Abre o último parágrafo sinalizando o fechamento do texto dissertativo.',
          },
          { text: ' medidas estruturantes são urgentes para enfrentar essa invisibilidade. Urge que o ' },
          {
            text: 'Ministério das Mulheres, em parceria com o Ministério da Educação',
            highlight: 'c5',
            tag: 'C5 · Agente',
            comment: 'Elemento 1/5 (Agente): define claramente órgãos governamentais competentes para executar a proposta.',
          },
          { text: ' — ' },
          {
            text: 'pastas responsáveis pela equidade de gênero e pela rede básica de ensino',
            highlight: 'c5',
            tag: 'C5 · Detalhamento',
            comment: 'Elemento 5/5 (Detalhamento): aposto explicativo entre travessões que detalha o agente com clareza inequívoca para a banca.',
          },
          { text: ' — ' },
          {
            text: 'amplie a oferta de creches públicas integrais e promova campanhas educativas sobre a corresponsabilidade no cuidado',
            highlight: 'c5',
            tag: 'C5 · Ação',
            comment: 'Elemento 2/5 (Ação): intervenção concreta que ataca diretamente as duas causas desenvolvidas em D1 e D2.',
          },
          { text: ', ' },
          {
            text: 'por intermédio de redirecionamento orçamentário federal e oficinas escolares comunitárias',
            highlight: 'c5',
            tag: 'C5 · Meio / Modo',
            comment: 'Elemento 3/5 (Meio/Modo): introduzido por "por intermédio de", mostra exatamente como viabilizar a ação.',
          },
          { text: ', ' },
          {
            text: 'com o fito de redistribuir a carga doméstica e reconhecer o valor econômico do cuidado feminino',
            highlight: 'c5',
            tag: 'C5 · Efeito / Finalidade',
            comment: 'Elemento 4/5 (Efeito): explicita o impacto social esperado com "com o fito de".',
          },
          {
            text: '. Somente assim a igualdade constitucional deixará o papel para transformar a realidade brasileira.',
          },
        ],
      },
    ],
  },
  {
    id: 'xray-enem-2022-povos-tradicionais',
    year: 2022,
    theme: 'Desafios para a valorização de comunidades e povos tradicionais no Brasil',
    axisLabel: 'Sociedade & Desigualdade',
    candidateLabel: 'Modelo Nota 1000 · ENEM 2022',
    structureSummary:
      'Combina literatura brasileira (Ailton Krenak) e história colonial para provar por que indígenas, quilombolas e ribeirinhos enfrentam apagamento cultural e insegurança territorial.',
    paragraphs: [
      {
        role: 'intro',
        label: 'Introdução',
        segments: [
          {
            text: 'Na obra "Ideias para Adiar o Fim do Mundo", o líder indígena Ailton Krenak defende que os saberes ancestrais oferecem caminhos vitais para a preservação da vida no planeta',
            highlight: 'repertorio',
            tag: 'Repertório · Literatura',
            comment: 'Repertório autoral altamente pertinente ao tema de povos tradicionais e biodiversidade.',
          },
          { text: '. ' },
          {
            text: 'Contudo,',
            highlight: 'conectivo',
            tag: 'Conectivo adversativo',
            comment: 'Estabelece a ruptura entre a relevância defendida por Krenak e a realidade de marginalização no Brasil.',
          },
          {
            text: ' no Brasil contemporâneo, comunidades indígenas, quilombolas e ribeirinhas ainda enfrentam graves barreiras para terem sua cultura e seus direitos reconhecidos. ',
          },
          {
            text: 'Esse cenário problemático é alimentado tanto pela lacuna educacional no ensino desses saberes quanto pela fragilidade na fiscalização territorial.',
            highlight: 'tese',
            tag: 'Tese com 2 causas (C3)',
            comment: 'Define claramente os dois argumentos que estruturam D1 (escola/apagamento cultural) e D2 (fiscalização territorial).',
          },
        ],
      },
      {
        role: 'dev1',
        label: 'Desenvolvimento 1',
        segments: [
          {
            text: 'Sob uma análise inicial,',
            highlight: 'conectivo',
            tag: 'Operador interparágrafo (D1)',
            comment: 'Inicia D1 retomando a primeira causa da tese de forma orgânica.',
          },
          {
            text: ' o desconhecimento social sobre a diversidade das comunidades tradicionais nasce de uma formação escolar historicamente eurocêntrica. ',
          },
          {
            text: 'A esse respeito, o sociólogo Pierre Bourdieu explica que a escola pode reproduzir hierarquias culturais quando silencia manifestações fora do padrão dominante',
            highlight: 'repertorio',
            tag: 'Repertório · Sociologia',
            comment: 'Aplica o conceito de violência simbólica/reprodução cultural diretamente à baixa efetividade do ensino de culturas tradicionais.',
          },
          {
            text: '. ',
          },
          {
            text: 'Consequentemente,',
            highlight: 'conectivo',
            tag: 'Conectivo de consequência',
            comment: 'Mostra o elo lógico entre currículo limitado e estigmatização social.',
          },
          {
            text: ' muitos estudantes desconhecem a contribuição de caiçaras, quilombolas e povos originários para a língua, a medicina natural e a conservação ambiental, fortalecendo estereótipos que afastam esses grupos da valorização coletiva.',
          },
        ],
      },
      {
        role: 'dev2',
        label: 'Desenvolvimento 2',
        segments: [
          {
            text: 'Outrossim,',
            highlight: 'conectivo',
            tag: 'Operador interparágrafo (D2)',
            comment: 'Operador aditivo formal que eleva o nível lexical na Competência 4.',
          },
          {
            text: ' a morosidade na demarcação e proteção de territórios tradicionais ameaça diretamente a sobrevivência material e simbólica dessas populações. ',
          },
          {
            text: 'Embora a Constituição de 1988, no artigo 231, reconheça aos povos originários o direito originário sobre suas terras',
            highlight: 'repertorio',
            tag: 'Repertório · Constituição',
            comment: 'Ancora o segundo argumento em dispositivo constitucional preciso (Art. 231).',
          },
          {
            text: ', o avanço do garimpo ilegal e do desmatamento desestrutura modos de vida que dependem diretamente do equilíbrio ecológico. ',
          },
          {
            text: 'Por conseguinte,',
            highlight: 'conectivo',
            tag: 'Conectivo conclusivo interno',
            comment: 'Encerra o D2 articulando insegurança fundiária e perda de patrimônio cultural.',
          },
          {
            text: ' sem segurança territorial efetiva, compromete-se não apenas a dignidade dessas comunidades, mas também a proteção dos biomas brasileiros.',
          },
        ],
      },
      {
        role: 'conclusion',
        label: 'Conclusão & Proposta C5',
        segments: [
          {
            text: 'Logo,',
            highlight: 'conectivo',
            tag: 'Operador conclusivo',
            comment: 'Sinaliza a conclusão e conecta-se diretamente à proposta de intervenção.',
          },
          { text: ' torna-se indispensável que o ' },
          {
            text: 'Ministério da Educação, articulado ao Ministério dos Povos Indígenas',
            highlight: 'c5',
            tag: 'C5 · Agente',
            comment: 'Agente específico e institucionalmente adequado às duas frentes da tese.',
          },
          { text: ', ' },
          {
            text: 'promova a valorização pedagógica dos saberes tradicionais e reforce a proteção das áreas demarcadas',
            highlight: 'c5',
            tag: 'C5 · Ação',
            comment: 'Ação clara, factível e alinhada aos direitos humanos.',
          },
          { text: ', ' },
          {
            text: 'por meio da distribuição de materiais didáticos regionais e do monitoramento por satélite com equipes de fiscalização',
            highlight: 'c5',
            tag: 'C5 · Meio / Modo',
            comment: 'Especifica o instrumento concreto de execução ("por meio de...").',
          },
          { text: ' — ' },
          {
            text: 'incluindo rodas de conversa com lideranças locais nas escolas públicas',
            highlight: 'c5',
            tag: 'C5 · Detalhamento',
            comment: 'Detalhamento exemplificativo do meio/ação, garantindo os 200 pontos na C5.',
          },
          { text: ' —, ' },
          {
            text: 'a fim de romper estereótipos históricos e assegurar a plena cidadania dessas comunidades',
            highlight: 'c5',
            tag: 'C5 · Efeito / Finalidade',
            comment: 'Finalidade clara conectada ao comando temático do ENEM.',
          },
          { text: '. Assim, os ensinamentos de Ailton Krenak ganharão espaço real na construção de um país plural.' },
        ],
      },
    ],
  },
  {
    id: 'xray-enem-2021-registro-civil',
    year: 2021,
    theme: 'Invisibilidade e registro civil: garantia de acesso à cidadania no Brasil',
    axisLabel: 'Cidadania & Estado',
    candidateLabel: 'Modelo Nota 1000 · ENEM 2021',
    structureSummary:
      'Usa "Vidas Secas" (Graciliano Ramos) e o conceito de cidadania de José Murilo de Carvalho para construir progressão impecável até uma C5 detalhada com mutirões móveis.',
    paragraphs: [
      {
        role: 'intro',
        label: 'Introdução',
        segments: [
          {
            text: 'No romance modernista "Vidas Secas", de Graciliano Ramos, os filhos do retirante Fabiano sequer possuem nomes próprios, sendo chamados apenas de "menino mais velho" e "menino mais novo"',
            highlight: 'repertorio',
            tag: 'Repertório · Literatura',
            comment: 'Alusão literária brilhante: conecta diretamente a ausência de nomeação na ficção à falta de certidão de nascimento na realidade.',
          },
          { text: '. ' },
          {
            text: 'Fora da ficção,',
            highlight: 'conectivo',
            tag: 'Conectivo de transição',
            comment: 'Transição elegante e concisa entre a obra literária e o recorte temático contemporâneo.',
          },
          {
            text: ' milhões de brasileiros ainda vivem sob invisibilidade civil por não possuírem certidão de nascimento ou documentos básicos. ',
          },
          {
            text: 'Essa exclusão persiste devido à desinformação sobre a gratuidade do registro e às barreiras geográficas que afastam o Estado das populações vulneráveis.',
            highlight: 'tese',
            tag: 'Tese com 2 causas (C3)',
            comment: 'Delimita dois eixos claros (desinformação + barreiras geográficas) que serão desenvolvidos simetricamente.',
          },
        ],
      },
      {
        role: 'dev1',
        label: 'Desenvolvimento 1',
        segments: [
          {
            text: 'Em primeira análise,',
            highlight: 'conectivo',
            tag: 'Operador interparágrafo (D1)',
            comment: 'Operador nítido de ordenação para o primeiro parágrafo de desenvolvimento.',
          },
          {
            text: ' o desconhecimento acerca da gratuidade da primeira via da certidão de nascimento impede famílias de baixa renda de regularizarem seus filhos. ',
          },
          {
            text: 'Nesse contexto, o historiador José Murilo de Carvalho, em "Cidadania no Brasil", aponta que o acesso desigual à informação mantém uma parcela da população alheia aos próprios direitos civis',
            highlight: 'repertorio',
            tag: 'Repertório · História',
            comment: 'Repertório acadêmico de altíssima produtividade para temas de cidadania e Estado.',
          },
          {
            text: '. ',
          },
          {
            text: 'Dessa maneira,',
            highlight: 'conectivo',
            tag: 'Conectivo conclusivo interno',
            comment: 'Conecta o repertório às consequências práticas da falta de documentação.',
          },
          {
            text: ' sem o documento inicial, o cidadão fica impedido de se matricular na escola, acessar programas sociais ou buscar emprego formal, perpetuando um ciclo silencioso de marginalização.',
          },
        ],
      },
      {
        role: 'dev2',
        label: 'Desenvolvimento 2',
        segments: [
          {
            text: 'Ademais,',
            highlight: 'conectivo',
            tag: 'Operador interparágrafo (D2)',
            comment: 'Garante a articulação aditiva interparágrafo cobrada na C4.',
          },
          {
            text: ' a concentração de cartórios em áreas urbanas centrais dificulta o atendimento de moradores de zonas rurais, ribeirinhas e periferias afastadas. ',
          },
          {
            text: 'Segundo o geógrafo Milton Santos, a distribuição desigual de serviços públicos produz "cidadãos incompletos" conforme o território que ocupam',
            highlight: 'repertorio',
            tag: 'Repertório · Geografia',
            comment: 'Conceito exato de Milton Santos aplicado com pertinência direta ao isolamento geográfico.',
          },
          {
            text: '. ',
          },
          {
            text: 'Por conseguinte,',
            highlight: 'conectivo',
            tag: 'Conectivo de consequência',
            comment: 'Reforça o nexo causal entre distância física dos cartórios e sub-registro civil.',
          },
          {
            text: ' custos de deslocamento e jornadas exaustivas tornam o registro civil um privilégio inacessível justamente para os grupos que mais dependem da proteção estatal.',
          },
        ],
      },
      {
        role: 'conclusion',
        label: 'Conclusão & Proposta C5',
        segments: [
          {
            text: 'Portanto,',
            highlight: 'conectivo',
            tag: 'Operador conclusivo',
            comment: 'Introduz a conclusão com clareza coesiva.',
          },
          { text: ' é imperativo que o ' },
          {
            text: 'Ministério dos Direitos Humanos e da Cidadania',
            highlight: 'c5',
            tag: 'C5 · Agente',
            comment: 'Agente governamental diretamente ligado à pauta de documentação básica.',
          },
          { text: ' ' },
          {
            text: 'amplie o acesso gratuito ao registro civil e divulgue de forma acessível os direitos documentais',
            highlight: 'c5',
            tag: 'C5 · Ação',
            comment: 'Ação clara que resolve tanto a barreira geográfica quanto a desinformação.',
          },
          { text: ', ' },
          {
            text: 'por intermédio de unidades móveis de cartório integradas às maternidades do SUS e às rádios comunitárias',
            highlight: 'c5',
            tag: 'C5 · Meio / Modo',
            comment: 'Meio prático e descentralizado que atinge regiões isoladas.',
          },
          { text: ' — ' },
          {
            text: 'com equipes itinerantes que realizem a emissão imediata da certidão e do CPF em áreas rurais e periferias',
            highlight: 'c5',
            tag: 'C5 · Detalhamento',
            comment: 'Detalha o funcionamento prático das unidades móveis (Elemento 5/5).',
          },
          { text: ' —, ' },
          {
            text: 'com o objetivo de erradicar o sub-registro e assegurar a plena inserção cidadã',
            highlight: 'c5',
            tag: 'C5 · Efeito / Finalidade',
            comment: 'Explicita o resultado esperado alinhado ao tema central.',
          },
          { text: '. Dessa forma, nenhum brasileiro repetirá o destino anônimo retratado por Graciliano Ramos.' },
        ],
      },
    ],
  },
  {
    id: 'xray-enem-2020-saude-mental',
    year: 2020,
    theme: 'O estigma associado às doenças mentais na sociedade brasileira',
    axisLabel: 'Saúde & Bem-Estar',
    candidateLabel: 'Modelo Nota 1000 · ENEM 2020',
    structureSummary:
      'Articula "Sociedade do Cansaço" (Byung-Chul Han) e "O Alienista" (Machado de Assis) para desmontar o preconceito sobre transtornos psíquicos com argumentação densa.',
    paragraphs: [
      {
        role: 'intro',
        label: 'Introdução',
        segments: [
          {
            text: 'Em "O Alienista", de Machado de Assis, o médico Simão Bacamarte interna a população de Itaguaí na Casa Verde sob critérios rígidos que tratam qualquer diferença comportamental como loucura',
            highlight: 'repertorio',
            tag: 'Repertório · Literatura',
            comment: 'Clássico brasileiro perfeitamente vinculado à história do preconceito contra transtornos mentais.',
          },
          { text: '. ' },
          {
            text: 'Embora publicada no século XIX,',
            highlight: 'conectivo',
            tag: 'Conectivo concessivo',
            comment: 'Constrói uma ponte temporal elegante da obra machadiana para o Brasil atual.',
          },
          {
            text: ' a narrativa dialoga com o Brasil contemporâneo, onde o estigma associado às doenças mentais ainda silencia milhões de pessoas. ',
          },
          {
            text: 'Tal problemática resulta da cultura de hiperprodutividade que associa vulnerabilidade à fraqueza e da insuficiente educação em saúde emocional.',
            highlight: 'tese',
            tag: 'Tese com 2 causas (C3)',
            comment: 'Estabelece dois vetores claros: cobrança por desempenho (D1) e desinformação/estigma (D2).',
          },
        ],
      },
      {
        role: 'dev1',
        label: 'Desenvolvimento 1',
        segments: [
          {
            text: 'Em primeiro lugar,',
            highlight: 'conectivo',
            tag: 'Operador interparágrafo (D1)',
            comment: 'Marca claramente a abertura da primeira linha de argumentação.',
          },
          {
            text: ' o imperativo contemporâneo de desempenho contínuo transforma o esgotamento psíquico em motivo de culpa individual. ',
          },
          {
            text: 'Conforme analisa o filósofo Byung-Chul Han em "Sociedade do Cansaço", o sujeito moderno internaliza a cobrança por resultados incessantes, o que desencadeia quadros crescentes de ansiedade e depressão',
            highlight: 'repertorio',
            tag: 'Repertório · Filosofia',
            comment: 'Repertório contemporâneo cirúrgico para saúde mental e pressão de produtividade.',
          },
          { text: '. ' },
          {
            text: 'Nesse cenário,',
            highlight: 'conectivo',
            tag: 'Conectivo retomador',
            comment: 'Mantém a progressão entre o conceito filosófico e a consequência no cotidiano.',
          },
          {
            text: ' trabalhadores e estudantes temem expor sofrimentos emocionais por medo de demissão ou rejeição, adiando o diagnóstico adequado e agravando quadros clínicos tratáveis.',
          },
        ],
      },
      {
        role: 'dev2',
        label: 'Desenvolvimento 2',
        segments: [
          {
            text: 'Paralelamente a isso,',
            highlight: 'conectivo',
            tag: 'Operador interparágrafo (D2)',
            comment: 'Conectivo interparágrafo preciso que adiciona a segunda causa sem repetir "Ademais".',
          },
          {
            text: ' a carência de informação qualificada sobre transtornos psíquicos alimenta preconceitos arraigados no convívio familiar e midiático. ',
          },
          {
            text: 'De acordo com a Organização Mundial da Saúde, o Brasil lidera os índices de ansiedade na América Latina',
            highlight: 'repertorio',
            tag: 'Repertório · Saúde Pública',
            comment: 'Dado institucional reconhecido que dá concretude empírica ao argumento.',
          },
          {
            text: '; todavia, parte expressiva da população ainda interpreta a depressão como mera falta de esforço pessoal. ',
          },
          {
            text: 'Desse modo,',
            highlight: 'conectivo',
            tag: 'Fechamento crítico',
            comment: 'Conclui o D2 reafirmando o custo humano da desinformação.',
          },
          {
            text: ' o tabu impede o acolhimento precoce e reduz a procura pelos Centros de Atenção Psicossocial (CAPS) oferecidos gratuitamente pelo SUS.',
          },
        ],
      },
      {
        role: 'conclusion',
        label: 'Conclusão & Proposta C5',
        segments: [
          {
            text: 'Portanto,',
            highlight: 'conectivo',
            tag: 'Operador conclusivo',
            comment: 'Inicia a conclusão mantendo a coerência global do projeto de texto.',
          },
          { text: ' combater o estigma das doenças mentais exige ação coordenada. Cabe ao ' },
          {
            text: 'Ministério da Saúde, em conjunto com as secretarias estaduais de educação',
            highlight: 'c5',
            tag: 'C5 · Agente',
            comment: 'Agente bem definido unindo saúde pública e ambiente escolar.',
          },
          { text: ', ' },
          {
            text: 'promover campanhas permanentes de desestigmatização e ampliar o acolhimento psicológico preventivo',
            highlight: 'c5',
            tag: 'C5 · Ação',
            comment: 'Ataca diretamente a desinformação e o acesso ao cuidado.',
          },
          { text: ', ' },
          {
            text: 'por meio de rodas educativas nas escolas, divulgação ampla dos serviços dos CAPS e contratação de psicólogos na rede básica',
            highlight: 'c5',
            tag: 'C5 · Meio / Modo',
            comment: 'Apresenta meios executáveis e concretos no SUS e nas escolas.',
          },
          { text: ' — ' },
          {
            text: 'ações veiculadas também em redes sociais e TV aberta com linguagem acessível às famílias',
            highlight: 'c5',
            tag: 'C5 · Detalhamento',
            comment: 'Detalhamento claro da estratégia de comunicação para ampliar o alcance.',
          },
          { text: ' —, ' },
          {
            text: 'a fim de substituir o preconceito pelo cuidado acolhedor e reduzir o adoecimento silencioso',
            highlight: 'c5',
            tag: 'C5 · Efeito / Finalidade',
            comment: 'Finalidade social precisa e respeitosa aos direitos humanos.',
          },
          { text: '. Assim, o país superará definitivamente os muros simbólicos da Casa Verde.' },
        ],
      },
    ],
  },
  {
    id: 'xray-enem-2019-cinema',
    year: 2019,
    theme: 'Democratização do acesso ao cinema no Brasil',
    axisLabel: 'Educação & Cultura',
    candidateLabel: 'Modelo Nota 1000 · ENEM 2019',
    structureSummary:
      'Conecta o direito constitucional à cultura (Art. 215) à crítica da Indústria Cultural (Adorno e Horkheimer) e encerra com C5 impecável voltada à descentralização das salas.',
    paragraphs: [
      {
        role: 'intro',
        label: 'Introdução',
        segments: [
          {
            text: 'No artigo 215 da Constituição Federal de 1988, o Estado brasileiro garante a todos o pleno exercício dos direitos culturais e o acesso às fontes da cultura nacional',
            highlight: 'repertorio',
            tag: 'Repertório · Constituição',
            comment: 'Artigo exato da Constituição voltado à cultura (Art. 215), demonstrando repertório específico e não genérico.',
          },
          { text: '. ' },
          {
            text: 'Entretanto,',
            highlight: 'conectivo',
            tag: 'Conectivo adversativo',
            comment: 'Marca a tensão central entre o texto constitucional e a elitização do cinema.',
          },
          {
            text: ' a realidade do cinema no país ainda revela um cenário excludente, restrito a parcelas privilegiadas da população. ',
          },
          {
            text: 'Esse impasse decorre, principalmente, da concentração das salas em áreas nobres e dos elevados custos dos ingressos que afastam cidadãos de baixa renda.',
            highlight: 'tese',
            tag: 'Tese com 2 causas (C3)',
            comment: 'Anuncia claramente D1 (concentração espacial) e D2 (barreira econômica/mercantilização).',
          },
        ],
      },
      {
        role: 'dev1',
        label: 'Desenvolvimento 1',
        segments: [
          {
            text: 'Em primeiro plano,',
            highlight: 'conectivo',
            tag: 'Operador interparágrafo (D1)',
            comment: 'Organiza a entrada do primeiro eixo argumentativo com precisão.',
          },
          {
            text: ' a distribuição geográfica das salas de exibição privilegia grandes centros urbanos e shopping centers, deixando a maioria dos municípios brasileiros sem acesso à sétima arte. ',
          },
          {
            text: 'A esse respeito, o filósofo francês Henri Lefebvre, ao formular o conceito de "Direito à Cidade", defende que todos os habitantes devem usufruir igualmente dos espaços culturais e de lazer urbanos',
            highlight: 'repertorio',
            tag: 'Repertório · Filosofia',
            comment: 'Conceito clássico da sociologia urbana perfeitamente articulado à segregação espacial dos cinemas.',
          },
          { text: '. ' },
          {
            text: 'Consequentemente,',
            highlight: 'conectivo',
            tag: 'Conectivo de consequência',
            comment: 'Explicita o impacto cultural da concentração territorial.',
          },
          {
            text: ' moradores de periferias e cidades do interior perdem uma ferramenta poderosa de reflexão crítica, empatia e ampliação do repertório estético.',
          },
        ],
      },
      {
        role: 'dev2',
        label: 'Desenvolvimento 2',
        segments: [
          {
            text: 'Ademais,',
            highlight: 'conectivo',
            tag: 'Operador interparágrafo (D2)',
            comment: 'Operador aditivo interparágrafo garantindo nota máxima em coesão (C4).',
          },
          {
            text: ' a lógica puramente mercadológica do setor cinematográfico encarece ingressos e transforma o lazer cultural em item de luxo. ',
          },
          {
            text: 'Como advertiram os pensadores Theodor Adorno e Max Horkheimer na crítica à Indústria Cultural, a arte submetida apenas ao lucro tende a excluir quem não pode pagar por ela',
            highlight: 'repertorio',
            tag: 'Repertório · Escola de Frankfurt',
            comment: 'Repertório filosófico consagrado no ENEM, aplicado diretamente à elitização dos ingressos.',
          },
          { text: '. ' },
          {
            text: 'Desse modo,',
            highlight: 'conectivo',
            tag: 'Fechamento crítico',
            comment: 'Retoma o problema central e prepara a transição para a intervenção.',
          },
          {
            text: ' sem políticas públicas que equilibrem o acesso econômico, o cinema reforça barreiras de classe em vez de promover integração cultural.',
          },
        ],
      },
      {
        role: 'conclusion',
        label: 'Conclusão & Proposta C5',
        segments: [
          {
            text: 'Portanto,',
            highlight: 'conectivo',
            tag: 'Operador conclusivo',
            comment: 'Sinaliza de maneira direta o parágrafo de encerramento.',
          },
          { text: ' democratizar o cinema brasileiro requer iniciativas concretas. Urge que o ' },
          {
            text: 'Ministério da Cultura, em parceria com as prefeituras municipais',
            highlight: 'c5',
            tag: 'C5 · Agente',
            comment: 'Define claramente os agentes responsáveis pela descentralização cultural.',
          },
          { text: ', ' },
          {
            text: 'descentralize a exibição cinematográfica e amplie sessões populares com ingressos acessíveis',
            highlight: 'c5',
            tag: 'C5 · Ação',
            comment: 'Resolve simultaneamente a falta de salas no interior/periferia e o alto custo.',
          },
          { text: ', ' },
          {
            text: 'por intermédio de incentivos fiscais a cinemas de rua e da criação de cineclubes gratuitos em escolas e praças públicas',
            highlight: 'c5',
            tag: 'C5 · Meio / Modo',
            comment: 'Meio viável e específico com foco em espaços públicos já existentes.',
          },
          { text: ' — ' },
          {
            text: 'com recursos de acessibilidade como audiodescrição e legendas para pessoas com deficiência',
            highlight: 'c5',
            tag: 'C5 · Detalhamento',
            comment: 'Detalhamento inclusivo que fortalece ainda mais o respeito aos direitos humanos na C5.',
          },
          { text: ' —, ' },
          {
            text: 'com o fito de tornar o cinema um patrimônio verdadeiramente acessível a toda a população',
            highlight: 'c5',
            tag: 'C5 · Efeito / Finalidade',
            comment: 'Finalidade clara conectada à tese e ao Art. 215 da Constituição.',
          },
          { text: '. Assim, o direito constitucional à cultura se efetivará de Norte a Sul do país.' },
        ],
      },
    ],
  },
];
