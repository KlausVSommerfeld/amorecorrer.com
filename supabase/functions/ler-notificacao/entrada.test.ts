import test from 'node:test'
import assert from 'node:assert/strict'
import { MAX_BYTES_IMAGEM, MAX_IMAGENS, validarEntrada } from './entrada.ts'

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]).toString('base64')
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64')

test('limites da spec', () => {
  assert.equal(MAX_IMAGENS, 4)
  assert.equal(MAX_BYTES_IMAGEM, 1_048_576)
})

test('1 a 4 JPEGs passam', () => {
  assert.deepEqual(validarEntrada({ imagens: [JPEG] }), { ok: true, imagens: [JPEG] })
  assert.equal(validarEntrada({ imagens: [JPEG, JPEG, JPEG, JPEG] }).ok, true)
})

test('forma errada é 400', () => {
  for (const c of [null, {}, { imagens: [] }, { imagens: 'x' }, { imagens: [1] },
                   { imagens: [JPEG, JPEG, JPEG, JPEG, JPEG] }, { imagens: [PNG] }, { imagens: [''] },
                   { imagens: ['não é base64!'] }, { imagens: [`data:image/jpeg;base64,${JPEG}`] }]) {
    assert.deepEqual(validarEntrada(c), { ok: false, status: 400, erro: 'formato' }, JSON.stringify(c)?.slice(0, 60))
  }
})

test('imagem de exatamente 1 MB passa; acima é 413', () => {
  const exata = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(1_048_576 - 3)]).toString('base64')
  assert.equal(validarEntrada({ imagens: [exata] }).ok, true)
  const grande = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(1_048_576)]).toString('base64')
  assert.deepEqual(validarEntrada({ imagens: [grande] }), { ok: false, status: 413, erro: 'tamanho' })
})
