import test from 'node:test'
import assert from 'node:assert/strict'
import { compararLeitura, relatorio, somar, type Placar } from './ocr-eval.ts'

test('acerto, erro, omitido e inventado, campo a campo', () => {
  const gabarito = { placa: 'ABC1234', local: 'Av. A', renainf: null, cep_proprietario: '01310100', velocidade_aferida: null }
  const leitura = { placa: 'ABC1234', local: 'Av. B', renainf: '123', cep_proprietario: null, velocidade_aferida: null }
  assert.deepEqual(compararLeitura(gabarito, leitura), {
    placa: 'acerto', local: 'erro', renainf: 'inventado', cep_proprietario: 'omitido', velocidade_aferida: 'ausente',
  })
})

test('campo que falta no gabarito não entra na conta', () => {
  assert.deepEqual(compararLeitura({ placa: 'ABC1234' }, { placa: 'ABC1234', local: 'Av. A' }), { placa: 'acerto' })
})

test('somar por campo e relatório sem valores', () => {
  const placar: Placar = somar([
    { placa: 'acerto', renainf: 'inventado' },
    { placa: 'erro', renainf: 'ausente' },
    { placa: 'acerto', renainf: 'ausente' },
  ])
  assert.deepEqual(placar.placa, { acerto: 2, erro: 1, omitido: 0, inventado: 0, ausente: 0 })
  assert.deepEqual(placar.renainf, { acerto: 0, erro: 0, omitido: 0, inventado: 1, ausente: 2 })
  const texto = relatorio(placar)
  assert.match(texto, /placa\s+2\/3\s+67%/)
  assert.match(texto, /renainf\s+0\/0\s+—\s+.*inventados 1/)
  assert.doesNotMatch(texto, /ABC1234/)
})
