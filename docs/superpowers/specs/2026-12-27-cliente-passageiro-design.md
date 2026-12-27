# O cliente estava no veículo como passageiro — design

**Aprovado por Klaus em 27/12/2026** (opção A).

## Por quê

O que um passageiro viu sai na peça como "Segundo quem conduzia o veículo, a placa estava pichada" (10 de 10 peças na rodada de 24/12/2026): a fala é atribuída à pessoa errada, num documento que o cliente assina. O sistema só sabe que o cliente não dirigia; não sabe se ele estava no carro. Dois ajustes só no texto da regra não resolveram.

## O que muda para o cliente

No questionário (passo 3) e no formulário, a mesma pergunta passa a ter três respostas:

```
Era você quem dirigia o veículo no momento da infração?
( ) Sim, eu dirigia
( ) Não, eu estava como passageiro
( ) Não, eu não estava no veículo
```

- **Peça:** o que o passageiro viu entra como "O autuado afirma ter visto que…"; o que ele ouviu de quem dirigia continua como "Segundo quem conduzia o veículo, …". A peça não diz que ele era passageiro: revelaria que não dirigia.
- **E-mail:** o resumo mostra "Quem dirigia: outra pessoa (você era passageiro)".
- **Diagnóstico e aviso de indicação do condutor:** iguais aos de quem não dirigia.

## Abordagens

- **A (escolhida): terceira resposta na mesma pergunta.** Nenhum passo a mais.
- **B: segunda pergunta depois do "Não".** Mantém a atual intacta, mas custa um clique.

## Decisões de construção

- Coluna nova `form_submissions.cliente_passageiro boolean`, sem default. `cliente_conduzia` não muda de sentido: as duas respostas "não" gravam `false`. `cliente_passageiro` só tem valor quando `cliente_conduzia = false`; senão é `NULL`.
- No navegador, a resposta ganha o valor `'passageiro'`. Rascunho salvo com `'nao'` continua válido e aparece como "não estava no veículo", editável.
- A resposta nunca vai ao modelo (`CAMPOS_INTERNOS`): escolhe o texto da regra. Regra nova só com `cliente_conduzia = false` **e** `cliente_passageiro = true`; `NULL` (casos antigos) usa a regra atual.
- A rede de segurança tira também a frase que ponha o autuado como passageiro ou no banco do carona, sempre que ele não respondeu "sim, eu dirigia".
- Entrada inesperada nunca recusa o envio: vira `NULL`.
- **Ordem de publicação:** migration → pipeline → Edge → site. Com a Edge antes do pipeline, a coluna iria crua ao prompt.

## Fora do escopo

Mudar as regras de quem dirigia ou de quem não estava no veículo.

## Critério de aceite

Rodada real no DeepSeek com dados fictícios. Relatos de passageiro: nenhuma peça identifica quem dirigia ou diz que o autuado era passageiro, e pelo menos 9 de 10 atribuem ao autuado o que ele viu. Os outros relatos ficam como em 24/12/2026. Se a IA falhar no critério depois de dois ajustes, nada é publicado e o resultado vai ao Klaus.
