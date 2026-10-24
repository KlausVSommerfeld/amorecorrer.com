import test from 'node:test'
import assert from 'node:assert/strict'
import { LADO_MAXIMO, MAX_BYTES_ARQUIVO, MAX_PAGINAS, classificarArquivos, dimensoesReduzidas, mensagemDaLeitura } from './anexos.ts'

const foto = { type: 'image/jpeg', size: 3_000_000 }
const pdf = { type: 'application/pdf', size: 500_000 }

test('limites da spec', () => {
  assert.equal(MAX_BYTES_ARQUIVO, 20 * 1024 * 1024)
  assert.equal(LADO_MAXIMO, 1600)
  assert.equal(MAX_PAGINAS, 4)
})

test('fotos e PDF', () => {
  assert.deepEqual(classificarArquivos([foto]), { ok: true, tipo: 'fotos' })
  assert.deepEqual(classificarArquivos([foto, foto, foto, foto]), { ok: true, tipo: 'fotos' })
  assert.deepEqual(classificarArquivos([pdf]), { ok: true, tipo: 'pdf' })
  assert.deepEqual(classificarArquivos([{ type: 'image/heic', size: 2_000_000 }]), { ok: true, tipo: 'fotos' })
  // O Chrome no Windows não dá tipo ao HEIC: tenta, e a decodificação diz se falhar.
  assert.deepEqual(classificarArquivos([{ type: '', size: 2_000_000 }]), { ok: true, tipo: 'fotos' })
})

test('recusas', () => {
  for (const s of [[], [foto, foto, foto, foto, foto], [pdf, pdf], [pdf, foto], [{ type: 'text/plain', size: 10 }]]) {
    assert.deepEqual(classificarArquivos(s), { ok: false, erro: 'Envie até 4 fotos ou 1 PDF.' }, JSON.stringify(s))
  }
  assert.deepEqual(classificarArquivos([{ type: 'image/heic', size: 21_000_000 }]),
    { ok: false, erro: 'Este arquivo passa de 20 MB. Tire uma foto nova ou envie um print da tela.' })
  assert.equal(classificarArquivos([{ type: 'image/jpeg', size: MAX_BYTES_ARQUIVO }]).ok, true)
})

test('redução', () => {
  assert.deepEqual(dimensoesReduzidas(4000, 3000), { largura: 1600, altura: 1200 })
  assert.deepEqual(dimensoesReduzidas(3000, 4000), { largura: 1200, altura: 1600 })
  assert.deepEqual(dimensoesReduzidas(800, 600), { largura: 800, altura: 600 })
  assert.deepEqual(dimensoesReduzidas(4032, 3023), { largura: 1600, altura: 1200 })
  assert.deepEqual(dimensoesReduzidas(1000, 500, 400), { largura: 400, altura: 200 })
})

test('mensagens', () => {
  assert.equal(mensagemDaLeitura(422, 'notificacoes_diferentes'), 'Envie uma notificação por vez.')
  assert.equal(mensagemDaLeitura(422, 'nao_e_notificacao'), 'Não reconhecemos uma notificação de trânsito nesta imagem.')
  assert.equal(mensagemDaLeitura(400), 'Envie até 4 fotos ou 1 PDF.')
  assert.equal(mensagemDaLeitura(413), 'Envie até 4 fotos ou 1 PDF.')
  assert.equal(mensagemDaLeitura(429), 'Muitas tentativas. Preencha à mão ou tente mais tarde.')
  assert.equal(mensagemDaLeitura(502), 'Não conseguimos ler agora. Tente de novo ou preencha à mão.')
  assert.equal(mensagemDaLeitura(504), 'Não conseguimos ler agora. Tente de novo ou preencha à mão.')
  assert.equal(mensagemDaLeitura(0), 'Não conseguimos ler agora. Tente de novo ou preencha à mão.')
  assert.equal(mensagemDaLeitura(403), 'Não conseguimos ler agora. Tente de novo ou preencha à mão.')
})
