# Registro de auditoria da peça — Design

*Escrito em 24/12/2026. Desenho escolhido em conversa com o Klaus na mesma data. Vem antes da correção do
"seu filho dirigia" (`PENDENCIAS.md › A peça`).*

## 1. Por quê

Quando uma peça sai errada, hoje não dá para saber de onde veio o erro. Os dados do cliente ficam em
`form_submissions`, mas o rascunho da IA e as instruções que ela recebeu se perdem. O registro permite
auditar cada caso depois; o cliente, por sua vez, passa a conferir no e-mail o que ele mesmo informou.

## 2. O que muda

**Um JSON por caso**, gravado pelo pipeline no bucket privado `generated-recursos`, ao lado do PDF:
`<case_id>/<dispatch_key>.json`. **O e-mail** ganha o bloco "O que você nos informou".

Fora do escopo: enviar o JSON ao cliente, tela para consultar os registros, versão em HTML (pode ser gerada
do JSON depois), registro retroativo dos casos antigos, apagamento automático.

## 3. Caminhos considerados

| Decisão | Escolhido | Alternativas |
|---|---|---|
| Formato | **JSON**: pesquisável e comparável entre casos | HTML: bom de ler, mas repete o PDF |
| Lugar | **bucket do PDF**, mesmo caminho com `.json`: sem migration nem mudança no Express | coluna `jsonb` em `generated_documents`: exige migration, e caso que falha antes do PDF não tem linha lá |
| Cliente | **resumo no corpo do e-mail** (escolha do Klaus) | JSON em anexo: poderia ser protocolado junto, com o relato cru e os rascunhos recusados; e expõe as instruções à IA |

## 4. O registro

| Chave | Conteúdo |
|---|---|
| `versao` | `1` |
| `case_id`, `dispatch_key`, `gerado_em` | identificação; hora em UTC |
| `resultado` | `peca_gerada` ou `falhou` |
| `erro` | tipo e mensagem da falha; `null` se não houve |
| `dados_do_cliente` | a linha de `form_submissions` como o pipeline a recebeu, sem `form_token` e `dup_guard`; inclui `justificativa`, `cliente_conduzia` e `verificacao_medidor` |
| `ia` | modelo, instruções de sistema, mensagem do usuário e `tentativas`: cada rascunho cru, na ordem, com as citações recusadas |
| `base_legal` | `sha256` e data do CTB, enquadramento, código e artigos |
| `decisoes` | situação da velocidade, inciso da conta, advertência, frases do cliente removidas, pedido do modelo removido |
| `peca` | a peça final por partes (os campos de `Peca`) |
| `pdf` | `sha256` e caminho |

O que ainda não existia no momento da falha fica `null`. Assim, um caso recusado duas vezes pela conferência
guarda os dois rascunhos e os motivos, mas `peca` e `pdf` ficam `null`.

## 5. Regras

- **Quando grava.** No sucesso, depois do upload do PDF e antes do e-mail. Na falha antes disso, no tratamento
  de erro, antes de avisar o Express. Se os dados do caso nem chegaram a ser lidos, não há registro.
- **Falha do e-mail** não muda o registro: a peça foi gerada, e o resultado do envio já fica em
  `generated_documents`.
- **Gravar o registro nunca derruba a entrega.** Montagem ou upload que falhe vira um aviso no log, e o caso
  segue como seguiria sem ele.
- **Nada do conteúdo vai ao log**, só `case_id`, resultado e caminho.
- **Nenhum segredo entra:** nem chave de API, nem assinatura HMAC, nem `form_token`.
- **O registro não altera a peça.** Nada do que vai ao modelo muda.

## 6. O bloco do e-mail

Entra em `corpo_do_email`, depois do aviso de revisão:

```
O QUE VOCÊ NOS INFORMOU
Confira com a peça antes de protocolar. Este resumo é só para você: não o entregue ao órgão.

Estágio: Defesa prévia
Auto de infração: E123456
Placa: ABC1D23
Data da infração: 01/10/2026, 14:30
Local: Av. Brasil, 100
Órgão autuador: CET-RIO
Enquadramento: art. 218, I
Velocidade permitida / aferida / considerada: 80 / 97 / 90 km/h
Quem dirigia: outra pessoa
Seu relato:
"…"
```

Os valores saem do código, não da IA. Campo vazio não aparece. "Quem dirigia" mostra "você" ou "outra pessoa";
sem resposta, a linha some. CPF e endereço ficam de fora: já estão na peça, onde o cliente os confere. O
relato vai inteiro, como ele escreveu. Se houver erro, o bloco não oferece correção automática, que não existe hoje.

## 7. Privacidade

É mais uma cópia de CPF, endereço e relato, com o mesmo acesso do PDF (só `service_role`). Um pedido de
exclusão precisa apagar a pasta `<case_id>/` inteira. Entram no `PENDENCIAS.md`: citar o registro no texto de
privacidade e definir por quanto tempo guardá-lo (*decisão do Klaus*; a política hoje fala em "até 5 anos").

## 8. Como se comprova

- **Testes:** registro completo; duas recusas; falha antes da IA; sem `form_token` nem `dup_guard`; falha do
  upload do registro não impede o e-mail; bloco do e-mail com todos os campos, sem opcionais e nos três estados
  do condutor. As suítes atuais do pipeline continuam passando.
- **Execução real:** um caso de teste pelo pipeline, conferindo o JSON no bucket e o e-mail. *Manda e-mail real:
  só com o Klaus, e depende do Norton.*

## 9. A cargo de quem implementa

Nomes de funções e a divisão dos arquivos (sugestão: `pipeline/registro.py`, puro e testável sem rede) e como
capturar cada rascunho, inclusive quando a conferência recusa o segundo.
