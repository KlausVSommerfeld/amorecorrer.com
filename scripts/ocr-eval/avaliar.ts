/*
 * Eval da leitura da notificação contra gabaritos conferidos à mão (spec
 * 2026-10-23, §8.2). Chama o mesmo prompt e o mesmo normalizador da Edge.
 *
 * Uso: node --env-file=.env scripts/ocr-eval/avaliar.ts <saida do preparar.py>
 *
 * Imprime só nomes de campo e contagens, nunca valor lido ou esperado. Sai com
 * código 1 se algum campo for inventado (o gabarito diz null e a leitura trouxe).
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { lerNotificacao } from '../../supabase/functions/ler-notificacao/leitura.ts'
import { compararLeitura, relatorio, somar, type Resultado } from '../lib/ocr-eval.ts'

const pasta = process.argv[2]
const apiKey = process.env.DEEPSEEK_API_KEY
if (!pasta || !apiKey) {
  console.error('Uso: node --env-file=.env scripts/ocr-eval/avaliar.ts <pasta>  (precisa de DEEPSEEK_API_KEY)')
  process.exit(2)
}

const comparacoes: Record<string, Resultado>[] = []
const tokens: { n: string; entrada: number; saida: number }[] = []
const inventados: string[] = []

for (const n of readdirSync(pasta, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()) {
  const dir = join(pasta, n)
  const imagens = readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort()
    .map((f) => readFileSync(join(dir, f)).toString('base64'))
  const gabarito = JSON.parse(readFileSync(join(dir, 'gabarito.json'), 'utf8'))
  const r = await lerNotificacao(imagens, { fetch, apiKey })
  if (!r.ok) {
    console.log(`${n}: falhou (${r.status} ${r.erro})`)
    continue
  }
  const c = compararLeitura(gabarito, r.leitura)
  comparacoes.push(c)
  tokens.push({ n, entrada: r.uso.entrada, saida: r.uso.saida })
  for (const [campo, res] of Object.entries(c)) if (res === 'inventado') inventados.push(`${n}.${campo}`)
  console.log(`${n}: ${imagens.length} imagem(ns), ${r.uso.entrada} + ${r.uso.saida} tokens`)
}

console.log('\nPor campo (acertos / campos com valor no gabarito):')
console.log(relatorio(somar(comparacoes)))
if (tokens.length) {
  const media = (k: 'entrada' | 'saida') => Math.round(tokens.reduce((s, t) => s + t[k], 0) / tokens.length)
  console.log(`\nTokens por notificação, em média: ${media('entrada')} de entrada, ${media('saida')} de saída`)
}
console.log(inventados.length ? `\nINVENTADOS: ${inventados.join(', ')}` : '\nNenhum campo inventado.')
process.exit(inventados.length ? 1 : 0)
