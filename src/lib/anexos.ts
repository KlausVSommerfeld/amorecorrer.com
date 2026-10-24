/*
 * Anexos da página /notificacao (spec 2026-10-23, §4.1 e §6.1): o que o cliente
 * pode escolher, o tamanho a que cada foto é reduzida e a mensagem de cada falha
 * da leitura. Puro: o trabalho com canvas e pdf.js fica em `imagens.ts`.
 */

export const MAX_BYTES_ARQUIVO = 20 * 1024 * 1024
export const LADO_MAXIMO = 1600
export const MAX_PAGINAS = 4
const MAX_FOTOS = 4

export type Selecao = { ok: true; tipo: 'fotos' | 'pdf' } | { ok: false; erro: string }

const ERRO_SELECAO = 'Envie até 4 fotos ou 1 PDF.'
const ERRO_TAMANHO = 'Este arquivo passa de 20 MB. Tire uma foto nova ou envie um print da tela.'

// Tipo vazio conta como foto: o Chrome no Windows não dá tipo ao HEIC, e a
// decodificação, depois, diz se não conseguiu abrir.
const eFoto = (type: string) => type === '' || type.startsWith('image/')

/** Um PDF sozinho, ou de 1 a 4 fotos. */
export function classificarArquivos(arquivos: readonly { type: string; size: number }[]): Selecao {
  if (arquivos.some((a) => a.size > MAX_BYTES_ARQUIVO)) return { ok: false, erro: ERRO_TAMANHO }
  if (arquivos.length === 1 && arquivos[0].type === 'application/pdf') return { ok: true, tipo: 'pdf' }
  if (arquivos.length >= 1 && arquivos.length <= MAX_FOTOS && arquivos.every((a) => eFoto(a.type))) {
    return { ok: true, tipo: 'fotos' }
  }
  return { ok: false, erro: ERRO_SELECAO }
}

/** Mantém a proporção e nunca amplia. */
export function dimensoesReduzidas(largura: number, altura: number, maximo = LADO_MAXIMO): { largura: number; altura: number } {
  const escala = Math.min(1, maximo / Math.max(largura, altura))
  return { largura: Math.round(largura * escala), altura: Math.round(altura * escala) }
}

/** Toda mensagem leva ao preenchimento à mão, que a página oferece junto. */
export function mensagemDaLeitura(status: number, erro?: string): string {
  if (status === 422 && erro === 'notificacoes_diferentes') return 'Envie uma notificação por vez.'
  if (status === 422) return 'Não reconhecemos uma notificação de trânsito nesta imagem.'
  if (status === 400 || status === 413) return ERRO_SELECAO
  if (status === 429) return 'Muitas tentativas. Preencha à mão ou tente mais tarde.'
  return 'Não conseguimos ler agora. Tente de novo ou preencha à mão.'
}
