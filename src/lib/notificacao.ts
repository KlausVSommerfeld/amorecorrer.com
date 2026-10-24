/*
 * Leitura da notificação no navegador (spec 2026-10-23, §4.3 e §6). A Edge
 * `ler-notificacao` devolve a `Leitura`; daqui saem as respostas do questionário
 * e os campos do formulário que ela preenche. A leitura vive em
 * `notificacao_atual` até o clique para pagar, quando é copiada para
 * `notificacao_<case_id>`, e é apagada depois do envio do formulário — o mesmo
 * ciclo das respostas (`questionario.ts`). Bloqueado ou cheio, nada lança.
 */
import { artigoDe, type Enquadramento } from './enquadramentos.ts'
import { DEFESA_PREVIA, RECURSO_JARI } from './estagios.ts'
import type { Armazenamento, RespostasQuestionario } from './questionario.ts'

/** O contrato da Edge (`supabase/functions/ler-notificacao/leitura.ts`), copiado: o front não importa de lá. */
export type Leitura = {
  tipo_notificacao: 'autuacao' | 'penalidade' | null
  data_limite: string | null
  orgao_autuador: string | null
  auto_infracao: string | null
  placa: string | null
  marca_modelo_especie: string | null
  data_hora: string | null
  local: string | null
  renainf: string | null
  expedida_em: string | null
  codigo_infracao: string | null
  amparo_legal: string | null
  descricao_infracao: string | null
  velocidade_permitida: string | null
  velocidade_aferida: string | null
  velocidade_considerada: string | null
  medidor_numero_serie: string | null
  medidor_numero_inmetro: string | null
  medidor_numero_certificado: string | null
  nome_proprietario: string | null
  endereco_proprietario: string | null
  cep_proprietario: string | null
}

export type RespostasDaLeitura = Pick<
  RespostasQuestionario,
  | 'estagio' | 'data_limite' | 'multa_de_radar' | 'amparo_legal' | 'codigo_enquadramento'
  | 'velocidade_permitida' | 'velocidade_aferida' | 'velocidade_considerada'
>

/** Os nomes são os do `FormData` de `Form.tsx`. */
export type CamposDaLeitura = {
  orgaoAutuador: string; autoInfracao: string; placa: string; marcaModeloEspecie: string; dataHora: string
  localSentido: string; renainf: string; expedidaEm: string; descricaoInfracao: string
  medidor_numero_serie: string; medidor_numero_inmetro: string; medidor_numero_certificado: string
  nomeCompleto: string; endereco: string; cep: string
}

export type LeituraGuardada = { versao_formato: 1; leitura: Leitura; respostas: RespostasDaLeitura }

const v = (s: string | null) => s ?? ''

/**
 * O que a leitura preenche no questionário. "Multa de radar?" sai do enquadramento
 * achado na tabela — deduzir de um código lido é seguro; sem código, fica em branco.
 * "Quem dirigia" e a versão nunca vêm daqui.
 */
export function respostasDaLeitura(l: Leitura, itens: readonly Enquadramento[] | null): RespostasDaLeitura {
  const item = l.codigo_infracao ? itens?.find((i) => i.codigo === l.codigo_infracao) ?? null : null
  return {
    estagio: l.tipo_notificacao === 'autuacao' ? DEFESA_PREVIA : l.tipo_notificacao === 'penalidade' ? RECURSO_JARI : '',
    data_limite: v(l.data_limite),
    multa_de_radar: item ? (artigoDe(item.dispositivo) === '218' ? 'sim' : 'nao') : '',
    amparo_legal: item ? item.dispositivo : v(l.amparo_legal),
    codigo_enquadramento: item ? item.codigo : '',
    velocidade_permitida: v(l.velocidade_permitida),
    velocidade_aferida: v(l.velocidade_aferida),
    velocidade_considerada: v(l.velocidade_considerada),
  }
}

const dataBr = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '')

export function camposDaLeitura(l: Leitura): CamposDaLeitura {
  return {
    orgaoAutuador: v(l.orgao_autuador),
    autoInfracao: v(l.auto_infracao),
    placa: v(l.placa),
    marcaModeloEspecie: v(l.marca_modelo_especie),
    dataHora: v(l.data_hora),
    localSentido: v(l.local),
    renainf: v(l.renainf),
    expedidaEm: dataBr(l.expedida_em),
    descricaoInfracao: v(l.descricao_infracao),
    medidor_numero_serie: v(l.medidor_numero_serie),
    medidor_numero_inmetro: v(l.medidor_numero_inmetro),
    medidor_numero_certificado: v(l.medidor_numero_certificado),
    nomeCompleto: v(l.nome_proprietario),
    endereco: v(l.endereco_proprietario),
    cep: v(l.cep_proprietario),
  }
}

/** Onde o modelo "corrige" o que lê (spec §3): a etiqueta pede conferência dígito a dígito. */
export const IDENTIFICADORES: readonly (keyof CamposDaLeitura)[] = [
  'placa', 'autoInfracao', 'medidor_numero_serie', 'medidor_numero_inmetro', 'medidor_numero_certificado',
]

/**
 * Foto nova sem caixa de diálogo (spec §6.4): o valor novo entra só onde o campo
 * está vazio ou ainda guarda a leitura anterior; o que o cliente editou fica. Num
 * par ([amparo, código]) decide o primeiro, e o segundo vai junto.
 */
export function mesclarLeitura<T extends Record<string, unknown>>(
  atual: T,
  anterior: Partial<T> | null,
  nova: Partial<T>,
  pares: readonly (readonly [keyof T, keyof T])[] = [],
): T {
  const saida = { ...atual }
  const podeTrocar = (k: keyof T) => {
    const novo = nova[k]
    return typeof novo === 'string' && novo !== '' && (atual[k] === '' || atual[k] === anterior?.[k])
  }
  const segundos = new Set(pares.map(([, s]) => s))
  for (const k of Object.keys(nova) as (keyof T)[]) {
    if (!segundos.has(k) && podeTrocar(k)) saida[k] = nova[k] as T[keyof T]
  }
  for (const [primeiro, segundo] of pares) {
    if (podeTrocar(primeiro)) saida[segundo] = (nova[segundo] ?? '') as T[keyof T]
  }
  return saida
}

const PARES = [['amparo_legal', 'codigo_enquadramento']] as const

/**
 * As respostas do questionário depois de uma leitura. A primeira leitura (sem
 * anterior) substitui o que ela traz: o que estava lá é de um questionário antigo,
 * e quem fotografou espera ver a notificação. As seguintes preservam o que o cliente
 * editou (`mesclarLeitura`). Quem dirigia e o relato nunca vêm da leitura.
 */
export function aplicarLeitura(
  atuais: RespostasQuestionario,
  anterior: RespostasDaLeitura | null,
  novas: RespostasDaLeitura,
): RespostasQuestionario {
  return mesclarLeitura(atuais, anterior ?? atuais, novas, PARES)
}

export const veioDaLeitura = (valor: string, daLeitura: string | undefined): boolean =>
  valor !== '' && valor === daLeitura

export const CHAVE_NOTIFICACAO_ATUAL = 'notificacao_atual'
export const chaveDaNotificacao = (caseId: string) => `notificacao_${caseId}`

const CAMPOS_DA_LEITURA: readonly (keyof Leitura)[] = [
  'tipo_notificacao', 'data_limite', 'orgao_autuador', 'auto_infracao', 'placa', 'marca_modelo_especie',
  'data_hora', 'local', 'renainf', 'expedida_em', 'codigo_infracao', 'amparo_legal', 'descricao_infracao',
  'velocidade_permitida', 'velocidade_aferida', 'velocidade_considerada', 'medidor_numero_serie',
  'medidor_numero_inmetro', 'medidor_numero_certificado', 'nome_proprietario', 'endereco_proprietario',
  'cep_proprietario',
]
const CAMPOS_DAS_RESPOSTAS: readonly (keyof RespostasDaLeitura)[] = [
  'estagio', 'data_limite', 'multa_de_radar', 'amparo_legal', 'codigo_enquadramento',
  'velocidade_permitida', 'velocidade_aferida', 'velocidade_considerada',
]

function valida(o: unknown): o is LeituraGuardada {
  if (!o || typeof o !== 'object') return false
  const g = o as Record<string, unknown>
  if (g.versao_formato !== 1 || !g.leitura || typeof g.leitura !== 'object' || !g.respostas || typeof g.respostas !== 'object') return false
  const l = g.leitura as Record<string, unknown>
  const r = g.respostas as Record<string, unknown>
  return CAMPOS_DA_LEITURA.every((c) => l[c] === null || typeof l[c] === 'string')
    && CAMPOS_DAS_RESPOSTAS.every((c) => typeof r[c] === 'string')
}

export function lerLeituraGuardada(arm: Armazenamento | null, chave: string): LeituraGuardada | null {
  if (!arm) return null
  try {
    const cru = arm.getItem(chave)
    if (!cru) return null
    const o = JSON.parse(cru)
    return valida(o) ? o : null
  } catch {
    return null
  }
}

export function gravarLeituraGuardada(arm: Armazenamento | null, chave: string, g: LeituraGuardada): boolean {
  if (!arm) return false
  try {
    arm.setItem(chave, JSON.stringify(g))
    return true
  } catch {
    return false
  }
}

/**
 * A leitura é da multa que está sendo paga? Basta a data-limite ou o enquadramento
 * lidos baterem com as respostas (o cliente pode ter corrigido um deles); leitura sem
 * nenhum dos dois não tem o que contradizer.
 */
function leituraCombina(lidas: RespostasDaLeitura, r: RespostasQuestionario): boolean {
  const conferidos = (['data_limite', 'amparo_legal'] as const).filter((c) => lidas[c] !== '')
  return conferidos.length === 0 || conferidos.some((c) => lidas[c] === r[c])
}

/**
 * Copia a leitura para a chave do caso — só se ela combina com as respostas pagas:
 * a leitura de uma multa largada não pode preencher o formulário de outra.
 */
export function vincularLeituraAoCaso(arm: Armazenamento | null, caseId: string, respostas: RespostasQuestionario): boolean {
  const g = lerLeituraGuardada(arm, CHAVE_NOTIFICACAO_ATUAL)
  return g && leituraCombina(g.respostas, respostas) ? gravarLeituraGuardada(arm, chaveDaNotificacao(caseId), g) : false
}

/** "Prefiro preencher à mão": a leitura atual sai, e nada dela chega ao formulário. */
export function descartarLeitura(arm: Armazenamento | null): void {
  try {
    arm?.removeItem(CHAVE_NOTIFICACAO_ATUAL)
  } catch {
    /* bloqueado: nada a apagar */
  }
}

export function apagarLeitura(arm: Armazenamento | null, caseId: string): void {
  if (!arm) return
  for (const chave of [chaveDaNotificacao(caseId), CHAVE_NOTIFICACAO_ATUAL]) {
    try {
      arm.removeItem(chave)
    } catch {
      /* bloqueado: nada a apagar */
    }
  }
}
