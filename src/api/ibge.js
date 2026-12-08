// Estados e municípios do Brasil pela API de Localidades do IBGE.
//
// Por que não usar só a base offline (country-state-city): a lista de
// municípios brasileiros muda (criação, fusão, mudança de grafia) e a base
// embutida no pacote envelhece junto com a versão instalada. A API do IBGE é
// a fonte oficial e devolve os 26 estados mais o Distrito Federal e os
// municípios de cada um, com a grafia corrente.
//
// A API é pública e não pede chave. As respostas são guardadas em memória
// enquanto a página estiver aberta, para não repetir a mesma requisição a
// cada vez que o campo é aberto.
//
// Se a requisição falhar (rede fora, IBGE indisponível), quem chama recebe
// null e o formulário cai de volta para a base offline, em vez de travar o
// preenchimento.

const BASE = 'https://servicodados.ibge.gov.br/api/v1/localidades'

// Guarda a PROMESSA, e não o resultado: os campos de estado e de cidade
// montam ao mesmo tempo e pedem a lista de estados no mesmo instante, antes
// de qualquer resposta chegar. Guardando o resultado, as duas requisições
// sairiam; guardando a promessa, a segunda chamada espera a primeira.
const cacheMunicipios = new Map()
let cacheEstados = null

function ordenar(lista) {
  return lista.sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

// [{ nome, sigla }] dos 27 estados, em ordem alfabética de nome.
export function buscarEstados() {
  if (!cacheEstados) {
    cacheEstados = fetch(`${BASE}/estados?orderBy=nome`)
      .then((resposta) => {
        if (!resposta.ok) throw new Error(`IBGE respondeu ${resposta.status}`)
        return resposta.json()
      })
      .then((dados) => dados.map((estado) => ({ nome: estado.nome, sigla: estado.sigla })))
      .catch(() => {
        // Não guarda a falha: uma queda momentânea de rede não deve impedir
        // que a próxima tentativa aconteça.
        cacheEstados = null
        return null
      })
  }
  return cacheEstados
}

// Nomes dos municípios de um estado, identificado pela sigla (ex.: 'GO').
export function buscarMunicipios(sigla) {
  if (!sigla) return Promise.resolve([])
  if (!cacheMunicipios.has(sigla)) {
    const pedido = fetch(`${BASE}/estados/${sigla}/municipios`)
      .then((resposta) => {
        if (!resposta.ok) throw new Error(`IBGE respondeu ${resposta.status}`)
        return resposta.json()
      })
      .then((dados) => ordenar(dados.map((municipio) => municipio.nome)))
      .catch(() => {
        cacheMunicipios.delete(sigla)
        return null
      })
    cacheMunicipios.set(sigla, pedido)
  }
  return cacheMunicipios.get(sigla)
}

// O campo de país guarda o nome como vem da base offline, em inglês, mas o
// formulário é em português e alguém pode ter digitado "Brasil" — aceita os
// dois.
export function ehBrasil(nomeDoPais) {
  if (!nomeDoPais) return false
  const normalizado = String(nomeDoPais).trim().toLowerCase()
  return normalizado === 'brazil' || normalizado === 'brasil'
}
