import { DOG_BREEDS } from './breeds'

// Schema do Questionário DPX (Discinesia Paroxística Canina).
//
// Estrutura oficial definida pelo professor, em 4 seções:
// - Seção 1: Dados (identificação do tutor/paciente)
// - Seção 2: Dados sobre DPX
// - Seção 3: Tratamento
// - Seção 4: Comentários e anexos
//
// Cada campo tem um "id" curto em snake_case (chave do objeto de respostas),
// um "label" (texto exibido) e um "type":
//   text        -> texto livre curto
//   textarea    -> texto livre longo (multilinha)
//   email       -> texto livre com validação de formato de e-mail
//   number      -> numérico, aceita só dígitos e vírgula/ponto decimal
//   date        -> data (input nativo type="date", valor ISO AAAA-MM-DD)
//   radio       -> escolha única, poucas opções, exibidas como botões
//   multiselect -> escolha única, várias opções, exibida como chips clicáveis
//                  (apesar do nome, só permite selecionar 1 alternativa por vez)
//   checklist   -> escolha MÚLTIPLA: o enunciado pede todas as alternativas
//                  aplicáveis. O valor é uma lista; na planilha as marcadas
//                  saem separadas por ponto e vírgula. Aceita
//                  "exclusiveOptions": alternativas que anulam as demais
//                  (ex.: "Nenhuma alteração observada", "Não sabe informar")
//   file        -> upload de arquivo(s), enviados ao Google Drive via Apps
//                  Script (sem exigir login); usa "driveFolder" ('exames' ou
//                  'videos') para escolher em qual pasta do Drive salvar
//   country     -> select de país (base de dados da lib country-state-city)
//   state       -> select de estado, filtrado pelo país escolhido em "dependsOn";
//                  quando o país é o Brasil, a lista vem da API do IBGE
//   city        -> select de cidade, filtrado pelo estado escolhido em "dependsOn";
//                  quando o país é o Brasil, a lista vem da API do IBGE
//   select      -> select simples com lista de opções fixa (ex.: raça do animal)
//   age         -> seletor de rolagem (wheel picker) de Anos + Meses; valor
//                  guardado como { anos, meses }
//   count       -> seletor de rolagem (wheel picker) de uma quantidade
//                  inteira; tem "max" (limite do seletor)
//   duration    -> seletor de rolagem (wheel picker) de Dias + Horas +
//                  Minutos; valor guardado como { dias, horas, minutos }
//
// Um campo pode ter "condition": { field, equals } ou { field, in: [...] }
// indicando que só deve aparecer (e ser exigido) quando outro campo já
// respondido tiver aquele valor. Quando a condição deixa de ser satisfeita,
// o valor do campo é limpo automaticamente para evitar dado órfão.
//
// Um campo pode ter "dependsOn": "outro_campo_id" indicando que suas opções
// dependem do valor de outro campo (ex.: estado depende do país escolhido).
// Quando o campo do qual se depende muda, o valor é limpo em cadeia.
//
// Um campo "number" pode ter "unit" (texto exibido ao lado do input, ex.:
// "anos"), "min"/"max" (limites fixos) e "minField"/"maxField" (limites
// dinâmicos, comparando com o valor de outro campo — ex.: a idade no primeiro
// episódio não pode ser maior que a idade atual do paciente).
//
// Um campo "age" tem "maxYears" (limite do seletor, em anos) e pode ter
// "maxField" (mesma ideia do "number", mas a comparação é feita em meses
// totais: anos*12 + meses).
//
// Um campo pode ter "dynamicLabel(answers)" e/ou "dynamicOptions(answers)" —
// funções que recalculam o label/as opções a cada mudança nas respostas (ex.:
// a pergunta de periodicidade muda a palavra "diários/semanais/..." e as
// opções de acordo com a frequência escolhida na pergunta anterior).

export const SIM_NAO = ['Sim', 'Não']

const SIM_NAO_NSI = ['Sim', 'Não', 'Não sabe informar']

// Usado pela pergunta "periodicidade" (dinâmica): o enunciado e as opções
// mudam de acordo com a resposta de "frequência média dos episódios".
const PERIODICIDADE_POR_FREQUENCIA = {
  Diariamente: { adjetivo: 'diários', preposicao: 'ao dia' },
  Semanalmente: { adjetivo: 'semanais', preposicao: 'por semana' },
  Mensalmente: { adjetivo: 'mensais', preposicao: 'por mês' },
  Semestralmente: { adjetivo: 'semestrais', preposicao: 'no semestre' },
  Anualmente: { adjetivo: 'anuais', preposicao: 'no ano' },
}

export const sections = [
  {
    id: 'dados',
    title: 'Dados',
    fields: [
      { id: 'veterinario_responsavel', label: 'Nome do médico veterinário responsável', type: 'text', required: true },
      { id: 'tutor_responsavel', label: 'Nome do responsável pelo animal', type: 'text', required: true },
      { id: 'email', label: 'E-mail do responsável pelo animal', type: 'email', required: true },
      { id: 'pais', label: 'País do animal', type: 'country', required: true },
      { id: 'estado', label: 'Estado do animal', type: 'state', dependsOn: 'pais', required: true },
      { id: 'cidade', label: 'Cidade do animal', type: 'city', dependsOn: 'estado', required: true },
      { id: 'nome_paciente', label: 'Nome do paciente', type: 'text', required: true },
      { id: 'raca_paciente', label: 'Raça do paciente', type: 'select', options: DOG_BREEDS, required: true },
      {
        id: 'sexo',
        label: 'Sexo',
        type: 'radio',
        options: ['Macho', 'Fêmea'],
        required: true,
      },
      {
        id: 'status_reprodutivo',
        label: 'Status reprodutivo',
        type: 'radio',
        options: ['Castrado', 'Não castrado', 'Não sabe informar'],
        required: true,
      },
      {
        id: 'idade_castracao',
        label: 'Idade em que o animal foi castrado',
        type: 'age',
        maxYears: 30,
        maxField: 'idade_atual',
        condition: { field: 'status_reprodutivo', equals: 'Castrado' },
        required: true,
      },
      { id: 'idade_atual', label: 'Idade do paciente', type: 'age', maxYears: 30, required: true },
    ],
  },
  {
    id: 'dpx',
    title: 'Dados sobre DPX',
    fields: [
      {
        id: 'idade_primeiro_episodio',
        label: 'Qual a idade no 1º episódio?',
        type: 'age',
        maxYears: 30,
        maxField: 'idade_atual',
        required: true,
      },
      {
        id: 'numero_episodios_total',
        label: 'Quantos episódios já foram observados até hoje?',
        type: 'count',
        max: 500,
        required: true,
      },
      {
        id: 'duracao_media',
        label: 'Duração média dos episódios',
        type: 'radio',
        options: ['Menos de 1 minuto', '1 a 5 minutos', '5 a 10 minutos', '10 a 30 minutos', 'Mais de 30 minutos', 'Não sabe informar'],
        required: true,
      },
      {
        id: 'frequencia_media',
        label: 'Desde o primeiro episódio, qual tem sido a frequência média dos episódios?',
        type: 'radio',
        options: ['Diariamente', 'Semanalmente', 'Mensalmente', 'Semestralmente', 'Anualmente', 'Não sabe informar'],
        required: true,
      },
      {
        id: 'periodicidade_diaria',
        label: 'Em caso de episódios diários, qual a periodicidade?',
        type: 'radio',
        options: ['1 vez ao dia', '2 vezes ao dia', '3 vezes ao dia', '4 vezes ao dia', '5 vezes ao dia', 'Mais de 5 vezes ao dia', 'Não sabe informar'],
        condition: { field: 'frequencia_media', in: ['Diariamente', 'Semanalmente', 'Mensalmente', 'Semestralmente', 'Anualmente'] },
        dynamicLabel: (answers) => {
          const info = PERIODICIDADE_POR_FREQUENCIA[answers.frequencia_media]
          return `Em caso de episódios ${info ? info.adjetivo : '...'}, qual a periodicidade?`
        },
        dynamicOptions: (answers) => {
          const info = PERIODICIDADE_POR_FREQUENCIA[answers.frequencia_media]
          if (!info) return ['Não sabe informar']
          return [1, 2, 3, 4, 5].map((n) => `${n} ve${n === 1 ? 'z' : 'zes'} ${info.preposicao}`)
            .concat([`Mais de 5 vezes ${info.preposicao}`, 'Não sabe informar'])
        },
        required: true,
      },
      {
        id: 'fatores_desencadeantes',
        label: 'Fatores desencadeantes percebidos pelo observador do episódio',
        hint: 'Marque todos os que se aplicam.',
        type: 'checklist',
        options: ['Alimentação', 'Calor', 'Estresse', 'Excitação', 'Exercício', 'Não sabe informar'],
        exclusiveOptions: ['Não sabe informar'],
      },
      {
        id: 'frequencia_fatores_precedem',
        label: 'Com que frequência essas situações precedem os episódios observados?',
        type: 'radio',
        options: [
          'Sempre (100%)',
          'Frequentemente (51 a 99%)',
          'Às vezes (1 a 50%)',
          'Nunca',
          'Não sabe informar',
        ],
        required: true,
      },
      {
        id: 'dieta_inicio_episodios',
        label: 'Qual era a dieta do animal quando os episódios começaram?',
        type: 'radio',
        options: ['Dieta comercial com grãos', 'Dieta comercial sem grãos', 'Dieta caseira', 'Dieta natural', 'Não sabe informar'],
        required: true,
      },
      {
        id: 'habito_petiscos',
        label: 'Você tem o hábito de oferecer petiscos/alimento adicional ao seu cão?',
        type: 'radio',
        options: SIM_NAO_NSI,
        required: true,
      },
      {
        id: 'episodios_compativeis_epilepsia',
        label: 'Seu cão já apresentou convulsão?',
        type: 'radio',
        options: SIM_NAO_NSI,
        required: true,
      },
      {
        id: 'consegue_prever',
        label: 'Você consegue prever os episódios?',
        type: 'radio',
        options: SIM_NAO_NSI,
        required: true,
      },
      {
        id: 'sinais_precedem_episodio',
        label: 'Quais alterações são observadas ANTES dos episódios?',
        hint: 'Marque todas as que se aplicam.',
        type: 'checklist',
        options: [
          'Agitação/ansiedade — inquietação, medo, andar de um lado para o outro',
          'Alterações motoras — tremores, espasmos, enrijecimento, marcha rígida',
          'Alterações de coordenação — ataxia, marcha hipermétrica, quedas',
          'Alterações de comportamento/consciência — isolamento, desatenção, olhar fixo, desorientação, letargia',
          'Sinais autonômicos — respiração ofegante, náusea, outros sinais autonômicos',
          'Nenhuma alteração observada',
          'Não sabe informar',
        ],
        exclusiveOptions: ['Nenhuma alteração observada', 'Não sabe informar'],
      },
      {
        id: 'frequencia_sinais_precedem',
        label: 'Com que frequência essas alterações precedem os episódios?',
        type: 'radio',
        options: ['Sempre', 'Frequentemente', 'Ocasionalmente', 'Poucas vezes', 'Não sabe informar'],
        required: true,
      },
      // --- Alterações durante o episódio ---------------------------------
      // O bloco deixou de ser uma pergunta única e passou a ser decomposto:
      // responsividade, desorientação, postura, marcha e tônus são perguntas
      // próprias, e a lista agrupada fecha o bloco. A decomposição existe
      // porque "o que você viu durante" é uma pergunta larga demais para um
      // leigo responder de uma vez.
      {
        id: 'responsivo_durante',
        label: 'Durante os episódios, o animal fica responsivo?',
        type: 'radio',
        options: SIM_NAO_NSI,
        required: true,
      },
      {
        id: 'desorientacao_durante',
        label: 'Durante os episódios, há desorientação?',
        type: 'radio',
        options: SIM_NAO_NSI,
        required: true,
      },
      {
        id: 'postura_anormal_durante',
        label: 'Postura anormal (distonia) durante os episódios',
        hint: 'Marque todas as que se aplicam.',
        type: 'checklist',
        options: [
          'De cabeça e pescoço',
          'De membros',
          'De tronco',
          'Movimentos contorcidos',
          'Movimentos repetitivos',
          'Hipertonia sustentada',
          'Nenhuma alteração observada',
          'Não sabe informar',
        ],
        exclusiveOptions: ['Nenhuma alteração observada', 'Não sabe informar'],
      },
      {
        id: 'marcha_durante',
        label: 'Marcha durante os episódios',
        hint: 'Marque todas as que se aplicam.',
        type: 'checklist',
        options: [
          'Desequilíbrio',
          'Incoordenação',
          'Rigidez',
          'Hipermetria',
          'Nenhuma alteração observada',
          'Não sabe informar',
        ],
        exclusiveOptions: ['Nenhuma alteração observada', 'Não sabe informar'],
      },
      {
        id: 'tonus_durante',
        label: 'Tônus muscular durante os episódios',
        type: 'radio',
        options: ['Rigidez', 'Flacidez', 'Normal', 'Não sabe informar'],
        required: true,
      },
      {
        id: 'sinais_durante_episodio',
        label: 'Quais alterações são observadas DURANTE os episódios?',
        hint: 'Marque todas as que se aplicam.',
        type: 'checklist',
        options: [
          'Alterações de marcha e equilíbrio — desequilíbrio, incoordenação, hipermetria, titubação, incapacidade de permanecer em pé',
          'Alterações de postura e tônus — rigidez, flacidez, dorso arqueado, postura anormal',
          'Movimentos involuntários — tremores, contrações, movimentos repetitivos/abruptos, movimentos tônico-clônicos',
          'Movimentos anormais de cabeça — acenos, virar a cabeça, cabeça mantida abaixada, esfregar a pata na cabeça',
          'Alterações comportamentais — sinais de angústia, lambedura dos lábios',
          'Sinais autonômicos — respiração ofegante, sialorreia, lacrimejamento, micção, defecação, ruídos intestinais',
          'Nenhuma alteração observada',
          'Não sabe informar',
        ],
        exclusiveOptions: ['Nenhuma alteração observada', 'Não sabe informar'],
      },
      {
        id: 'sinais_apos_episodio',
        label: 'Sinais após o episódio',
        hint: 'Marque todas as que se aplicam.',
        type: 'checklist',
        options: [
          'Normal',
          'Letargia',
          'Comportamento afetuoso',
          'Confusão/desorientação',
          'Isolamento',
          'Inquietação',
          'Medo',
          'Ansiedade',
          'Náusea',
          'Sede',
          'Sonolência/cansaço',
          'Alteração de comportamento',
          'Retorno imediato ao comportamento normal',
          'Ataxia',
          'Dificuldade para caminhar',
          'Olhar fixo',
          'Deambulação',
          'Choramingando',
          'Salivação',
          'Vômito',
          'Micção',
          'Defecação',
        ],
      },
      {
        id: 'tempo_retorno_normal',
        label: 'Em caso de alterações após o episódio, quanto tempo o animal leva para retornar completamente ao comportamento habitual?',
        type: 'duration',
      },
      { id: 'data_ultimo_episodio', label: 'Data do último episódio', type: 'date', required: true },
      {
        id: 'reacoes_posturais',
        label: 'Reações posturais durante a avaliação neurológica',
        hint: 'Marque todas as que se aplicam.',
        type: 'checklist',
        options: [
          'Não avaliadas',
          'Normais em todos os membros',
          'Membro pélvico direito alterado',
          'Membro pélvico esquerdo alterado',
          'Membro torácico direito alterado',
          'Membro torácico esquerdo alterado',
        ],
        exclusiveOptions: ['Não avaliadas', 'Normais em todos os membros'],
      },
      {
        id: 'exames_realizados',
        label: 'Exames realizados',
        hint: 'Marque todos os que se aplicam.',
        type: 'checklist',
        options: ['Hemograma', 'Bioquímico', 'Radiografia do encéfalo', 'Tomografia da cabeça', 'Ressonância magnética do encéfalo', 'EEG', 'LCR'],
      },
      {
        id: 'anexo_exames',
        label: 'Anexar arquivos dos resultados dos exames',
        type: 'file',
        multiple: true,
        driveFolder: 'exames',
        accept: ['application/pdf', 'image/jpeg', 'image/png'],
        acceptAttr: '.pdf,.jpg,.jpeg,.png',
        acceptLabel: 'PDF, JPG ou PNG',
        maxSizeMB: 15,
      },
    ],
  },
  {
    id: 'tratamento',
    title: 'Tratamento',
    fields: [
      {
        id: 'usou_medicamento_antiepileptico',
        label: 'Foram usados fármacos anti crises epilépticas?',
        type: 'radio',
        options: SIM_NAO,
        required: true,
      },
      {
        id: 'descricao_medicamento',
        label: 'Descreva o medicamento usado, dose e duração',
        type: 'textarea',
        condition: { field: 'usou_medicamento_antiepileptico', equals: 'Sim' },
        required: true,
      },
      {
        id: 'alteracao_dieta_apos_episodios',
        label: 'Houve alteração na dieta do animal após o início dos episódios?',
        type: 'radio',
        options: SIM_NAO,
        required: true,
      },
      {
        id: 'efeito_tratamento',
        label: 'Qual efeito do tratamento na condição médica?',
        type: 'radio',
        options: ['Melhora', 'Piora', 'Sem mudança'],
        required: true,
      },
      {
        id: 'alteracao_apos_tratamento',
        label: 'Em caso de mudança após o tratamento proposto, qual a alteração analisada?',
        hint: 'Marque todas as que se aplicam.',
        type: 'checklist',
        options: [
          'Redução na frequência',
          'Aumento da frequência',
          'Redução da duração',
          'Aumento da duração',
          'Sinais mais brandos',
          'Sinais potencializados',
        ],
      },
    ],
  },
  {
    id: 'comentarios',
    title: 'Comentários e anexos',
    fields: [
      {
        id: 'comentarios_adicionais',
        label: 'Comentários adicionais e descrição de pontos relevantes',
        type: 'textarea',
      },
      {
        id: 'anexo_videos',
        label: 'Anexar vídeos dos episódios',
        type: 'file',
        multiple: true,
        driveFolder: 'videos',
        accept: ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/webm'],
        acceptAttr: '.mp4,.mov,.avi,.webm',
        acceptLabel: 'MP4, MOV, AVI ou WEBM',
        maxSizeMB: 25,
      },
    ],
  },
]
