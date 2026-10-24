import test from 'node:test'
import assert from 'node:assert/strict'
import { CAMPOS_DA_LEITURA, interpretarResposta, lerNotificacao, montarPedido, normalizarLeitura, PROMPT_SISTEMA } from './leitura.ts'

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

// --- prompt, chamada ao DeepSeek e mapa de erros ---

const resposta = (content: string, extra = {}) => ({
  choices: [{ message: { content }, finish_reason: 'stop' }],
  usage: { prompt_tokens: 800, completion_tokens: 190 },
  ...extra,
})

test('pedido: modelo, sem raciocínio, JSON e as imagens como data URI', () => {
  type Pedido = {
    model: string; temperature: number; thinking: unknown; response_format: unknown
    messages: [{ role: string; content: string }, { role: string; content: { image_url?: { url: string } }[] }]
  }
  const p = montarPedido(['AAA', 'BBB']) as Pedido
  assert.equal(p.model, 'deepseek-flash')
  assert.deepEqual(p.thinking, { type: 'disabled' })
  assert.deepEqual(p.response_format, { type: 'json_object' })
  assert.equal(p.temperature, 0)
  assert.equal(p.messages[0].role, 'system')
  assert.equal(p.messages[0].content, PROMPT_SISTEMA)
  assert.deepEqual(p.messages[1].content.slice(1).map((c) => c.image_url?.url),
    ['data:image/jpeg;base64,AAA', 'data:image/jpeg;base64,BBB'])
})

test('o prompt pede as chaves do contrato e as duas de controle', () => {
  for (const c of [...CAMPOS_DA_LEITURA, 'e_notificacao', 'notificacoes_diferentes']) {
    assert.match(PROMPT_SISTEMA, new RegExp(`\\b${c}\\b`), c)
  }
  assert.match(PROMPT_SISTEMA, /null/)
})

test('resposta boa vira leitura normalizada e uso', () => {
  const r = interpretarResposta(resposta('{"e_notificacao":true,"notificacoes_diferentes":false,"placa":"abc-1234","velocidade_aferida":97}'), AGORA)
  assert.equal(r.ok, true)
  if (r.ok) {
    assert.equal(r.leitura.placa, 'ABC1234')
    assert.equal(r.leitura.velocidade_aferida, '97')
    assert.deepEqual(r.uso, { entrada: 800, saida: 190 })
    assert.equal('e_notificacao' in r.leitura, false)
  }
})

test('sem usage, uso zero', () => {
  const r = interpretarResposta({ choices: [{ message: { content: '{"e_notificacao":true}' }, finish_reason: 'stop' }] }, AGORA)
  assert.equal(r.ok && r.uso.entrada === 0 && r.uso.saida === 0, true)
})

test('JSON em cerca de markdown é aceito', () => {
  const r = interpretarResposta(resposta('```json\n{"e_notificacao":true,"placa":"ABC1234"}\n```'), AGORA)
  assert.equal(r.ok && r.leitura.placa, 'ABC1234')
})

test('não é notificação, autos diferentes', () => {
  assert.deepEqual(interpretarResposta(resposta('{"e_notificacao":false}')), { ok: false, status: 422, erro: 'nao_e_notificacao' })
  assert.deepEqual(interpretarResposta(resposta('{"e_notificacao":true,"notificacoes_diferentes":true}')),
    { ok: false, status: 422, erro: 'notificacoes_diferentes' })
})

test('falhas do modelo são 502', () => {
  for (const corpo of [null, { error: { message: 'overloaded' } }, { choices: [] }, resposta('não é json'), resposta('[1,2]'),
                       resposta('null'), { choices: [{ message: { content: '{"e_notificacao":true' }, finish_reason: 'length' }] }]) {
    assert.deepEqual(interpretarResposta(corpo), { ok: false, status: 502, erro: 'modelo' }, JSON.stringify(corpo)?.slice(0, 60))
  }
})

test('lerNotificacao: tempo esgotado é 504, rede e não-2xx são 502', async () => {
  // No Node, o timer do AbortSignal.timeout não segura o processo: o setTimeout segura.
  const lento: typeof fetch = (_u, init) =>
    new Promise((_, rej) => {
      const vivo = setTimeout(() => {}, 5_000)
      init!.signal!.addEventListener('abort', () => { clearTimeout(vivo); rej(init!.signal!.reason) })
    })
  assert.deepEqual(await lerNotificacao(['A'], { fetch: lento, apiKey: 'k', prazoMs: 20 }), { ok: false, status: 504, erro: 'tempo' })
  const quebrado: typeof fetch = async () => { throw new TypeError('network') }
  assert.deepEqual(await lerNotificacao(['A'], { fetch: quebrado, apiKey: 'k' }), { ok: false, status: 502, erro: 'modelo' })
  const recusa: typeof fetch = async () => new Response('{}', { status: 401 })
  assert.deepEqual(await lerNotificacao(['A'], { fetch: recusa, apiKey: 'k' }), { ok: false, status: 502, erro: 'modelo' })
  const html: typeof fetch = async () => new Response('<html>', { status: 200 })
  assert.deepEqual(await lerNotificacao(['A'], { fetch: html, apiKey: 'k' }), { ok: false, status: 502, erro: 'modelo' })
})

test('lerNotificacao manda a chave no Authorization, para a URL da DeepSeek', async () => {
  let auth = ''
  let url = ''
  const ok: typeof fetch = async (u, init) => {
    url = String(u)
    auth = new Headers(init!.headers).get('Authorization') ?? ''
    return Response.json(resposta('{"e_notificacao":true}'))
  }
  assert.equal((await lerNotificacao(['A'], { fetch: ok, apiKey: 'segredo' })).ok, true)
  assert.equal(auth, 'Bearer segredo')
  assert.equal(url, 'https://api.deepseek.com/chat/completions')
})
