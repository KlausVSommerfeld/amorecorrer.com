import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CHAVE_NOTIFICACAO_ATUAL, IDENTIFICADORES, apagarLeitura, aplicarLeitura, camposDaLeitura, chaveDaNotificacao,
  descartarLeitura, gravarLeituraGuardada,
  lerLeituraGuardada, mesclarLeitura, respostasDaLeitura, veioDaLeitura, vincularLeituraAoCaso, type Leitura,
} from './notificacao.ts'
import { DEFESA_PREVIA, RECURSO_JARI } from './estagios.ts'
import { RESPOSTAS_VAZIAS, type Armazenamento } from './questionario.ts'
import type { Enquadramento } from './enquadramentos.ts'

class Memoria implements Armazenamento {
  m = new Map<string, string>()
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null }
  setItem(k: string, v: string) { this.m.set(k, v) }
  removeItem(k: string) { this.m.delete(k) }
}
class Quebrado implements Armazenamento {
  getItem(): string | null { throw new Error('bloqueado') }
  setItem(): void { throw new Error('bloqueado') }
  removeItem(): void { throw new Error('bloqueado') }
}

const ITENS: Enquadramento[] = [
  { codigo: '7455-0', descricao: 'Transitar em velocidade superior à máxima permitida em até 20%', dispositivo: 'art. 218, I', gravidade: 'Média' },
  { codigo: '5185-1', descricao: 'Conduzir motocicleta sem capacete', dispositivo: 'art. 244, I', gravidade: 'Gravíssima' },
]

const LEITURA_VAZIA: Leitura = {
  tipo_notificacao: null, data_limite: null, orgao_autuador: null, auto_infracao: null, placa: null,
  marca_modelo_especie: null, data_hora: null, local: null, renainf: null, expedida_em: null, codigo_infracao: null,
  amparo_legal: null, descricao_infracao: null, velocidade_permitida: null, velocidade_aferida: null,
  velocidade_considerada: null, medidor_numero_serie: null, medidor_numero_inmetro: null,
  medidor_numero_certificado: null, nome_proprietario: null, endereco_proprietario: null, cep_proprietario: null,
}

test('estágio pelo tipo, enquadramento pela tabela, radar pelo art. 218', () => {
  const r = respostasDaLeitura({ ...LEITURA_VAZIA, tipo_notificacao: 'penalidade', codigo_infracao: '7455-0', velocidade_aferida: '97' }, ITENS)
  assert.equal(r.estagio, RECURSO_JARI)
  assert.equal(r.amparo_legal, 'art. 218, I')
  assert.equal(r.codigo_enquadramento, '7455-0')
  assert.equal(r.multa_de_radar, 'sim')
  assert.equal(r.velocidade_aferida, '97')
  assert.equal(respostasDaLeitura({ ...LEITURA_VAZIA, tipo_notificacao: 'autuacao' }, ITENS).estagio, DEFESA_PREVIA)
})

test('outro artigo é "não"; sem código, radar em branco e amparo livre', () => {
  assert.equal(respostasDaLeitura({ ...LEITURA_VAZIA, codigo_infracao: '5185-1' }, ITENS).multa_de_radar, 'nao')
  const r = respostasDaLeitura({ ...LEITURA_VAZIA, codigo_infracao: '9999-9', amparo_legal: 'Art. 218, I' }, ITENS)
  assert.deepEqual([r.amparo_legal, r.codigo_enquadramento, r.multa_de_radar], ['Art. 218, I', '', ''])
  assert.equal(respostasDaLeitura({ ...LEITURA_VAZIA, codigo_infracao: '7455-0' }, null).codigo_enquadramento, '')
})

test('leitura vazia dá respostas vazias', () => {
  assert.deepEqual(respostasDaLeitura(LEITURA_VAZIA, ITENS), {
    estagio: '', data_limite: '', multa_de_radar: '', amparo_legal: '', codigo_enquadramento: '',
    velocidade_permitida: '', velocidade_aferida: '', velocidade_considerada: '',
  })
})

test('campos do formulário', () => {
  const c = camposDaLeitura({ ...LEITURA_VAZIA, expedida_em: '2026-08-20', local: 'Av. Brasil', nome_proprietario: 'Ana',
    endereco_proprietario: 'Rua A, 1', cep_proprietario: '01310100', medidor_numero_serie: 'FSC-S3924' })
  assert.deepEqual([c.expedidaEm, c.localSentido, c.nomeCompleto, c.endereco, c.cep, c.medidor_numero_serie, c.placa],
    ['20/08/2026', 'Av. Brasil', 'Ana', 'Rua A, 1', '01310100', 'FSC-S3924', ''])
  assert.deepEqual(Object.keys(c).sort(), [
    'autoInfracao', 'cep', 'dataHora', 'descricaoInfracao', 'endereco', 'expedidaEm', 'localSentido',
    'marcaModeloEspecie', 'medidor_numero_certificado', 'medidor_numero_inmetro', 'medidor_numero_serie',
    'nomeCompleto', 'orgaoAutuador', 'placa', 'renainf',
  ])
})

test('identificadores ganham "confira dígito a dígito"', () => {
  assert.deepEqual([...IDENTIFICADORES], ['placa', 'autoInfracao', 'medidor_numero_serie', 'medidor_numero_inmetro', 'medidor_numero_certificado'])
})

test('foto nova preserva o que o cliente editou', () => {
  const anterior = { placa: 'ABC1234', local: 'Av. A' }
  const atual = { placa: 'ABC1234', local: 'Av. A, sentido Centro', renainf: '' }
  const nova = { placa: 'ABC1D34', local: 'Av. B', renainf: '123' }
  assert.deepEqual(mesclarLeitura(atual, anterior, nova), { placa: 'ABC1D34', local: 'Av. A, sentido Centro', renainf: '123' })
})

test('primeira leitura: preenche só o vazio', () => {
  assert.deepEqual(mesclarLeitura({ placa: '', local: 'digitado' }, null, { placa: 'ABC1234', local: 'Av. B' }),
    { placa: 'ABC1234', local: 'digitado' })
})

test('valor novo vazio não apaga', () => {
  assert.deepEqual(mesclarLeitura({ placa: 'ABC1234' }, { placa: 'ABC1234' }, { placa: '' }), { placa: 'ABC1234' })
})

test('par amparo/código se move junto', () => {
  const pares = [['amparo_legal', 'codigo_enquadramento']] as const
  const anterior = { amparo_legal: 'art. 218, I', codigo_enquadramento: '7455-0' }
  const editado = { amparo_legal: 'excesso de velocidade', codigo_enquadramento: '' }
  const nova = { amparo_legal: 'art. 218, II', codigo_enquadramento: '7463-0' }
  assert.deepEqual(mesclarLeitura(editado, anterior, nova, pares), editado)
  assert.deepEqual(mesclarLeitura(anterior, anterior, nova, pares), nova)
  // Leitura nova sem código: o amparo livre lido leva o código vazio junto.
  assert.deepEqual(mesclarLeitura(anterior, anterior, { amparo_legal: 'Art. 218', codigo_enquadramento: '' }, pares),
    { amparo_legal: 'Art. 218', codigo_enquadramento: '' })
})

test('veioDaLeitura', () => {
  assert.equal(veioDaLeitura('ABC1234', 'ABC1234'), true)
  assert.equal(veioDaLeitura('ABC1235', 'ABC1234'), false)
  assert.equal(veioDaLeitura('', ''), false)
  assert.equal(veioDaLeitura('ABC1234', undefined), false)
})

test('guardar, vincular ao caso, ler e apagar', () => {
  const arm = new Memoria()
  const g = { versao_formato: 1 as const, leitura: { ...LEITURA_VAZIA, placa: 'ABC1234' }, respostas: respostasDaLeitura(LEITURA_VAZIA, null) }
  assert.equal(CHAVE_NOTIFICACAO_ATUAL, 'notificacao_atual')
  assert.equal(chaveDaNotificacao('CASO_1'), 'notificacao_CASO_1')
  assert.equal(gravarLeituraGuardada(arm, CHAVE_NOTIFICACAO_ATUAL, g), true)
  assert.equal(vincularLeituraAoCaso(arm, 'CASO_1', RESPOSTAS_VAZIAS), true)
  assert.deepEqual(lerLeituraGuardada(arm, chaveDaNotificacao('CASO_1')), g)
  apagarLeitura(arm, 'CASO_1')
  assert.equal(lerLeituraGuardada(arm, chaveDaNotificacao('CASO_1')), null)
  assert.equal(lerLeituraGuardada(arm, CHAVE_NOTIFICACAO_ATUAL), null)
})

test('leitura guardada ilegível é ausente', () => {
  const arm = new Memoria()
  for (const cru of ['{', 'null', '{"versao_formato":2}', JSON.stringify({ versao_formato: 1, leitura: { placa: 5 }, respostas: {} }),
                     JSON.stringify({ versao_formato: 1, leitura: LEITURA_VAZIA, respostas: { estagio: null } })]) {
    arm.setItem('k', cru)
    assert.equal(lerLeituraGuardada(arm, 'k'), null, cru)
  }
  assert.equal(lerLeituraGuardada(null, 'k'), null)
  assert.equal(vincularLeituraAoCaso(arm, 'CASO_2', RESPOSTAS_VAZIAS), false)
})

test('armazenamento bloqueado: nada lança', () => {
  const q = new Quebrado()
  const g = { versao_formato: 1 as const, leitura: LEITURA_VAZIA, respostas: respostasDaLeitura(LEITURA_VAZIA, null) }
  assert.equal(lerLeituraGuardada(q, 'k'), null)
  assert.equal(gravarLeituraGuardada(q, 'k', g), false)
  assert.equal(vincularLeituraAoCaso(q, 'CASO_3', RESPOSTAS_VAZIAS), false)
  assert.doesNotThrow(() => descartarLeitura(q))
  assert.doesNotThrow(() => apagarLeitura(q, 'CASO_3'))
})

// Revisão final: a leitura de uma multa largada não pode preencher o formulário de outra.
test('vincular só a leitura que combina com as respostas pagas', () => {
  const arm = new Memoria()
  const respostasA = respostasDaLeitura({ ...LEITURA_VAZIA, data_limite: '2026-11-20', codigo_infracao: '7455-0' }, ITENS)
  gravarLeituraGuardada(arm, CHAVE_NOTIFICACAO_ATUAL, { versao_formato: 1, leitura: { ...LEITURA_VAZIA, placa: 'ABC1234' }, respostas: respostasA })
  const multaB = { ...RESPOSTAS_VAZIAS, data_limite: '2026-12-05', amparo_legal: 'art. 244, I', codigo_enquadramento: '5185-1' }
  assert.equal(vincularLeituraAoCaso(arm, 'CASO_B', multaB), false)
  assert.equal(lerLeituraGuardada(arm, chaveDaNotificacao('CASO_B')), null)
  // A mesma multa, com o cliente corrigindo só a velocidade: vincula.
  const multaA = { ...RESPOSTAS_VAZIAS, ...respostasA, velocidade_permitida: '60' }
  assert.equal(vincularLeituraAoCaso(arm, 'CASO_A', multaA), true)
  // O cliente corrigiu a data-limite lida, mas o enquadramento bate: vincula.
  assert.equal(vincularLeituraAoCaso(arm, 'CASO_A2', { ...multaA, data_limite: '2026-11-21' }), true)
})

test('leitura sem data-limite nem enquadramento não tem o que contradizer', () => {
  const arm = new Memoria()
  gravarLeituraGuardada(arm, CHAVE_NOTIFICACAO_ATUAL, { versao_formato: 1, leitura: { ...LEITURA_VAZIA, placa: 'ABC1234' }, respostas: respostasDaLeitura(LEITURA_VAZIA, null) })
  assert.equal(vincularLeituraAoCaso(arm, 'CASO_C', { ...RESPOSTAS_VAZIAS, data_limite: '2026-12-05' }), true)
})

test('"Prefiro preencher à mão" descarta a leitura atual', () => {
  const arm = new Memoria()
  gravarLeituraGuardada(arm, CHAVE_NOTIFICACAO_ATUAL, { versao_formato: 1, leitura: LEITURA_VAZIA, respostas: respostasDaLeitura(LEITURA_VAZIA, null) })
  descartarLeitura(arm)
  assert.equal(lerLeituraGuardada(arm, CHAVE_NOTIFICACAO_ATUAL), null)
  assert.doesNotThrow(() => descartarLeitura(null))
})

test('primeira leitura substitui respostas antigas; as de quem dirigia e do relato ficam', () => {
  const antigas = { ...RESPOSTAS_VAZIAS, estagio: RECURSO_JARI, data_limite: '2026-10-09', amparo_legal: 'Art 218, II, CTB',
    cliente_conduzia: 'sim' as const, versao: 'propria' as const, justificativa: 'Não vi a placa.' }
  const novas = respostasDaLeitura({ ...LEITURA_VAZIA, tipo_notificacao: 'autuacao', data_limite: '2026-11-20', codigo_infracao: '7455-0' }, ITENS)
  const r = aplicarLeitura(antigas, null, novas)
  assert.deepEqual([r.estagio, r.data_limite, r.amparo_legal, r.codigo_enquadramento, r.multa_de_radar],
    [DEFESA_PREVIA, '2026-11-20', 'art. 218, I', '7455-0', 'sim'])
  assert.deepEqual([r.cliente_conduzia, r.versao, r.justificativa], ['sim', 'propria', 'Não vi a placa.'])
  // O que a leitura não trouxe continua como estava.
  assert.equal(aplicarLeitura({ ...antigas, velocidade_aferida: '91' }, null, novas).velocidade_aferida, '91')
})

test('leitura seguinte preserva o que o cliente editou', () => {
  const anterior = respostasDaLeitura({ ...LEITURA_VAZIA, data_limite: '2026-11-20', velocidade_permitida: '80' }, ITENS)
  const atuais = { ...RESPOSTAS_VAZIAS, ...anterior, velocidade_permitida: '60' }
  const novas = respostasDaLeitura({ ...LEITURA_VAZIA, data_limite: '2026-10-01', velocidade_permitida: '80' }, ITENS)
  const r = aplicarLeitura(atuais, anterior, novas)
  assert.deepEqual([r.data_limite, r.velocidade_permitida], ['2026-10-01', '60'])
})
