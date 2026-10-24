/*
 * Comparação do eval da leitura da notificação (spec 2026-10-23, §8.2). Só nomes
 * de campo e contagens saem daqui: o relatório pode ir ao `docs/` sem dados pessoais.
 */

/** acerto: igual ao gabarito; erro: diferente; omitido: o gabarito tem, a leitura não;
 *  inventado: o gabarito não tem (null), a leitura tem; ausente: nenhum dos dois tem. */
export type Resultado = 'acerto' | 'erro' | 'omitido' | 'inventado' | 'ausente'
export type Placar = Record<string, Record<Resultado, number>>

type Campos = Record<string, string | null | undefined>

/** Campo a campo, só os campos que o gabarito declara. */
export function compararLeitura(gabarito: Campos, leitura: Campos): Record<string, Resultado> {
  const saida: Record<string, Resultado> = {}
  for (const [campo, esperado] of Object.entries(gabarito)) {
    const lido = leitura[campo] ?? null
    if (esperado === null || esperado === undefined) saida[campo] = lido === null ? 'ausente' : 'inventado'
    else if (lido === null) saida[campo] = 'omitido'
    else saida[campo] = lido === esperado ? 'acerto' : 'erro'
  }
  return saida
}

const VAZIO = (): Record<Resultado, number> => ({ acerto: 0, erro: 0, omitido: 0, inventado: 0, ausente: 0 })

export function somar(comparacoes: Record<string, Resultado>[]): Placar {
  const placar: Placar = {}
  for (const c of comparacoes) {
    for (const [campo, r] of Object.entries(c)) (placar[campo] ??= VAZIO())[r] += 1
  }
  return placar
}

/** Uma linha por campo: acertos sobre os que o gabarito tem, percentual, omitidos e inventados. */
export function relatorio(placar: Placar): string {
  const largura = Math.max(...Object.keys(placar).map((c) => c.length))
  return Object.entries(placar)
    .map(([campo, p]) => {
      const total = p.acerto + p.erro + p.omitido
      const pct = total ? `${Math.round((100 * p.acerto) / total)}%` : '—'
      return `${campo.padEnd(largura)}  ${p.acerto}/${total}  ${pct}  (erros ${p.erro}, omitidos ${p.omitido}, inventados ${p.inventado})`
    })
    .join('\n')
}
