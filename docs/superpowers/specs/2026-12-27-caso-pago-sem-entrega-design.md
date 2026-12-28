# Cliente que pagou e não recebeu: aviso e reenvio

**Estado: aprovada pelo Klaus em 28/12/2026 e implementada.** O que mudou na implementação está no `PROGRESSO.md`, sessão de 28/12/2026.

## O problema

Quem paga pode ficar sem a peça em quatro situações. Em nenhuma delas alguém é avisado:

| Situação | Como o caso fica no banco |
|---|---|
| A peça ficou pronta, mas o e-mail não saiu | `failed`, com o PDF guardado |
| A peça não pôde ser gerada (IA fora do ar, citação recusada duas vezes) | `failed`, sem PDF |
| O pipeline morreu no meio do trabalho | parado em `generating` |
| O pipeline não respondeu e o cliente não clicou de novo | pago e parado em `pending` |

Hoje também não há como reenviar um PDF pronto: a `form-submit` recusa caso encerrado (409).

## O que se quer

1. O Klaus fica sabendo em até 10 minutos, uma vez por caso.
2. Reenviar ou refazer um caso é um comando só.
3. O cliente nunca recebe a peça duas vezes por engano.

**Fora do escopo:** fila durável (#6), reembolso automático e painel de administração.

## Caminhos possíveis

- **A. Avisar no momento da falha.** É o mais simples: o worker manda um e-mail quando o caso falha. Não vê o pipeline que morreu nem o caso parado em `pending`. E, se a falha for do próprio e-mail, o aviso também não sai.
- **B. Varredura periódica (recomendado).** A cada 5 minutos, o pipeline procura casos pagos sem entrega e avisa. Cobre as quatro situações, e um aviso que não saiu é tentado de novo na volta seguinte.
- **C. Serviço de monitoramento externo.** Cobre até o servidor desligado, mas traz custo e outro lugar com dados do negócio.

**Limite do B:** com o servidor inteiro fora do ar, ninguém varre. Um verificador gratuito que só consulte `/health` cobre isso sem ver dado algum; fica para o lançamento, com o #11.

## Desenho do B

**Banco (migration nova):** coluna `alertado_em timestamptz` em `form_submissions` e função `casos_sem_entrega()`, só para a `service_role`. Ela devolve `case_id`, situação e desde quando, para casos pagos, sem `alertado_em`, que estejam em:
- `failed`;
- `generating` há mais de 15 minutos (a IA tem até 180 s por chamada, com duas tentativas);
- `pending` há mais de 10 minutos.

**Express:** `GET /internal/casos-sem-entrega` e `POST /internal/casos-alertados`, assinados como as outras rotas internas.

**Pipeline:** uma tarefa iniciada com o FastAPI consulta a cada 5 minutos e manda **um** e-mail com a lista, para `ALERTA_EMAIL`. Só marca `alertado_em` depois que o e-mail for aceito. O aviso leva o número do caso, a situação e o comando a rodar; nunca nome, CPF ou relato. Sem `ALERTA_EMAIL`, a varredura não roda e o log diz isso ao subir.

**Comando:** `python reenviar.py CASO_…`, dentro do contêiner do pipeline.
- **Com PDF pronto:** baixa o arquivo, confere o sha256 com `generated_documents`, monta o e-mail com `corpo_do_email` e envia. Depois registra `emailed` e fecha o caso como `completed`.
- **Sem PDF:** passa o caso a `generating` e refaz a peça pelo caminho normal.
- **Travas:** mostra a situação e pede confirmação. Recusa caso não pago, caso em andamento há menos de 15 minutos e caso já entregue, salvo com `--mesmo-assim`.

**Chave do Resend:** o reenvio usa uma chave nova (`reenvio/<case_id>/<hora>`). O Resend guarda cada chave por 24 horas e recusa a mesma chave com conteúdo diferente; o `Message-ID` muda a cada envio, então a chave antiga poderia barrar o reenvio.

**Caso refeito que falha de novo:** `alertado_em` volta a vazio quando o comando roda, e o aviso sai outra vez.

## Testes

- Banco: a função devolve cada uma das quatro situações e nenhum caso não pago, entregue, recente ou já avisado; `anon` não a executa.
- Pipeline, com dublês: um aviso por caso; e-mail que falha não marca; aviso sem dado pessoal; as travas do comando; sha256 diferente não envia.
- Real, com o Klaus: derrubar o SMTP num pedido de teste, receber o aviso e reenviar.

## Perguntas para o Klaus (respondidas: aviso só para ele, cliente não é avisado, reenvio manual)

1. **Para qual e-mail vai o aviso?** Sugestão: o seu pessoal, não o de contato do produto.
2. **O cliente deve receber uma mensagem quando algo der errado?** Sugestão: por enquanto, não. Você é avisado em minutos e resolve antes; uma mensagem automática de erro a quem acabou de pagar tende a gerar pedido de estorno.
3. **O reenvio deve ser manual ou automático?** Sugestão: manual no começo, porque um erro automático aqui vira e-mail repetido.
