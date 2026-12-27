# Cliente passageiro — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** perguntar se o cliente era passageiro e atribuir a ele, na peça, o que ele viu.

**Architecture:** a resposta nasce no navegador como `'passageiro'`, vira dois booleanos no envio, passa pela Edge para uma coluna nova e, no pipeline, escolhe a regra do prompt.

**Tech Stack:** React/TS, Deno, Postgres, Python.

**Spec:** `docs/superpowers/specs/2026-12-27-cliente-passageiro-design.md`

## Global Constraints

- Rótulos exatos: "Sim, eu dirigia", "Não, eu estava como passageiro", "Não, eu não estava no veículo".
- `cliente_passageiro` é `NULL` sempre que `cliente_conduzia` não for `false`.
- A resposta nunca vai crua ao modelo, e a peça nunca diz que o autuado era passageiro.
- Nunca `unittest discover` no `pipeline/`. Nunca `npm install` pelo WSL.
- Publicar na nuvem (migration e Edge) só com autorização do Klaus, na ordem migration → pipeline → Edge → site.

## Review Focus

- Rascunho antigo com `'nao'` no navegador: continua válido (Task 2).
- Caso antigo com `cliente_passageiro` nulo: regra e e-mail de hoje (Task 1).
- Site antigo em cache, sem o campo: a Edge grava `NULL` e o envio segue (Task 2).
- Valor contraditório (`conduzia = true`, `passageiro = true`): vira `NULL` (Tasks 1 e 2).
- "Passageiro" citado sem ser o autuado ("havia um passageiro ferido"): a frase fica (Task 1).

---

### Task 1: Pipeline

**Files:**
- Modify: `pipeline/prompt.py`, `pipeline/peca.py`, `pipeline/worker.py`
- Test: `pipeline/test_prompt.py`, `pipeline/test_peca.py`, `pipeline/test_worker_registro.py`

**Interfaces:**
- Produces: `regra_condutor(cliente_conduzia: bool | None, cliente_passageiro: bool | None = None) -> str`; `system_prompt(..., cliente_conduzia=None, cliente_passageiro=None)`; `REGRA_CONDUTOR_PASSAGEIRO: str`.

- [ ] **Step 1: Testes que falham**
  - `regra_condutor(False, True) == REGRA_CONDUTOR_PASSAGEIRO`; `(False, False)`, `(False, None)`, `(None, True)` → `REGRA_CONDUTOR_NAO`; `(True, True)` → `REGRA_CONDUTOR_SIM`.
  - `REGRA_CONDUTOR_PASSAGEIRO` contém `"O autuado afirma ter visto "`, `"Segundo quem conduzia o veículo, "`, `"prevalece sobre a de narrar o relato"`, `"não chame o autuado de condutor"`.
  - `build_case_context({"nome": "Ana", "cliente_passageiro": True})` não contém `cliente_passageiro`.
  - `remover_frases_de_quem_dirigia` tira "O autuado estava no banco do carona.", "O autuado era passageiro do veículo." e "Na condição de passageiro, o autuado viu a placa."; mantém "Havia um passageiro ferido no veículo."
  - `resumo_do_cliente`: `False/True` → "Quem dirigia: outra pessoa (você era passageiro)"; `False/None` → "Quem dirigia: outra pessoa".
  - `corpo_do_email` com `False/True` na defesa prévia contém `AVISO_INDICACAO_CONDUTOR`.
  - Worker com `cliente_conduzia=False, cliente_passageiro=True`: a instrução gravada no registro contém `REGRA_CONDUTOR_PASSAGEIRO`.
- [ ] **Step 2: Rodar e ver falhar** — `python3 -m unittest test_prompt test_peca test_worker_registro` → FAIL.
- [ ] **Step 3: Implementar.** A regra do passageiro repete as proibições da `REGRA_CONDUTOR_NAO` e troca a atribuição: o que está em primeira pessoa foi visto pelo autuado; "segundo quem conduzia" só para o que o relato diz ter ouvido dessa pessoa. O log do worker passa a `condutor=passageiro` nesse caso.
- [ ] **Step 4: Suíte do pipeline inteira** (lista da skill `rodar-testes`) → OK.
- [ ] **Step 5: Rodada real no DeepSeek**, 10 peças por relato: dois de passageiro (um só com o que viu; um que mistura o que viu com o que o condutor disse) e os de 24/12. Aplicar o critério de aceite da spec; no máximo dois ajustes.
- [ ] **Step 6: Commit** — `feat(pipeline): regra para o cliente que era passageiro`.

### Task 2: Banco, Edge e site

**Files:**
- Create: `supabase/migrations/20261227000000_cliente_passageiro.sql`
- Modify: `supabase/functions/form-submit/campos.ts`, `supabase/functions/form-submit/index.ts`, `src/lib/questionario.ts`, `src/lib/diagnostico.ts`, `src/pages/Questionario.tsx`, `src/pages/Form.tsx`
- Test: `supabase/functions/form-submit/campos.test.ts`, `src/lib/questionario.test.ts`, `src/lib/diagnostico.test.ts`

**Interfaces:**
- Produces: `type Conducao = '' | 'sim' | 'passageiro' | 'nao'`; `OPCOES_CONDUCAO: readonly { valor: Exclude<Conducao, ''>; rotulo: string }[]`; `conducaoParaEnvio(v: string): { cliente_conduzia: boolean | null; cliente_passageiro: boolean | null }` (em `questionario.ts`); `clientePassageiro(valor: unknown, conduzia: unknown): boolean | null` (em `campos.ts`).

- [ ] **Step 1: Testes que falham**
  - `conducaoParaEnvio`: `'sim'` → `true/null`; `'passageiro'` → `false/true`; `'nao'` → `false/false`; `''` → `null/null`.
  - `OPCOES_CONDUCAO`: os três rótulos exatos, na ordem da spec.
  - Rascunho com `'nao'` e com `'passageiro'` é lido; com `'talvez'` é recusado.
  - `diagnostico` com `'passageiro'` devolve o mesmo que com `'nao'`.
  - `clientePassageiro(true, false) === true`; `(false, false) === false`; `(true, true)`, `(true, null)`, `('sim', false)`, `(undefined, false)` → `null`.
- [ ] **Step 2: Rodar e ver falhar** — `npm run radar:test` → FAIL.
- [ ] **Step 3: Implementar.** Migration: `ADD COLUMN IF NOT EXISTS cliente_passageiro boolean` com `COMMENT`. As duas páginas desenham as opções a partir de `OPCOES_CONDUCAO`; o aviso de indicar o condutor aparece com `'nao'` e `'passageiro'`.
- [ ] **Step 4: Verificar** — `npm run radar:test`, `npx tsc --noEmit -p tsconfig.app.json`, `npm run lint` e, no banco local, a migration e o `rls_test.sql` → tudo OK, sem erro novo.
- [ ] **Step 5: Conferir no navegador** as três opções no questionário e no formulário, em tela de celular e de computador.
- [ ] **Step 6: Commit** — `feat: questionário pergunta se o cliente era passageiro`.

### Task 3: Documentação e publicação

- [ ] **Step 1:** `CLAUDE.md` (invariante do relato), `PROGRESSO.md` e `PENDENCIAS.md` (tirar o item do passageiro).
- [ ] **Step 2: Commit** — `docs: cliente passageiro`.
- [ ] **Step 3: Pedir autorização ao Klaus** e publicar na ordem: migration na nuvem → contêiner do pipeline → Edge `form-submit` → conferir o site.
- [ ] **Step 4: Teste real** do Klaus como passageiro; conferir a peça e o registro.
