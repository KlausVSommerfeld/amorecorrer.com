/*
 * Respostas do questionário de triagem (spec 2026-10-07, §6.1). Vivem no
 * navegador: `questionario_atual` enquanto o cliente responde, copiadas para
 * `questionario_<case_id>` no clique para pagar (duas compras seguidas nunca
 * trocam respostas) e apagadas depois do envio do formulário. Toda função recebe
 * o armazenamento por parâmetro: bloqueado ou cheio, nada lança, e o fluxo segue.
 */
import { VELOCIDADE_MAXIMA, consideradaMaiorQueAferida, velocidadeAltaDemais } from './velocidade.ts'

export type Armazenamento = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** "Era você quem dirigia?" — três respostas desde a spec 2026-12-27. `'nao'` é
 *  "não estava no veículo"; rascunho antigo com `'nao'` cai aqui e é editável. */
export type Conducao = '' | 'sim' | 'passageiro' | 'nao'

export const OPCOES_CONDUCAO: readonly { valor: Exclude<Conducao, ''>; rotulo: string }[] = [
  { valor: 'sim', rotulo: 'Sim, eu dirigia' },
  { valor: 'passageiro', rotulo: 'Não, eu estava como passageiro' },
  { valor: 'nao', rotulo: 'Não, eu não estava no veículo' },
]

export const naoDirigia = (v: string): boolean => v === 'passageiro' || v === 'nao'

/** Os dois campos do envio. `cliente_passageiro` só existe para quem não dirigia. */
export function conducaoParaEnvio(v: string): { cliente_conduzia: boolean | null; cliente_passageiro: boolean | null } {
  if (v === 'sim') return { cliente_conduzia: true, cliente_passageiro: null }
  if (naoDirigia(v)) return { cliente_conduzia: false, cliente_passageiro: v === 'passageiro' }
  return { cliente_conduzia: null, cliente_passageiro: null }
}

/** O que o cliente marcou e não tem coluna própria: só para o registro de auditoria.
 *  `null` é "não se sabe" (formulário aberto em outro aparelho). A Edge confere os
 *  valores (`supabase/functions/form-submit/campos.ts`). */
export type EscolhasDoCliente = {
  relato: 'contou' | 'dispensou' | null
  multa_de_radar: 'sim' | 'nao' | null
  dados_do_auto: 'leitura' | 'digitados' | null
  enquadramento: 'lista' | 'digitado' | null
}

/** `form` é o que está sendo enviado; `respostas`, o questionário guardado do caso;
 *  `temLeitura`, se a leitura da notificação preencheu este formulário. */
export function escolhasParaEnvio(
  form: { versao: string; amparoLegal: string; codigoEnquadramento: string },
  respostas: Pick<RespostasQuestionario, 'multa_de_radar'> | null,
  temLeitura: boolean,
): EscolhasDoCliente {
  return {
    relato: form.versao === 'propria' ? 'contou' : form.versao === 'sem_versao' ? 'dispensou' : null,
    multa_de_radar: respostas?.multa_de_radar || null,
    dados_do_auto: temLeitura ? 'leitura' : respostas ? 'digitados' : null,
    enquadramento: form.codigoEnquadramento ? 'lista' : form.amparoLegal.trim() ? 'digitado' : null,
  }
}

export type RespostasQuestionario = {
  versao_formato: 1
  estagio: string
  data_limite: string
  cliente_conduzia: Conducao
  multa_de_radar: '' | 'sim' | 'nao'
  amparo_legal: string
  /** "7455-0" quando o enquadramento veio da lista; '' no texto livre (spec 2026-10-15). */
  codigo_enquadramento: string
  velocidade_permitida: string
  velocidade_aferida: string
  velocidade_considerada: string
  versao: '' | 'propria' | 'sem_versao'
  justificativa: string
}

export const RESPOSTAS_VAZIAS: RespostasQuestionario = {
  versao_formato: 1, estagio: '', data_limite: '', cliente_conduzia: '', multa_de_radar: '',
  amparo_legal: '', codigo_enquadramento: '', velocidade_permitida: '', velocidade_aferida: '', velocidade_considerada: '',
  versao: '', justificativa: '',
}

export const CHAVE_ATUAL = 'questionario_atual'
export const chaveDoCaso = (caseId: string) => `questionario_${caseId}`

export function armazenamentoDoNavegador(): Armazenamento | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

const OPCOES: Partial<Record<keyof RespostasQuestionario, readonly string[]>> = {
  cliente_conduzia: ['', 'sim', 'passageiro', 'nao'],
  multa_de_radar: ['', 'sim', 'nao'],
  versao: ['', 'propria', 'sem_versao'],
}

function valido(o: unknown): o is RespostasQuestionario {
  if (!o || typeof o !== 'object') return false
  const r = o as Record<string, unknown>
  if (r.versao_formato !== 1) return false
  for (const chave of Object.keys(RESPOSTAS_VAZIAS) as (keyof RespostasQuestionario)[]) {
    if (chave === 'versao_formato') continue
    // Rascunho de antes da lista (15/10/2026) não tem o código: lido como vazio.
    if (chave === 'codigo_enquadramento' && r[chave] === undefined) continue
    if (typeof r[chave] !== 'string') return false
    const opcoes = OPCOES[chave]
    if (opcoes && !opcoes.includes(r[chave] as string)) return false
  }
  return true
}

export function lerRespostas(arm: Armazenamento | null, chave: string): RespostasQuestionario | null {
  if (!arm) return null
  try {
    const cru = arm.getItem(chave)
    if (!cru) return null
    const o = JSON.parse(cru)
    return valido(o) ? { ...RESPOSTAS_VAZIAS, ...o } : null
  } catch {
    return null
  }
}

export function gravarRespostas(arm: Armazenamento | null, chave: string, r: RespostasQuestionario): boolean {
  if (!arm) return false
  try {
    arm.setItem(chave, JSON.stringify(r))
    return true
  } catch {
    return false
  }
}

/** Grava, na chave do caso, as respostas que a tela está mostrando — não as de
 *  `questionario_atual`, que outra aba pode ter mudado depois (revisão final). */
export function vincularAoCaso(arm: Armazenamento | null, caseId: string, r: RespostasQuestionario): boolean {
  return gravarRespostas(arm, chaveDoCaso(caseId), r)
}

export function apagarRespostas(arm: Armazenamento | null, caseId: string): void {
  if (!arm) return
  for (const chave of [chaveDoCaso(caseId), CHAVE_ATUAL]) {
    try {
      arm.removeItem(chave)
    } catch {
      /* bloqueado: nada a apagar */
    }
  }
}

const dois = (n: number) => String(n).padStart(2, '0')

/** A data de hoje no relógio local — nunca `toISOString()`, que é UTC. */
export function hojeLocal(agora: Date): string {
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`
}

function diaUtc(data: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return null
  const [a, m, d] = data.split('-').map(Number)
  const t = Date.UTC(a, m - 1, d)
  const dt = new Date(t)
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? t : null
}

/** Dias de hoje até a data-limite: 0 é hoje (ainda vale), negativo é vencido, null é inválida. */
export function diasAteDataLimite(dataLimite: string, agora: Date): number | null {
  const limite = diaUtc(dataLimite)
  const hoje = diaUtc(hojeLocal(agora))
  if (limite === null || hoje === null) return null
  return Math.round((limite - hoje) / 86_400_000)
}

/**
 * Erro da data-limite, ou null. Além de data válida: nunca antes do dia da infração
 * (quando `dataInfracao` traz um dia; o questionário ainda não o tem) nem mais de um
 * ano depois de hoje — prazo real é de 30 a 60 dias da notificação, e o teto conta de
 * hoje porque a de penalidade pode chegar mais de um ano depois da infração. A Edge
 * aplica a mesma regra (`supabase/functions/form-submit/campos.ts`).
 */
export function erroDaDataLimite(dataLimite: string, dataInfracao: string, agora: Date): string | null {
  const limite = diaUtc(dataLimite)
  if (limite === null) return 'Informe a data que está impressa na notificação.'
  const teto = Date.UTC(agora.getFullYear() + 1, agora.getMonth(), agora.getDate())
  if (limite > teto) return 'Confira a data-limite impressa na notificação: ela não fica a mais de um ano de hoje.'
  const infracao = diaUtc(dataInfracao.slice(0, 10))
  if (infracao !== null && limite < infracao) return 'A data-limite não pode ser anterior à data da infração.'
  return null
}

export function erroDoPasso(passo: 1 | 2 | 3 | 4 | 5, r: RespostasQuestionario, agora: Date = new Date()): string | null {
  switch (passo) {
    case 1:
      return r.estagio ? null : 'Escolha o estágio do seu caso.'
    case 2:
      return erroDaDataLimite(r.data_limite, '', agora)
    case 3:
      return r.cliente_conduzia ? null : 'Marque uma das opções.'
    case 4:
      if (!r.multa_de_radar) return 'Marque uma das opções.'
      if (r.multa_de_radar === 'sim' &&
          [r.velocidade_permitida, r.velocidade_aferida, r.velocidade_considerada].some(velocidadeAltaDemais)) {
        return `Confira as velocidades: acima de ${VELOCIDADE_MAXIMA} km/h não passa por um caso real.`
      }
      if (r.multa_de_radar === 'sim' && consideradaMaiorQueAferida(r.velocidade_aferida, r.velocidade_considerada)) {
        return 'A velocidade considerada não pode ser maior que a aferida. Confira os números no auto.'
      }
      return null
    case 5:
      if (!r.versao) return 'Escolha uma das opções.'
      if (r.versao === 'propria' && !r.justificativa.trim()) {
        return 'Conte o que aconteceu ou escolha a defesa pelos dados do auto.'
      }
      return null
  }
}

export type CamposDoQuestionarioNoFormulario = {
  estagio: string; data_limite: string; cliente_conduzia: string; amparoLegal: string; codigoEnquadramento: string
  velocidade_permitida: string; velocidade_aferida: string; velocidade_considerada: string
  versao: string; justificativa: string
}

/** Os nomes são os do `FormData` de `Form.tsx`. */
export function paraCamposDoFormulario(r: RespostasQuestionario): CamposDoQuestionarioNoFormulario {
  return {
    estagio: r.estagio,
    data_limite: r.data_limite,
    cliente_conduzia: r.cliente_conduzia,
    amparoLegal: r.amparo_legal,
    codigoEnquadramento: r.codigo_enquadramento,
    velocidade_permitida: r.velocidade_permitida,
    velocidade_aferida: r.velocidade_aferida,
    velocidade_considerada: r.velocidade_considerada,
    versao: r.versao,
    justificativa: r.versao === 'propria' ? r.justificativa : '',
  }
}

/** O rascunho do formulário é mais recente e prevalece — mas só campo preenchido:
 *  um rascunho de antes do questionário não apaga as respostas com ''. Num par
 *  ([amparo, código]), quem traz o primeiro traz o segundo, mesmo vazio: o amparo
 *  livre do rascunho não pode herdar o código do questionário (spec 2026-10-15). */
export function mesclarComRascunho<T extends object>(
  base: T,
  rascunho: Partial<T> | null,
  pares: readonly (readonly [keyof T, keyof T])[] = [],
): T {
  if (!rascunho) return base
  const saida = { ...base } as Record<string, unknown>
  for (const [k, v] of Object.entries(rascunho)) {
    if (typeof v === 'string' && v !== '') saida[k] = v
  }
  for (const [primeiro, segundo] of pares) {
    const valor = rascunho[primeiro]
    if (typeof valor === 'string' && valor !== '') {
      const par = rascunho[segundo]
      saida[segundo as string] = typeof par === 'string' ? par : ''
    }
  }
  return saida as T
}

export type Tela = 1 | 2 | 3 | 4 | 5 | 'resumo' | 'vencido'

/** Onde o cliente retoma o questionário (spec §6.1): o primeiro passo incompleto; com
 *  a data-limite vencida, a tela de prazo vencido; com tudo respondido, o resumo. */
export function telaInicial(r: RespostasQuestionario, agora: Date): Tela {
  if (erroDoPasso(1, r)) return 1
  if (erroDoPasso(2, r, agora)) return 2
  if ((diasAteDataLimite(r.data_limite, agora) ?? 0) < 0) return 'vencido'
  for (const passo of [3, 4, 5] as const) if (erroDoPasso(passo, r)) return passo
  return 'resumo'
}

const dataBr = (iso: string) => iso.split('-').reverse().join('/')

export function textoDoPrazo(dias: number, dataLimite: string): string {
  if (dias === 0) return 'a data-limite é hoje'
  if (dias === 1) return `falta 1 dia para a data-limite (${dataBr(dataLimite)})`
  return `faltam ${dias} dias para a data-limite (${dataBr(dataLimite)})`
}
