-- Aviso e reenvio de caso pago sem entrega — spec
-- docs/superpowers/specs/2026-12-27-caso-pago-sem-entrega-design.md.
--
--   casos_sem_entrega() — o que a varredura do pipeline (pipeline/alerta.py) avisa.
--   reabrir_entrega(p_case_id) — a trava do comando manual (pipeline/reenviar.py).
--
-- O prazo de um caso em `generating` conta por dispatches.updated_at, e não pelo
-- updated_at do formulário: marcar `alertado_em` dispara o gatilho de updated_at, e
-- o caso recém-avisado pareceria em andamento, recusando o reenvio por 15 minutos.

ALTER TABLE public.form_submissions ADD COLUMN alertado_em timestamptz;
COMMENT ON COLUMN public.form_submissions.alertado_em IS
  'Quando o operador foi avisado de que este caso pago esta sem entrega. Um aviso por caso; reabrir_entrega limpa, para uma nova falha avisar de novo.';

CREATE FUNCTION public.casos_sem_entrega()
RETURNS TABLE(case_id text, situacao text, documento text, desde timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT c.case_id, c.situacao, c.documento, c.desde
    FROM (
      SELECT fs.case_id,
             fs.document_status AS situacao,
             gd.status AS documento,
             CASE fs.document_status
               WHEN 'generating' THEN coalesce(d.updated_at, fs.updated_at)
               WHEN 'pending' THEN greatest(fs.updated_at, ss.payment_at)
               ELSE fs.updated_at
             END AS desde
        FROM form_submissions fs
        JOIN stripe_sessions ss ON ss.case_id = fs.case_id AND ss.payment_status = 'paid'
        LEFT JOIN dispatches d ON d.case_id = fs.case_id
        LEFT JOIN generated_documents gd ON gd.dispatch_key = d.dispatch_key
       WHERE fs.alertado_em IS NULL
         AND fs.document_status IN ('failed', 'generating', 'pending')
    ) c
   WHERE c.situacao = 'failed'
      -- Duas chamadas a IA de ate 180 s e as novas tentativas do e-mail cabem em 15 min.
      OR (c.situacao = 'generating' AND c.desde < now() - interval '15 minutes')
      OR (c.situacao = 'pending' AND c.desde < now() - interval '10 minutes')
   ORDER BY c.desde;
$$;

CREATE FUNCTION public.reabrir_entrega(p_case_id text)
RETURNS TABLE(dispatch_key text, email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
#variable_conflict use_column
DECLARE
  _sessao_id text;
  _disparo timestamptz;
  _email text;
  _chave text;
BEGIN
  SELECT ss.id INTO _sessao_id
    FROM stripe_sessions ss
   WHERE ss.case_id = p_case_id AND ss.payment_status = 'paid';
  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Trava o dispatch antes de ler a hora: de dois comandos simultaneos sobre um caso
  -- preso, o segundo espera aqui e ja le o disparo do primeiro.
  SELECT d.updated_at INTO _disparo
    FROM dispatches d
   WHERE d.case_id = p_case_id
     FOR UPDATE;

  UPDATE form_submissions fs
     SET document_status = 'generating',
         stripe_session_id = _sessao_id,
         alertado_em = NULL,
         updated_at = now()
   WHERE fs.case_id = p_case_id
     AND (fs.document_status IN ('failed', 'pending')
          OR (fs.document_status = 'generating'
              AND coalesce(_disparo, fs.updated_at) < now() - interval '15 minutes'))
  RETURNING fs.email INTO _email;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  INSERT INTO dispatches AS d (case_id, dispatch_key, stripe_session_id, status, created_at)
  VALUES (p_case_id, gen_random_uuid()::text, _sessao_id, 'pending', now())
  ON CONFLICT (case_id) DO UPDATE
     SET status = 'pending',
         stripe_session_id = EXCLUDED.stripe_session_id,
         updated_at = now()
  RETURNING d.dispatch_key INTO _chave;

  RETURN QUERY SELECT _chave, _email;
END;
$$;

REVOKE ALL ON FUNCTION public.casos_sem_entrega() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.casos_sem_entrega() TO service_role;
REVOKE ALL ON FUNCTION public.reabrir_entrega(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reabrir_entrega(text) TO service_role;

COMMENT ON FUNCTION public.casos_sem_entrega() IS
  'Casos pagos sem entrega e ainda nao avisados: failed, generating ha mais de 15 min, pending ha mais de 10 min. documento e o status em generated_documents (nulo = sem PDF; emailed = o e-mail saiu e o caso nao foi fechado).';
COMMENT ON FUNCTION public.reabrir_entrega(text) IS
  'Uso manual (pipeline/reenviar.py): leva um caso pago em failed, pending ou generating ha mais de 15 min a generating e devolve (dispatch_key, email). Vazio quando nao pago, em andamento ou entregue. Quem chama precisa conferir antes se o e-mail ja saiu.';
