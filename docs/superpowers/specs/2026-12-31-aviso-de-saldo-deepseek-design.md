# Aviso de saldo baixo do DeepSeek — design

Aprovado pelo Klaus em 31/12/2026.

**Por quê:** as peças e a leitura das fotos usam a mesma conta do DeepSeek. Sem saldo a API responde 402 e todo pedido pago vai a `failed`. Em 31/12 as medições quase zeraram a conta e só se soube pela recusa.

**O que faz:** a cada hora o pipeline consulta `GET /user/balance` (gratuito) e, se estiver baixo, manda um e-mail para `ALERTA_EMAIL`.

| Nível | Quando |
|---|---|
| Aviso | abaixo de US$ 1,00 |
| Urgente | abaixo de US$ 0,25, ou `is_available` falso |

- Um e-mail por nível; a recarga rearma o aviso.
- O e-mail diz o saldo, o que para e onde recarregar. Nenhum dado de cliente.
- Consulta que falha, ou resposta que não se entende, vai só ao log; nunca conta como saldo baixo nem afeta a entrega.
- O nível avisado fica na memória: reiniciar o contêiner com o saldo baixo pode repetir o aviso.

**Fora:** servidor desligado, recarga automática, bloqueio do checkout sem saldo.

**Abordagens:** (1) consulta periódica junto do aviso que já existe, escolhida; (2) avisar só quando uma peça falhar com 402, descartada porque o cliente já pagou; (3) consultar a cada pedido, descartada porque atrasa a entrega e não avisa em período sem pedidos.
