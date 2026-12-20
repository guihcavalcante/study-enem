import type {
  C5ElementGuide,
  EssayAxisId,
  EssayConnectorItem,
  EssayConnectorStage,
  EssayProposal,
  EssayRepertoireItem,
  InepCompetencyId,
} from '../types/enem';

export const ESSAY_AXIS_LABELS: Record<EssayAxisId, string> = {
  'tecnologia-midia': 'Tecnologia & Mídia',
  'educacao-cultura': 'Educação & Cultura',
  'meio-ambiente': 'Meio Ambiente',
  'sociedade-desigualdade': 'Sociedade & Desigualdade',
  'saude-bem-estar': 'Saúde & Bem-Estar',
  'cidadania-estado': 'Cidadania & Estado',
};

export const INEP_COMPETENCY_META: Record<
  InepCompetencyId,
  { id: InepCompetencyId; shortLabel: string; title: string; focus: string }
> = {
  C1: {
    id: 'C1',
    shortLabel: 'Norma Culta',
    title: 'Domínio da modalidade escrita formal da língua portuguesa',
    focus: 'Ortografia, pontuação, concordância, regência e precisão vocabular.',
  },
  C2: {
    id: 'C2',
    shortLabel: 'Tema & Repertório',
    title: 'Compreensão da proposta e repertório sociocultural produtivo',
    focus: 'Recorte temático completo, estrutura dissertativo-argumentativa e repertório legitimado.',
  },
  C3: {
    id: 'C3',
    shortLabel: 'Projeto de Texto',
    title: 'Seleção, relação, organização e interpretação de argumentos',
    focus: 'Tese clara, desenvolvimento aprofundado das causas/consequências e autoria.',
  },
  C4: {
    id: 'C4',
    shortLabel: 'Coesão Textual',
    title: 'Conhecimento dos mecanismos linguísticos de argumentação',
    focus: 'Operadores argumentativos entre parágrafos e períodos, sem repetições excessivas.',
  },
  C5: {
    id: 'C5',
    shortLabel: 'Proposta de Intervenção',
    title: 'Elaboração de proposta de intervenção respeitando os direitos humanos',
    focus: 'Presença articulada de Agente, Ação, Meio/Modo, Efeito e Detalhamento.',
  },
};

export const CURATED_ESSAY_PROPOSALS: EssayProposal[] = [
  {
    id: 'inep-2023-trabalho-cuidado',
    title: 'Desafios para o enfrentamento da invisibilidade do trabalho de cuidado realizado pela mulher no Brasil',
    axis: 'sociedade-desigualdade',
    axisLabel: ESSAY_AXIS_LABELS['sociedade-desigualdade'],
    originTag: 'INEP 2023',
    guidingNote: 'Aborde a naturalização histórica do cuidado como tarefa feminina e seus reflexos econômicos e sociais.',
    motivatingTexts: [
      {
        label: 'Texto I',
        source: 'IBGE — PNAD Contínua (síntese)',
        excerpt:
          'No Brasil, mulheres dedicam quase o dobro de horas semanais aos afazeres domésticos e ao cuidado de crianças, idosos e pessoas com deficiência em comparação aos homens, mesmo quando exercem trabalho remunerado em tempo integral.',
      },
      {
        label: 'Texto II',
        source: 'OIT — Economia do Cuidado (síntese)',
        excerpt:
          'Embora sustente a reprodução da força de trabalho e o funcionamento da economia, o trabalho de cuidado não remunerado raramente entra no cálculo do PIB e restringe o acesso das mulheres a cargos de liderança e previdência.',
      },
      {
        label: 'Texto III',
        source: 'Políticas Públicas de Cuidado',
        excerpt:
          'A ampliação de creches públicas em tempo integral, centros-dia para idosos e licenças parentais equitativas redistribui a responsabilidade do cuidado entre famílias, Estado e mercado.',
      },
    ],
  },
  {
    id: 'inep-2022-povos-tradicionais',
    title: 'Desafios para a valorização de comunidades e povos tradicionais no Brasil',
    axis: 'sociedade-desigualdade',
    axisLabel: ESSAY_AXIS_LABELS['sociedade-desigualdade'],
    originTag: 'INEP 2022',
    guidingNote: 'Diferencie proteção territorial, preservação cultural e garantia de direitos básicos a povos indígenas, quilombolas e ribeirinhos.',
    motivatingTexts: [
      {
        label: 'Texto I',
        source: 'Decreto nº 6.040/2007 (síntese)',
        excerpt:
          'Povos e comunidades tradicionais são grupos culturalmente diferenciados que ocupam territórios e utilizam recursos naturais como condição para sua reprodução cultural, social, religiosa e econômica — incluindo indígenas, quilombolas, caiçaras, ribeirinhos e sertanejos.',
      },
      {
        label: 'Texto II',
        source: 'Relatório Socioambiental (síntese)',
        excerpt:
          'Territórios tradicionalmente preservados apresentam taxas de desmatamento significativamente inferiores às áreas vizinhas, revelando o papel estratégico desses saberes na proteção da biodiversidade brasileira.',
      },
      {
        label: 'Texto III',
        source: 'Cidadania e Visibilidade',
        excerpt:
          'Conflitos fundiários, sub-representação escolar e estigmatização midiática ainda dificultam o pleno exercício da cidadania e a transmissão de línguas e práticas ancestrais.',
      },
    ],
  },
  {
    id: 'atual-saude-mental-juventude',
    title: 'Caminhos para a democratização do acesso à saúde mental e prevenção ao adoecimento psíquico no Brasil',
    axis: 'saude-bem-estar',
    axisLabel: ESSAY_AXIS_LABELS['saude-bem-estar'],
    originTag: 'Eixo Atual · Saúde',
    guidingNote: 'Conecte o estigma social sobre transtornos mentais à sobrecarga do SUS e às pressões contemporâneas de desempenho.',
    motivatingTexts: [
      {
        label: 'Texto I',
        source: 'OMS — Panorama Global de Saúde Mental (síntese)',
        excerpt:
          'O Brasil figura entre os países com maior prevalência de transtornos de ansiedade e depressão na América Latina, com crescimento acentuado entre adolescentes e jovens adultos na última década.',
      },
      {
        label: 'Texto II',
        source: 'Rede de Atenção Psicossocial — SUS',
        excerpt:
          'Os Centros de Atenção Psicossocial (CAPS) cumprem papel central no cuidado gratuito, mas ainda enfrentam desigualdade regional de cobertura e longas filas de espera em periferias e municípios do interior.',
      },
      {
        label: 'Texto III',
        source: 'Estigma e Cultura de Desempenho',
        excerpt:
          'A desinformação leva muitas pessoas a associarem o sofrimento psíquico à fraqueza individual, adiando a busca por diagnóstico e tratamento qualificado.',
      },
    ],
  },
  {
    id: 'atual-ia-desinformacao-trabalho',
    title: 'Os desafios éticos da inteligência artificial frente à desinformação e ao futuro do trabalho no Brasil',
    axis: 'tecnologia-midia',
    axisLabel: ESSAY_AXIS_LABELS['tecnologia-midia'],
    originTag: 'Eixo Atual · Tecnologia',
    guidingNote: 'Equilibre o potencial produtivo da tecnologia com os riscos de manipulação informacional (deepfakes) e precarização laboral.',
    motivatingTexts: [
      {
        label: 'Texto I',
        source: 'Observatório Digital Brasileiro (síntese)',
        excerpt:
          'Ferramentas generativas capazes de produzir áudios, vídeos e textos sintéticos hiper-realistas aceleraram a circulação de golpes financeiros e desinformação política em plataformas de mensagens.',
      },
      {
        label: 'Texto II',
        source: 'Fórum sobre Automação e Emprego',
        excerpt:
          'Sem requalificação profissional e regulação transparente de algoritmos, a automação tende a ampliar a concentração de renda e a vulnerabilidade de trabalhadores em funções repetitivas.',
      },
      {
        label: 'Texto III',
        source: 'Educação Midiática',
        excerpt:
          'Especialistas destacam que a alfabetização digital crítica nas escolas e regras claras de rotulagem de conteúdo sintético são pilares para proteger a esfera pública democrática.',
      },
    ],
  },
  {
    id: 'atual-emergencia-climatica-justica',
    title: 'A emergência climática e os desafios para a garantia da justiça ambiental nas cidades brasileiras',
    axis: 'meio-ambiente',
    axisLabel: ESSAY_AXIS_LABELS['meio-ambiente'],
    originTag: 'Eixo Atual · Clima',
    guidingNote: 'Evidencie como eventos extremos (enchentes, ondas de calor) atingem de forma desigual populações periféricas e vulneráveis.',
    motivatingTexts: [
      {
        label: 'Texto I',
        source: 'Painel Brasileiro de Mudanças Climáticas (síntese)',
        excerpt:
          'O aumento na frequência de chuvas extremas, secas prolongadas e ilhas de calor urbano expõe a fragilidade da infraestrutura de drenagem e habitação em metrópoles brasileiras.',
      },
      {
        label: 'Texto II',
        source: 'Conceito de Racismo e Injustiça Ambiental',
        excerpt:
          'Comunidades de baixa renda, frequentemente instaladas em encostas e várzeas sem saneamento básico, sofrem de modo desproporcional as perdas humanas e materiais provocadas por desastres climáticos.',
      },
      {
        label: 'Texto III',
        source: 'Adaptação Urbana Sustentável',
        excerpt:
          'Soluções baseadas na natureza, como parques alagáveis, arborização periférica e moradia segura, reduzem riscos e promovem equidade socioambiental.',
      },
    ],
  },
  {
    id: 'atual-evasao-escolar-ensino-medio',
    title: 'Caminhos para combater a evasão escolar e fortalecer a permanência no ensino público brasileiro',
    axis: 'educacao-cultura',
    axisLabel: ESSAY_AXIS_LABELS['educacao-cultura'],
    originTag: 'Eixo Atual · Educação',
    guidingNote: 'Analise tanto a vulnerabilidade socioeconômica (necessidade de trabalhar) quanto o distanciamento entre o currículo e o projeto de vida jovem.',
    motivatingTexts: [
      {
        label: 'Texto I',
        source: 'Censo Escolar e PNAD Educação (síntese)',
        excerpt:
          'A necessidade de contribuir com a renda familiar e a falta de interesse pelo formato das aulas aparecem entre os principais motivos relatados por jovens de 15 a 17 anos que abandonam o Ensino Médio.',
      },
      {
        label: 'Texto II',
        source: 'Impacto Socioeconômico da Evasão',
        excerpt:
          'Interromper a trajetória escolar na adolescência reduz drasticamente a renda média ao longo da vida adulta e perpetua ciclos intergeracionais de desigualdade social.',
      },
      {
        label: 'Texto III',
        source: 'Políticas de Permanência',
        excerpt:
          'Programas de transferência de renda condicionados à frequência, busca ativa escolar e melhoria da infraestrutura pedagógica têm demonstrado impacto direto na redução do abandono.',
      },
    ],
  },
  {
    id: 'atual-vicio-telas-infancia',
    title: 'Os impactos do uso excessivo de telas e redes sociais no desenvolvimento de crianças e adolescentes',
    axis: 'tecnologia-midia',
    axisLabel: ESSAY_AXIS_LABELS['tecnologia-midia'],
    originTag: 'Eixo Atual · Juventude',
    guidingNote: 'Explore o design viciante das plataformas digitais (economia da atenção) aliado à necessidade de mediação familiar e escolar.',
    motivatingTexts: [
      {
        label: 'Texto I',
        source: 'Sociedade Brasileira de Pediatria (síntese)',
        excerpt:
          'A exposição precoce e prolongada a telas está associada a prejuízos na qualidade do sono, queda na capacidade de concentração, sedentarismo e dificuldades de socialização presencial.',
      },
      {
        label: 'Texto II',
        source: 'Economia da Atenção',
        excerpt:
          'Algoritmos de recomendação e rolagem infinita são projetados para maximizar o tempo de permanência on-line, explorando a vulnerabilidade neurobiológica de cérebros ainda em formação.',
      },
      {
        label: 'Texto III',
        source: 'Corresponsabilidade Protetiva',
        excerpt:
          'O Estatuto da Criança e do Adolescente estabelece dever compartilhado entre família, sociedade e Estado para assegurar ambientes seguros — inclusive no espaço digital.',
      },
    ],
  },
  {
    id: 'atual-seguranca-alimentar-desperdicio',
    title: 'Insegurança alimentar e o paradoxo do desperdício de alimentos no Brasil contemporâneo',
    axis: 'cidadania-estado',
    axisLabel: ESSAY_AXIS_LABELS['cidadania-estado'],
    originTag: 'Eixo Atual · Cidadania',
    guidingNote: 'Contraste a potência agrícola brasileira com a concentração de renda, perdas logísticas e falta de políticas de redistribuição alimentar.',
    motivatingTexts: [
      {
        label: 'Texto I',
        source: 'FAO e Rede PENSSAN (síntese)',
        excerpt:
          'Enquanto milhões de domicílios brasileiros enfrentam algum grau de insegurança alimentar, toneladas de alimentos próprios para consumo são perdidas diariamente entre a colheita, o transporte, o varejo e o descarte doméstico.',
      },
      {
        label: 'Texto II',
        source: 'Constituição Federal — Art. 6º',
        excerpt:
          'A alimentação adequada é direito social constitucionalmente assegurado, indispensável para o desenvolvimento cognitivo infantil, a saúde coletiva e a dignidade da pessoa humana.',
      },
      {
        label: 'Texto III',
        source: 'Bancos de Alimentos e Agricultura Familiar',
        excerpt:
          'Redes de bancos de alimentos, restaurantes populares e compra pública da agricultura familiar conectam o combate ao desperdício ao fortalecimento da economia local.',
      },
    ],
  },
  {
    id: 'atual-analfabetismo-funcional-leitura',
    title: 'A persistência do analfabetismo funcional e os desafios para a formação de leitores críticos no Brasil',
    axis: 'educacao-cultura',
    axisLabel: ESSAY_AXIS_LABELS['educacao-cultura'],
    originTag: 'Eixo Atual · Letramento',
    guidingNote: 'Diferencie decodificar palavras de compreender textos complexos, ligando o tema à vulnerabilidade diante de fake news e exclusão profissional.',
    motivatingTexts: [
      {
        label: 'Texto I',
        source: 'Indicador de Alfabetismo Funcional — INAF (síntese)',
        excerpt:
          'Parcela expressiva da população jovem e adulta consegue ler frases curtas, mas enfrenta dificuldades para interpretar gráficos, inferir ironias ou comparar informações em textos mais longos.',
      },
      {
        label: 'Texto II',
        source: 'Retratos da Leitura no Brasil (síntese)',
        excerpt:
          'O preço elevado dos livros, a escassez de bibliotecas comunitárias equipadas e a rotina exaustiva de trabalho limitam o contato prazeroso com a leitura literária e informativa.',
      },
      {
        label: 'Texto III',
        source: 'Leitura e Cidadania Plena',
        excerpt:
          'A compreensão leitora profunda é condição para o exercício crítico do voto, a interpretação de direitos trabalhistas e a autonomia intelectual na era da informação.',
      },
    ],
  },
  {
    id: 'atual-mobilidade-urbana-direito-cidade',
    title: 'Desafios da mobilidade urbana sustentável e o direito à cidade no Brasil',
    axis: 'meio-ambiente',
    axisLabel: ESSAY_AXIS_LABELS['meio-ambiente'],
    originTag: 'Eixo Atual · Urbanismo',
    guidingNote: 'Relacione o modelo rodoviarista individual, o tempo perdido em deslocamentos periferia-centro e a poluição atmosférica.',
    motivatingTexts: [
      {
        label: 'Texto I',
        source: 'IPEA — Mobilidade nas Metrópoles (síntese)',
        excerpt:
          'Trabalhadores residentes em regiões periféricas gastam, em média, mais de duas horas diárias no transporte coletivo lotado, comprometendo o tempo dedicado ao descanso, ao estudo e ao convívio familiar.',
      },
      {
        label: 'Texto II',
        source: 'Emissões e Transporte Individual',
        excerpt:
          'O incentivo histórico ao automóvel particular intensifica congestionamentos, amplia as emissões de gases de efeito estufa e agrava doenças respiratórias nos grandes centros urbanos.',
      },
      {
        label: 'Texto III',
        source: 'Direito à Cidade',
        excerpt:
          'Investimentos em transporte público de massa integrado, corredores exclusivos, ciclovias seguras e calçadas acessíveis democratizam o acesso à cultura, à saúde e ao emprego.',
      },
    ],
  },
];

export const ESSAY_CONNECTORS: Record<EssayConnectorStage, EssayConnectorItem[]> = {
  introducao: [
    {
      text: 'Sob essa ótica, observa-se que',
      hint: 'Conecta o repertório inicial ao recorte do tema no Brasil.',
    },
    {
      text: 'No entanto, na realidade brasileira contemporânea,',
      hint: 'Contrasta um ideal (ex.: Constituição ou obra) com o problema atual.',
    },
    {
      text: 'Nesse contexto, torna-se evidente que',
      hint: 'Introduz a problematização que antecede a tese.',
    },
    {
      text: 'Diante desse cenário, urge analisar',
      hint: 'Anuncia os dois encaminhamentos (Problema 1 e Problema 2) da tese.',
    },
    {
      text: 'Embora a Constituição Federal assegure..., na prática,',
      hint: 'Estrutura clássica de contraste entre lei e realidade.',
    },
    {
      text: 'Tal entrave decorre, sobretudo, de dois fatores centrais:',
      hint: 'Deixa explícito o projeto de texto (C3) logo no final da introdução.',
    },
  ],
  desenvolvimento1: [
    {
      text: 'Em primeiro plano, é imperativo destacar que',
      hint: 'Excelente operador para iniciar o D1 com clareza estrutural.',
    },
    {
      text: 'Sob uma análise inicial, nota-se que',
      hint: 'Inicia a abordagem da primeira causa prevista na tese.',
    },
    {
      text: 'A esse respeito, o pensador...',
      hint: 'Introduz o repertório sociocultural legitimado no interior do parágrafo.',
    },
    {
      text: 'Consequentemente,',
      hint: 'Mostra relação direta de causa e efeito na argumentação.',
    },
    {
      text: 'Dessa maneira, perpetua-se um ciclo no qual',
      hint: 'Fecha o parágrafo retomando a tese (fechamento crítico).',
    },
    {
      text: 'Logo, enquanto persistir..., o problema tende a se agravar.',
      hint: 'Amarra o argumento ao tema sem repetir palavras.',
    },
  ],
  desenvolvimento2: [
    {
      text: 'Ademais, outro fator determinante reside em',
      hint: 'Operador interparágrafo clássico de soma (exigido na C4 nota 200).',
    },
    {
      text: 'Outrossim, não se pode negligenciar que',
      hint: 'Adiciona o segundo eixo argumentativo com registro formal elevado.',
    },
    {
      text: 'Paralelamente a isso, verifica-se que',
      hint: 'Mostra simultaneidade entre a segunda causa e a primeira.',
    },
    {
      text: 'Em consonância com essa perspectiva,',
      hint: 'Articula dados ou citações ao argumento central do D2.',
    },
    {
      text: 'Por conseguinte,',
      hint: 'Explicita o desdobramento social da segunda causa.',
    },
    {
      text: 'Desse modo, evidencia-se que a manutenção de...',
      hint: 'Conclui o D2 reforçando a necessidade da intervenção.',
    },
  ],
  conclusao: [
    {
      text: 'Portanto, medidas são necessárias para mitigar',
      hint: 'Operador conclusivo obrigatório abrindo o último parágrafo.',
    },
    {
      text: 'Logo, urge que o [Agente] promova',
      hint: 'Introduz diretamente o agente e a ação da Competência 5.',
    },
    {
      text: 'por intermédio de',
      hint: 'Introduz explicitamente o elemento MEIO/MODO na C5.',
    },
    {
      text: 'com o fito de',
      hint: 'Introduz formalmente o elemento EFEITO/FINALIDADE na C5.',
    },
    {
      text: '— iniciativa que pode incluir [detalhamento] —',
      hint: 'Marca o DETALHAMENTO (explicação, exemplo ou justificativa) de forma clara para o corretor.',
    },
    {
      text: 'Somente assim será possível consolidar na prática o que prevê...',
      hint: 'Retoma o repertório da introdução para um fechamento circular nota 1000.',
    },
  ],
};

export const ESSAY_REPERTOIRES: EssayRepertoireItem[] = [
  {
    id: 'cf-1988-art6',
    authorOrWork: 'Constituição Federal de 1988 (Art. 5º e Art. 6º)',
    category: 'Constituição',
    axis: 'cidadania-estado',
    summary:
      'Assegura a todos os cidadãos igualdade perante a lei e direitos sociais fundamentais como educação, saúde, alimentação, trabalho, moradia, transporte e segurança.',
    howToApply:
      'Use na introdução para contrastar a garantia legal com a lacuna vivida no cotidiano brasileiro.',
  },
  {
    id: 'gilberto-dimenstein',
    authorOrWork: 'Gilberto Dimenstein — "O Cidadão de Papel"',
    category: 'Sociologia',
    axis: 'cidadania-estado',
    summary:
      'O jornalista brasileiro argumenta que, embora o Brasil possua legislações avançadas, muitos direitos existem apenas no papel e não alcançam efetivamente os grupos vulneráveis.',
    howToApply:
      'Excelente para qualquer tema em que leis já existem, mas falham na execução estatal ou fiscalização.',
  },
  {
    id: 'zygmunt-bauman-modernidade',
    authorOrWork: 'Zygmunt Bauman — "Modernidade Líquida" e "Instituições Zumbis"',
    category: 'Sociologia',
    axis: 'sociedade-desigualdade',
    summary:
      'Descreve relações sociais frágeis, individualismo e instituições que mantêm a forma, mas deixam de cumprir plenamente sua função protetiva diante das mudanças contemporâneas.',
    howToApply:
      'Aplique ao discutir invisibilidade social, fragilidade de vínculos, redes sociais ou omissão institucional.',
  },
  {
    id: 'djamila-ribeiro',
    authorOrWork: 'Djamila Ribeiro — "Lugar de Fala"',
    category: 'Filosofia',
    axis: 'sociedade-desigualdade',
    summary:
      'A filósofa brasileira demonstra que o primeiro passo para enfrentar desigualdades históricas é romper o silenciamento e dar visibilidade às vivências de grupos marginalizados.',
    howToApply:
      'Ideal para temas ligados a gênero, raça, trabalho de cuidado, povos tradicionais e acesso a direitos.',
  },
  {
    id: 'byung-chul-han',
    authorOrWork: 'Byung-Chul Han — "Sociedade do Cansaço"',
    category: 'Filosofia',
    axis: 'saude-bem-estar',
    summary:
      'O filósofo sul-coreano analisa como a cobrança incessante por produtividade e hiperexposição digital gera autoexploração, esgotamento emocional, ansiedade e depressão.',
    howToApply:
      'Repertório preciso para saúde mental, uso excessivo de telas, mundo do trabalho e pressão escolar.',
  },
  {
    id: 'hannah-arendt',
    authorOrWork: 'Hannah Arendt — "Banalidade do Mal"',
    category: 'Filosofia',
    axis: 'tecnologia-midia',
    summary:
      'A pensadora mostra que a ausência de reflexão crítica faz indivíduos reproduzirem injustiças ou discursos nocivos de forma automática e naturalizada.',
    howToApply:
      'Conecte ao compartilhamento irrefletido de fake news, discursos de ódio on-line ou indiferença social.',
  },
  {
    id: 'pierre-bourdieu',
    authorOrWork: 'Pierre Bourdieu — "Capital Cultural e Reprodução"',
    category: 'Sociologia',
    axis: 'educacao-cultura',
    summary:
      'O sociólogo francês explica que a escola, quando não considera desigualdades prévias de acesso à cultura e infraestrutura, acaba reproduzindo privilégios em vez de reduzir disparidades.',
    howToApply:
      'Perfeito para evasão escolar, analfabetismo funcional, inclusão digital e democratização do acesso cultural.',
  },
  {
    id: 'paulo-freire',
    authorOrWork: 'Paulo Freire — "Pedagogia da Autonomia"',
    category: 'Filosofia',
    axis: 'educacao-cultura',
    summary:
      'O educador brasileiro defende que a educação verdadeira não é mero depósito de informações, mas prática libertadora capaz de formar sujeitos críticos e conscientes de seus direitos.',
    howToApply:
      'Use tanto no desenvolvimento quanto no fechamento de temas de educação, letramento e alfabetização midiática.',
  },
  {
    id: 'ailton-krenak',
    authorOrWork: 'Ailton Krenak — "Ideias para Adiar o Fim do Mundo"',
    category: 'Literatura',
    axis: 'meio-ambiente',
    summary:
      'O pensador e líder indígena critica a desconexão da sociedade moderna com a natureza, lembrando que a humanidade não está separada da Terra e precisa repensar o consumo predatório.',
    howToApply:
      'Altamente produtivo em emergência climática, justiça ambiental, povos tradicionais e urbanismo sustentável.',
  },
  {
    id: 'milton-santos',
    authorOrWork: 'Milton Santos — "Por uma Outra Globalização" e "Espaço do Cidadão"',
    category: 'Sociologia',
    axis: 'meio-ambiente',
    summary:
      'O geógrafo brasileiro aponta que o espaço urbano reflete desigualdades econômicas, criando "cidadãos incompletos" nas periferias onde faltam transporte, saneamento e equipamentos públicos.',
    howToApply:
      'Aplique diretamente em mobilidade urbana, direito à cidade, enchentes periféricas e segregação espacial.',
  },
  {
    id: 'carolina-maria-de-jesus',
    authorOrWork: 'Carolina Maria de Jesus — "Quarto de Despejo"',
    category: 'Literatura',
    axis: 'cidadania-estado',
    summary:
      'Em seu diário real de 1960, a escritora retrata a fome como o "amarelo" que domina a vida na favela, denunciando o abandono estatal das populações periféricas.',
    howToApply:
      'Repertório brasileiro marcante para insegurança alimentar, desigualdade urbana e dignidade humana.',
  },
  {
    id: 'shoshana-zuboff',
    authorOrWork: 'Shoshana Zuboff — "Capitalismo de Vigilância"',
    category: 'Sociologia',
    axis: 'tecnologia-midia',
    summary:
      'A pesquisadora demonstra que grandes plataformas digitais transformam dados comportamentais humanos em matéria-prima para prever e moldar hábitos de consumo e atenção.',
    howToApply:
      'Ideal para vício em telas, inteligência artificial, algoritmos, privacidade de dados e desinformação.',
  },
];

export const C5_INTERVENTION_CHECKLIST: C5ElementGuide[] = [
  {
    id: 'agente',
    label: 'Agente',
    question: 'Quem vai executar a ação? (Evite termos vagos como "a sociedade" sem especificar)',
    example: 'Ex.: Ministério da Educação, Ministério da Saúde, Poder Legislativo ou prefeituras.',
  },
  {
    id: 'acao',
    label: 'Ação',
    question: 'O que exatamente será feito para enfrentar o problema central?',
    example: 'Ex.: ampliar a rede de atendimento psicossocial escolar e capacitar docentes.',
  },
  {
    id: 'meio',
    label: 'Meio / Modo',
    question: 'Como ou por intermédio de quê essa ação será viabilizada?',
    example: 'Ex.: por meio de redirecionamento orçamentário e parcerias com universidades públicas.',
  },
  {
    id: 'efeito',
    label: 'Efeito / Finalidade',
    question: 'Para quê? Qual impacto concreto se espera alcançar?',
    example: 'Ex.: a fim de reduzir o adoecimento precoce e assegurar a permanência estudantil.',
  },
  {
    id: 'detalhamento',
    label: 'Detalhamento',
    question: 'Há uma explicação extra, exemplificação ou especificação de um dos 4 elementos?',
    example: 'Ex.: — pasta responsável pela política nacional de ensino — ou especificando oficinas semestrais.',
  },
];
