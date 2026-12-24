# Registro de auditoria da peça — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada caso processado deixa um JSON de auditoria ao lado do PDF, e o e-mail mostra ao cliente o que ele informou.

**Architecture:** Um módulo puro, `pipeline/registro.py`, acumula os dados ao longo do processamento e monta o JSON. O `worker.py` o preenche etapa a etapa e o grava pelo mesmo Storage do PDF, sem nunca derrubar a entrega. O resumo do e-mail é uma função pura no `peca.py`.

**Tech Stack:** Python 3.12, `unittest`, Supabase Storage. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-24-registro-de-auditoria-design.md`

## Global Constraints

- Branch `feat/ocr-notificacao`. `git add` só com caminhos explícitos; sem push. Commits terminam com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Testes de dentro de `pipeline/`, com `python3 -m unittest <módulos>`. **Nunca `unittest discover`**: manda e-mail real.
- Sem migration e sem mudança no Express, na Edge ou no site.
- Caminho do registro: o do PDF com `.json` no lugar de `.pdf`, no bucket `settings.storage_bucket`.
- `form_token` e `dup_guard` nunca entram no registro. Nenhum conteúdo do registro vai ao log, nem a mensagem de uma falha ao gravá-lo: só `case_id`, resultado, caminho e o tipo do erro.
- Nada do que vai ao modelo muda.

## Review Focus

1. **O Express recusa o `register_pdf` depois de o registro ser gravado:** o registro continua `peca_gerada`; o tratamento de erro não o sobrescreve com `falhou`. Teste na Task 2.
2. **O Storage está fora do ar no tratamento de erro:** o `notify_finish(False)` ainda acontece, senão o caso fica preso em `generating`. Teste na Task 2.
3. **Entrega repetida de um caso já concluído:** o worker sai cedo e não toca no registro existente. Teste na Task 2.
4. **Relato com várias linhas, aspas e acentos:** chega inteiro e legível no JSON e no e-mail. Testes nas Tasks 1 e 3.
5. **Caso antigo, sem velocidades ou sem resposta sobre o condutor:** as linhas somem do e-mail; nunca aparecem `None` nem "outra pessoa". Teste na Task 3.

---

### Task 1: O registro, sem rede

**Files:**
- Create: `pipeline/registro.py`, `pipeline/test_registro.py`
- Modify: `pipeline/conferencia.py:149-171` (`gerar_com_conferencia`)
- Test: `pipeline/test_conferencia.py`

**Interfaces:**
- Consumes: `Recusa(trecho, motivo)` de `conferencia`; `BaseLegal` de `base_legal`; `Peca` de `peca`.
- Produces:
  - `gerar_com_conferencia(gerar, base, c, ao_conferir: Callable[[str, list[Recusa]], None] | None = None)`: mesmo retorno de hoje; chama `ao_conferir(rascunho, recusas)` depois de cada conferência, antes de lançar `CitacaoForaDaBase`.
  - `@dataclass class Registro` com `case_id: str`, `dispatch_key: str`, `case: dict[str, Any]`, `modelo: str | None` e, com padrão `None`: `sistema`, `usuario`, `base: BaseLegal`, `situacao_velocidade`, `inciso_da_conta`, `advertencia: bool`, `peca: Peca`, `pdf_sha256`, `pdf_caminho`; `tentativas: list[dict]` começa vazia.
  - `Registro.anotar_tentativa(self, rascunho: str, recusas: list[Recusa]) -> None`
  - `Registro.para_json(self, erro: BaseException | None = None) -> bytes`

- [ ] **Step 1: Escrever os testes da conferência que falham**, na classe que tem o `rodar`, em `test_conferencia.py`:

```python
def test_ao_conferir_recebe_os_dois_rascunhos_mesmo_na_recusa_final(self):
    ruim = PECA_BOA.replace("Nestes termos", "Aplica-se o art. 24 do Código Penal. Nestes termos")
    vistos = []
    async def gerar(historico):
        return ruim
    with self.assertRaises(CitacaoForaDaBase):
        asyncio.run(gerar_com_conferencia(
            gerar, self.base, self.c, ao_conferir=lambda r, rec: vistos.append((r, len(rec)))))
    self.assertEqual(vistos, [(ruim, 1), (ruim, 1)])

def test_ao_conferir_na_peca_aceita_vem_sem_recusas(self):
    vistos = []
    async def gerar(historico):
        return PECA_BOA
    asyncio.run(gerar_com_conferencia(
        gerar, self.base, self.c, ao_conferir=lambda r, rec: vistos.append((r, rec))))
    self.assertEqual(vistos, [(PECA_BOA, [])])
```

- [ ] **Step 2: Escrever `test_registro.py`**, com o mesmo cabeçalho de aviso dos outros testes. `CASE` tem `nome`, `cpf`, `especie_documento` (`DEFESA_PREVIA`), `numero_auto`, `justificativa: 'Linha 1\nEu disse "não" à infração'`, `cliente_conduzia: False`, `form_token: "TOKEN-SECRETO"` e `dup_guard: "GUARD-SECRETO"`. A base vem de `montar_base(carregar_ctb(CTB_DIR), "art. 218, I")`, e a peça, de `montar_peca("DOS FATOS\n\nO veículo foi autuado.\n\nDOS FUNDAMENTOS\n\nO art. 280 do CTB exige requisitos.", CASE)`. Testes e asserções:

| Teste | Asserções sobre `json.loads(registro.para_json(...))` |
|---|---|
| `test_registro_completo` | as chaves são exatamente `versao, case_id, dispatch_key, gerado_em, resultado, erro, dados_do_cliente, ia, base_legal, decisoes, peca, pdf`; `versao == 1`; `resultado == "peca_gerada"`; `erro is None`; `gerado_em` termina em `+00:00`; `ia` tem `modelo, sistema, usuario, tentativas`; `base_legal["artigos"]` está ordenado e contém `"218"`; `peca["secoes"][0][1] == ["O veículo foi autuado."]`; `pdf == {"sha256": "abc", "caminho": "CASO_x/k.pdf"}` |
| `test_sem_token_nem_guard` | `TOKEN-SECRETO`, `GUARD-SECRETO`, `form_token` e `dup_guard` não aparecem nos bytes; o `CASE` original continua com as duas chaves |
| `test_relato_inteiro_e_legivel` | `dados_do_cliente["justificativa"] == CASE["justificativa"]`; `"infração".encode()` está nos bytes, sem escape `\u` |
| `test_falha_antes_da_ia` | só os campos obrigatórios e `erro=RuntimeError("sem base")`: `resultado == "falhou"`; `erro == {"tipo": "RuntimeError", "mensagem": "sem base"}`; `base_legal`, `decisoes`, `peca` e `pdf` são `None`; `ia["tentativas"] == []` |
| `test_duas_recusas` | duas chamadas a `anotar_tentativa`: `tentativas == [{"rascunho": "r1", "recusas": [{"trecho": "t", "motivo": "m"}]}, {"rascunho": "r2", …}]`, na ordem |

- [ ] **Step 3: Ver falhar.** Run: `python3 -m unittest test_registro test_conferencia`. Expected: `ModuleNotFoundError: registro` e `unexpected keyword argument 'ao_conferir'`.

- [ ] **Step 4: Implementar** o parâmetro em `conferencia.py` e o `registro.py`. Decisões que os testes não fixam:
  - `resultado` é `falhou` quando há `erro`; senão, `peca_gerada`.
  - `base_legal`: `ctb_sha256`, `ctb_obtido_em`, `enquadramento`, `codigo`, `artigos`.
  - `decisoes`: `situacao_velocidade`, `inciso_da_conta`, `advertencia`, `frases_do_cliente_removidas` e `pedido_do_modelo_removido` (os dois últimos saem de `peca`; `None` sem ela). O bloco é `None` enquanto `advertencia` for `None`.
  - `peca`: `dataclasses.asdict`. JSON com `ensure_ascii=False, indent=2, default=str`, em UTF-8.

- [ ] **Step 5: Ver passar.** Mesmo comando do Step 3. Expected: `OK`.

- [ ] **Step 6: Commit** de `pipeline/registro.py pipeline/test_registro.py pipeline/conferencia.py pipeline/test_conferencia.py`: `feat(pipeline): registro de auditoria da peça`.

---

### Task 2: O worker grava o registro

**Files:**
- Modify: `pipeline/worker.py` (`upload_pdf_to_storage`, `run_dispatch_pipeline`)
- Create: `pipeline/test_worker_registro.py`

**Interfaces:**
- Consumes: `Registro` e `ao_conferir` da Task 1.
- Produces: `upload_to_storage(conteudo: bytes, storage_path: str, content_type: str) -> None`, no lugar de `upload_pdf_to_storage`; `gravar_registro(registro: Registro, storage_path: str, erro: BaseException | None = None) -> None`, que nunca lança `Exception`.

- [ ] **Step 1: Montar o apoio do teste.** O `worker` importa pacotes que não existem no WSL, e o `config` leria o `.env` real. O teste importa o `worker` sob `unittest.mock.patch.dict(sys.modules, …)`, com dublês só durante a importação:
  - `httpx` com `AsyncClient` como gerenciador de contexto assíncrono; `openai.AsyncOpenAI` e `supabase.create_client` como `Mock`; `pdf_peca.gerar_pdf` devolvendo `b"%PDF"`;
  - `pydantic.BaseModel` com um `model_validate(cls, d)` que cria o objeto e copia as chaves como atributos;
  - `config.settings` como `SimpleNamespace` com valores falsos, `ctb_dir` e `enquadramentos_json` reais, `radar_tese_ativa=False`, `deepseek_api_key="CHAVE-FALSA"` e `pipeline_env="development"`.

  Um método `rodar(...)` substitui, com `patch.object(worker, …)`, `fetch_case_aggregate`, `call_deepseek`, `upload_to_storage`, `post_signed_internal`, `send_email_pdf` e `notify_finish`, e anota as chamadas numa única lista ordenada. Nenhum teste toca rede ou e-mail.

- [ ] **Step 2: Escrever os testes que falham:**

| Teste | Situação | Asserções |
|---|---|---|
| `test_sucesso_grava_pdf_registro_e_so_depois_email` | tudo certo | ordem: upload `.pdf` (`application/pdf`), upload `.json` (`application/json`), `register_pdf`, e-mail; caminhos iguais fora a extensão; JSON com `resultado == "peca_gerada"`, o rascunho cru em `tentativas[0]`, `ia.sistema` e `ia.usuario` iguais aos recebidos por `call_deepseek`, e `pdf.sha256` igual ao SHA-256 de `b"%PDF"`; `CHAVE-FALSA` não aparece no JSON |
| `test_falha_do_registro_nao_impede_o_email` | o upload do `.json` lança `RuntimeError("DADO-PESSOAL")` | e-mail enviado; `notify_finish` com sucesso; `DADO-PESSOAL` não aparece no log (`assertLogs`) |
| `test_duas_recusas_gravam_falhou` | o modelo sempre cita o Código Penal | um só upload, `.json`, com `resultado == "falhou"`, duas `tentativas`, `erro.tipo == "CitacaoForaDaBase"`, `peca is None`; sem e-mail; `notify_finish` com `False` |
| `test_modelo_falha_grava_falhou` | `call_deepseek` lança `RespostaDoModeloInvalida` | `falhou`, `tentativas == []`, `ia.usuario` preenchido |
| `test_express_recusa_depois_do_registro` | `register_pdf` lança | um só upload `.json`, `peca_gerada`; `notify_finish` com `False` |
| `test_storage_fora_do_ar` | todo upload lança | `notify_finish` com `False` é chamado |
| `test_falha_do_email_mantem_o_registro` | `send_email_pdf` lança `RuntimeError` | um só `.json`, `peca_gerada` |
| `test_caso_concluido_nao_toca_no_registro` | `document_status == "completed"`, dispatch `sent` | nenhum upload |
| `test_caso_nao_lido_nao_tem_registro` | `fetch_case_aggregate` lança | nenhum upload; `notify_finish` com `False` |

- [ ] **Step 3: Ver falhar.** Run: `python3 -m unittest test_worker_registro`. Expected: erro por não existir `upload_to_storage`.

- [ ] **Step 4: Implementar no `worker.py`:**
  - `registro: Registro | None = None` e `registro_tentado = False` antes do `try`; o `Registro` nasce logo depois das saídas de caso já entregue, antes da checagem do e-mail. `modelo` é `settings.deepseek_model`, ou `None` sem `deepseek_api_key`.
  - Calcular `storage_path` nesse mesmo ponto, para o tratamento de erro também tê-lo.
  - Preencher cada campo assim que o valor existir; `sistema` e `usuario` antes da chamada ao modelo; `ao_conferir=registro.anotar_tentativa`.
  - Gravar logo depois do upload do PDF, antes do `register_pdf`, marcando `registro_tentado = True` antes da chamada.
  - No `except Exception` geral, antes do `notify_finish`: gravar com `erro=e` se há `registro` e `registro_tentado` é falso.
  - `gravar_registro` envolve a montagem e o upload num só `try`; na falha, `log.warning` com `case_id` e `type(e).__name__`, sem traceback.

- [ ] **Step 5: Ver passar.** Run: `python3 -m unittest test_worker_registro test_registro test_conferencia`. Expected: `OK`. E `grep -rn upload_pdf_to_storage .` não devolve nada.

- [ ] **Step 6: Commit** de `pipeline/worker.py pipeline/test_worker_registro.py`: `feat(pipeline): worker grava o registro de auditoria ao lado do PDF`.

---

### Task 3: "O que você nos informou" no e-mail

**Files:**
- Modify: `pipeline/peca.py:562-590` (`corpo_do_email`)
- Test: `pipeline/test_peca.py`

**Interfaces:**
- Produces: `resumo_do_cliente(case: dict[str, Any]) -> str`, que devolve `""` quando não há nada a mostrar.

- [ ] **Step 1: Escrever os testes que falham.** Com o caso completo da spec (§6), `resumo_do_cliente` devolve exatamente:

```
O QUE VOCÊ NOS INFORMOU
Confira com a peça antes de protocolar. Este resumo é só para você: não o entregue ao órgão.

Estágio: <o texto de DEFESA_PREVIA>
Auto de infração: E123456
Placa: ABC1D23
Data da infração: 01/10/2026 14:30
Local: Av. Brasil, 100
Órgão autuador: CET-RIO
Enquadramento: art. 218, I
Velocidade permitida / aferida / considerada: 80 / 97 / 90 km/h
Quem dirigia: outra pessoa
Seu relato:
"Linha 1
Linha 2"
```

  A data sai de `data_da_infracao`, a mesma da peça, sem a vírgula do exemplo da spec. Demais testes:
  - `cliente_conduzia` `True` → `Quem dirigia: você`; `None` ou ausente → sem a linha;
  - só permitida e considerada → `Velocidade permitida / considerada: 80 / 90 km/h`; nenhuma → sem a linha;
  - caso só com `case_id`, ou com campos `None` e em branco → `""`, e `corpo_do_email` sem o título do bloco;
  - `cpf`, `endereco`, `cep`, `cnh` e `telefone` preenchidos não aparecem no resumo;
  - em `corpo_do_email`, o bloco fica depois de "inteligência artificial" e antes de "Identificação do pedido".

- [ ] **Step 2: Ver falhar.** Run: `python3 -m unittest test_peca`. Expected: `ImportError: resumo_do_cliente`.

- [ ] **Step 3: Implementar.** Campos, na ordem: `especie_documento`, `numero_auto`, `placa` (maiúscula), `data_infracao`, `local_infracao`, `orgao_autuador`, `amparo_legal`, velocidades, `cliente_conduzia`, `justificativa`. Só o relato mantém quebras de linha; nos outros, espaços e quebras viram um espaço.

- [ ] **Step 4: Ver passar.** Mesmo comando. Expected: `OK`, com os testes antigos de `corpo_do_email` intactos.

- [ ] **Step 5: Commit** de `pipeline/peca.py pipeline/test_peca.py`: `feat(pipeline): e-mail mostra o que o cliente informou`.

---

### Task 4: Suíte completa, documentação e teste real

**Files:**
- Modify: `CLAUDE.md`, `PROGRESSO.md`, `PENDENCIAS.md`, `.claude/skills/rodar-testes/SKILL.md`

- [ ] **Step 1: Rodar tudo.** Run, de `pipeline/`: `PYTHONPATH="$HOME/.cache/amorecorrer-pdfdeps:." python3 -m unittest test_verificacao test_diagnostico_paridade test_prompt test_peca test_base_legal test_conferencia test_velocidade test_pdf_peca test_tentativas test_tabela_enquadramentos test_registro test_worker_registro`. Expected: `OK`. A linha de base, sem os dois módulos novos, é de 271 testes.

- [ ] **Step 2: Documentar.**
  - `CLAUDE.md`: no passo 5 do fluxo, o registro (caminho, conteúdo, casos que falham, nunca derruba a entrega, nunca vai ao cliente) e o bloco do e-mail.
  - Skill `rodar-testes`: os dois módulos novos no comando do pipeline.
  - `PENDENCIAS.md`: prazo de guarda (*decisão do Klaus*); citar o registro no texto de privacidade; exclusão a pedido apaga a pasta `<case_id>/` inteira; o teste real do Step 4.
  - `PROGRESSO.md`: o registro de auditoria na sessão de 24/12/2026.

- [ ] **Step 3: Commit** dos quatro arquivos: `docs: registro de auditoria da peça`.

- [ ] **Step 4: Teste real, com o Klaus.** *Manda e-mail de verdade; depende do Norton.* Reconstruir os contêineres (`bash deploy/ngrok-local.sh up -d --build express pipeline ngrok`), passar um caso da sandbox e conferir o `.json` ao lado do PDF no bucket e o bloco no e-mail. Feito isso, tirar o item do `PENDENCIAS.md`.
