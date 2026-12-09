import { DOG_BREEDS } from './breeds'

// Schema do Questionário DPX (Discinesia Paroxística Canina).
//
// Estrutura em 5 seções:
// - Seção 1: Dados (identificação do tutor e do paciente)
// - Seção 2: O evento (caracterização do episódio)
// - Seção 3: Exames e achados clínicos
// - Seção 4: Tratamento
// - Seção 5: Comentários e anexos
//
// Cada campo tem um "id" curto em snake_case (chave do objeto de respostas),
// um "label" (texto exibido) e um "type":
//   text        -> texto livre curto
//   textarea    -> texto livre longo (multilinha)
//   email       -> texto livre com validação de formato de e-mail
//   number      -> numérico, aceita só dígitos e vírgula/ponto decimal
//   date        -> data (input nativo type="date", valor ISO AAAA-MM-DD)
//   radio       -> escolha única, exibida como lista suspensa
//   checklist   -> escolha MÚLTIPLA: o enunciado pede todas as alternativas
//                  aplicáveis. O valor é uma lista; na planilha as marcadas
//                  saem separadas por ponto e vírgula. Aceita
//                  "exclusiveOptions": alternativas que anulam as demais
//                  (ex.: "Nenhum dos anteriores", "Não sei informar")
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
// CASCATAS. Um campo pode ter "condition": { field, equals } ou
// { field, in: [...] } indicando que só aparece (e só é exigido) quando outro
// campo já respondido tiver aquele valor. É assim que os "se sim, descreva"
// do questionário funcionam: a pergunta de detalhe só aparece depois da
// resposta que a justifica. Quando a condição deixa de ser satisfeita, o
// valor do campo é limpo automaticamente, para não sobrar dado órfão — uma
// descrição de alteração em paciente marcado como sem alteração, por exemplo.
//
// Um campo pode ter "dependsOn": "outro_campo_id" indicando que suas opções
// dependem do valor de outro campo (ex.: estado depende do país escolhido).
// Quando o campo do qual se depende muda, o valor é limpo em cadeia.
//
// Um campo "number" pode ter "unit" (texto exibido ao lado do input), "min"/"max"
// (limites fixos) e "minField"/"maxField" (limites dinâmicos, comparando com o
// valor de outro campo — ex.: a idade no início do evento não pode ser maior
// que a idade atual do paciente).
//
// Um campo "age" tem "maxYears" (limite do seletor, em anos) e pode ter
// "maxField" (mesma ideia do "number", mas a comparação é feita em meses
// totais: anos*12 + meses).

export const SIM_NAO = ['Sim', 'Não']

const SIM_NAO_NSI = ['Sim', 'Não', 'Não sabe informar']

// Usado pelas perguntas de exame: o resultado pode não existir, e isso é
// diferente de existir e estar normal.
const SIM_NAO_SEM_EXAME = ['Sim', 'Não', 'Exame não realizado']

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
      { id: 'raca_paciente', label: 'Qual é a raça do paciente?', type: 'select', options: DOG_BREEDS, required: true },
      {
        id: 'sexo',
        label: 'Qual é o sexo do paciente?',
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
    id: 'evento',
    title: 'O evento',
    fields: [
      {
        id: 'idade_primeiro_episodio',
        label: 'Qual era a idade do paciente quando se iniciou o evento?',
        type: 'age',
        maxYears: 30,
        maxField: 'idade_atual',
        required: true,
      },
      {
        id: 'consciencia_alterada',
        label: 'O paciente apresenta alteração no estado de consciência?',
        type: 'radio',
        options: SIM_NAO,
        required: true,
      },
      {
        id: 'parte_corpo_acometida',
        label: 'O evento acomete alguma parte do corpo?',
        hint: 'Marque todas as que se aplicam.',
        type: 'checklist',
        options: [
          'Cabeça e pescoço',
          'Tronco',
          'Membros torácicos',
          'Membro pélvico',
          'Propaga dos membros pélvicos para os membros torácicos',
          'Generalizado',
        ],
        exclusiveOptions: ['Generalizado'],
      },
      {
        id: 'sinais_evento',
        label: 'Qual(is) sinal(is) caracteriza(m) o evento?',
        hint: 'Marque todos os que se aplicam.',
        type: 'checklist',
        options: [
          'Midríase bilateral',
          'Anisocoria intermitente',
          'Contração tônica ou tônico-clônica generalizada',
          'Crispação ou contração de hemiface',
          'Ataxia generalizada com hipermetria',
          'Hipertonia muscular generalizada',
          'Flexão sustentada de membro locomotor torácico',
          'Flexão sustentada de membro locomotor pélvico e cauda',
          'Colapso (decúbito; incapacidade de ficar em pé e andar)',
          'Desvio de pescoço e cabeça',
          'Cifose',
          'Cabeça abaixada',
          'Tremores generalizados',
          'Tremor de cabeça',
          'Oscilação ou balanço (cambaleio) de tronco',
          'Oscilação ou balanço (cambaleio) de cabeça',
          'Ptialismo',
          'Vômito',
          'Diarreia',
          'Micção',
          'Estalar ou lamber os lábios',
          'Movimento de mascar chiclete ou caçar moscas',
          'Nenhum dos anteriores',
        ],
        exclusiveOptions: ['Nenhum dos anteriores'],
      },
      {
        id: 'desenvolvimento_lento',
        label: 'Os sinais observados desenvolvem-se de forma lenta?',
        type: 'radio',
        options: SIM_NAO,
        required: true,
      },
      {
        id: 'gatilho_movimento_abrupto',
        label: 'O evento ocorre após um movimento abrupto?',
        type: 'radio',
        options: SIM_NAO,
        required: true,
      },
      {
        id: 'gatilho_atividade_fisica',
        label: 'O evento ocorre após intensa atividade física?',
        type: 'radio',
        options: SIM_NAO,
        required: true,
      },
      {
        id: 'gatilho_repouso',
        label: 'O evento ocorre após repouso?',
        type: 'radio',
        options: SIM_NAO,
        required: true,
      },
      {
        id: 'apresentacao_sempre_igual',
        label: 'A apresentação é sempre da mesma forma?',
        type: 'radio',
        options: SIM_NAO,
        required: true,
      },
      {
        id: 'duracao_evento',
        label: 'Qual é a duração do evento?',
        type: 'radio',
        options: ['Segundos', 'Minutos', 'Horas', 'Não cessa', 'Não sei informar'],
        required: true,
      },
      {
        id: 'alteracao_comportamental_pre',
        label: 'O paciente apresenta alterações comportamentais previamente à ocorrência do evento?',
        type: 'radio',
        options: SIM_NAO,
        required: true,
      },
      {
        id: 'descricao_pre_evento',
        label: 'Descreva a manifestação comportamental pré-evento',
        type: 'textarea',
        condition: { field: 'alteracao_comportamental_pre', equals: 'Sim' },
        required: true,
      },
      {
        id: 'alteracao_comportamental_pos',
        label: 'O paciente apresenta alterações comportamentais posteriormente à ocorrência do evento?',
        type: 'radio',
        options: SIM_NAO,
        required: true,
      },
      {
        id: 'descricao_pos_evento',
        label: 'Descreva a manifestação comportamental pós-evento',
        type: 'textarea',
        condition: { field: 'alteracao_comportamental_pos', equals: 'Sim' },
        required: true,
      },
      {
        id: 'evento_repetitivo',
        label: 'O evento ocorre de forma repetitiva (intermitente)?',
        type: 'radio',
        options: SIM_NAO,
        required: true,
      },
      {
        id: 'intervalo_medio_eventos',
        label: 'Qual é o intervalo médio entre os eventos?',
        type: 'duration',
        condition: { field: 'evento_repetitivo', equals: 'Sim' },
        required: true,
      },
      {
        id: 'evolucao_evento',
        label: 'Como está a evolução da manifestação do evento?',
        type: 'radio',
        options: ['Em progressão', 'Em regressão', 'Estática', 'Não sei informar'],
        required: true,
      },
    ],
  },
  {
    id: 'exames',
    title: 'Exames e achados clínicos',
    fields: [
      {
        id: 'alteracoes_parametros_clinicos',
        label: 'O paciente apresenta alterações em parâmetros clínicos gerais?',
        type: 'radio',
        options: SIM_NAO,
        required: true,
      },
      {
        id: 'descricao_parametros_clinicos',
        label: 'Quais alterações foram detectadas?',
        type: 'textarea',
        condition: { field: 'alteracoes_parametros_clinicos', equals: 'Sim' },
        required: true,
      },
      {
        id: 'exame_neurologico_normal',
        label: 'O paciente apresenta exame neurológico normal?',
        type: 'radio',
        options: SIM_NAO_SEM_EXAME,
        required: true,
      },
      {
        id: 'eeg_alterado',
        label: 'O paciente apresenta resultado alterado de eletroencefalograma?',
        type: 'radio',
        options: SIM_NAO_SEM_EXAME,
        required: true,
      },
      {
        id: 'hemograma_normal',
        label: 'O resultado de hemograma realizado recentemente encontra-se normal?',
        type: 'radio',
        options: SIM_NAO_SEM_EXAME,
        required: true,
      },
      {
        id: 'descricao_hemograma',
        label: 'Quais alterações foram observadas no hemograma?',
        type: 'textarea',
        condition: { field: 'hemograma_normal', equals: 'Não' },
        required: true,
      },
      {
        id: 'alteracoes_bioquimicas',
        label: 'Quais alterações de resultados de provas bioquímicas realizadas recentemente foram observadas?',
        hint: 'Marque todas as que se aplicam. A lista cobre distúrbio eletrolítico, doença de Addison, encefalopatia hepática, hipotireoidismo, hipertireoidismo e insulinoma.',
        type: 'checklist',
        options: [
          'Hipoglicemia',
          'Hipocalcemia',
          'Hipercalcemia',
          'Hipocalemia',
          'Hipercalemia',
          'Hiponatremia',
          'Hipernatremia',
          'Hiperamonemia',
          'Hiperbilirrubinemia',
          'Aumento de ureia',
          'Aumento de creatinina',
          'Aumento de ALT',
          'Aumento de FAL',
          'Hipoalbuminemia',
          'Diminuição de T4L e aumento de TSH',
          'Aumento de T4L e diminuição de TSH',
          'Hipocortisolemia matinal',
          'Nenhuma alteração observada',
          'Exame não realizado',
        ],
        exclusiveOptions: ['Nenhuma alteração observada', 'Exame não realizado'],
      },
      {
        id: 'alimentacao_descricao',
        label: 'Descreva em detalhes a alimentação do paciente',
        hint: 'Inclua marca dos produtos comerciais e oferta de petiscos, frutas e legumes.',
        type: 'textarea',
        required: true,
      },
      {
        id: 'exposicao_toxica',
        label: 'O paciente foi exposto a alguma substância ou planta tóxica?',
        type: 'radio',
        options: SIM_NAO_NSI,
        required: true,
      },
      {
        id: 'descricao_exposicao_toxica',
        label: 'A que substância ou planta o paciente foi exposto?',
        type: 'textarea',
        condition: { field: 'exposicao_toxica', equals: 'Sim' },
        required: true,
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
        id: 'medicamentos_usados',
        label: 'O paciente já foi tratado com algum dos seguintes medicamentos?',
        hint: 'Marque todos os que se aplicam.',
        type: 'checklist',
        options: [
          'Fenobarbital',
          'Levetiracetam',
          'Clonazepam',
          'Fluoxetina',
          'Acetazolamida',
          'Anti-inflamatório não esteroide',
          'Não tratado anteriormente',
        ],
        exclusiveOptions: ['Não tratado anteriormente'],
      },
      {
        id: 'houve_melhora',
        label: 'Houve melhora na manifestação dos sinais clínicos?',
        type: 'radio',
        options: ['Sim', 'Não', 'Não tratado anteriormente'],
        required: true,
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
        maxSizeMB: 40,
      },
    ],
  },
]
