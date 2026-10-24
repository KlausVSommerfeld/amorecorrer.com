// Validação do corpo da `ler-notificacao` (spec 2026-10-23, §5.1). O navegador
// sempre converte para JPEG, então o tipo é conferido pelos bytes iniciais, não
// por extensão nem por cabeçalho declarado.

export const MAX_IMAGENS = 4;
export const MAX_BYTES_IMAGEM = 1_048_576;

export type Entrada =
  | { ok: true; imagens: string[] }
  | { ok: false; status: 400 | 413; erro: "formato" | "tamanho" };

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

const bytesDecodificados = (b64: string) => (b64.length * 3) / 4 - (b64.match(/=*$/)?.[0].length ?? 0);

function comecaComoJpeg(b64: string): boolean {
  try {
    const inicio = atob(b64.slice(0, 4));
    return inicio.charCodeAt(0) === 0xff && inicio.charCodeAt(1) === 0xd8 && inicio.charCodeAt(2) === 0xff;
  } catch {
    return false;
  }
}

export function validarEntrada(corpo: unknown): Entrada {
  const formato = { ok: false, status: 400, erro: "formato" } as const;
  if (!corpo || typeof corpo !== "object") return formato;
  const imagens = (corpo as Record<string, unknown>).imagens;
  if (!Array.isArray(imagens) || imagens.length < 1 || imagens.length > MAX_IMAGENS) return formato;
  for (const img of imagens) {
    if (typeof img !== "string" || img.length % 4 !== 0 || !BASE64.test(img) || !comecaComoJpeg(img)) return formato;
  }
  if ((imagens as string[]).some((img) => bytesDecodificados(img) > MAX_BYTES_IMAGEM)) {
    return { ok: false, status: 413, erro: "tamanho" };
  }
  return { ok: true, imagens: imagens as string[] };
}
