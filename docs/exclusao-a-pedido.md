# Exclusão dos dados a pedido do cliente

**Rascunho de 27/12/2026, aguardando a aprovação do Klaus.** Cumpre a seção 6 da política de privacidade: os dados ficam até o cliente pedir a exclusão. O SQL foi testado no banco local, com dados fictícios.

A política promete resposta em até 15 dias úteis.

## 1. Confirmar quem pede

O pedido precisa vir do **mesmo e-mail** usado na compra. Se vier por WhatsApp ou de outro endereço, responda para o e-mail da compra e espere a confirmação por lá. Não peça documento: seria coletar mais dados para apagar dados.

Avise que, depois da exclusão, não dá para reenviar nem corrigir a peça.

## 2. Achar os casos

No SQL Editor da Supabase:

```sql
select case_id, document_status, created_at
from public.form_submissions
where lower(email) = lower('EMAIL_DO_CLIENTE');
```

Pode haver mais de um. Se o cliente informar o `CASO_…` do rodapé do e-mail, confira que ele está na lista.

- **`generating`:** espere terminar. Apagar no meio faria o pipeline gravar arquivos depois da exclusão.
- **`pending`:** o cliente ainda não recebeu a peça; confirme se ele quer mesmo desistir.
- **Nada encontrado:** quem pagou e não enviou o formulário só existe em `stripe_sessions`. Procure o pagamento pelo e-mail no painel do Stripe; o `case_id` está nos metadados.

## 3. Apagar os arquivos

No painel da Supabase: **Storage → `generated-recursos` → pasta `CASO_…` → excluir a pasta inteira**. Ela guarda a peça (`.pdf`) e o registro de auditoria (`.json`), que contém o relato e todos os dados.

Comece pelos arquivos: a pasta tem o nome do caso, e é mais fácil conferir enquanto ele ainda está no banco.

## 4. Apagar do banco

Troque o `case_id` nas três linhas e rode tudo junto:

```sql
begin;
delete from public.generated_documents where case_id = 'CASO_…';
delete from public.dispatches          where case_id = 'CASO_…';
delete from public.stripe_sessions     where case_id = 'CASO_…';
commit;
```

A ordem importa: o banco recusa apagar o `dispatches` antes do documento. A última linha leva junto o formulário e o log do radar.

## 5. Conferir

Todos os números devem ser zero:

```sql
select
  (select count(*) from public.stripe_sessions     where case_id = 'CASO_…') as sessoes,
  (select count(*) from public.form_submissions    where case_id = 'CASO_…') as formularios,
  (select count(*) from public.dispatches          where case_id = 'CASO_…') as entregas,
  (select count(*) from public.generated_documents where case_id = 'CASO_…') as documentos,
  (select count(*) from public.radar_consultas_log where case_id = 'CASO_…') as radar,
  (select count(*) from storage.objects            where name like 'CASO_…/%') as arquivos;
```

## 6. O que fica fora do nosso banco

| Onde | O que tem | O que fazer |
|---|---|---|
| Resend | Cópia do e-mail, com o relato e o PDF anexo | Pedir a remoção a support@resend.com |
| DeepSeek | Os dados enviados para redigir a peça | Não encontramos prazo publicado; ver os textos de privacidade |
| Stripe | Pagamento e e-mail | Manter: é o registro da venda |
| Backups da Supabase, se o plano tiver | Cópia do banco | Somem quando o backup expira; conferir o prazo do plano |
| Logs do pipeline | Só o número do caso | Nada |

## 7. Responder

> Olá! Excluímos os seus dados pessoais, a peça e os registros do seu pedido. Mantivemos apenas o registro do pagamento, que a lei nos obriga a guardar. A partir de agora, não conseguimos reenviar nem corrigir a peça.

Anote só a data e o número do caso excluído, sem nome nem e-mail.

## A confirmar com um advogado

- Se o registro do pagamento é mesmo a única coisa que a lei obriga a guardar, e por quanto tempo.
- Se convém guardar algo para se defender de uma reclamação futura sobre a peça.
