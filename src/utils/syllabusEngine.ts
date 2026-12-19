import type {
  ConcreteDiscipline,
  MasteredTopicEntry,
  SemanticIndexItem,
  SubDisciplineId,
  SyllabusTopic,
} from '../types/enem';
import { KNOWLEDGE_AREAS_ORDER, makeMasteryTopicKey } from './masteryEngine';
import { normalizeText } from './topicEngine';

interface RawSyllabusEntry {
  title: string;
  area: ConcreteDiscipline;
  subDiscipline: SubDisciplineId;
  subDisciplineLabel: string;
  highIncidence: boolean;
  incidenceWeight: number;
  indexAliases?: string[];
  searchQuery?: string;
}

const RAW_ENEM_SYLLABUS: RawSyllabusEntry[] = [
  // ======================== MATEMÁTICA ========================
  {
    title: 'Razão, Proporção e Regra de Três',
    area: 'matematica',
    subDiscipline: 'aritmetica-proporcao',
    subDisciplineLabel: 'Aritmética e Proporção',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['razao', 'proporcao', 'regra de tres', 'escalas', 'escala', 'grandezas proporcionais'],
    searchQuery: 'Razão e Proporção',
  },
  {
    title: 'Porcentagem e Matemática Financeira',
    area: 'matematica',
    subDiscipline: 'aritmetica-proporcao',
    subDisciplineLabel: 'Aritmética e Proporção',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['porcentagem', 'juros', 'matematica financeira', 'descontos', 'acrescimos', 'taxa'],
    searchQuery: 'Porcentagem e Razão',
  },
  {
    title: 'Aritmética, Frações e Sistemas de Medidas',
    area: 'matematica',
    subDiscipline: 'aritmetica-proporcao',
    subDisciplineLabel: 'Aritmética e Proporção',
    highIncidence: true,
    incidenceWeight: 8,
    indexAliases: ['aritmetica', 'fracoes', 'sistemas de medidas', 'unidades de medida', 'conversao', 'notacao cientifica', 'multiplos', 'divisores'],
    searchQuery: 'Aritmética e Unidades de Medida',
  },
  {
    title: 'Funções Afim, Quadrática e Análise de Gráficos',
    area: 'matematica',
    subDiscipline: 'algebra-funcoes',
    subDisciplineLabel: 'Álgebra e Funções',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['funcao', 'funcoes', 'funcao afim', 'funcao linear', 'funcao quadratica', 'parabola', 'analise de graficos', 'graficos'],
    searchQuery: 'Funções e Gráficos',
  },
  {
    title: 'Equações, Inequações e Sistemas Lineares',
    area: 'matematica',
    subDiscipline: 'algebra-funcoes',
    subDisciplineLabel: 'Álgebra e Funções',
    highIncidence: false,
    incidenceWeight: 7,
    indexAliases: ['equacoes', 'sistemas lineares', 'inequacoes', 'algebra', 'modelagem'],
    searchQuery: 'Equações e Sistemas Lineares',
  },
  {
    title: 'Função Exponencial e Logaritmos',
    area: 'matematica',
    subDiscipline: 'algebra-funcoes',
    subDisciplineLabel: 'Álgebra e Funções',
    highIncidence: true,
    incidenceWeight: 8,
    indexAliases: ['exponencial', 'logaritmo', 'logaritmos', 'funcao logaritmica', 'potenciacao'],
    searchQuery: 'Logaritmos e Função Exponencial',
  },
  {
    title: 'Progressão Aritmética e Geométrica (PA e PG)',
    area: 'matematica',
    subDiscipline: 'algebra-funcoes',
    subDisciplineLabel: 'Álgebra e Funções',
    highIncidence: false,
    incidenceWeight: 7,
    indexAliases: ['progressao aritmetica', 'progressao geometrica', 'sequencias', 'padroes numericos'],
    searchQuery: 'Progressão Aritmética',
  },
  {
    title: 'Geometria Plana: Áreas, Perímetros e Semelhança',
    area: 'matematica',
    subDiscipline: 'geometria',
    subDisciplineLabel: 'Geometria',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['geometria plana', 'areas', 'perimetro', 'triangulos', 'pitagoras', 'poligonos', 'circunferencia'],
    searchQuery: 'Geometria Plana',
  },
  {
    title: 'Geometria Espacial: Prismas, Cilindros, Cones e Esferas',
    area: 'matematica',
    subDiscipline: 'geometria',
    subDisciplineLabel: 'Geometria',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['geometria espacial', 'volume', 'cilindro', 'prisma', 'cone', 'esfera', 'piramide', 'planificacao', 'projecoes ortogonais'],
    searchQuery: 'Geometria Espacial',
  },
  {
    title: 'Trigonometria no Triângulo e Funções Trigonométricas',
    area: 'matematica',
    subDiscipline: 'geometria',
    subDisciplineLabel: 'Geometria',
    highIncidence: false,
    incidenceWeight: 6,
    indexAliases: ['trigonometria', 'seno', 'cosseno', 'tangente', 'funcao trigonometrica', 'ciclo trigonometrico'],
    searchQuery: 'Trigonometria',
  },
  {
    title: 'Geometria Analítica: Plano Cartesiano, Retas e Circunferência',
    area: 'matematica',
    subDiscipline: 'geometria',
    subDisciplineLabel: 'Geometria',
    highIncidence: false,
    incidenceWeight: 5,
    indexAliases: ['geometria analitica', 'plano cartesiano', 'distancia entre pontos', 'equacao da reta'],
    searchQuery: 'Geometria Analítica',
  },
  {
    title: 'Estatística: Média, Mediana, Moda e Desvio',
    area: 'matematica',
    subDiscipline: 'estatistica-probabilidade',
    subDisciplineLabel: 'Estatística e Probabilidade',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['estatistica', 'media aritmetica', 'mediana', 'moda', 'desvio padrao', 'tabela de frequencias', 'analise de dados'],
    searchQuery: 'Probabilidade e Estatística',
  },
  {
    title: 'Probabilidade e Eventos Independentes',
    area: 'matematica',
    subDiscipline: 'estatistica-probabilidade',
    subDisciplineLabel: 'Estatística e Probabilidade',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['probabilidade', 'eventos independentes', 'probabilidade condicional'],
    searchQuery: 'Probabilidade',
  },
  {
    title: 'Análise Combinatória e Princípio da Contagem',
    area: 'matematica',
    subDiscipline: 'estatistica-probabilidade',
    subDisciplineLabel: 'Estatística e Probabilidade',
    highIncidence: true,
    incidenceWeight: 8,
    indexAliases: ['analise combinatoria', 'contagem', 'principio multiplicativo', 'permutacao', 'combinacao', 'arranjo'],
    searchQuery: 'Análise Combinatória',
  },

  // ======================== CIÊNCIAS DA NATUREZA ========================
  // Física
  {
    title: 'Eletrodinâmica: Circuitos, Potência e Lei de Ohm',
    area: 'ciencias-natureza',
    subDiscipline: 'fisica',
    subDisciplineLabel: 'Física',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['eletrodinamica', 'circuitos', 'potencia eletrica', 'lei de ohm', 'eletricidade', 'resistores', 'corrente eletrica'],
    searchQuery: 'Eletrodinâmica',
  },
  {
    title: 'Cinemática e Dinâmica: Leis de Newton e Energia Mecânica',
    area: 'ciencias-natureza',
    subDiscipline: 'fisica',
    subDisciplineLabel: 'Física',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['cinematica', 'dinamica', 'leis de newton', 'energia mecanica', 'impulso', 'trabalho', 'mecanica', 'movimento'],
    searchQuery: 'Cinemática e Dinâmica',
  },
  {
    title: 'Ondulatória, Acústica e Fenômenos Ondulatórios',
    area: 'ciencias-natureza',
    subDiscipline: 'fisica',
    subDisciplineLabel: 'Física',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['ondulatoria', 'acustica', 'ondas', 'som', 'efeito doppler', 'ressonancia', 'frequencia'],
    searchQuery: 'Ondulatória',
  },
  {
    title: 'Termodinâmica, Calorimetria e Trocas de Calor',
    area: 'ciencias-natureza',
    subDiscipline: 'fisica',
    subDisciplineLabel: 'Física',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['termodinamica', 'calorimetria', 'calor especifico', 'termologia', 'dilatacao', 'gases'],
    searchQuery: 'Termodinâmica',
  },
  {
    title: 'Óptica Geométrica: Espelhos, Lentes e Refração',
    area: 'ciencias-natureza',
    subDiscipline: 'fisica',
    subDisciplineLabel: 'Física',
    highIncidence: false,
    incidenceWeight: 7,
    indexAliases: ['optica', 'refracao', 'reflexao', 'lentes', 'espelhos', 'olho humano'],
    searchQuery: 'Óptica Geométrica',
  },
  {
    title: 'Eletromagnetismo, Indução e Transformação de Energia',
    area: 'ciencias-natureza',
    subDiscipline: 'fisica',
    subDisciplineLabel: 'Física',
    highIncidence: false,
    incidenceWeight: 6,
    indexAliases: ['eletromagnetismo', 'campo magnetico', 'inducao', 'transformacao de energia', 'energia solar', 'hidrostatica', 'estatica'],
    searchQuery: 'Eletromagnetismo',
  },

  // Química
  {
    title: 'Estequiometria e Cálculos Químicos',
    area: 'ciencias-natureza',
    subDiscipline: 'quimica',
    subDisciplineLabel: 'Química',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['estequiometria', 'mol', 'massa molar', 'rendimento', 'pureza', 'titulacao'],
    searchQuery: 'Estequiometria',
  },
  {
    title: 'Química Orgânica: Funções, Isomeria e Reações',
    area: 'ciencias-natureza',
    subDiscipline: 'quimica',
    subDisciplineLabel: 'Química',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['quimica organica', 'funcoes organicas', 'isomeria', 'polimeros', 'hidrocarbonetos', 'compostos aromaticos', 'reacoes organicas'],
    searchQuery: 'Química Orgânica',
  },
  {
    title: 'Eletroquímica: Pilhas, Eletrólise e Oxirredução',
    area: 'ciencias-natureza',
    subDiscipline: 'quimica',
    subDisciplineLabel: 'Química',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['eletroquimica', 'oxirreducao', 'oxidacao', 'pilhas', 'eletrolise', 'corrosao'],
    searchQuery: 'Eletroquímica',
  },
  {
    title: 'Equilíbrio Químico, pH e Reações Ácido-Base',
    area: 'ciencias-natureza',
    subDiscipline: 'quimica',
    subDisciplineLabel: 'Química',
    highIncidence: true,
    incidenceWeight: 8,
    indexAliases: ['equilibrio quimico', 'acido-base', 'ph', 'hidrolise', 'quimica inorganica', 'solucoes', 'concentracao'],
    searchQuery: 'Equilíbrio Químico e pH',
  },
  {
    title: 'Química Ambiental, Separação de Misturas e Tratamento de Água',
    area: 'ciencias-natureza',
    subDiscipline: 'quimica',
    subDisciplineLabel: 'Química',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['quimica ambiental', 'separacao de misturas', 'tratamento de agua', 'chuva acida', 'poluicao', 'combustiveis'],
    searchQuery: 'Química Ambiental',
  },
  {
    title: 'Ligações Químicas, Polaridade e Forças Intermoleculares',
    area: 'ciencias-natureza',
    subDiscipline: 'quimica',
    subDisciplineLabel: 'Química',
    highIncidence: false,
    incidenceWeight: 7,
    indexAliases: ['ligacoes quimicas', 'interacoes intermoleculares', 'polaridade', 'solubilidade', 'estrutura molecular'],
    searchQuery: 'Ligações Químicas e Interações Intermoleculares',
  },
  {
    title: 'Termoquímica, Cinética Química e Radioatividade',
    area: 'ciencias-natureza',
    subDiscipline: 'quimica',
    subDisciplineLabel: 'Química',
    highIncidence: false,
    incidenceWeight: 7,
    indexAliases: ['termoquimica', 'entalpia', 'cinetica quimica', 'catalise', 'radioatividade', 'meia-vida'],
    searchQuery: 'Termoquímica e Cinética Química',
  },

  // Biologia
  {
    title: 'Ecologia, Ciclos Biogeoquímicos e Impactos Ambientais',
    area: 'ciencias-natureza',
    subDiscipline: 'biologia',
    subDisciplineLabel: 'Biologia',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['ecologia', 'impacto ambiental', 'biodiversidade', 'ciclo do nitrogenio', 'ciclo do carbono', 'cadeia alimentar', 'biomas', 'eutrofizacao'],
    searchQuery: 'Ecologia',
  },
  {
    title: 'Genética, Biologia Molecular e Biotecnologia',
    area: 'ciencias-natureza',
    subDiscipline: 'biologia',
    subDisciplineLabel: 'Biologia',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['genetica', 'biotecnologia', 'engenharia genetica', 'biologia molecular', 'dna', 'rna', 'cromossomos', 'heranca'],
    searchQuery: 'Genética',
  },
  {
    title: 'Citologia, Membrana Plasmática e Bioenergética',
    area: 'ciencias-natureza',
    subDiscipline: 'biologia',
    subDisciplineLabel: 'Biologia',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['citologia', 'osmose', 'membrana plasmatica', 'respiracao celular', 'fotossintese', 'fermentacao', 'mitocondrias', 'metabolismo', 'bioquimica', 'enzimas'],
    searchQuery: 'Citologia e Bioenergética',
  },
  {
    title: 'Fisiologia Humana e Imunologia (Vacinas e Saúde)',
    area: 'ciencias-natureza',
    subDiscipline: 'biologia',
    subDisciplineLabel: 'Biologia',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['fisiologia humana', 'hormonios', 'sistema endocrino', 'imunologia', 'vacinas', 'sistema nervoso', 'epidemiologia', 'doencas'],
    searchQuery: 'Fisiologia Humana e Imunologia',
  },
  {
    title: 'Evolução Biológica e Seleção Natural',
    area: 'ciencias-natureza',
    subDiscipline: 'biologia',
    subDisciplineLabel: 'Biologia',
    highIncidence: false,
    incidenceWeight: 7,
    indexAliases: ['evolucao', 'selecao natural', 'darwin', 'especiacao', 'adaptacao'],
    searchQuery: 'Evolução e Seleção Natural',
  },
  {
    title: 'Botânica, Zoologia e Microbiologia',
    area: 'ciencias-natureza',
    subDiscipline: 'biologia',
    subDisciplineLabel: 'Biologia',
    highIncidence: false,
    incidenceWeight: 6,
    indexAliases: ['botanica', 'zoologia', 'microbiologia', 'bacterias', 'virus', 'fungos', 'parasitologia'],
    searchQuery: 'Botânica e Microbiologia',
  },

  // ======================== CIÊNCIAS HUMANAS ========================
  // História
  {
    title: 'Brasil Colônia: Economia Açucareira, Escravidão e Mineração',
    area: 'ciencias-humanas',
    subDiscipline: 'historia',
    subDisciplineLabel: 'História',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['brasil colonia', 'historia colonial', 'escravidao', 'colonizacao', 'engenhos', 'mineracao', 'indigenas'],
    searchQuery: 'Brasil Colônia',
  },
  {
    title: 'Brasil Império e República Velha (Primeira República)',
    area: 'ciencias-humanas',
    subDiscipline: 'historia',
    subDisciplineLabel: 'História',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['brasil imperio', 'segundo reinado', 'abolicao', 'republica velha', 'primeira republica', 'coronelismo'],
    searchQuery: 'Brasil Império e Primeira República',
  },
  {
    title: 'Era Vargas e Trabalhismo no Brasil',
    area: 'ciencias-humanas',
    subDiscipline: 'historia',
    subDisciplineLabel: 'História',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['era vargas', 'estado novo', 'vargas', 'clt', 'trabalhismo', 'dip'],
    searchQuery: 'Era Vargas',
  },
  {
    title: 'Ditadura Militar e Redemocratização Brasileira',
    area: 'ciencias-humanas',
    subDiscipline: 'historia',
    subDisciplineLabel: 'História',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['ditadura militar', 'regime militar', 'redemocratizacao', 'censura', 'constituicao de 1988'],
    searchQuery: 'Ditadura Militar',
  },
  {
    title: 'Antiguidade Clássica, Idade Média e Idade Moderna',
    area: 'ciencias-humanas',
    subDiscipline: 'historia',
    subDisciplineLabel: 'História',
    highIncidence: false,
    incidenceWeight: 7,
    indexAliases: ['antiguidade', 'grecia', 'roma', 'idade media', 'feudalismo', 'renascimento', 'iluminismo', 'revolucao francesa', 'revolucao industrial'],
    searchQuery: 'Idade Moderna e Revolução Industrial',
  },
  {
    title: 'História Contemporânea: Guerras Mundiais e Guerra Fria',
    area: 'ciencias-humanas',
    subDiscipline: 'historia',
    subDisciplineLabel: 'História',
    highIncidence: false,
    incidenceWeight: 7,
    indexAliases: ['guerra fria', 'segunda guerra', 'primeira guerra', 'historia contemporanea', 'imperialismo', 'descolonizacao', 'america latina'],
    searchQuery: 'Guerra Fria e História Contemporânea',
  },

  // Geografia
  {
    title: 'Globalização, Geopolítica e Blocos Econômicos',
    area: 'ciencias-humanas',
    subDiscipline: 'geografia',
    subDisciplineLabel: 'Geografia',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['globalizacao', 'geopolitica', 'blocos economicos', 'conflitos', 'economia', 'capitalismo', 'industrializacao'],
    searchQuery: 'Globalização e Geopolítica',
  },
  {
    title: 'Urbanização, Mobilidade e Espaço Urbano',
    area: 'ciencias-humanas',
    subDiscipline: 'geografia',
    subDisciplineLabel: 'Geografia',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['urbanizacao', 'espaco urbano', 'geografia urbana', 'mobilidade urbana', 'segregacao', 'gentrificacao', 'metropole'],
    searchQuery: 'Urbanização e Espaço Urbano',
  },
  {
    title: 'Geografia Agrária, Agronegócio e Agricultura Familiar',
    area: 'ciencias-humanas',
    subDiscipline: 'geografia',
    subDisciplineLabel: 'Geografia',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['geografia agraria', 'agronegocio', 'agricultura familiar', 'reforma agraria', 'campo', 'conflitos no campo'],
    searchQuery: 'Geografia Agrária',
  },
  {
    title: 'Geografia Física: Clima, Relevo, Solos, Biomas e Hidrografia',
    area: 'ciencias-humanas',
    subDiscipline: 'geografia',
    subDisciplineLabel: 'Geografia',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['climatologia', 'geomorfologia', 'geologia', 'relevo', 'solos', 'hidrografia', 'bioma', 'amazonia', 'cerrado', 'meio ambiente', 'impactos ambientais'],
    searchQuery: 'Geografia Física e Meio Ambiente',
  },
  {
    title: 'Demografia, Migrações e Cartografia',
    area: 'ciencias-humanas',
    subDiscipline: 'geografia',
    subDisciplineLabel: 'Geografia',
    highIncidence: false,
    incidenceWeight: 7,
    indexAliases: ['demografia', 'migracao', 'migracoes', 'populacao', 'cartografia', 'escala cartografica', 'regionalizacao'],
    searchQuery: 'Demografia e Cartografia',
  },

  // Filosofia
  {
    title: 'Filosofia Antiga: Sócrates, Platão, Aristóteles e Helenismo',
    area: 'ciencias-humanas',
    subDiscipline: 'filosofia',
    subDisciplineLabel: 'Filosofia',
    highIncidence: true,
    incidenceWeight: 8,
    indexAliases: ['filosofia grega', 'filosofia antiga', 'aristoteles', 'platao', 'socrates', 'estoicismo', 'pre-socraticos', 'etica'],
    searchQuery: 'Filosofia Antiga',
  },
  {
    title: 'Filosofia Moderna: Contratualismo, Racionalismo e Iluminismo',
    area: 'ciencias-humanas',
    subDiscipline: 'filosofia',
    subDisciplineLabel: 'Filosofia',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['contratualismo', 'hobbes', 'locke', 'rousseau', 'maquiavel', 'kant', 'descartes', 'iluminismo', 'filosofia moderna', 'epistemologia'],
    searchQuery: 'Filosofia Política',
  },
  {
    title: 'Filosofia Contemporânea: Política, Poder e Existencialismo',
    area: 'ciencias-humanas',
    subDiscipline: 'filosofia',
    subDisciplineLabel: 'Filosofia',
    highIncidence: false,
    incidenceWeight: 7,
    indexAliases: ['filosofia politica', 'hannah arendt', 'foucault', 'habermas', 'escola de frankfurt', 'nietzsche', 'fenomenologia', 'biopolitica'],
    searchQuery: 'Filosofia Contemporânea',
  },

  // Sociologia
  {
    title: 'Cidadania, Direitos Humanos e Movimentos Sociais',
    area: 'ciencias-humanas',
    subDiscipline: 'sociologia',
    subDisciplineLabel: 'Sociologia',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['cidadania', 'direitos humanos', 'movimentos sociais', 'democracia', 'constituicao', 'estado de direito', 'desigualdade social', 'racismo', 'genero'],
    searchQuery: 'Cidadania e Movimentos Sociais',
  },
  {
    title: 'Cultura, Patrimônio, Identidade e Indústria Cultural',
    area: 'ciencias-humanas',
    subDiscipline: 'sociologia',
    subDisciplineLabel: 'Sociologia',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['patrimonio cultural', 'cultura', 'identidade', 'industria cultural', 'memoria', 'cultura afro-brasileira', 'povos indigenas', 'sociologia'],
    searchQuery: 'Cultura e Patrimônio',
  },
  {
    title: 'Mundo do Trabalho, Tecnologia e Desigualdade Social',
    area: 'ciencias-humanas',
    subDiscipline: 'sociologia',
    subDisciplineLabel: 'Sociologia',
    highIncidence: false,
    incidenceWeight: 8,
    indexAliases: ['mundo do trabalho', 'relacoes de trabalho', 'trabalho', 'tecnologia', 'weber', 'durkheim', 'marx', 'taylorismo', 'fordismo'],
    searchQuery: 'Mundo do Trabalho e Sociologia',
  },

  // ======================== LINGUAGENS ========================
  // Gramática e Interpretação
  {
    title: 'Interpretação de Texto, Argumentação e Inferência',
    area: 'linguagens',
    subDiscipline: 'gramatica-interpretacao',
    subDisciplineLabel: 'Gramática e Interpretação',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['interpretacao de texto', 'argumentacao', 'semantica', 'critica social', 'ironia', 'intertextualidade'],
    searchQuery: 'Interpretação de Texto',
  },
  {
    title: 'Gêneros Textuais, Tipologias e Função Social do Texto',
    area: 'linguagens',
    subDiscipline: 'gramatica-interpretacao',
    subDisciplineLabel: 'Gramática e Interpretação',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['generos textuais', 'genero jornalistico', 'publicidade', 'charge', 'tirinha', 'cronica', 'infografico', 'texto publicitario', 'artigo de opiniao'],
    searchQuery: 'Gêneros Textuais',
  },
  {
    title: 'Variação Linguística e Preconceito Linguístico',
    area: 'linguagens',
    subDiscipline: 'gramatica-interpretacao',
    subDisciplineLabel: 'Gramática e Interpretação',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['variacao linguistica', 'preconceito linguistico', 'norma culta', 'sociolinguistica', 'diversidade linguistica', 'libras'],
    searchQuery: 'Variação Linguística',
  },
  {
    title: 'Funções da Linguagem e Coesão/Coerência Textual',
    area: 'linguagens',
    subDiscipline: 'gramatica-interpretacao',
    subDisciplineLabel: 'Gramática e Interpretação',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['funcoes da linguagem', 'metalinguagem', 'coesao', 'coerencia', 'classes de palavras', 'pronominal', 'sintaxe'],
    searchQuery: 'Funções da Linguagem',
  },
  {
    title: 'Figuras de Linguagem e Recursos Expressivos',
    area: 'linguagens',
    subDiscipline: 'gramatica-interpretacao',
    subDisciplineLabel: 'Gramática e Interpretação',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['figuras de linguagem', 'metafora', 'ironia', 'linguagem figurada', 'recursos expressivos'],
    searchQuery: 'Figuras de Linguagem',
  },

  // Literatura
  {
    title: 'Modernismo Brasileiro e Vanguardas Europeias',
    area: 'linguagens',
    subDiscipline: 'literatura',
    subDisciplineLabel: 'Literatura',
    highIncidence: true,
    incidenceWeight: 10,
    indexAliases: ['modernismo', 'semana de 22', 'vanguardas', 'drummond', 'clarice', 'graciliano', 'pre-modernismo'],
    searchQuery: 'Modernismo no Brasil',
  },
  {
    title: 'Literatura Contemporânea, Poesia e Crítica Social',
    area: 'linguagens',
    subDiscipline: 'literatura',
    subDisciplineLabel: 'Literatura',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['literatura contemporanea', 'poesia contemporanea', 'literatura marginal', 'literatura afro-brasileira', 'narrativa contemporanea', 'poesia'],
    searchQuery: 'Literatura Contemporânea',
  },
  {
    title: 'Romantismo, Realismo e Regionalismo na Literatura Brasileira',
    area: 'linguagens',
    subDiscipline: 'literatura',
    subDisciplineLabel: 'Literatura',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['literatura brasileira', 'romantismo', 'realismo', 'machado de assis', 'regionalismo', 'naturalismo', 'barroco', 'arcadismo', 'simbolismo'],
    searchQuery: 'Realismo e Romantismo na Literatura Brasileira',
  },

  // Artes, Cultura e Mídias
  {
    title: 'Tecnologias da Informação, Cultura Digital e Redes Sociais',
    area: 'linguagens',
    subDiscipline: 'artes-cultura',
    subDisciplineLabel: 'Artes, Cultura e Mídias',
    highIncidence: true,
    incidenceWeight: 9,
    indexAliases: ['cultura digital', 'tecnologias', 'redes sociais', 'letramento digital', 'generos digitais', 'comunicacao'],
    searchQuery: 'Cultura Digital e Tecnologias da Informação',
  },
  {
    title: 'Artes Visuais, Arte Contemporânea, Música e Patrimônio',
    area: 'linguagens',
    subDiscipline: 'artes-cultura',
    subDisciplineLabel: 'Artes, Cultura e Mídias',
    highIncidence: false,
    incidenceWeight: 8,
    indexAliases: ['artes visuais', 'arte contemporanea', 'historia da arte', 'musica', 'danca', 'patrimonio cultural', 'expressionismo'],
    searchQuery: 'Artes Visuais e Arte Contemporânea',
  },
  {
    title: 'Esporte, Práticas Corporais e Saúde na Sociedade',
    area: 'linguagens',
    subDiscipline: 'artes-cultura',
    subDisciplineLabel: 'Artes, Cultura e Mídias',
    highIncidence: false,
    incidenceWeight: 7,
    indexAliases: ['esporte', 'praticas corporais', 'educacao fisica', 'saude', 'sedentarismo', 'corpo'],
    searchQuery: 'Esporte e Práticas Corporais',
  },
  {
    title: 'Língua Estrangeira (Inglês / Espanhol) — Leitura Contextual',
    area: 'linguagens',
    subDiscipline: 'artes-cultura',
    subDisciplineLabel: 'Artes, Cultura e Mídias',
    highIncidence: false,
    incidenceWeight: 7,
    indexAliases: ['lingua inglesa', 'lingua espanhola', 'ingles', 'espanhol'],
    searchQuery: 'Língua Inglesa',
  },
];

export const ENEM_SYLLABUS: readonly SyllabusTopic[] = RAW_ENEM_SYLLABUS.map((item) => ({
  id: makeMasteryTopicKey(item.title),
  title: item.title,
  area: item.area,
  subDiscipline: item.subDiscipline,
  subDisciplineLabel: item.subDisciplineLabel,
  highIncidence: item.highIncidence,
  incidenceWeight: item.incidenceWeight,
  indexAliases: item.indexAliases ?? [],
  searchQuery: item.searchQuery ?? item.title,
}));

export const SUB_DISCIPLINE_ORDER_BY_AREA: Record<ConcreteDiscipline, SubDisciplineId[]> = {
  matematica: [
    'aritmetica-proporcao',
    'algebra-funcoes',
    'geometria',
    'estatistica-probabilidade',
  ],
  'ciencias-natureza': ['fisica', 'quimica', 'biologia'],
  'ciencias-humanas': ['historia', 'geografia', 'filosofia', 'sociologia'],
  linguagens: ['gramatica-interpretacao', 'literatura', 'artes-cultura'],
};

/**
 * Conta exatamente quantas questões oficiais de `enem-index.json` correspondem a cada tópico
 * do Edital usando correspondência determinística por área + aliases normalizados.
 */
export function countSyllabusTopicsInIndex(
  items: readonly SemanticIndexItem[],
  syllabus: readonly SyllabusTopic[] = ENEM_SYLLABUS
): Record<string, number> {
  const counts: Record<string, number> = {};
  const setsById = new Map<string, Set<string>>();

  const preparedTopics = syllabus.map((topic) => {
    const terms = Array.from(
      new Set(
        [topic.title, topic.searchQuery, ...topic.indexAliases]
          .map((t) => normalizeText(t))
          .filter((t) => t.length >= 3)
      )
    );
    setsById.set(topic.id, new Set<string>());
    return { topic, terms };
  });

  for (const item of items) {
    const questionKey = `${item.year}-${item.index}`;
    const normalizedAssuntos = item.assuntos.map((a) => normalizeText(a)).filter(Boolean);
    if (normalizedAssuntos.length === 0) continue;

    for (const { topic, terms } of preparedTopics) {
      if (topic.area !== item.area) continue;
      let matched = false;
      for (const assunto of normalizedAssuntos) {
        for (const term of terms) {
          if (assunto === term || assunto.includes(term) || (term.length >= 6 && term.includes(assunto) && assunto.length >= 5)) {
            matched = true;
            break;
          }
        }
        if (matched) break;
      }
      if (matched) {
        setsById.get(topic.id)?.add(questionKey);
      }
    }
  }

  for (const topic of syllabus) {
    counts[topic.id] = setsById.get(topic.id)?.size ?? 0;
  }

  return counts;
}

/**
 * Tenta vincular o nome de um tema concluído nas Trilhas de Domínio a um ou mais IDs do Edital.
 */
export function findMatchingSyllabusTopicIds(
  rawTopic: string,
  syllabus: readonly SyllabusTopic[] = ENEM_SYLLABUS
): string[] {
  const norm = normalizeText(rawTopic);
  if (!norm) return [];
  const topicSlug = makeMasteryTopicKey(rawTopic);

  const matchedIds = new Set<string>();
  for (const entry of syllabus) {
    if (entry.id === topicSlug) {
      matchedIds.add(entry.id);
      continue;
    }
    const candidates = [entry.title, entry.searchQuery, ...entry.indexAliases].map((t) =>
      normalizeText(t)
    );
    if (
      candidates.some(
        (c) =>
          c === norm ||
          (norm.length >= 5 && c.includes(norm)) ||
          (c.length >= 5 && norm.includes(c))
      )
    ) {
      matchedIds.add(entry.id);
    }
  }

  return Array.from(matchedIds);
}

/**
 * Combina os tópicos marcados manualmente no Edital com os temas já dominados nas Trilhas de Domínio,
 * respeitando eventuais desmarcações explícitas feitas pelo estudante.
 */
export function resolveCompletedSyllabusIds(
  manualCheckedIds: readonly string[],
  masteredTopics: readonly MasteredTopicEntry[],
  dismissedMasteredIds: readonly string[] = [],
  syllabus: readonly SyllabusTopic[] = ENEM_SYLLABUS
): Set<string> {
  const validIds = new Set(syllabus.map((t) => t.id));
  const dismissed = new Set(dismissedMasteredIds);
  const completed = new Set<string>();

  for (const id of manualCheckedIds) {
    if (validIds.has(id)) {
      completed.add(id);
    }
  }

  for (const mastered of masteredTopics) {
    const matches = findMatchingSyllabusTopicIds(mastered.topic, syllabus);
    for (const id of matches) {
      if (!dismissed.has(id)) {
        completed.add(id);
      }
    }
  }

  return completed;
}

export interface ProgressStats {
  completed: number;
  total: number;
  percent: number;
}

export interface SyllabusProgressSummary {
  overall: ProgressStats;
  highIncidence: ProgressStats;
  byArea: Record<ConcreteDiscipline, ProgressStats>;
  bySubDiscipline: Record<string, ProgressStats>;
}

function toProgressStats(completed: number, total: number): ProgressStats {
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { completed, total, percent };
}

/**
 * Calcula estatísticas determinísticas de cobertura do Edital (Geral, Alta Incidência 80/20,
 * por Área do Conhecimento e por Sub-disciplina).
 */
export function calculateSyllabusProgress(
  completedIds: ReadonlySet<string>,
  syllabus: readonly SyllabusTopic[] = ENEM_SYLLABUS
): SyllabusProgressSummary {
  let overallDone = 0;
  let highDone = 0;
  let highTotal = 0;

  const areaCounts: Record<ConcreteDiscipline, { done: number; total: number }> = {
    matematica: { done: 0, total: 0 },
    'ciencias-natureza': { done: 0, total: 0 },
    'ciencias-humanas': { done: 0, total: 0 },
    linguagens: { done: 0, total: 0 },
  };
  const subCounts: Record<string, { done: number; total: number }> = {};

  for (const topic of syllabus) {
    const isDone = completedIds.has(topic.id);
    if (isDone) overallDone += 1;

    if (topic.highIncidence) {
      highTotal += 1;
      if (isDone) highDone += 1;
    }

    areaCounts[topic.area].total += 1;
    if (isDone) areaCounts[topic.area].done += 1;

    if (!subCounts[topic.subDiscipline]) {
      subCounts[topic.subDiscipline] = { done: 0, total: 0 };
    }
    subCounts[topic.subDiscipline].total += 1;
    if (isDone) subCounts[topic.subDiscipline].done += 1;
  }

  const byArea = {} as Record<ConcreteDiscipline, ProgressStats>;
  for (const area of KNOWLEDGE_AREAS_ORDER) {
    byArea[area] = toProgressStats(areaCounts[area].done, areaCounts[area].total);
  }

  const bySubDiscipline: Record<string, ProgressStats> = {};
  for (const [subId, stats] of Object.entries(subCounts)) {
    bySubDiscipline[subId] = toProgressStats(stats.done, stats.total);
  }

  return {
    overall: toProgressStats(overallDone, syllabus.length),
    highIncidence: toProgressStats(highDone, highTotal),
    byArea,
    bySubDiscipline,
  };
}
