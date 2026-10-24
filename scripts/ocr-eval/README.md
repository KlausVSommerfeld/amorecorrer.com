# Eval da leitura da notificação

Mede a leitura da Edge `ler-notificacao` (o mesmo prompt e o mesmo normalizador, em
`supabase/functions/ler-notificacao/leitura.ts`) contra notificações reais, campo a
campo. Spec: `docs/superpowers/specs/2026-10-23-ocr-notificacao-design.md`, §8.2.

**As notificações e os gabaritos têm dados pessoais e nunca entram no git.** Guarde as
duas pastas fora do repositório.

## Montar a pasta

```
<pasta>/N1/frente.jpg          1 a 4 fotos (jpg ou png), na ordem do nome
<pasta>/N1/verso.jpg
<pasta>/N1/gabarito.json       a leitura esperada, conferida à mão
<pasta>/N2/...
```

PDF: exporte as páginas como PNG antes (não há `pdftoppm` nem PyMuPDF neste ambiente).

O `gabarito.json` tem as chaves da leitura (`placa`, `data_limite`, `medidor_numero_serie`…)
no formato que a Edge devolve: datas em `AAAA-MM-DD`, data e hora em `AAAA-MM-DDTHH:MM`,
placa sem hífen, código como `7455-0`, velocidades só com o número, CEP só com dígitos.
Campo que não existe no papel é `null` — é assim que o eval pega valor inventado. Campo
fora do gabarito não entra na conta.

## Rodar

```bash
python3 scripts/ocr-eval/preparar.py <pasta> <saida>      # PIL; fora do -I, porque o PIL está no site-packages do usuário
node --env-file=.env scripts/ocr-eval/avaliar.ts <saida>  # chama a DeepSeek: custa alguns centavos
```

O relatório traz, por campo, acertos sobre os campos com valor no gabarito, erros,
omitidos e inventados, e os tokens por notificação. Não imprime nenhum valor.

## Critério para ir ao ar

- **Zero campos inventados** (o script sai com código 1 se houver).
- Campo com menos de **80% de acerto exato** sai do preenchimento automático e fica vazio
  (em `respostasDaLeitura` e `camposDaLeitura`, `src/lib/notificacao.ts`): preencher errado é
  pior que não preencher. Os números finais o Klaus decide olhando o relatório.
