// Leitura da notificação (spec 2026-10-23, §5). A forma é garantida por código,
// não pelo modelo: toda resposta do DeepSeek passa por `normalizarLeitura`, e o
// que não passa vira null, nunca um palpite. Sem `Deno.*`: roda no `node --test`.

export type Leitura = {
  tipo_notificacao: "autuacao" | "penalidade" | null;
  data_limite: string | null;
  orgao_autuador: string | null;
  auto_infracao: string | null;
  placa: string | null;
  marca_modelo_especie: string | null;
  data_hora: string | null;
  local: string | null;
  renainf: string | null;
  expedida_em: string | null;
  codigo_infracao: string | null;
  amparo_legal: string | null;
  descricao_infracao: string | null;
  velocidade_permitida: string | null;
  velocidade_aferida: string | null;
  velocidade_considerada: string | null;
  medidor_numero_serie: string | null;
  medidor_numero_inmetro: string | null;
  medidor_numero_certificado: string | null;
  nome_proprietario: string | null;
  endereco_proprietario: string | null;
  cep_proprietario: string | null;
};

export const CAMPOS_DA_LEITURA: readonly (keyof Leitura)[] = [
  "tipo_notificacao", "data_limite", "orgao_autuador", "auto_infracao", "placa", "marca_modelo_especie",
  "data_hora", "local", "renainf", "expedida_em", "codigo_infracao", "amparo_legal", "descricao_infracao",
  "velocidade_permitida", "velocidade_aferida", "velocidade_considerada", "medidor_numero_serie",
  "medidor_numero_inmetro", "medidor_numero_certificado", "nome_proprietario", "endereco_proprietario",
  "cep_proprietario",
];

// Os `maxLength` dos campos do `src/pages/Form.tsx`: texto maior não cabe lá, e
// cortado seria um valor que ninguém leu.
const TETOS = {
  orgao_autuador: 120,
  auto_infracao: 30,
  marca_modelo_especie: 120,
  local: 200,
  renainf: 30,
  amparo_legal: 120,
  descricao_infracao: 300,
  nome_proprietario: 120,
  endereco_proprietario: 200,
} as const;

/** Texto ou número, aparado; o resto (e o vazio) vira null. */
function bruto(v: unknown): string | null {
  const s = typeof v === "string" ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : null;
  const t = s?.trim();
  return t ? t : null;
}

// Controles, menos tabulação e quebras de linha, que viram espaço logo depois.
const CONTROLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function texto(v: unknown, teto: number): string | null {
  const s = bruto(v)?.replace(CONTROLE, "").replace(/\s+/g, " ").trim();
  return s && s.length <= teto ? s : null;
}

const dois = (n: number) => String(n).padStart(2, "0");
const diaDe = (agora: Date) => `${agora.getUTCFullYear()}-${dois(agora.getUTCMonth() + 1)}-${dois(agora.getUTCDate())}`;

/** "DD/MM/AAAA", "DD/MM/AA" (→ 20AA) ou "AAAA-MM-DD" → ISO, se for data de calendário. */
function parseData(s: string): string | null {
  let a: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(s);
  if (iso) [a, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (br) [d, m, a] = [Number(br[1]), Number(br[2]), Number(br[3].length === 2 ? `20${br[3]}` : br[3])];
  else return null;
  const dt = new Date(Date.UTC(a, m - 1, d));
  if (dt.getUTCFullYear() !== a || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${a}-${dois(m)}-${dois(d)}`;
}

/** Data-limite fora de hoje ± 1 ano é ano lido errado; vencida dentro da faixa passa. */
function dataLimite(v: unknown, agora: Date): string | null {
  const s = bruto(v);
  const data = s ? parseData(s) : null;
  if (!data) return null;
  const a = agora.getUTCFullYear();
  const piso = diaDe(new Date(Date.UTC(a - 1, agora.getUTCMonth(), agora.getUTCDate())));
  const teto = diaDe(new Date(Date.UTC(a + 1, agora.getUTCMonth(), agora.getUTCDate())));
  return data >= piso && data <= teto ? data : null;
}

function dataPassada(v: unknown, agora: Date): string | null {
  const s = bruto(v);
  const data = s ? parseData(s) : null;
  return data && data <= diaDe(agora) ? data : null;
}

/** "14/08/2026 07:42", "14/08/2026 às 07h42", "2026-08-14T07:42" → "2026-08-14T07:42". */
function dataHora(v: unknown, agora: Date): string | null {
  const s = bruto(v);
  const m = s ? /^(\S+?)(?:T|\s+(?:às\s+)?)(\d{1,2})\s*[:h]\s*(\d{2})$/i.exec(s) : null;
  if (!m) return null;
  const data = dataPassada(m[1], agora);
  const [h, min] = [Number(m[2]), Number(m[3])];
  if (!data || h > 23 || min > 59) return null;
  return `${data}T${dois(h)}:${dois(min)}`;
}

function tipoNotificacao(v: unknown): Leitura["tipo_notificacao"] {
  const s = bruto(v)?.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return s === "autuacao" || s === "penalidade" ? s : null;
}

function placa(v: unknown): string | null {
  const s = bruto(v)?.toUpperCase().replace(/[\s-]+/g, "");
  return s && /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(s) ? s : null;
}

function velocidade(v: unknown): string | null {
  const s = bruto(v)?.replace(/\s*km\/?h$/i, "");
  if (!s || !/^\d{1,3}$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= 400 ? String(n) : null;
}

// Os três formatos de `lerCodigo` em `src/lib/enquadramentos.ts`, repetidos aqui
// (a Edge não importa de `src/`); mudou lá, mude aqui. Aqui o valor inteiro tem
// que ser o código: o campo é só ele.
function codigo(v: unknown): string | null {
  const s = bruto(v)?.replace(/\s+/g, "");
  if (!s) return null;
  let m = /^(\d{4})-(\d)$/.exec(s);
  if (m) return `${m[1]}-${m[2]}`;
  m = /^(\d{3})-(\d)(\d)$/.exec(s) ?? /^(\d{3})(\d)(\d)$/.exec(s);
  if (m) return `${m[1]}${m[2]}-${m[3]}`;
  return null;
}

function cep(v: unknown): string | null {
  const d = bruto(v)?.replace(/\D/g, "");
  return d && d.length === 8 ? d : null;
}

// Medidor: as regras de `src/lib/medidor.ts`, repetidas aqui como a `form-submit`
// já faz; mudou lá, mude aqui. No nº de série, hífen, barra e zero à esquerda são
// parte do número; INMETRO e certificado são só dígitos (6 a 8 na base do RJ).
function numeroSerie(v: unknown): string | null {
  const s = bruto(v)?.toUpperCase().replace(/\s+/g, "");
  return s && s.length <= 30 ? s : null;
}

function numeroDigitos(v: unknown): string | null {
  const d = bruto(v)?.replace(/\D/g, "");
  return d && d.length >= 6 && d.length <= 8 ? d : null;
}

export function normalizarLeitura(b: Record<string, unknown>, agora: Date = new Date()): Leitura {
  return {
    tipo_notificacao: tipoNotificacao(b.tipo_notificacao),
    data_limite: dataLimite(b.data_limite, agora),
    orgao_autuador: texto(b.orgao_autuador, TETOS.orgao_autuador),
    auto_infracao: texto(b.auto_infracao, TETOS.auto_infracao),
    placa: placa(b.placa),
    marca_modelo_especie: texto(b.marca_modelo_especie, TETOS.marca_modelo_especie),
    data_hora: dataHora(b.data_hora, agora),
    local: texto(b.local, TETOS.local),
    renainf: texto(b.renainf, TETOS.renainf),
    expedida_em: dataPassada(b.expedida_em, agora),
    codigo_infracao: codigo(b.codigo_infracao),
    amparo_legal: texto(b.amparo_legal, TETOS.amparo_legal),
    descricao_infracao: texto(b.descricao_infracao, TETOS.descricao_infracao),
    velocidade_permitida: velocidade(b.velocidade_permitida),
    velocidade_aferida: velocidade(b.velocidade_aferida),
    velocidade_considerada: velocidade(b.velocidade_considerada),
    medidor_numero_serie: numeroSerie(b.medidor_numero_serie),
    medidor_numero_inmetro: numeroDigitos(b.medidor_numero_inmetro),
    medidor_numero_certificado: numeroDigitos(b.medidor_numero_certificado),
    nome_proprietario: texto(b.nome_proprietario, TETOS.nome_proprietario),
    endereco_proprietario: texto(b.endereco_proprietario, TETOS.endereco_proprietario),
    cep_proprietario: cep(b.cep_proprietario),
  };
}
