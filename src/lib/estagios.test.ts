import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  DEFESA_PREVIA, ESTAGIOS, RECURSO_JARI, notificacaoDePenalidade, regraDosIdentificadores
} from './estagios.ts'

// CLAUDE.md: mudar este texto sem mudar peca.py faz toda peça sair sem destinatário.
test('os rótulos batem byte a byte com DEFESA_PREVIA e RECURSO_JARI do peca.py', () => {
  const peca = readFileSync(new URL('../../pipeline/peca.py', import.meta.url), 'utf8')
  assert.ok(peca.includes(`DEFESA_PREVIA = "${DEFESA_PREVIA}"`))
  assert.ok(peca.includes(`RECURSO_JARI = "${RECURSO_JARI}"`))
  assert.deepEqual(ESTAGIOS.map((e) => e.valor), [DEFESA_PREVIA, RECURSO_JARI])
})

test('o nº da notificação de penalidade só vale no recurso à JARI', () => {
  assert.equal(notificacaoDePenalidade(RECURSO_JARI, ' P987 '), 'P987')
  assert.equal(notificacaoDePenalidade(DEFESA_PREVIA, 'P987'), '')
  assert.equal(notificacaoDePenalidade('', 'P987'), '')
})

test('a regra dos identificadores só cita o campo que está na tela', () => {
  assert.match(regraDosIdentificadores(RECURSO_JARI), /um destes três: nº do auto, nº da notificação ou o RENAINF/)
  assert.match(regraDosIdentificadores(DEFESA_PREVIA), /um destes dois: nº do auto ou o RENAINF/)
  assert.doesNotMatch(regraDosIdentificadores(''), /notificação/)
})
