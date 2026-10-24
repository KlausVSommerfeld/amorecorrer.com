import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// O index.ts não roda no `node --test` (Deno.serve), então a costura é conferida
// no fonte, como o `form-submit/ordem.test.ts` faz.
const fonte = readFileSync(new URL('./index.ts', import.meta.url), 'utf8')

test('origem e limite antes de ler o corpo', () => {
  const corpo = fonte.indexOf('req.json()')
  assert.ok(corpo > 0)
  assert.ok(fonte.indexOf('originAllowed(') > 0 && fonte.indexOf('originAllowed(') < corpo)
  assert.ok(fonte.indexOf('passaNoLimite(') > 0 && fonte.indexOf('passaNoLimite(') < corpo)
})

test('limite de 10 leituras por hora e corpo de até 6 MB', () => {
  assert.match(fonte, /createRateLimiter\(3_600_000, 10\)/)
  assert.match(fonte, /6 \* 1024 \* 1024/)
})

test('o log nunca leva a leitura nem as imagens', () => {
  const linhas = fonte.split('\n').filter((l) => l.includes('console.'))
  assert.ok(linhas.length > 0)
  for (const linha of linhas) assert.doesNotMatch(linha, /\bleitura\b|content|b64/, linha.trim())
})

test('nada de banco nem Storage', () => {
  assert.doesNotMatch(fonte, /supabase-js|createClient|storage/)
})

// Revisão final: o X-Forwarded-For pode ser forjado e o saldo da DeepSeek é o mesmo do
// pipeline. Um teto por instância, sem chave de IP, limita o estrago de quem forjar.
test('teto global de 300 leituras por hora por instância, antes de ler o corpo', () => {
  assert.match(fonte, /const passaNoTetoGlobal = createRateLimiter\(3_600_000, 300\)/)
  assert.match(fonte, /passaNoTetoGlobal\("todas"\)/)
  assert.ok(fonte.indexOf('passaNoTetoGlobal("todas")') < fonte.indexOf('req.json()'))
})
