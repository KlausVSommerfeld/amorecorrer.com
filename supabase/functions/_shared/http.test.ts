import test from 'node:test'
import assert from 'node:assert/strict'
import { bad, buildCorsHeaders, createRateLimiter, getAllowedOrigins, json, originAllowed, PREFLIGHT_HEADERS } from './http.ts'

test('lista vazia bloqueia tudo', () => {
  assert.deepEqual(getAllowedOrigins(''), [])
  assert.equal(originAllowed('http://localhost:4173', []), false)
})

test('lista com espaços e vírgulas sobrando', () => {
  const l = getAllowedOrigins(' https://a.com , ,https://b.com ')
  assert.deepEqual(l, ['https://a.com', 'https://b.com'])
  assert.equal(originAllowed('https://b.com', l), true)
  assert.equal(originAllowed(null, l), false)
})

test('CORS devolve a origem só se estiver na lista', () => {
  assert.equal(buildCorsHeaders('https://a.com', ['https://a.com'])['Access-Control-Allow-Origin'], 'https://a.com')
  assert.equal(buildCorsHeaders('https://x.com', ['https://a.com'])['Access-Control-Allow-Origin'], 'null')
  assert.equal(buildCorsHeaders(null, ['https://a.com'])['Access-Control-Allow-Origin'], 'null')
})

test('preflight: curinga, POST e os quatro cabeçalhos de hoje', () => {
  assert.deepEqual(PREFLIGHT_HEADERS, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, X-Client-Info',
  })
})

test('limitador: max por janela, janela nova zera, ip nulo passa', () => {
  const passa = createRateLimiter(60_000, 2)
  assert.equal(passa('1.1.1.1', 0), true)
  assert.equal(passa('1.1.1.1', 1), true)
  assert.equal(passa('1.1.1.1', 2), false)
  assert.equal(passa('2.2.2.2', 2), true)
  assert.equal(passa('1.1.1.1', 60_002), true)
  assert.equal(passa(null, 3), true)
})

test('limitadores diferentes não dividem a contagem', () => {
  const a = createRateLimiter(60_000, 1)
  const b = createRateLimiter(60_000, 1)
  assert.equal(a('1.1.1.1', 0), true)
  assert.equal(b('1.1.1.1', 0), true)
})

test('bad: corpo e cabeçalho da origem por cima do curinga', async () => {
  const r = bad('Rate limit exceeded', 429, { 'Access-Control-Allow-Origin': 'https://a.com' })
  assert.equal(r.status, 429)
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://a.com')
  assert.equal(r.headers.get('Content-Type'), 'application/json')
  assert.deepEqual(await r.json(), { ok: false, error: 'Rate limit exceeded' })
})

test('json: 200 por padrão, curinga sem cabeçalho de origem', async () => {
  const r = json({ ok: true })
  assert.equal(r.status, 200)
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*')
  assert.deepEqual(await r.json(), { ok: true })
})
