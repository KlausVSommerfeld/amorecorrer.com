-- Aviso e reenvio — spec docs/superpowers/specs/2026-12-27-caso-pago-sem-entrega-design.md.
-- Rodar contra o banco LOCAL:
--
--   docker exec -i supabase_db_<project> psql -U postgres -d postgres -Xqt \
--     -f - < supabase/tests/casos_sem_entrega_test.sql | grep -E '^ *(not )?ok|ERROR'
--
-- Falha é qualquer linha `not ok` ou `ERROR`. Tudo é desfeito pelo ROLLBACK do fim.

BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(30);

CREATE FUNCTION pg_temp.c(n int) RETURNS text LANGUAGE sql AS
  $$SELECT 'CASO_bbbbbbbb-0000-4000-8000-' || lpad(n::text, 12, '0')$$;

-- O gatilho de updated_at carimba now() em todo UPDATE; o INSERT aceita a data do seed.
INSERT INTO stripe_sessions (id, case_id, payment_status, payment_at)
SELECT 'cs_b' || n, pg_temp.c(n), CASE WHEN n = 8 THEN 'pending' ELSE 'paid' END, now() - interval '1 day'
  FROM generate_series(1, 11) n;
UPDATE stripe_sessions SET payment_at = now() WHERE case_id = pg_temp.c(9);

INSERT INTO form_submissions (case_id, form_token, nome, email, document_status, updated_at) VALUES
  (pg_temp.c(1),  't', 'N', 'a@exemplo.com', 'failed',     now()),                         -- com PDF
  (pg_temp.c(2),  't', 'N', 'a@exemplo.com', 'failed',     now()),                         -- sem PDF
  (pg_temp.c(3),  't', 'N', 'a@exemplo.com', 'generating', now() - interval '20 minutes'), -- preso
  (pg_temp.c(4),  't', 'N', 'a@exemplo.com', 'generating', now() - interval '5 minutes'),  -- em andamento
  (pg_temp.c(5),  't', 'N', 'a@exemplo.com', 'pending',    now() - interval '20 minutes'), -- não entregue
  (pg_temp.c(6),  't', 'N', 'a@exemplo.com', 'pending',    now() - interval '5 minutes'),  -- recente
  (pg_temp.c(7),  't', 'N', 'a@exemplo.com', 'completed',  now() - interval '1 day'),
  (pg_temp.c(8),  't', 'N', 'a@exemplo.com', 'pending',    now() - interval '1 day'),      -- não pago
  (pg_temp.c(9),  't', 'N', 'a@exemplo.com', 'pending',    now() - interval '1 day'),      -- pago agora
  (pg_temp.c(10), 't', 'N', 'a@exemplo.com', 'generating', now() - interval '1 day');      -- enviado, não fechado

INSERT INTO dispatches (case_id, dispatch_key, stripe_session_id, status, updated_at) VALUES
  (pg_temp.c(1),  'k1',  'cs_b1',  'failed',  now()),
  (pg_temp.c(2),  'k2',  'cs_b2',  'failed',  now()),
  (pg_temp.c(3),  'k3',  'cs_b3',  'pending', now() - interval '20 minutes'),
  (pg_temp.c(4),  'k4',  'cs_b4',  'pending', now() - interval '5 minutes'),
  (pg_temp.c(7),  'k7',  'cs_b7',  'sent',    now() - interval '1 day'),
  (pg_temp.c(10), 'k10', 'cs_b10', 'pending', now() - interval '1 day');

INSERT INTO generated_documents (dispatch_key, case_id, email_to, storage_bucket, storage_path, status) VALUES
  ('k1',  pg_temp.c(1),  'a@exemplo.com', 'b', 'p1',  'email_failed'),
  ('k7',  pg_temp.c(7),  'a@exemplo.com', 'b', 'p7',  'emailed'),
  ('k10', pg_temp.c(10), 'a@exemplo.com', 'b', 'p10', 'emailed');

CREATE TEMP TABLE r AS SELECT * FROM casos_sem_entrega() WHERE case_id LIKE 'CASO_bbbbbbbb-%';

-- 1. Quem aparece.
SELECT is((SELECT array_agg(case_id ORDER BY case_id) FROM r),
  ARRAY[pg_temp.c(1), pg_temp.c(2), pg_temp.c(3), pg_temp.c(5), pg_temp.c(10)],
  'so os casos pagos, parados e nao avisados');
SELECT is((SELECT situacao FROM r WHERE case_id = pg_temp.c(1)), 'failed', 'situacao do failed');
SELECT is((SELECT documento FROM r WHERE case_id = pg_temp.c(1)), 'email_failed', 'failed com PDF: status do documento');
SELECT is((SELECT documento FROM r WHERE case_id = pg_temp.c(2)), NULL, 'failed sem PDF: documento nulo');
SELECT is((SELECT situacao FROM r WHERE case_id = pg_temp.c(3)), 'generating', 'situacao do preso');
SELECT is((SELECT desde FROM r WHERE case_id = pg_temp.c(3)), now() - interval '20 minutes', 'desde: o disparo');
SELECT is((SELECT situacao FROM r WHERE case_id = pg_temp.c(5)), 'pending', 'situacao do nao entregue');
SELECT is((SELECT documento FROM r WHERE case_id = pg_temp.c(10)), 'emailed', 'enviado e nao fechado aparece como emailed');

-- 2. Avisado some da lista, e o aviso não encurta nem renova o prazo do reenvio.
UPDATE form_submissions SET alertado_em = now() WHERE case_id IN (pg_temp.c(1), pg_temp.c(3));
SELECT is((SELECT count(*) FROM casos_sem_entrega() WHERE case_id IN (pg_temp.c(1), pg_temp.c(3))), 0::bigint,
  'avisado nao aparece de novo');
SELECT is((SELECT updated_at FROM form_submissions WHERE case_id = pg_temp.c(3)), now(),
  'o gatilho carimba updated_at ao marcar o aviso (por isso o prazo vem do dispatch)');

-- 3. Reabrir.
SELECT is((SELECT dispatch_key FROM reabrir_entrega(pg_temp.c(3))), 'k3', 'preso ha 20 min, ja avisado: reabre com a mesma chave');
SELECT is_empty(format('SELECT * FROM reabrir_entrega(%L)', pg_temp.c(3)), 'segunda reabertura seguida: vazia');
SELECT is((SELECT alertado_em FROM form_submissions WHERE case_id = pg_temp.c(3)), NULL, 'reabrir limpa o aviso');
SELECT is((SELECT dispatch_key FROM reabrir_entrega(pg_temp.c(1))), 'k1', 'failed: reabre');
SELECT is((SELECT document_status FROM form_submissions WHERE case_id = pg_temp.c(1)), 'generating', 'failed vai a generating');
SELECT is((SELECT status FROM dispatches WHERE case_id = pg_temp.c(1)), 'pending', 'dispatch volta a pending');
SELECT is((SELECT email FROM reabrir_entrega(pg_temp.c(5))), 'a@exemplo.com', 'pending sem dispatch: reabre e devolve o e-mail');
SELECT is((SELECT count(*) FROM dispatches WHERE case_id = pg_temp.c(5)), 1::bigint, 'pending: dispatch criado');
SELECT is_empty(format('SELECT * FROM reabrir_entrega(%L)', pg_temp.c(4)), 'em andamento ha 5 min: recusa');
SELECT is_empty(format('SELECT * FROM reabrir_entrega(%L)', pg_temp.c(7)), 'entregue: recusa');
SELECT is((SELECT document_status FROM form_submissions WHERE case_id = pg_temp.c(7)), 'completed', 'entregue continua completed');
SELECT is_empty(format('SELECT * FROM reabrir_entrega(%L)', pg_temp.c(8)), 'nao pago: recusa');
SELECT is_empty(format('SELECT * FROM reabrir_entrega(%L)', pg_temp.c(11)), 'sem formulario: recusa');
SELECT is((SELECT count(*) FROM casos_sem_entrega() WHERE case_id = pg_temp.c(1)), 0::bigint, 'reaberto agora: fora da lista');
UPDATE form_submissions SET document_status = 'failed' WHERE case_id = pg_temp.c(1);
SELECT is((SELECT count(*) FROM casos_sem_entrega() WHERE case_id = pg_temp.c(1)), 1::bigint, 'falhou de novo: volta a lista');

-- 4. Quem executa.
SELECT ok(NOT has_function_privilege('anon', 'public.casos_sem_entrega()', 'EXECUTE'), 'anon nao lista');
SELECT ok(NOT has_function_privilege('authenticated', 'public.reabrir_entrega(text)', 'EXECUTE'), 'authenticated nao reabre');
SELECT ok(NOT has_function_privilege('anon', 'public.reabrir_entrega(text)', 'EXECUTE'), 'anon nao reabre');
SELECT ok(has_function_privilege('service_role', 'public.casos_sem_entrega()', 'EXECUTE'), 'service_role lista');
SELECT ok(has_function_privilege('service_role', 'public.reabrir_entrega(text)', 'EXECUTE'), 'service_role reabre');

SELECT * FROM finish();
ROLLBACK;
