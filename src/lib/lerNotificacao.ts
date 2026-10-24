import { getAuthHeaders } from './auth'
import { mensagemDaLeitura } from './anexos'
import type { Leitura } from './notificacao'

// A Edge espera o DeepSeek por até 30 s; aqui sobra folga para o envio das fotos.
const PRAZO_MS = 40_000

export type RespostaDaLeitura = { ok: true; leitura: Leitura } | { ok: false; mensagem: string }

/** POST à Edge `ler-notificacao` (spec 2026-10-23, §5). Nunca lança: falha vira mensagem. */
export async function lerNotificacao(imagens: string[], opcoes: { signal?: AbortSignal } = {}): Promise<RespostaDaLeitura> {
  const endpoint = import.meta.env.VITE_LER_NOTIFICACAO_URL as string | undefined
  if (!endpoint) return { ok: false, mensagem: mensagemDaLeitura(0) }

  // Controller à mão: AbortSignal.any/timeout faltam em iPhones anteriores ao iOS 17.4.
  const controller = new AbortController()
  const relogio = window.setTimeout(() => controller.abort(), PRAZO_MS)
  const repassar = () => controller.abort()
  opcoes.signal?.addEventListener('abort', repassar)
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ imagens }),
      signal: controller.signal,
    })
    const corpo = (await res.json().catch(() => null)) as { ok?: boolean; leitura?: Leitura; error?: string } | null
    if (res.ok && corpo?.ok && corpo.leitura) return { ok: true, leitura: corpo.leitura }
    return { ok: false, mensagem: mensagemDaLeitura(res.ok ? 502 : res.status, corpo?.error) }
  } catch {
    return { ok: false, mensagem: mensagemDaLeitura(0) }
  } finally {
    window.clearTimeout(relogio)
    opcoes.signal?.removeEventListener('abort', repassar)
  }
}
