---
name: rodar-testes
description: "Comandos e armadilhas das suítes de teste do projeto — pgTAP (radar, entrega, RLS), Storage, pipeline Python, extratores do CTB e de enquadramentos, radar:test e scripts manuais. Use antes de rodar ou acrescentar testes."
---

# Rodar os testes

**Testes:** há três instrumentos, e nenhum cobre o fluxo inteiro sozinho.

```bash
# 26 testes de borda do RPC do radar (pgTAP), isolados dos radares reais (TRUNCATE revertido). `supabase test db` falha sob WSL
# pelo helper de credenciais do Docker; por psql funciona igual:
docker exec -i supabase_db_<ref> psql -U postgres -d postgres -Xqt \
  -f - < supabase/tests/verificar_medidor_test.sql | grep -E '^ *(not )?ok'

# 29 testes da entrega única (pgTAP, transação revertida) e a prova de concorrência
# (dois psql reservando o mesmo caso; cria e apaga um caso de teste no banco local):
docker exec -i supabase_db_<ref> psql -U postgres -d postgres -Xqt \
  -f - < supabase/tests/entrega_test.sql | grep -E '^ *(not )?ok|ERROR'
bash supabase/tests/entrega_concorrencia.sh

# 30 testes do aviso e do reenvio de caso pago sem entrega (pgTAP, transação revertida):
docker exec -i supabase_db_<ref> psql -U postgres -d postgres -Xqt \
  -f - < supabase/tests/casos_sem_entrega_test.sql | grep -E '^ *(not )?ok|ERROR'

# 53 testes da RLS fechada (pgTAP, transação revertida): a chave anônima barrada, a service_role
# funcionando e varreduras do catálogo que reprovam tabela, política ou função nova aberta:
docker exec -i supabase_db_<ref> psql -U postgres -d postgres -Xqt \
  -f - < supabase/tests/rls_test.sql | grep -E '^ *(not )?ok|ERROR'

# asserção de Storage — buckets e policies NÃO entram no `db dump`, então é a
# única rede contra a regressão do bucket sumir:
npx supabase db query --local -f tests/sql/assert_storage_setup.sql
```

Os testes Python do pipeline rodam fora do venv, de dentro de `pipeline/`: `python3 -m unittest test_verificacao test_diagnostico_paridade test_prompt test_peca test_base_legal test_conferencia test_velocidade test_pdf_peca test_tentativas test_tabela_enquadramentos test_registro test_worker_registro test_alerta test_saldo test_reenviar`. O `test_worker_registro` importa o worker com dublês no lugar da rede e do `config`: não lê o `.env` nem manda e-mail. O `test_pdf_peca` precisa de `reportlab` e `pyphen` e se pula sem eles; para rodá-lo fora do venv: `pip install --target "$HOME/.cache/amorecorrer-pdfdeps" reportlab==4.4.0 pyphen==0.18.1` e `PYTHONPATH="$HOME/.cache/amorecorrer-pdfdeps:."`. **Nunca `unittest discover`** — `test_resend_smtp.py` casa com o padrão e manda um e-mail real ao ser importado. O extrator da tabela de enquadramentos tem 23 testes contra o PDF real, de dentro de `enquadramentos/`: `PYTHONPATH="$HOME/.cache/amorecorrer-pdftext:$HOME/.cache/ctb-testdeps" python3 -m pytest -q` (pypdf 5.1.0 em `$HOME/.cache/amorecorrer-pdftext`; os do CTB, de dentro de `CTB-compilado_files/`, com `PYTHONPATH="$HOME/.cache/ctb-testdeps" python3 -m pytest -q tests/`). O `npm run radar:test` cobre também `supabase/functions/form-submit/*.test.ts`, `supabase/functions/_shared/*.test.ts`, `supabase/functions/stripe-webhook/*.test.ts` e `supabase/functions/ler-notificacao/*.test.ts`. O eval da leitura contra notificações reais (que nunca entram no git) está em `scripts/ocr-eval/README.md`.

Os 4 scripts PowerShell em `tests/edge-functions/*.ps1` são manuais e **param no formulário — nenhum deles chega ao PDF ou ao e-mail**; o `README.md` de lá está desatualizado. O fluxo completo com PDF e e-mail foi exercitado à mão em 15/09/2026 (ver `PROGRESSO.md`).
