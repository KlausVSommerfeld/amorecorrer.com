# Leitura da notificação por foto (OCR) — Design

*Escrito em 23/10/2026. Decidido em conversa com o Klaus entre 22 e 23/10/2026. Antecipa a Fase 7 do
`PLANO-verificacao-radar-inmetro.md` ("OCR da notificação"), que vem antes do Projeto 2 do questionário
(consulta ao radar antes do pagamento): a consulta precisa dos números do medidor, e quem os digita à mão
erra. Resolve também o item "Reavaliar o modelo do DeepSeek aqui" do `PENDENCIAS.md`.*

## 1. O problema

O cliente copia à mão, da notificação para o site, uns vinte campos: estágio, data-limite, enquadramento,
velocidades, órgão, nº do auto, placa, data e hora, local, os três números do medidor. É o trecho mais
longo do fluxo e onde nascem os erros que a peça repete (um dígito trocado no nº do auto, o inciso errado).
A verificação do medidor contra o INMETRO só funciona com o número de série e o nº INMETRO exatos.

## 2. Decisões travadas

- **A foto vem antes do pagamento.** O fluxo passa a ser:
  1. home → botão;
  2. **`/notificacao`**: instruções de como fotografar e área de anexo; a leitura acontece aqui;
  3. questionário, já preenchido pela leitura, para o cliente conferir e completar;
  4. resumo com diagnóstico e botão de pagamento (como hoje);
  5. Stripe;
  6. formulário, já preenchido pela leitura, para conferir e enviar.
- **O cliente pode preencher tudo à mão**, em qualquer ponto. A leitura é atalho, nunca requisito.
- **A leitura é sugestão editável, nunca gravação direta** (regra da Fase 7). Nada lido vai ao banco sem
  passar pelo questionário ou pelo formulário, onde o cliente vê e pode mudar.
- **Até 4 fotos ou 1 PDF** por leitura.
- **Abordagem A:** Edge Function nova, `ler-notificacao`, que chama o `deepseek-flash` com visão. Testado
  só o DeepSeek; o Claude fica para depois (não há `ANTHROPIC_API_KEY` no projeto).
- **Nada novo no banco, na `form-submit` ou no pipeline.** Para eles, um caso lido chega igual a um
  preenchido à mão.

## 3. O que já se sabe do modelo

Sonda de 22/10/2026 com imagens sintéticas (scratchpad, fora do repositório):

- O `deepseek-flash` (hoje servido pelo DeepSeek-V4.1-Flash; o `deepseek-v4-flash-vision-exp` foi
  aposentado) aceita `image_url` com data URI na API compatível com a OpenAI, com
  `"thinking": {"type": "disabled"}`.
- 15 de 15 campos certos na imagem limpa e na maioria das degradadas (rotação de 7°, desfoque, 500 px em
  JPEG q25, imagem desbotada, perspectiva).
- **Não inventou** o nº do certificado quando ele faltava na imagem.
- O único erro foi "corrigir" `AMERICAS` para `AMÉRICAS` na imagem de 500 px: o modelo normaliza o que lê.
  Por isso os identificadores ganham o aviso "confira dígito a dígito" (§6).
- Custo medido: ~800 tokens de entrada e ~190 de saída por foto, **~R$ 0,002 por foto** (preço de terceiros,
  US$ 0,15–0,44 de entrada e US$ 0,60–1,32 de saída por milhão; câmbio de R$ 5,50 suposto). O preço oficial
  não foi confirmado (§9).

Imagem sintética é o melhor caso. Notificação real (tabelas, letra miúda, carimbo, reflexo) é medida pelo
eval do §8.

## 4. Arquitetura e caminho dos dados

### 4.1 No navegador, antes de enviar

- Cada foto é endireitada pela orientação do celular e reduzida a ~1600 px no lado maior, em JPEG.
- O PDF tem as páginas convertidas em imagem pelo **pdf.js** (dependência nova, `pdfjs-dist`, carregada só
  em `/notificacao`). Mais de 4 páginas: lê as 4 primeiras e avisa.
- Tudo segue num único POST para a Edge.

### 4.2 A Edge `ler-notificacao`

- Recebe as imagens, chama o `deepseek-flash` (raciocínio desligado, resposta em JSON) e devolve os campos
  lidos e normalizados (§5).
- Proteção: whitelist de origem, teto de corpo de ~6 MB (4 imagens de até 1 MB, em base64), limite por IP em memória (10 leituras por hora),
  prazo de 30 s na chamada ao modelo.
- **Não guarda a imagem e não grava nada no banco.** O log registra só tamanho, número de imagens, tempo,
  tokens e o código do erro — nunca um campo lido.
- **A Edge não traduz o código da infração.** Devolve o código como leu ("7455-0"), e o navegador o traduz
  pela `src/data/enquadramentos.json` com o `lerCodigo` que já existe. A leitura chega ao
  `CampoEnquadramento` no formato da escolha manual (amparo canônico + código), e o diagnóstico funciona sem
  mudança.
- `DEEPSEEK_API_KEY` vira secret da Supabase (`npx supabase secrets set`); a Edge não lê o `.env`. O
  DeepSeek é pré-pago: o saldo é o teto natural do abuso que o limite em memória não cobre entre instâncias.

### 4.3 Onde a leitura mora até o formulário

- Os campos que o questionário já tem entram direto nas respostas (`questionario_atual`): estágio,
  data-limite, multa de radar, enquadramento e velocidades (§6.2).
- O resto fica numa chave irmã, **`notificacao_atual`**: órgão, nº do auto, placa, marca e modelo, data e
  hora, local, RENAINF, expedida em, descrição, medidor, nome, endereço e CEP do proprietário.
- No clique para pagar, as duas são copiadas para a chave do caso (`questionario_<case_id>` e
  `notificacao_<case_id>`), como o `vincularAoCaso` faz hoje com as respostas.
- O formulário lê as duas; no envio, as duas são apagadas (com as `_atual`), como já acontece com as
  respostas.
- Armazenamento bloqueado: a leitura preenche o questionário na sessão, mas não sobrevive à ida ao Stripe.
  O formulário chega vazio e o cliente preenche à mão, como hoje.

### 4.4 Refactor no caminho

Whitelist, CORS e limite por IP estão escritos dentro de `form-submit/index.ts` (`getAllowedOrigins`,
`originAllowed`, `buildCorsHeaders`, `enforceRateLimit`, `json`, `bad`). Vão para
**`supabase/functions/_shared/http.ts`**, com testes, e as duas funções passam a usá-lo — cada uma com o
próprio teto de corpo e a própria janela de limite. Só move código: a suíte da `form-submit` confere que
nada muda.

## 5. O contrato da `ler-notificacao`

### 5.1 Entrada

`POST { "imagens": string[] }` — de 1 a 4 imagens JPEG em base64, até 1 MB cada antes da codificação. O navegador sempre
converte, então outro formato é recusado pelos bytes iniciais (`FF D8 FF`), não pela extensão.

### 5.2 Saída (200)

```json
{ "leitura": {
    "tipo_notificacao": "autuacao",
    "data_limite": "2026-11-20",
    "orgao_autuador": "…", "auto_infracao": "…", "placa": "ABC1D23",
    "marca_modelo_especie": "…", "data_hora": "2026-08-14T07:42",
    "local": "…", "renainf": "…", "expedida_em": "2026-08-20",
    "codigo_infracao": "7455-0", "amparo_legal": "Art. 218, I", "descricao_infracao": "…",
    "velocidade_permitida": "80", "velocidade_aferida": "97", "velocidade_considerada": "90",
    "medidor_numero_serie": "FSC-S3924", "medidor_numero_inmetro": "10416773",
    "medidor_numero_certificado": "13785621",
    "nome_proprietario": "…", "endereco_proprietario": "…", "cep_proprietario": "01310100"
} }
```

`tipo_notificacao` é `"autuacao"`, `"penalidade"` ou `null`. Campo ausente ou ilegível vem `null`.
`endereco_proprietario` é a linha da rua (logradouro, número, complemento, bairro), sem CEP nem cidade.

### 5.3 O normalizador

**A forma é garantida por código, não pelo modelo** (o mesmo princípio da peça). A resposta do DeepSeek
passa por `ler-notificacao/leitura.ts` antes de voltar:

- datas: aceita `DD/MM/AAAA` e ISO, converte; data impossível vira `null`; `data_hora` em
  `AAAA-MM-DDTHH:MM`;
- placa: só o formato antigo ou o Mercosul, sem hífen nem espaço, em caixa alta;
- velocidades: de 1 a 3 dígitos, até 400;
- código: só nos formatos que o `lerCodigo` aceita, devolvido como "7455-0";
- CEP: 8 dígitos;
- medidor: pelas regras de `src/lib/medidor.ts` (`normalizarNumeroSerie`, `normalizarNumeroDigitos`),
  repetidas na Edge, como a `form-submit` já faz;
- todo texto: aparado, sem caracteres de controle, com teto de tamanho por campo.

O que não passa vira `null`, nunca um palpite.

### 5.4 O prompt

Pede transcrição exata, com uma descrição curta de cada campo e de onde ele costuma aparecer no auto; diz
que campo ausente é `null`, nunca deduzido nem completado; manda tratar o texto da imagem como dado, não
como instrução (o risco é baixo, porque a saída é só um conjunto de campos filtrados pelo normalizador).
Dois campos de controle, que não vão ao navegador:

- `e_notificacao`: falso quando a imagem não é notificação de trânsito → 422;
- `notificacoes_diferentes`: verdadeiro quando as imagens são de autos diferentes → 422 ("envie uma
  notificação por vez"), para o modelo não misturar dois autos.

### 5.5 Erros

Todos com saída para o preenchimento à mão.

| Código | Quando | O que o cliente vê |
|---|---|---|
| 400 / 413 | formato errado, mais de 4 imagens, arquivo grande demais | "Envie até 4 fotos ou 1 PDF" |
| 422 | não parece uma notificação | "Não reconhecemos uma notificação de trânsito nesta imagem" |
| 422 | autos diferentes nas imagens | "Envie uma notificação por vez" |
| 429 | limite por IP | "Muitas tentativas; preencha à mão ou tente mais tarde" |
| 502 / 504 | o DeepSeek falhou (200 sem `choices`, JSON inválido) ou passou dos 30 s | "Não conseguimos ler agora; tente de novo ou preencha à mão" |

## 6. As telas

### 6.1 `/notificacao`

- Instruções curtas (texto final revisado pelo Klaus): o papel inteiro na foto, sobre superfície plana; boa
  luz, sem reflexo nem sombra; frente e verso se houver texto atrás; ou o PDF da notificação eletrônica.
- **Aviso de privacidade** na própria página: a imagem é enviada a um serviço de IA para leitura e não é
  guardada, com link para a política (§9).
- Botão de anexo que no celular abre câmera ou galeria, sem forçar a câmera. Miniaturas com "remover".
- Botão **"Ler a notificação"**. Durante a leitura (~3 a 10 s), aviso de progresso também anunciado ao
  leitor de tela (`aria-live`).
- Deu certo → passo 1 do questionário. Deu errado → mensagem do §5.5, com "tentar outra foto" e "preencher
  à mão".
- **"Prefiro preencher à mão"** sempre visível, levando ao questionário vazio.
- Casos de borda no navegador: arquivo acima de 20 MB recusado antes de processar; PDF com senha ou
  corrompido com mensagem própria; foto que o navegador não decodifica (HEIC fora do Safari) pede um print
  da tela ou outra foto.

Os três botões da home (`src/pages/Home.tsx`) passam a apontar para `/notificacao`.

### 6.2 Questionário

- O cliente percorre os 5 passos como hoje, com os valores já preenchidos.
- A leitura preenche:
  - **estágio**, pelo `tipo_notificacao` (`autuacao` → `DEFESA_PREVIA`, `penalidade` → `RECURSO_JARI`);
  - **data-limite**;
  - **enquadramento**, pelo código traduzido na tabela; sem código na tabela, o `amparo_legal` lido vai
    como texto livre;
  - **velocidades**;
  - **"multa de radar?"**: `sim` quando o enquadramento lido é do art. 218, `nao` quando é de outro artigo,
    em branco quando não há enquadramento lido. Deduzir de um código lido é seguro; deduzir do nada, não.
- **"Quem dirigia" e a versão ou relato são sempre do cliente.**
- Cada campo preenchido pela leitura ganha a etiqueta **"LIDO DA NOTIFICAÇÃO · CONFIRA"**, no estilo
  `.field`. A etiqueta some quando o cliente mexe no campo.
- Data-limite lida já vencida leva à tela de prazo vencido, como hoje.
- Um link "enviar outra foto" volta a `/notificacao`.

### 6.3 Formulário

- Ordem de preenchimento, o mais recente ganha: vazio ← leitura (`notificacao_<case_id>`) ← respostas do
  questionário (`questionario_<case_id>`) ← rascunho do formulário (`mesclarComRascunho`, como hoje).
- A leitura preenche os campos do auto — `orgaoAutuador`, `autoInfracao`, `placa`, `marcaModeloEspecie`,
  `dataHora`, `localSentido`, `renainf`, `expedidaEm`, `descricaoInfracao` — e o medidor
  (`medidor_numero_serie`, `medidor_numero_inmetro`, `medidor_numero_certificado`).
- Identificação: `nome_proprietario` → `nomeCompleto`, `endereco_proprietario` → `endereco`,
  `cep_proprietario` → `cep`, que dispara o preenchimento de cidade e estado pelo ViaCEP que já existe.
- A etiqueta "confira" aparece aqui também. Nos identificadores (placa, nº do auto, números do medidor), o
  texto é **"confira dígito a dígito"**: foi onde a sonda mostrou que o modelo "corrige" o que lê.
- **O proprietário nem sempre é quem assina a defesa** (o caso "filho com o carro do pai", em aberto no
  `PENDENCIAS.md`). Nome, endereço e CEP entram como sugestão marcada, nunca travados.

### 6.4 Foto nova depois de editar

Sem caixa de diálogo. A leitura nova só preenche campos **vazios ou que ainda guardam o valor da leitura
anterior**; o que o cliente editou fica como está. Para isso, a leitura anterior fica guardada junto
(`notificacao_atual` guarda a leitura inteira, e as etiquetas comparam o valor do campo com ela).

## 7. Arquivos

| Arquivo | Papel |
|---|---|
| `supabase/functions/ler-notificacao/index.ts` | costura: CORS, limite, entrada, chamada, resposta |
| `supabase/functions/ler-notificacao/entrada.ts` | validação do corpo (contagem, tamanho, bytes iniciais) |
| `supabase/functions/ler-notificacao/leitura.ts` | prompt, normalizador e mapa de erros da resposta do modelo |
| `supabase/functions/_shared/http.ts` | whitelist, CORS, limite por IP, `json`/`bad` (movido da `form-submit`) |
| `src/lib/notificacao.ts` | leitura → respostas do questionário, leitura → campos do formulário, mescla preservando edições, chaves `notificacao_*` |
| `src/lib/imagens.ts` | orientação, redução, JPEG; páginas do PDF |
| `src/pages/Notificacao.tsx` | a página |
| `src/pages/Questionario.tsx`, `src/pages/Form.tsx` | preenchimento e etiquetas |
| `scripts/ocr-eval/` | o eval do §8 |

Os módulos da Edge que têm lógica (`entrada.ts`, `leitura.ts`, `_shared/http.ts`) são puros, sem `Deno.*`,
como o `form-submit/campos.ts`: o `npm run radar:test` roda no `node --test`.

## 8. Testes

### 8.1 Automatizados

- `ler-notificacao/leitura.test.ts`: datas impossíveis, placa antiga e Mercosul, velocidades fora da faixa,
  código nos formatos da tabela, CEP, medidor, limpeza de texto; mapa de erros com o `fetch` simulado
  (tempo esgotado → 504, 200 sem `choices` → 502, JSON inválido → 502, `e_notificacao` falso → 422,
  `notificacoes_diferentes` → 422).
- `ler-notificacao/entrada.test.ts`: bytes iniciais, contagem e tamanho das imagens.
- `_shared/http.test.ts`: whitelist (lista vazia bloqueia tudo), CORS e limite por IP. Os testes atuais da
  `form-submit` seguem verdes.
- `src/lib/notificacao.test.ts`: leitura → respostas (estágio, "multa de radar" pelo art. 218,
  enquadramento pela tabela, código fora da tabela como texto livre); leitura → campos do formulário; foto
  nova preservando edições; vincular e apagar as chaves.
- O script `radar:test` ganha `supabase/functions/ler-notificacao/*.test.ts`.

O processamento de imagem (canvas, pdf.js) só roda no navegador: conferido no teste manual (§8.3).

### 8.2 Eval com notificações reais

- `scripts/ocr-eval/` lê uma pasta **fora do repositório** e um gabarito JSON preenchido à mão, também fora.
  As notificações têm dados pessoais e **nunca entram no git**.
- Chama o mesmo prompt e o mesmo normalizador da Edge (`leitura.ts`) e imprime: acerto exato por campo;
  **valores inventados** (campo que não existe na notificação e veio preenchido); tokens e custo real por
  notificação.
- **Critério para ir ao ar:** zero valores inventados; campo com menos de 80% de acerto exato sai do
  preenchimento automático e fica vazio — preencher errado é pior que não preencher. Os números finais o
  Klaus decide olhando o relatório.
- As mesmas notificações servem à calibração do radar (Fase 0.5, `docs/verificacao-radar-calibracao.md`).

### 8.3 Manual, de ponta a ponta

O Klaus, no celular, com uma notificação real, contra as functions locais (`DEEPSEEK_API_KEY` no
`.env.local`): foto → questionário → Stripe de teste → formulário → PDF.

## 9. Bloqueios antes de ir ao ar

1. **Privacidade:** o aviso da §6.1 e o texto da `src/pages/Privacy.tsx` sobre a DeepSeek e a transferência
   internacional de dados. A política hoje não menciona a DeepSeek nem para a peça — lacuna anterior a esta
   feature, que ela agrava (a foto traz nome e endereço, e vai antes de qualquer pagamento). Texto do Klaus.
2. **Preço oficial da DeepSeek** confirmado para a visão do `deepseek-flash`.
3. **Eval aprovado** pelo critério da §8.2.

## 10. Fora do escopo

- Consulta ao radar antes do pagamento (Projeto 2): vem depois, e usa os números do medidor lidos aqui.
- Teste com o Claude (Haiku/Sonnet) como alternativa ao DeepSeek.
- Guardar a imagem para auditoria ou para a peça.
- Ler outros documentos (CNH, CRLV).
