-- O cliente estava no veículo como passageiro? — spec
-- docs/superpowers/specs/2026-12-27-cliente-passageiro-design.md
--
-- Sem isto, o que um passageiro viu saía na peça como fala de quem dirigia.
-- Nulável e sem default: casos antigos ficam sem resposta e seguem a regra de
-- antes. A tabela já é fechada à chave anônima (20261012000000_rls_fechada).
--
-- Deploy: migration → pipeline → Edge. Com a Edge antes do pipeline, a coluna
-- iria crua ao prompt.
ALTER TABLE public.form_submissions
  ADD COLUMN IF NOT EXISTS cliente_passageiro boolean;

COMMENT ON COLUMN public.form_submissions.cliente_passageiro IS
  'O cliente estava no veículo como passageiro? Só tem valor quando cliente_conduzia = false. Não vai escrita na peça: escolhe a regra do prompt. NULL em casos anteriores ao campo.';
