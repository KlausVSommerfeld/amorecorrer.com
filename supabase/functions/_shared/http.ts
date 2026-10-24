// Whitelist de origem, CORS, limite por IP e respostas JSON das Edge Functions
// (spec 2026-10-23, §4.4). Sem `Deno.*`: quem chama passa o ORIGIN_WHITELIST,
// e o módulo roda no `node --test`.

// Cabeçalhos do preflight e base de toda resposta: a origem específica, quando
// passada, vem por cima do curinga.
export const PREFLIGHT_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, X-Client-Info",
};

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...PREFLIGHT_HEADERS, "Content-Type": "application/json", ...headers },
  });
}

export function bad(msg: string, status = 400, headers: Record<string, string> = {}): Response {
  return json({ ok: false, error: msg }, status, headers);
}

export function getAllowedOrigins(env: string): string[] {
  return env.split(",").map((s) => s.trim()).filter(Boolean);
}

/** Lista vazia bloqueia tudo. */
export function originAllowed(origin: string | null, allowed: string[]): boolean {
  if (allowed.length === 0) return false;
  return origin !== null && allowed.includes(origin);
}

export function buildCorsHeaders(origin: string | null, allowed: string[]): Record<string, string> {
  const allowOrigin = origin && allowed.includes(origin) ? origin : "null";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, X-Client-Info",
  };
}

/**
 * Limite por IP numa janela fixa, em memória (um `Map` por limitador, que não
 * vale entre instâncias da Edge). Devolve true se o pedido passa; IP nulo passa.
 */
export function createRateLimiter(windowMs: number, max: number): (ip: string | null, now?: number) => boolean {
  const contagens = new Map<string, { count: number; windowStart: number }>();
  return (ip, now = Date.now()) => {
    if (!ip) return true;
    const entry = contagens.get(ip);
    if (!entry || now - entry.windowStart > windowMs) {
      contagens.set(ip, { count: 1, windowStart: now });
      return true;
    }
    entry.count += 1;
    return entry.count <= max;
  };
}
