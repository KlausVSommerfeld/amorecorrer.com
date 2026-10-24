// ler-notificacao: lê a foto da notificação com o deepseek-flash e devolve os
// campos normalizados (spec docs/superpowers/specs/2026-10-23-ocr-notificacao-design.md).
// Não guarda a imagem, não grava no banco e não loga campo lido.
import { PREFLIGHT_HEADERS, bad, buildCorsHeaders, createRateLimiter, getAllowedOrigins, json, originAllowed } from "../_shared/http.ts";
import { validarEntrada } from "./entrada.ts";
import { lerNotificacao } from "./leitura.ts";

// 4 imagens de até 1 MB, em base64, mais o envelope.
const MAX_BODY_BYTES = 6 * 1024 * 1024;
// 10 leituras por IP por hora.
const passaNoLimite = createRateLimiter(3_600_000, 10);
// O X-Forwarded-For pode ser forjado, e o saldo da DeepSeek é o mesmo do pipeline:
// um teto por instância, sem chave de IP, limita o estrago de quem forjar.
const passaNoTetoGlobal = createRateLimiter(3_600_000, 300);

type Registro = {
  imagens: number; bytes: number; ms: number; status: number; erro: string | null
  tokens_entrada: number; tokens_saida: number;
};

/** A única linha de log por pedido: tamanho, tempo, tokens e o código do erro. */
function registrar(r: Registro) {
  console.log(JSON.stringify({ fn: "ler-notificacao", ...r }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: PREFLIGHT_HEADERS });
  }

  const inicio = Date.now();
  const origin = req.headers.get("origin");
  const allowedOrigins = getAllowedOrigins(Deno.env.get("ORIGIN_WHITELIST") ?? "");
  const cors = buildCorsHeaders(origin, allowedOrigins);
  const bytes = Number(req.headers.get("content-length") || "0");
  const falha = (erro: string, status: number, imagens = 0) => {
    registrar({ imagens, bytes, ms: Date.now() - inicio, status, erro, tokens_entrada: 0, tokens_saida: 0 });
    return bad(erro, status, cors);
  };

  if (req.method !== "POST" || (req.headers.get("content-type") || "").indexOf("application/json") !== 0) {
    return falha("metodo", 405);
  }
  if (!originAllowed(origin, allowedOrigins)) return falha("origem", 403);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? null;
  if (!passaNoLimite(ip) || !passaNoTetoGlobal("todas")) return falha("limite", 429);
  if (bytes > MAX_BODY_BYTES) return falha("tamanho", 413);

  const apiKey = Deno.env.get("DEEPSEEK_API_KEY");
  if (!apiKey) return falha("configuracao", 500);

  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return falha("formato", 400);
  }
  const entrada = validarEntrada(corpo);
  if (!entrada.ok) return falha(entrada.erro, entrada.status);

  const n = entrada.imagens.length;
  const resultado = await lerNotificacao(entrada.imagens, { fetch, apiKey });
  if (!resultado.ok) return falha(resultado.erro, resultado.status, n);

  registrar({
    imagens: n, bytes, ms: Date.now() - inicio, status: 200, erro: null,
    tokens_entrada: resultado.uso.entrada, tokens_saida: resultado.uso.saida,
  });
  return json({ ok: true, leitura: resultado.leitura }, 200, cors);
});
