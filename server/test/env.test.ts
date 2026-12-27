// Rodar com `npm test --prefix server`.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { carregarEnv } from '../src/env.ts'

function rodar(arquivos: Record<string, string>, ambiente: Record<string, string> = {}) {
  const raiz = mkdtempSync(path.join(tmpdir(), 'env-'))
  try {
    for (const [nome, texto] of Object.entries(arquivos)) writeFileSync(path.join(raiz, nome), texto)
    const alvo = { ...ambiente }
    carregarEnv(raiz, alvo)
    return alvo
  } finally {
    rmSync(raiz, { recursive: true, force: true })
  }
}

test('.env.local ganha do .env, e o que só está num dos dois entra', () => {
  assert.deepEqual(rodar({ '.env': 'A=web\nB=web', '.env.local': 'A=local\nC=local' }),
    { A: 'local', B: 'web', C: 'local' })
})

test('variável real do ambiente ganha dos dois arquivos (#26)', () => {
  assert.deepEqual(rodar({ '.env': 'A=web', '.env.local': 'A=local' }, { A: 'real' }), { A: 'real' })
})

test('sem arquivo nenhum, o ambiente fica como está', () => {
  assert.deepEqual(rodar({}, { A: 'real' }), { A: 'real' })
})

test('DOTENV_CONFIG_PATH aponta o único arquivo lido', () => {
  const r = rodar({ '.env': 'A=web', 'outro.env': 'B=outro' }, { DOTENV_CONFIG_PATH: 'outro.env' })
  assert.deepEqual(r, { DOTENV_CONFIG_PATH: 'outro.env', B: 'outro' })
})
