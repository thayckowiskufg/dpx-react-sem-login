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

const cacheMunicipios = new Map()
let cacheEstados = null

function ordenar(lista) {
  return lista.sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

// [{ nome, sigla }] dos 27 estados, em ordem alfabética de nome.
export async function buscarEstados() {
  if (cacheEstados) return cacheEstados
  try {
    const resposta = await fetch(`${BASE}/estados?orderBy=nome`)
    if (!resposta.ok) return null
    const dados = await resposta.json()
    cacheEstados = dados.map((estado) => ({ nome: estado.nome, sigla: estado.sigla }))
    return cacheEstados
  } catch {
    return null
  }
}

// Nomes dos municípios de um estado, identificado pela sigla (ex.: 'GO').
export async function buscarMunicipios(sigla) {
  if (!sigla) return []
  if (cacheMunicipios.has(sigla)) return cacheMunicipios.get(sigla)
  try {
    const resposta = await fetch(`${BASE}/estados/${sigla}/municipios`)
    if (!resposta.ok) return null
    const dados = await resposta.json()
    const nomes = ordenar(dados.map((municipio) => municipio.nome))
    cacheMunicipios.set(sigla, nomes)
    return nomes
  } catch {
    return null
  }
}

// O campo de país guarda o nome como vem da base offline, em inglês, mas o
// formulário é em português e alguém pode ter digitado "Brasil" — aceita os
// dois.
export function ehBrasil(nomeDoPais) {
  if (!nomeDoPais) return false
  const normalizado = String(nomeDoPais).trim().toLowerCase()
  return normalizado === 'brazil' || normalizado === 'brasil'
}
