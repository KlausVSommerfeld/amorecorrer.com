import test from 'node:test'
import assert from 'node:assert/strict'
import { CAMPOS_DA_LEITURA, normalizarLeitura } from './leitura.ts'

// Relógio fixo: a faixa da data-limite e o "não no futuro" dependem de hoje.
const AGORA = new Date('2026-10-23T15:00:00Z')

test('os 22 campos do contrato, na ordem da spec', () => {
  assert.deepEqual(CAMPOS_DA_LEITURA, [
    'tipo_notificacao', 'data_limite', 'orgao_autuador', 'auto_infracao', 'placa', 'marca_modelo_especie',
    'data_hora', 'local', 'renainf', 'expedida_em', 'codigo_infracao', 'amparo_legal', 'descricao_infracao',
    'velocidade_permitida', 'velocidade_aferida', 'velocidade_considerada', 'medidor_numero_serie',
    'medidor_numero_inmetro', 'medidor_numero_certificado', 'nome_proprietario', 'endereco_proprietario',
    'cep_proprietario',
  ])
})

test('campos ausentes, vazios ou de outro tipo viram null', () => {
  const l = normalizarLeitura({ placa: '', local: '   ', orgao_autuador: {}, renainf: ['x'], auto_infracao: true }, AGORA)
  for (const c of CAMPOS_DA_LEITURA) assert.equal(l[c], null, c)
  assert.deepEqual(Object.keys(l), [...CAMPOS_DA_LEITURA])
})

test('campo fora do contrato não passa', () => {
  const l = normalizarLeitura({ e_notificacao: true, cpf: '12345678900' }, AGORA) as Record<string, unknown>
  assert.equal('e_notificacao' in l, false)
  assert.equal('cpf' in l, false)
})

test('tipo de notificação', () => {
  assert.equal(normalizarLeitura({ tipo_notificacao: 'Autuação' }, AGORA).tipo_notificacao, 'autuacao')
  assert.equal(normalizarLeitura({ tipo_notificacao: 'penalidade' }, AGORA).tipo_notificacao, 'penalidade')
  assert.equal(normalizarLeitura({ tipo_notificacao: 'multa' }, AGORA).tipo_notificacao, null)
})

test('data-limite', () => {
  const n = (v: unknown) => normalizarLeitura({ data_limite: v }, AGORA).data_limite
  assert.equal(n('20/11/2026'), '2026-11-20')
  assert.equal(n('2026-11-20'), '2026-11-20')
  assert.equal(n('20/11/26'), '2026-11-20')
  assert.equal(n(' 20/11/2026 '), '2026-11-20')
  assert.equal(n('01/09/2026'), '2026-09-01') // vencida, dentro da faixa: passa
  assert.equal(n('31/02/2026'), null)
  assert.equal(n('20/11/2062'), null) // ano lido errado
  assert.equal(n('20/11/2024'), null)
  assert.equal(n('novembro'), null)
})

test('data e hora', () => {
  const n = (v: unknown) => normalizarLeitura({ data_hora: v }, AGORA).data_hora
  assert.equal(n('14/08/2026 07:42'), '2026-08-14T07:42')
  assert.equal(n('14/08/2026 às 07h42'), '2026-08-14T07:42')
  assert.equal(n('14/08/2026 7:42'), '2026-08-14T07:42')
  assert.equal(n('2026-08-14T07:42'), '2026-08-14T07:42')
  assert.equal(n('14/08/2026'), null)
  assert.equal(n('14/08/2026 25:10'), null)
  assert.equal(n('14/08/2026 07:60'), null)
  assert.equal(n('14/12/2026 07:42'), null) // no futuro
})

test('expedida em', () => {
  assert.equal(normalizarLeitura({ expedida_em: '20/08/2026' }, AGORA).expedida_em, '2026-08-20')
  assert.equal(normalizarLeitura({ expedida_em: '20/12/2026' }, AGORA).expedida_em, null)
})

test('placa antiga e Mercosul', () => {
  const n = (v: unknown) => normalizarLeitura({ placa: v }, AGORA).placa
  assert.equal(n('abc-1234'), 'ABC1234')
  assert.equal(n('ABC 1D23'), 'ABC1D23')
  assert.equal(n('AB1234'), null)
  assert.equal(n('ABCD123'), null)
})

test('velocidades: número ou texto, 1 a 400', () => {
  const n = (v: unknown) => normalizarLeitura({ velocidade_aferida: v }, AGORA).velocidade_aferida
  assert.equal(n(97), '97')
  assert.equal(n('97 km/h'), '97')
  assert.equal(n('97km/h'), '97')
  assert.equal(n('097'), '97')
  assert.equal(n('400'), '400')
  assert.equal(n('0'), null)
  assert.equal(n('401'), null)
  assert.equal(n('9,7'), null)
  assert.equal(n(97.5), null)
})

test('código da infração nos três formatos', () => {
  const n = (v: unknown) => normalizarLeitura({ codigo_infracao: v }, AGORA).codigo_infracao
  assert.equal(n('7455-0'), '7455-0')
  assert.equal(n('745-50'), '7455-0')
  assert.equal(n('74550'), '7455-0')
  assert.equal(n(74550), '7455-0')
  assert.equal(n('7455 - 0'), '7455-0')
  assert.equal(n('Art. 218'), null)
  assert.equal(n('123'), null)
  assert.equal(n('7455-0 7463-0'), null)
})

test('CEP e medidor', () => {
  const l = normalizarLeitura({ cep_proprietario: '01310-100', medidor_numero_serie: 'fsc-s 3924',
    medidor_numero_inmetro: 10416773, medidor_numero_certificado: 'nº 13.785.621' }, AGORA)
  assert.equal(l.cep_proprietario, '01310100')
  assert.equal(l.medidor_numero_serie, 'FSC-S3924')
  assert.equal(l.medidor_numero_inmetro, '10416773')
  assert.equal(l.medidor_numero_certificado, '13785621')
  assert.equal(normalizarLeitura({ medidor_numero_inmetro: '123' }, AGORA).medidor_numero_inmetro, null)
  assert.equal(normalizarLeitura({ medidor_numero_certificado: '123456789' }, AGORA).medidor_numero_certificado, null)
  assert.equal(normalizarLeitura({ cep_proprietario: '1310-100' }, AGORA).cep_proprietario, null)
  assert.equal(normalizarLeitura({ medidor_numero_serie: 'X'.repeat(31) }, AGORA).medidor_numero_serie, null)
})

test('texto: limpeza e teto', () => {
  assert.equal(normalizarLeitura({ local: '  Av. das\nAméricas,\t 500 ' }, AGORA).local, 'Av. das Américas, 500')
  assert.equal(normalizarLeitura({ local: 'x\u0000y' }, AGORA).local, 'xy')
  assert.equal(normalizarLeitura({ auto_infracao: 'A'.repeat(30) }, AGORA).auto_infracao, 'A'.repeat(30))
  assert.equal(normalizarLeitura({ auto_infracao: 'A'.repeat(31) }, AGORA).auto_infracao, null)
  assert.equal(normalizarLeitura({ descricao_infracao: 'd'.repeat(301) }, AGORA).descricao_infracao, null)
  assert.equal(normalizarLeitura({ renainf: 123456789 }, AGORA).renainf, '123456789')
})
