/**
 * Servidor do Questionário DPx.
 *
 * Este arquivo é o código que roda no Google Apps Script, preso à planilha
 * que recebe as respostas. Ele atende aos três pedidos que o formulário faz:
 *
 *   1. { tipo: 'gerar_id' }
 *        -> { id: 7 }
 *      Devolve o próximo número da sequência. O formulário pede esse número
 *      assim que abre, antes de qualquer anexo, porque é ele que nomeia os
 *      arquivos no Drive e identifica a linha na planilha.
 *
 *   2. { tipo: 'upload_arquivo', idResposta, pasta, nome, mimeType, conteudoBase64 }
 *        -> { url: 'https://drive.google.com/...' }
 *      Recebe o arquivo em base64, grava no Drive e devolve o link. É assim
 *      que o envio funciona sem pedir login a quem responde: o script roda
 *      com a permissão de quem o publicou.
 *
 *   3. { id, timestamp, respostas: { campo: valor, ... } }
 *        -> { ok: true }
 *      Grava uma linha na planilha, uma coluna por campo.
 *
 * COMO PUBLICAR
 *   1. Na planilha de destino: Extensões > Apps Script.
 *   2. Apague o conteúdo do editor e cole este arquivo. Salve.
 *   3. No seletor de função, escolha "autorizar" e clique em Executar.
 *      Aceite as permissões de planilha e de Drive. Esse passo não acontece
 *      na tela de implantação, e pular ele faz o upload falhar depois.
 *   4. Implantar > Nova implantação > App da Web.
 *      Executar como: Eu.   Quem tem acesso: Qualquer pessoa.
 *   5. Copie o URL terminado em /exec e cole nos DOIS arquivos do front:
 *      src/api/submitAnswers.js e src/api/uploadFile.js.
 *
 * PARA ATUALIZAR depois de mexer neste código:
 *   Implantar > Gerenciar implantações > lápis > Nova versão > Implantar.
 *   Nunca use "Nova implantação" para atualizar: ela cria outro endereço, o
 *   formulário continua mandando para o antigo, e a tela diz que gravou
 *   enquanto a planilha que você olha não muda.
 */

// --------------------------------------------------------------- configuração

/** Aba onde as respostas são gravadas. É criada se não existir. */
var ABA = 'Respostas';

/** Pasta no Drive que guarda os anexos. É criada se não existir. */
var PASTA_RAIZ = 'Questionario DPx - anexos';

/** Subpastas por tipo de anexo. Os nomes vêm do campo "pasta" do pedido. */
var SUBPASTAS = ['exames', 'videos'];

/** Primeiras colunas da planilha, antes dos campos do questionário. */
var COLUNAS_FIXAS = ['id', 'timestamp'];

// --------------------------------------------------------------- entrada

function doPost(e) {
  try {
    var pedido = JSON.parse(e.postData.contents);

    if (pedido.tipo === 'gerar_id') return responder({ id: proximoId() });
    if (pedido.tipo === 'upload_arquivo') return responder({ url: salvarArquivo(pedido) });

    return responder(gravarResposta(pedido));
  } catch (erro) {
    return responder({ erro: String(erro && erro.message ? erro.message : erro) });
  }
}

/**
 * Serve para conferir, pelo navegador, se a implantação está no ar e se as
 * permissões foram aceitas. Cole o URL /exec na barra de endereços: se vier
 * este JSON, está tudo certo; se vier uma tela de login, o acesso não está
 * em "Qualquer pessoa".
 */
function doGet() {
  var info = { ok: true, servico: 'Questionario DPx', aba: ABA };

  try {
    info.respostas_gravadas = Math.max(0, getAba().getLastRow() - 1);
  } catch (erro) {
    info.respostas_gravadas = null;
    info.planilha = 'INDISPONIVEL: ' + erro;
  }

  try {
    info.pasta_de_anexos = getPastaRaiz().getName();
  } catch (erro) {
    info.pasta_de_anexos = null;
    info.drive = 'INDISPONIVEL: a permissao de Drive nao foi autorizada. ' +
      'Execute uma funcao no editor e aceite as permissoes.';
  }

  return responder(info);
}

// --------------------------------------------------------------- id sequencial

/**
 * Contador guardado nas propriedades do script, não na planilha: assim o
 * número não depende de quantas linhas existem e não se repete se alguém
 * apagar uma linha. O bloqueio evita que dois envios simultâneos recebam o
 * mesmo número.
 */
function proximoId() {
  var bloqueio = LockService.getScriptLock();
  bloqueio.waitLock(30000);
  try {
    var props = PropertiesService.getScriptProperties();
    var atual = Number(props.getProperty('ultimo_id') || 0) + 1;
    props.setProperty('ultimo_id', String(atual));
    return atual;
  } finally {
    bloqueio.releaseLock();
  }
}

// --------------------------------------------------------------- gravação

function gravarResposta(pedido) {
  if (!pedido || !pedido.respostas) throw new Error('Pedido sem respostas.');

  var bloqueio = LockService.getScriptLock();
  bloqueio.waitLock(30000);
  try {
    var aba = getAba();
    var colunas = getColunas(aba);

    // Campos que ainda não têm coluna ganham uma no fim da planilha. É o que
    // permite acrescentar perguntas ao questionário sem mexer neste arquivo.
    var novos = [];
    for (var campo in pedido.respostas) {
      if (colunas.indexOf(campo) === -1) novos.push(campo);
    }
    if (novos.length > 0) {
      aba.getRange(1, colunas.length + 1, 1, novos.length).setValues([novos]);
      colunas = colunas.concat(novos);
    }

    var linha = colunas.map(function (coluna) {
      if (coluna === 'id') return pedido.id || '';
      if (coluna === 'timestamp') return pedido.timestamp || new Date().toISOString();
      var valor = pedido.respostas[coluna];
      return valor === undefined || valor === null ? '' : valor;
    });

    aba.appendRow(linha);
    return { ok: true, id: pedido.id, colunas: colunas.length };
  } finally {
    bloqueio.releaseLock();
  }
}

function getAba() {
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  var aba = planilha.getSheetByName(ABA);
  if (!aba) {
    aba = planilha.insertSheet(ABA);
    aba.appendRow(COLUNAS_FIXAS);
    aba.setFrozenRows(1);
  }
  return aba;
}

function getColunas(aba) {
  if (aba.getLastRow() === 0) {
    aba.appendRow(COLUNAS_FIXAS);
    aba.setFrozenRows(1);
    return COLUNAS_FIXAS.slice();
  }
  var cabecalho = aba.getRange(1, 1, 1, Math.max(1, aba.getLastColumn())).getValues()[0];
  return cabecalho.map(function (celula) { return String(celula).trim(); })
    .filter(function (celula) { return celula !== ''; });
}

// --------------------------------------------------------------- anexos

/**
 * Grava o arquivo recebido em base64 e devolve o link.
 *
 * O nome do arquivo começa pelo id da resposta, para que o anexo continue
 * ligado à linha da planilha mesmo depois de alguém reordenar a pasta.
 */
function salvarArquivo(pedido) {
  if (!pedido.conteudoBase64) throw new Error('Arquivo vazio.');

  var nomeDaPasta = SUBPASTAS.indexOf(pedido.pasta) === -1 ? SUBPASTAS[0] : pedido.pasta;
  var pasta = getSubpasta(nomeDaPasta);

  var bytes = Utilities.base64Decode(pedido.conteudoBase64);
  var nome = (pedido.idResposta || 'sem-id') + ' - ' + (pedido.nome || 'arquivo');
  var blob = Utilities.newBlob(bytes, pedido.mimeType || 'application/octet-stream', nome);

  var arquivo = pasta.createFile(blob);
  return arquivo.getUrl();
}

function getPastaRaiz() {
  var existentes = DriveApp.getFoldersByName(PASTA_RAIZ);
  return existentes.hasNext() ? existentes.next() : DriveApp.createFolder(PASTA_RAIZ);
}

function getSubpasta(nome) {
  var raiz = getPastaRaiz();
  var existentes = raiz.getFoldersByName(nome);
  return existentes.hasNext() ? existentes.next() : raiz.createFolder(nome);
}

// --------------------------------------------------------------- utilidades

function responder(objeto) {
  return ContentService
    .createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Execute esta função uma vez no editor, antes de implantar, para que o
 * Google peça as permissões de planilha e de Drive. A autorização não é
 * pedida pela tela de implantação.
 */
function autorizar() {
  getAba();
  getPastaRaiz();
  Logger.log('Permissoes de planilha e de Drive aceitas.');
}
