import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

/**
 * Carrega a configuração da raiz do repositório em `ambiente`.
 *
 * Precedência, igual à do Vite e à do pipeline (`pipeline/config.py`): variável
 * real do ambiente > `.env.local` > `.env`. O dotenv nunca sobrescreve o que já
 * existe, então basta ler primeiro o arquivo que ganha. Antes, `.env.local`
 * entrava com `override` e passava por cima até da variável real (#26).
 *
 * `DOTENV_CONFIG_PATH`, quando definida, aponta o único arquivo a ler.
 */
export function carregarEnv(raiz: string, ambiente: Record<string, string | undefined> = process.env): void {
  const unico = ambiente.DOTENV_CONFIG_PATH;
  for (const candidato of unico ? [unico] : [".env.local", ".env"]) {
    const caminho = path.isAbsolute(candidato) ? candidato : path.resolve(raiz, candidato);
    if (!fs.existsSync(caminho)) continue;
    dotenv.populate(ambiente as Record<string, string>, dotenv.parse(fs.readFileSync(caminho)));
  }
}
