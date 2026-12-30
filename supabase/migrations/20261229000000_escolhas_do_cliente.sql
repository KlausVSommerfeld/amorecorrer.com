-- O que o cliente marcou no site e não tinha coluna própria, para auditoria.
--
-- Um relato nulo não dizia se o cliente dispensou o relato ou se o texto se perdeu
-- (CASO_696db51f…, 29/12/2026). Formato, conferido pela form-submit:
--   {"relato": "contou"|"dispensou", "multa_de_radar": "sim"|"nao",
--    "dados_do_auto": "leitura"|"digitados", "enquadramento": "lista"|"digitado"}
-- com null no que não se sabe (formulário aberto em outro aparelho).
--
-- Nulável e sem default: casos antigos e site em cache ficam sem as escolhas.
-- Deploy: migration → pipeline → Edge → site. Com a Edge antes do pipeline, a coluna
-- iria crua ao prompt.
ALTER TABLE public.form_submissions ADD COLUMN escolhas_do_cliente jsonb;

COMMENT ON COLUMN public.form_submissions.escolhas_do_cliente IS
  'Opcoes que o cliente marcou no site e que nao tem coluna propria (relato, multa_de_radar, dados_do_auto, enquadramento). So auditoria: vai ao registro JSON, nunca ao modelo nem a decisao alguma. NULL em casos anteriores ao campo.';
