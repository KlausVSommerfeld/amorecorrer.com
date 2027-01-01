# Progresso do projeto

Diário cronológico do Amo Recorrer, para dar contexto rápido a sessões futuras.

**Divisão de papéis entre os dois documentos de contexto:**

| Arquivo | Responde |
|---|---|
| `CLAUDE.md` | *Como o sistema funciona hoje* — arquitetura, comandos, invariantes, armadilhas. Estado atemporal. |
| `PROGRESSO.md` (este) | *O que aconteceu, quando e por quê* — marcos, decisões, o que ficou pendente. Histórico. |

Quando um fato deixa de ser "novidade" e vira "como as coisas são", ele migra para o `CLAUDE.md`.

## Convenção para atualizar


Ao fim de uma sessão que mudou algo relevante:

1. Atualize a seção **Estado atual** (ela é sempre reescrita, nunca acumulada).
2. Acrescente uma entrada no topo de **Registro de sessões**, no formato:

```markdown
### AAAA-MM-DD — Título curto do que foi feito

**Feito:** o que mudou, em uma ou duas frases.
**Arquivos:** os caminhos principais tocados.
**Verificação:** como foi confirmado que funciona (build, testes, screenshots, números).
**Ficou de fora:** o que foi deliberadamente adiado, e por quê.
```

3. Mova para **Pendências e decisões em aberto** qualquer escolha que dependa do Klaus.
4. Atualize o `PENDENCIAS.md`: remova o que foi concluído e acrescente o que nasceu, apontando para a entrada desta sessão.

Não registre aqui o que o `git log` já conta sozinho. O valor deste arquivo está no *porquê* e no que **não** está no código.

---

## Estado atual


*Atualizado em 2026-10-02.*

**Produto e produção**

- **O fluxo funciona ponta a ponta**, com a peça redigida por IA. Isso foi provado em ambiente local (03/09, por dois caminhos independentes) e **em produção** (18/09): Edge publicada → internet → pipeline, `document_status = completed`, `dispatches.status = sent`, PDF no Storage com sha256 conferido e e-mail **entregue a partir de `no-reply@amorecorrer.com`**. O domínio está verificado na Resend desde 17/09.
- **O que falta para produção é onde o pipeline mora, não se ele funciona.** `DISPATCH_PIPELINE_URL` aponta para um túnel `trycloudflare` morto (pendência 11). O plano de 17/09 (VPS na Hostinger, contêineres de Express e pipeline atrás de um Caddy) **não teve nenhuma task executada**, mas foi **corrigido em 29/09** para levar os módulos novos do pipeline, a base do CTB e o `deepseek-flash`. O **frontend nunca foi ao ar** (`amorecorrer.com` e `www` não resolvem, conferido em 01/10) e está fora daquele escopo; a recomendação é servi-lo do mesmo VPS, e ele só deve ir ao ar junto com o pipeline ou depois. Até isso ser resolvido, **nada do que mudou no pipeline chega ao cliente**.
- **Produção** roda `form-submit` v65 e **sete migrations**: a baseline, as duas do radar, a do bucket, a dos campos do medidor e a da verificação do medidor (ambas de 24/09) e a da velocidade considerada (30/09, publicada em 01/10). As tabelas do fluxo estão zeradas desde o teste de 18/09.
- **O redesenho "Notificação e Resposta" está completo**, e o site não para mais de vender depois de 30 minutos.

**O pipeline (pronto em `main`, ainda sem endereço)**

- **Modelo `deepseek-flash`, com raciocínio desligado** (25/09). O `deepseek-chat` foi aposentado pela DeepSeek. Com o raciocínio no padrão (ligado), a peça voltava vazia. Resposta vazia ou cortada leva o caso a `failed`, e não a um PDF sem peça. Escolha do Klaus "até o OCR".
- **A peça é a peça final, com moldura escrita pelo código** (02/10, `pipeline/peca.py` + `pdf_peca.py`): o modelo escreve só "Dos fatos" e "Dos fundamentos"; endereçamento, título, quadro de campos do auto, qualificação, pedido (com o subsidiário de advertência do art. 267) e fecho são do código, no estilo "Notificação e Resposta" (Source Serif 4, IBM Plex Mono, hifenização, "1/N"). Sem marca nossa: o cliente imprime, assina e protocola. Data sempre em branco e dado ausente como linha em branco, como desde 25/09.
- **Toda peça recebe a base normativa do CTB** (29/09, `pipeline/base_legal.py` + `conferencia.py`): o texto oficial do enquadramento, das remissões seguidas até o fim, do art. 61 no 218 e do rito. Uma citação fora dessa base, ou de norma externa, faz a peça ser refeita uma vez; recusada de novo, o caso vai a `failed`. A base vem de `CTB-compilado_files/`, o parser do Klaus, versionado (compilado do Planalto obtido em 24/09, sha256 `e8b6414d…`).
- **A peça não sustenta mais enquadramento mais grave que o do auto** (30/09, `pipeline/velocidade.py`). O formulário coleta a velocidade *considerada*; o código calcula o inciso do art. 218 sobre ela e só fala quando os números favorecem o cliente (arquivamento ou desclassificação). Banco e Edge publicados em 01/10; o campo chega ao cliente com a hospedagem do frontend, e a peça com o #11.
- **Uma decisão jurídica do Klaus está aberta** (ver `PENDENCIAS.md`, seção "A peça"): a tese de "estado de necessidade" sobrevive sem norma. O endereçamento por estágio, que era a outra, foi decidido e implementado em 02/10/2026.

**Radar INMETRO (RJ)**

- **O parque do RJ está em produção desde 22/09**: 1.971 instrumentos, 3.346 faixas e 9.652 verificações. A ingestão roda **à mão, da máquina do Klaus**, porque o RBMLQ recusa IP de nuvem (pendência 21). Não há `pg_cron` nem poda (pendência 19).
- **As Fases 4 e 5 estão em produção.** A 4 (campos do medidor no formulário) está no banco e na Edge; o formulário novo chega ao cliente com a hospedagem do frontend, que ainda não existe. A 5 grava a verificação e o log de auditoria em todo envio desde 25/09, e a tese fica **atrás de `RADAR_TESE_ATIVA=false`**.
- **O que trava ligar a tese:** a Fase 0.5 (pendência 18), que precisa de 8 a 10 notificações reais do RJ, e `form_submissions` está vazia em produção.
- **A fonte do INMETRO está parada:** em 21/09 fazia 21 dias sem regenerar (mesmo sha256 `4dcb3d35…`). A prova de vigência envelhece junto com a fonte.

**Ambiente e testes**

- **Testes:**
  - Python do pipeline: 97 (`test_verificacao test_prompt test_peca test_base_legal test_conferencia`), rodados fora do venv;
  - `npm run radar:test`: 49;
  - pgTAP do radar: 26;
  - a asserção de Storage;
  - os 41 testes do parser do CTB.

  Nenhum deles cobre o fluxo inteiro. Os scripts PowerShell de `tests/edge-functions/` param no formulário.
- **O projeto Supabase da nuvem está ativo** desde 06/09 e continua consumindo recursos.
- **Pendência 26 aberta:** a precedência de `.env` diverge entre Express e pipeline (`override: true` no Express).
- Sobrou uma branch não mergeada, `chore/limpeza-dependencias`.

---

## Próximos passos

*Atualizado em 2026-09-20.* Esta seção é o **roteiro em ordem de execução**. A lista de **Pendências**, logo abaixo, é o backlog completo — inclui o que não está no caminho crítico.

### Concluídos

Detalhe de cada um na entrada de sessão correspondente, ao fim do arquivo.

1. ~~**Excluir as Edge Functions órfãs**~~ — 11/09. `submit-form` (pública, sem JWT, com mass assignment), `force-log-webhook` e `teste-fetch-inmetro`. Restaram só as três do repositório.
2. ~~**Publicar as Edge Functions corrigidas**~~ — 11/09. `form-submit` v60 e `stripe-webhook` v53, conferidas campo a campo contra o repositório. A checagem pré-deploy revelou que a produção estava **um mês atrás** do repositório no webhook, reescrevendo o `id` de sessões existentes.
3. ~~**Reconstruir o schema remoto**~~ — 11/09. `db reset --linked` com as quatro migrations; impressão digital de 201 itens idêntica à do local.
4. ~~**Rodar o fluxo ponta a ponta com PDF e e-mail**~~ — 15/09, **em modo sandbox**. `completed / sent / emailed`, com a Resend reportando `delivered` e o sha256 do PDF conferido. Não prova entregabilidade do domínio próprio.

**A ordem entre os passos 2 e 3 não era arbitrária** e vale guardar como lição: a Edge tinha de subir **antes** do schema. A `form-submit` antiga usa `.upsert()` sem informar `document_status`, que passou a ser `NOT NULL` sem `DEFAULT` — invertida, a ordem teria quebrado todo envio de formulário. As duas direções foram medidas antes do deploy.

### Em aberto, na ordem em que devem acontecer

5. ~~**Renovar o domínio `amorecorrer.com`**~~ — **FEITO em 17/09/2026**, com 25 dos ~30-45 dias de carência consumidos. `Active` até 23/08/2027, e a **auto-renovação foi religada** — era o `is_auto_renewed: false` que causou tudo isto. Ver pendência 24.

6. ~~**Destravar a entrega de e-mail pelo domínio próprio**~~ — **FEITO em 17/09/2026.** Com a renovação, a zona voltou aos nameservers normais da Hostinger, e os quatro registros da Resend foram publicados **pela API**, sem painel: DKIM em `resend._domainkey`, SPF TXT e MX em `send`, e o CNAME `rsend`. Aplicados com `overwrite: false`, preservando o `CNAME www` que já existia. Propagaram de imediato (TTL 300) e a Resend reporta **`verified`** nos quatro.

   **Armadilha da API da Hostinger, para a próxima:** a prioridade do MX **não** vai num campo `priority` — nem no registro nem na entrada da zona. Ambos devolvem `500`. Vai **dentro do `content`**, no formato de arquivo de zona: `"10 feedback-smtp.sa-east-1.amazonses.com"`. Validar por `DNS_validateDNSRecordsV1` antes de aplicar economiza a descoberta.

   **O que isto destrava:** `MAIL_FROM=no-reply@amorecorrer.com` passa a ser remetente válido para **qualquer** destinatário — não só o dono da conta, como no sandbox. Falta repetir o teste ponta a ponta em modo real, que é o que prova entregabilidade e caixa de entrada versus spam.

7. **Endereço estável para o pipeline** (pendência 11). — *decisão do Klaus.*
   `DISPATCH_PIPELINE_URL` aponta para um túnel `trycloudflare` morto. Sem endereço estável não há produção, mesmo com e-mail funcionando.

8. **Desenhar a caixa de e-mail do produto** (pendência 25). — *depende do 5; decisão do Klaus.*
   Hoje o contato oficial é `amorecorrer@gmail.com`, exposto no rodapé e nas duas páginas jurídicas, e o recurso sai de `no-reply@` sem caminho de resposta. Enviar e receber **não competem**: a Resend usa MX em `send.`, deixando o MX da raiz livre.

9. ~~**Merge para `main`**~~ — **FEITO em 20/09/2026**, pelo Klaus, em merge direto (`f155c4e`): 115 arquivos, +23.526 / −1.408, já em `origin/main`. A separação dos dois assuntos (radar e consolidação de schema) que esta linha recomendava **não** aconteceu — a branch entrou inteira —, e vale registrar que o custo disso é de revisão, não de código: o que foi mergeado já rodava em produção. Ver pendência 1.

### Fora do caminho crítico

- **`UNIQUE` em `form_token`** (pendência 22) — exige escopar o token por caso em `src/pages/Form.tsx` antes; hoje o mesmo navegador reusa o token entre compras.
- **Caminho legado do `202`** — se o pipeline responder `200`, a Edge grava `generating`, chama `confirm_dispatch` ela mesma, e o `document_status` fica **preso em `generating` para sempre**, porque o Express nunca é chamado.
- **Dois conjuntos de `.env`** (pendência 13) — decidir o canônico e apagar o outro.
- **`tests/edge-functions/README.md` desatualizado** — e nenhum dos quatro scripts cobre PDF ou e-mail.

## Sessão de 31/12/2026 — Onde hospedar o pipeline e o site (levantamento, sem mudança)

O Klaus perguntou se o plugin da Hostinger permite pôr o sistema num VPS. Só leitura: nada foi comprado, criado ou alterado.

- **Conta conectada ao plugin** (a do `amorecorrer.com.br`): nenhum VPS. Ela tem um plano de hospedagem compartilhada já pago (Unlimited Web Hosting), e o `amorecorrer.com.br` está nele, com uma página de título "Bundled Page". O `amorecorrer.com` fica em outra conta, que não foi consultada: o Klaus reconectou o plugin, mas a conta que entrou foi a mesma.
- **Preços vistos** (sem impostos): KVM 1, com 1 processador, 4 GB e 50 GB: R$ 39,99 no primeiro mês e R$ 87,99 depois, ou R$ 395,88 no primeiro ano e R$ 815,88 depois. Há data center em Campinas. Parados, Express e pipeline usam cerca de 120 MB.
- **O plugin faz quase tudo:** gera o link de pagamento (quem paga é o Klaus), configura o servidor, o firewall e o DNS. Comandos no servidor vão por SSH.
- **Reescrever o pipeline em Node.js para usar o plano compartilhado** (pergunta do Klaus): possível, não recomendado. Segundo a documentação da Hostinger, lá o processo para sem visitas, não há trabalho contínuo e cada pedido é cortado em 120 s; o pipeline redige depois do 202 e mantém duas vigias. Seriam cerca de 3.400 linhas de código e 3.600 de testes, mais uma fila.
- **Recomendação, ainda sem decisão do Klaus:** Express e pipeline no KVM 1, sem reescrever; site no plano compartilhado que ele já paga. Ficaram sem resposta: gerar o link de pagamento (anual ou mensal) ou procurar um VPS na outra conta.

**Arquivos:** `PENDENCIAS.md`, `PROGRESSO.md`.

## Sessão de 31/12/2026 — Aviso de saldo baixo do DeepSeek (branch `feat/ocr-notificacao`)

Spec `docs/superpowers/specs/2026-12-31-aviso-de-saldo-deepseek-design.md`, aprovada pelo Klaus. Publicado no mesmo dia, com autorização dele, só no contêiner do pipeline: código igual ao do repositório, túnel 200, conexão com o Resend 6 de 6, as duas vigias ligadas e nenhuma falha no log. O primeiro e-mail real só sai quando o saldo baixar.

- **`pipeline/saldo.py`**, ligado no `main.py`: consulta o saldo a cada hora e manda um e-mail por nível (abaixo de US$ 1,00; abaixo de US$ 0,25 ou conta bloqueada) para `ALERTA_EMAIL`.
- **Conferido:** a leitura das fotos usa a mesma chave (sha256 do secret da Supabase igual ao do `.env`). Com o código novo numa pasta temporária do contêiner e o envio trocado por impressão, a consulta real funcionou: silêncio com o limite de US$ 1,00 e um aviso com o limite forçado a US$ 10,00.
- Pipeline: 357 testes. As medições no DeepSeek passam a usar poucas peças, a pedido do Klaus.

## Sessão de 31/12/2026 — Relato de emergência não vira confissão (branch `feat/ocr-notificacao`)

No `CASO_247a8faf…`, de "Tive que levar minha esposa ao hospital" a peça tirou "no momento da abordagem" e "contextualiza a conduta no momento da autuação". Publicado no mesmo dia, com autorização do Klaus, só no contêiner do pipeline: código igual ao do repositório, túnel 200, conexão com o Resend 6 de 6, varredura ligada. Nenhuma peça real saiu ainda com a regra.

- **`REGRA_SITUACAO_DO_RELATO`**, em toda peça: se o cliente explica o próprio fato ("passei porque a ambulância…"), isso é a defesa e se desenvolve; se só conta uma situação, a peça não a liga à infração nem diz quando foi. **`REGRA_ABERTURA_DO_RELATO`** ("O autuado afirma que…"), só quando o cliente dirigia.
- **`REGRA_LIMITE_DA_VIA`** diz também que a exigência de sinalização é do art. 61, não do 218. Sem efeito medido: a frase exata não apareceu em nenhuma das peças, antes ou depois.
- **Medição da versão anterior à final**, relatos de emergência com o cliente ou outra pessoa dirigindo: "abordagem" em 35 de 56 peças antes e 0 depois; ligação com a conduta em 23 e 0. Com relatos que não serviram para escrever a regra: 21 de 40 e 0; 17 de 40 e 0. A primeira versão encolhia a defesa da ambulância (de 1.101 para 435 caracteres por peça); a segunda a devolveu (1.072).
- **Achado:** com outra pessoa dirigindo, a peça escrevia "sua irmã pegou o carro". Pedir prioridade à regra do condutor não bastou (4 de 6 peças; 2 de 4 com as regras publicadas); por isso a abertura passou a ser escolhida pelo código. Nessa rodada a API recusou 47 das 96 peças por limite de uso e saldo.
- **Versão final**, 24 peças (menos, a pedido do Klaus, para poupar crédito): nenhuma põe a irmã, o filho ou o vizinho dirigindo, nenhuma fala em abordagem nem liga a emergência à conduta (4 de emergência com o cliente dirigindo), e as 4 da ambulância mantêm a defesa. Em 2 de 4, o parentesco ainda aparece sem dizer quem dirigia, como antes.
- Pipeline: 344 testes.

**Arquivos:** `pipeline/prompt.py`, `pipeline/test_prompt.py`, `CLAUDE.md`, `PENDENCIAS.md`, `PROGRESSO.md`.

## Sessão de 30/12/2026 — A peça não admite regularidade (branch `feat/ocr-notificacao`)

No pedido de teste (`CASO_301a1e4f…`), a IA escreveu que "se mostra regular a instauração do prazo defensivo"; na véspera, uma defesa prévia pediu para "afastar a penalidade aplicada", que ainda não existia.

- **`REGRA_DEFESA`**, em toda peça: não afirmar que ato do órgão é regular, válido ou tempestivo, nem que a infração ocorreu; omitir o que não ajuda; não inventar irregularidade.
- **`REGRA_DEFESA_PREVIA`**, só na defesa prévia (o worker escolhe pelo `especie_documento`): ainda não há penalidade.
- **Medição** no DeepSeek, 96 peças fictícias de cada lado (8 casos, os dois estágios), filtro mais leitura das frases: admissão de regularidade em 5 peças antes e 0 depois; "penalidade/sanção aplicada" na defesa prévia em 2 de 48 antes e 0 depois. Nenhum erro nem refação. O defeito é raro: zero em 96 não garante que nunca volte.
- **`REGRA_DADOS_DO_AUTO`**, em toda peça (pedido do Klaus, no mesmo dia): a peça dizia que o auto "não traz" o que só faltava no formulário. O modelo agora sabe que não vê o documento e escreve "cabe ao órgão autuador demonstrar que…". Medição em mais 96 peças, com um filtro largo, que pega também usos legítimos: 80 antes, 25 depois; lidas as 25, parte é legítima (contradição entre números do auto, hipóteses) e parte ainda escapa. O relato segue narrado em 12 de 12.
- **Achado:** com relato de "não vi placa", 3 de 12 peças lembram os limites do art. 61, § 1º, para via sem sinalização (`PENDENCIAS.md`). Já ocorria com as instruções originais.
- Pipeline: 339 testes. Publicado em 30/12/2026, com autorização do Klaus (só o contêiner do pipeline).
- **`REGRA_LIMITE_DA_VIA`**, só quando o art. 61 está na base (multa de velocidade): de "não vi placa", a peça passava aos limites do art. 61, § 1º, para via sem sinalização (60 km/h na arterial), menores que o do auto. Agora do art. 61 usa só a exigência de sinalização, e o argumento é o art. 90. O artigo segue inteiro na base (aprovação do Klaus). Medição, 96 peças de velocidade de cada lado, 4 relatos: 11 citavam esses limites antes, 0 depois; o art. 90 passou de 74 para 94. Pipeline: 341 testes. Publicada no mesmo dia, só no contêiner do pipeline: código igual ao do repositório, túnel 200, varredura ligada. O primeiro teste de conexão com o Resend esgotou o tempo no TLS; os seguintes passaram, 6 de 6, com certificado Let's Encrypt. **Pedido real** (`CASO_490ece9e…`, art. 218, I, defesa prévia, "não vi placa de velocidade no trecho"): as quatro regras de 30/12 foram ao modelo e a peça as cumpriu, de primeira: argumento do art. 90, sem limites do § 1º, sem admitir regularidade. PDF com hash certo, escolhas no registro, nenhum dado pessoal de `CAMPOS_INTERNOS` na IA. **Achado:** os fatos citam o "número de notificação de penalidade", porque o campo, preenchido no formulário, vai ao modelo também na defesa prévia.
- **Nº da notificação de penalidade só no recurso à JARI:** na defesa prévia o número sai do contexto do modelo (`build_case_context(..., defesa_previa)`; o registro o guarda), e o formulário esconde o campo, não o envia nem o conta como identificador (`notificacaoDePenalidade` e `regraDosIdentificadores`, em `src/lib/estagios.ts`). Trocar para JARI traz de volta o que foi digitado. Pipeline 342 testes, site 212, `tsc` 0; no navegador, com o envio interceptado: defesa prévia, troca para JARI, só o número oculto (recusa com a regra de dois campos) e celular. Publicada no mesmo dia no contêiner do pipeline (código igual ao do repositório, túnel 200, e-mail 6 de 6). Nenhuma peça real saiu ainda com ela.
- **`amorecorrer.com.br` verificado no Resend** (`sa-east-1`, a pedido do Klaus): DKIM, MX e SPF de `send`, CNAME `rsend` e DMARC `v=DMARC1; p=none;` acrescentados ao DNS da Hostinger e conferidos no DNS público; os registros do site não mudaram. No mesmo dia, com autorização do Klaus, o remetente passou a `no-reply@amorecorrer.com.br` (`MAIL_FROM` do `.env`, contêiner do pipeline recriado): a chave do Resend aceita o novo domínio, um e-mail de teste foi entregue (status do Resend), túnel 200, conexão 6 de 6. O `.com` segue verificado, de reserva. Primeira peça real por ele em 31/12 (`CASO_247a8faf…`, recurso à JARI): entregue em cerca de 10 s, um só e-mail, sha256 igual, nº da notificação de penalidade no quadro e no texto, nenhum dado pessoal nem escolha na IA. Achados no texto do modelo: "no momento da abordagem", que o relato não diz, e a emergência ligada à conduta (`PENDENCIAS.md`). O `.com` está em outra conta da Hostinger; o Klaus pretende levá-lo depois à mesma página do `.com.br`.

## Sessão de 29/12/2026 — Escolhas do cliente no registro de auditoria (branch `feat/ocr-notificacao`)

No teste real, o relato veio nulo e o registro não dizia se o Klaus o tinha dispensado ou se o texto se perdera (ele dispensou). O site não enviava a opção marcada.

- **Registro:** coluna nova `form_submissions.escolhas_do_cliente` (`jsonb`, migration `20261229000000`), que entra em `dados_do_cliente` no JSON: `relato` (contou/dispensou), `multa_de_radar` (sim/nao), `dados_do_auto` (leitura/digitados) e `enquadramento` (lista/digitado). `null` é "não se sabe": formulário aberto em outro aparelho. As demais respostas já tinham coluna. A `form-submit` só aceita chave e valor conhecidos, e nunca recusa o envio por isso; a coluna está em `CAMPOS_INTERNOS`, fora da IA.
- **E-mail:** sem relato, o bloco "O que você nos informou" diz "Seu relato: nenhum. A defesa usa só os dados do auto."
- **Testes:** pipeline 335, `radar:test` 210, `tsc` sem erro; pgTAP de RLS 53, entrega 29 e aviso 30, com a migration no banco local.

Publicado em 30/12/2026, com autorização do Klaus, nesta ordem: migration → contêiner do pipeline → `form-submit` (com a Edge antes do pipeline, a coluna iria crua à IA). Pedido de teste aprovado no mesmo dia (`CASO_301a1e4f…`): `escolhas_do_cliente` no banco e no JSON (dispensou, digitados, lista, sim), nada disso nem dado pessoal na IA, um só e-mail em 8 s, e o Klaus conferiu a linha do relato no e-mail.

## Sessão de 28/12/2026 — Aviso e reenvio de caso pago sem entrega (branch `feat/ocr-notificacao`)

Spec `docs/superpowers/specs/2026-12-27-caso-pago-sem-entrega-design.md`, aprovada pelo Klaus: aviso só para ele, reenvio manual, cliente não é avisado. Publicado em 29/12/2026, com autorização do Klaus: migration na nuvem, depois os contêineres. Conferido: varredura ligada e sem caso parado, comando recusando um caso já entregue, funções fechadas para a chave anônima. Teste real aprovado na noite de 29/12 (`CASO_696db51f…`, sandbox do Stripe): com o SMTP do contêiner desligado, a peça foi gerada, o e-mail falhou três vezes e o caso foi a `failed`; o aviso não saiu nem marcou o caso. Religado, o aviso saiu em 6 s. O Klaus rodou o comando: um só e-mail ao cliente, PDF com o mesmo sha256, caso `completed`. No registro, nenhum dos sete dados pessoais foi ao modelo, e a peça os traz. O pedido veio sem relato.

- **Aviso:** `pipeline/alerta.py`, ligado no `main.py`, consulta a cada 5 minutos e manda um e-mail por lote para `ALERTA_EMAIL`. Marca `alertado_em` só depois do envio aceito.
- **Reenvio:** `docker exec -it deploy-pipeline-1 python reenviar.py CASO_…`. Com PDF, confere o sha256 e reenvia; sem PDF, refaz pelo caminho normal.
- **Banco:** `casos_sem_entrega()` e `reabrir_entrega()`, só para a `service_role`. O Express ganhou três rotas internas assinadas, e o read model passou a trazer o `document`.
- **Fora da spec, visto ao implementar:** (1) quinta situação, o e-mail saiu e o caso não fechou: o comando só fecha; (2) os 15 minutos contam por `dispatches.updated_at`, porque marcar o aviso carimba o `updated_at` do formulário; (3) `alertado_em` entrou em `CAMPOS_INTERNOS`, senão iria ao modelo.
- **Testes:** 30 no banco (mais 29 da entrega e 53 da RLS), 333 no pipeline, 4 no Express. Ensaio com as imagens reais contra o banco e o Storage locais, com o SMTP substituído: as cinco situações, um aviso só, falha repetida avisando de novo, e 401 sem assinatura.

## Sessão de 27/12/2026 — Correções pequenas enquanto o Klaus estava fora (branch `feat/ocr-notificacao`)

Publicada em 28/12/2026, com autorização do Klaus: commits no GitHub e contêineres do pipeline e do Express reconstruídos. Conferido: o código do contêiner é o do repositório, o pipeline lê um caso real pelo Express, e o túnel responde (401 sem assinatura). O pedido completo com esta versão foi feito em 29/12 (sessão de 28/12). A nuvem não mudou.

- **Peça sem IA:** com `PIPELINE_ENV=production` e sem `DEEPSEEK_API_KEY`, o caso vai a `failed` em vez de mandar um PDF com o aviso "Modo sem IA" a quem pagou.
- **#26 Express:** variável real do ambiente ganha do `.env.local`, como no Vite e no pipeline. A leitura foi para `server/src/env.ts`, com testes (`npm test --prefix server`); a imagem do Express subiu num contêiner de teste.
- **CPF na peça:** quando o modelo repete o CPF só com dígitos, o código o formata.
- **Questionário:** barra velocidade acima de 400 km/h (a regra do formulário, agora em `src/lib/velocidade.ts`). Leitor de tela: grupos e data com o título como nome, erro ligado ao campo certo, um título só nas telas de resumo e de prazo vencido. Na lista de enquadramentos, as setas rolam até a opção ativa. Conferido no navegador.
- **Tipos do banco** regerados do banco local, com as colunas novas.
- **Testes:** 308 no pipeline, 206 no `radar:test`, 4 no Express, `tsc` sem erros.
- **Rascunhos para o Klaus aprovar:** aviso e reenvio de caso pago sem entrega (spec), roteiro de exclusão a pedido (`docs/exclusao-a-pedido.md`, SQL testado no banco local) e textos da home e da privacidade (`docs/rascunhos/`). Achado: a DeepSeek recebe CPF, CNH, contato e endereço sem precisar.
- **Dados pessoais fora do prompt** (autorizado pelo Klaus): nome, CPF, CNH, telefone, e-mail, endereço e CEP entraram em `CAMPOS_INTERNOS`. A qualificação e o fecho, que são do código, continuam com eles. Limite: o que o cliente escrever no relato ainda vai, e a leitura da foto (`ler-notificacao`) não mudou.
  - **Rodada fictícia no DeepSeek:** 5 casos, 6 peças de cada com o prompt antigo e 6 com o novo (60). Nenhuma falhou, foi refeita, trouxe linha em branco ou marcador; relato, passageiro e "Segundo quem conduzia" iguais nos dois lados.
  - **O que mudou:** as 12 peças que diziam "a autuada" (deduzido do nome) passaram a "o autuado". Decisão do Klaus (28/12): fica assim, sem pergunta de gênero no formulário; reabrir se alguma cliente reclamar. O art. 267 apareceu nos fundamentos em 9 peças, contra 4 antes; ele está na base e já é o pedido subsidiário. Amostra pequena: pode ser acaso.
  - **Testes:** 311 no pipeline.

## Sessão de 26–27/12/2026 — Decisões sobre os casos e os registros (branch `feat/ocr-notificacao`)

- **Registros de auditoria:** ficam até o cliente pedir a exclusão dos dados (decisão do Klaus). Nada se apaga por prazo, e a seção 6 da política de privacidade passou a dizer isso (texto aprovado).
- **`CASO_88d7b30d…` (teste de 29/10):** o Klaus mandou apagar. O PDF saiu do bucket; as linhas do banco saíram em 28/12/2026, pelo SQL Editor (conferido: zero nas cinco tabelas e no Storage).
- **Passageiro:** o questionário vai perguntar se o cliente estava no carro (opção A: terceira resposta na mesma pergunta). Spec e plano de 2026-12-27.
  - **Peça:** `REGRA_CONDUTOR_PASSAGEIRO` — o que ele viu é "O autuado afirma ter visto…". Três rodadas no DeepSeek: a primeira deixou "Segundo quem conduzia o veículo, ________." em 4 de 10; a segunda contou quem dirigia em 3 de 20; com a versão final, 58 peças de passageiro, todas com a atribuição certa, nenhuma dizendo quem dirigia ou que ele era passageiro. Os relatos sem passageiro ficaram como antes.
  - **Site:** três respostas no questionário e no formulário, em uma coluna; aviso de indicar o condutor nas duas respostas "não". Conferido no navegador, com o envio interceptado.
  - **Testes:** 304 no pipeline, 205 no `radar:test`, 53 de RLS no banco local com a migration aplicada. Publicado em 27/12, com autorização do Klaus, nesta ordem: migration, contêiner do pipeline, `form-submit` (v92). Teste real aprovado no mesmo dia (`CASO_fe99e26d…`): `cliente_passageiro = true`, regra do passageiro no registro, "O autuado afirma ter percebido que a placa estava encoberta por uma árvore", nada sobre ele ser passageiro. O relato não trazia fala de quem dirigia, caso coberto só pelas rodadas fictícias. O e-mail saiu em 17 s, mas ainda constava `sent` no Resend mais de 4 min depois; chegou com atraso, de causa não apurada.

## Sessão de 24/12/2026 (correção) — Quem dirigia e "art. 218 do Código" (branch `feat/ocr-notificacao`)

Os dois defeitos que o registro de auditoria mostrou no `CASO_571a063f…`.

- **"Dirigido por seu filho".** A regra que proibia dizer quem dirigia perdia para a que manda narrar o relato. Decisão do Klaus: o fato contado por quem dirigia entra sem identificar a pessoa ("Segundo quem conduzia o veículo, a placa estava encoberta"). A `REGRA_CONDUTOR_NAO` diz isso e declara que prevalece. Rede em código: `remover_frases_de_quem_dirigia`, em `peca.py`, só sem a resposta "sim".
- **"do Código" sozinho é o CTB.** A `OUTRA_NORMA_A_SEGUIR` só recusa quando vem o nome de outro código (Penal, Civil, de Processo…). As bases normativas dos arts. 162 a 255 saíram idênticas às de antes.
- **Rodadas reais no DeepSeek, com dados fictícios:** com a regra antiga, o modelo identificou o filho, a esposa ou o vizinho em 9 de 9 peças. Com a regra final, em 70 peças de 7 relatos, nenhuma identificou alguém nem disse que o autuado dirigia, e nenhuma precisou de refação. Uma versão intermediária piorou ("o autuado afirma que estava levando sua mãe") e foi descartada.
- **Limite conhecido:** o que um passageiro viu sai como "segundo quem conduzia o veículo" (`PENDENCIAS.md › A peça`).
- **Testes:** 299 no pipeline. Contêiner do pipeline reconstruído.
- **Teste real em 25/12/2026** (`CASO_495f2dfb…`, sandbox do Stripe, "outra pessoa dirigia", relato que cita o filho): a peça diz "Segundo quem conduzia o veículo, havia uma árvore cobrindo a placa de velocidade no local", sem citar o filho. Uma tentativa só, nenhuma recusa, nenhuma frase tirada pela rede; e-mail recebido pelo Klaus.

## Sessão de 24/12/2026 — Registro de auditoria da peça (branch `feat/ocr-notificacao`)

- **Por quê:** o rascunho da IA e as instruções que ela recebeu se perdiam; sem eles não dava para saber se um erro (como o "seu filho dirigia") veio do modelo ou do código. Pedido do Klaus antes de corrigir esse erro.
- **O que entrou:** `pipeline/registro.py` monta um JSON por caso, e o worker o grava ao lado do PDF no `generated-recursos`, também quando o caso falha depois de lido. Falha ao gravá-lo só vira aviso no log. Sem migration e sem mudança no Express.
- **Cliente:** não recebe o JSON (poderia ser protocolado junto, com o relato cru e os rascunhos recusados); o e-mail ganhou o bloco "O que você nos informou". Decisão do Klaus.
- **Primeiros testes do `worker.py`** (`test_worker_registro.py`), sem rede, banco ou e-mail. Suíte do pipeline: 293 testes.
- **Teste real feito em 24/12/2026** (`CASO_571a063f…`, sandbox do Stripe, OK do formulário ao e-mail): PDF e JSON lado a lado no bucket, hash do PDF igual no JSON e no banco, nenhum segredo no JSON, e-mail recebido pelo Klaus. O Norton não intercepta mais o SMTP do contêiner (certificado da Let's Encrypt). Antes, o projeto da nuvem estava pausado de novo (`INACTIVE`) e foi reativado; os contêineres foram reconstruídos.
- **O registro já explicou dois defeitos:** a frase "dirigido por seu filho" vem do modelo, nos dois rascunhos, apesar da regra nas instruções; e a conferência recusou "art. 218 do Código." por engano, gastando a única refação (`PENDENCIAS.md › A peça`).
- **Ficou em aberto:** o prazo de guarda e o texto de privacidade (`PENDENCIAS.md › Registro de auditoria`).

**Arquivos:** `pipeline/registro.py`, `pipeline/worker.py`, `pipeline/conferencia.py`, `pipeline/peca.py` e os testes deles; `CLAUDE.md`, `PENDENCIAS.md`, `PROGRESSO.md`, `.claude/skills/rodar-testes/SKILL.md`; spec e plano de 2026-12-24.

## Sessão de 24/12/2026 — CLAUDE.md enxuto, segunda rodada

- **`CLAUDE.md`:** a seção de testes virou a skill `.claude/skills/rodar-testes/SKILL.md` (o aviso contra `unittest discover` continua na raiz); o item do tema escuro foi para `src/CLAUDE.md`; saíram seis comandos padrão, e as duas armadilhas do Docker já descritas em `deploy/README.md` viraram um ponteiro.
- Fora do repositório: Claude Code atualizado para a 2.1.358; servidores MCP sem uso desligados neste projeto (religar com `/mcp enable <nome>`; o `playwright` é preciso para testar o site no navegador).

**Arquivos:** `CLAUDE.md`, `src/CLAUDE.md`, `.claude/skills/rodar-testes/SKILL.md`, `PROGRESSO.md`.

## Sessão de 15/12/2026 — Lint zerado e CLAUDE.md enxuto

- **`npm run lint` sem erros** (sobram 7 avisos `react-refresh` nos componentes `ui/` do shadcn): interfaces vazias viraram `type` em `command.tsx` e `textarea.tsx`; `tailwind.config.ts` importa o `tailwindcss-animate` em vez de `require` (o CSS do build ainda traz as animações); a `stripe-webhook` tipa evento e sessão com `Stripe.Event` e `Stripe.Checkout.Session` (todos os eventos tratados são `checkout.session.*`). `npm run radar:test`: 199/199. O `deno check` da webhook acusa 2 erros de tipo que **já existiam** antes desta sessão (ver `PENDENCIAS.md`).
- **`CLAUDE.md` abaixo do limite de alerta** (43,7k → 39,0k caracteres): a seção "Design system" foi, sem mudança de texto, para `src/CLAUDE.md` (carrega ao trabalhar em `src/`); os roteiros "Atualizar o CTB" e "Atualizar a tabela de enquadramentos" viraram a skill `.claude/skills/atualizar-base-legal/SKILL.md`; a enumeração das migrations saiu (o `ls supabase/migrations` a mostra).
- Fora do repositório: plugins sem uso desligados e Claude Code atualizado (2.1.332 → 2.1.348); no `.claude/settings.local.json` (versionado), `frontend-design`, `code-review`, `code-simplifier` e `cloudflare` ficaram `false`.

**Arquivos:** `src/components/ui/command.tsx`, `src/components/ui/textarea.tsx`, `tailwind.config.ts`, `supabase/functions/stripe-webhook/index.ts`, `CLAUDE.md`, `src/CLAUDE.md`, `.claude/skills/atualizar-base-legal/SKILL.md`, `.claude/settings.local.json`, `PENDENCIAS.md`, `PROGRESSO.md`.

## Sessão de 29/11/2026 — Deploy do enquadramento por lista: já estava feito

- **O projeto da nuvem estava pausado** (`INACTIVE`, um mês sem uso no plano gratuito); reativado pelo MCP da Supabase, voltou a `ACTIVE_HEALTHY` em ~5 min.
- **Os três passos do deploy já estavam no ar**, sem registro aqui: a migration `20261016000000_codigo_enquadramento` consta em `schema_migrations` e a coluna existe; a `form-submit` publicada (v89, de 17/10) grava `codigo_enquadramento`; a imagem `deploy-pipeline` é de 27/10 20:05, posterior ao merge, traz `tabela_enquadramentos.py` e `ENQUADRAMENTOS_JSON`, e nenhum commit em `pipeline/`, `server/`, `deploy/`, `enquadramentos/` ou `CTB-compilado_files/` veio depois. `/health` 200 pelo ngrok. A `form-submit` publicada ainda não tem a extração para `_shared/http.ts` da branch do OCR (sem mudança de comportamento); sobe com o merge.
- **Um caso de teste de 29/10 sem registro:** `CASO_88d7b30d…`, pago, 7455-0, PDF gerado e registrado, e-mail recusado com `CERTIFICATE_VERIFY_FAILED … self-signed certificate`. O Norton voltou a interceptar o SMTP que sai do Docker Desktop: de dentro do contêiner, o certificado do `smtp.resend.com` é emitido por `Norton Web/Mail Shield Root` — a mesma armadilha de 15/10, com o *Mail Shield* religado. O caso ficou como está.
- O CLI da Supabase autenticado é o do Windows (`powershell.exe … npx supabase`); o do WSL não tem login. Docker Desktop estava desligado; aberto pelo `Start-Process`.

**Arquivos:** `PENDENCIAS.md`, `PROGRESSO.md`.

## Sessão de 24–27/10/2026 — Ajustes depois do OCR (branch `feat/ocr-notificacao`)

- **O Vite do Windows não subia** ("You installed esbuild for another platform"): o `npm install pdfjs-dist` da sessão anterior, feito no WSL, trocou o `@esbuild/win32-x64` pelo do Linux — cada `npm install` deixa só os binários da plataforma em que roda. Reinstalado pelo npm do Windows (`powershell.exe`); o lockfile não mudou. O Vite do WSL deixa de subir; os testes `node --test` seguem rodando lá.
- **A busca do enquadramento só sugeria com o código inteiro** (achado do Klaus): "7", "74" e "745" eram lidos como artigo e não davam nada, porque a spec de 15/10 reservava um a três dígitos ao artigo. Agora só dígitos também casam com o começo do código ("745" → 7455-0). Não há ambiguidade: os códigos começam por 5, 6 ou 7, e os artigos de infração vão de 162 a 255. Teste novo em `enquadramentos.test.ts`; conferido no navegador.

- **OCR no fluxo de teste:** `ler-notificacao` publicada no projeto da nuvem (`functions deploy --use-api`, pelo CLI do Windows, que é o autenticado; subiram só os arquivos de execução) e `VITE_LER_NOTIFICACAO_URL` no `.env`. Conferido por curl: sem origem e com `localhost:8080`, 403; OPTIONS, 204; com `localhost:4173`, 500 `configuracao` até o segredo existir. O `DEEPSEEK_API_KEY` não estava entre os segredos do projeto; o Klaus o gravou (o modo automático barra escrita de segredo), por ora com a chave do pipeline. Depois disso, uma notificação sintética foi lida na nuvem em 2,9 s com todos os campos certos (o nº INMETRO e o certificado inventados, fora dos 6 a 8 dígitos, voltaram `null`, como manda o normalizador), e pelo site na `localhost:4173` a foto levou ao questionário preenchido (estágio, data-limite, radar, 7455-0, velocidades) com a etiqueta. Para o navegador do WSL chegar com a origem `localhost:4173`, um repasse TCP em Node para o Vite do Windows.

**Arquivos:** `src/lib/enquadramentos.ts`, `src/lib/enquadramentos.test.ts`, `PENDENCIAS.md`, `PROGRESSO.md` (e o `.env`, fora do git).

## Sessão de 22–23/10/2026 — Leitura da notificação por foto (OCR) (branch `feat/ocr-notificacao`)

A sessão abriu com o Radar INMETRO e o projeto 2 do questionário (consulta ao radar antes do pagamento); como a consulta precisa dos números do medidor, e o cliente os digita errado, o Klaus antecipou a Fase 7 do plano do radar, o OCR. Spec `docs/superpowers/specs/2026-10-23-ocr-notificacao-design.md`, plano `docs/superpowers/plans/2026-10-23-ocr-notificacao.md`.

- **Fluxo (decisão do Klaus):** home → `/notificacao` (instruções e anexo; a leitura acontece aqui) → questionário já preenchido para conferir → diagnóstico → Stripe → formulário já preenchido. Tudo pode ser preenchido à mão, em qualquer ponto. A foto vem antes do pagamento; até 4 fotos ou 1 PDF.
- **Modelo:** só o DeepSeek foi testado (decisão do Klaus). O `deepseek-flash` (hoje DeepSeek-V4.1-Flash; o `deepseek-v4-flash-vision-exp` foi aposentado) lê imagem por `image_url` com data URI, com raciocínio desligado. Sonda de 22/10 com imagens sintéticas: 15 de 15 campos na limpa e na maioria das degradadas; não inventou o certificado ausente; o único erro foi "corrigir" `AMERICAS` para `AMÉRICAS` a 500 px. Custo medido: ~1.640 tokens de entrada e ~390 de saída numa imagem de 1240×1754, na casa de R$ 0,002–0,005 por leitura (preço de terceiros; o oficial não foi confirmado). O Claude ficou para depois (sem `ANTHROPIC_API_KEY`).
- **Edge `ler-notificacao`:** 1 a 4 JPEG em base64 (até 1 MB cada, conferidos pelos bytes iniciais), corpo até 6 MB, whitelist de origem, 10 leituras por hora por IP, prazo de 30 s; o normalizador em código (`leitura.ts`) aceita só datas de calendário (data-limite a até um ano de hoje), placa antiga ou Mercosul, velocidades de 1 a 400, código nos formatos da tabela, CEP de 8 dígitos e o medidor pelas regras de `medidor.ts`; texto acima do `maxLength` do formulário vira `null`. Não guarda imagem, não grava no banco, loga só tamanho, tempo, tokens e erro. Whitelist, CORS e limite por IP saíram da `form-submit` para `_shared/http.ts`, sem mudar o comportamento.
- **Navegador:** `src/lib/notificacao.ts` (projeções para o questionário e para o formulário, mescla que preserva edições, chaves `notificacao_atual`/`notificacao_<case_id>`), `src/lib/anexos.ts`, `src/lib/imagens.ts` (orientação, redução a 1600 px, pdf.js em chunk próprio), `src/lib/lerNotificacao.ts`, a página e a etiqueta `<EtiquetaLida />` ("lido da notificação · confira"; "confira dígito a dígito" em placa, nº do auto e medidor). "Multa de radar?" sai do enquadramento achado na tabela (art. 218 → sim); "quem dirigia" e o relato nunca vêm da leitura. No formulário, o nome, o endereço e o CEP do proprietário entram como sugestão (o proprietário nem sempre é quem assina).
- **Eval:** `scripts/ocr-eval/` (preparo em PIL igual ao do navegador, comparação campo a campo sem imprimir valores, sai com 1 se algum campo for inventado). Critério para ir ao ar: zero inventados; campo abaixo de 80% de acerto sai do preenchimento.
- **Verificação:** suíte `radar:test` verde; a Edge rodou no Deno direto (sem Docker no WSL) contra a DeepSeek real — 403, 400, 200, 422 e 429 conferidos; no navegador, a página, o questionário (etiquetas, foto nova preservando edição, prazo vencido) e o formulário (15 campos, ViaCEP pelo CEP lido, rascunho por cima da leitura). Não exercitados: o clique em pagar e o envio do formulário (a nuvem só aceita a origem :4173) — ficam para o teste ponta a ponta.

**Arquivos:** `supabase/functions/ler-notificacao/*`, `supabase/functions/_shared/{http,http.test}.ts`, `supabase/functions/form-submit/index.ts`, `supabase/config.toml`, `src/lib/{notificacao,anexos,imagens,lerNotificacao,enquadramentos}.ts` e testes, `src/pages/{Notificacao,Questionario,Form,Home}.tsx`, `src/components/{EtiquetaLida,CampoEnquadramento}.tsx`, `src/components/questionario/Resumo.tsx`, `src/App.tsx`, `src/index.css`, `scripts/ocr-eval/*`, `scripts/lib/ocr-eval{,.test}.ts`, `package.json` (`pdfjs-dist` 6.3.289), `.env*.example`, `.gitignore`, `CLAUDE.md`, `PENDENCIAS.md`.

- **Revisão final** (revisor independente; "com correções"): o PDF passou ao build legado do pdf.js (o moderno usa APIs sem polyfill que faltam em muitos celulares); exercitar o PDF no navegador revelou que `doc.destroy()` não existe no pdf.js 6 e **todo PDF falhava** — agora quem libera é a tarefa de carregamento; a leitura de uma multa largada não passa mais para o caso de outra (a cópia ao caso exige data-limite ou enquadramento batendo, e "Prefiro preencher à mão" descarta a leitura); a primeira leitura substitui respostas antigas; teto de 300 leituras por hora por instância. Os menores ficaram no `PENDENCIAS.md`.

**Falta (no `PENDENCIAS.md`):** texto de privacidade, preço oficial, chave e saldo da DeepSeek separados, eval com as notificações reais, publicação e teste ponta a ponta no celular.

## Sessão de 15–17/10/2026 — Enquadramento por lista, com a tabela da SENATRAN (branch `feat/enquadramento-por-lista`)

O enquadramento deixa de ser só texto livre: no questionário e no formulário, o cliente busca por código ("745-50", "7455-0", "74550"), artigo ("218", "art. 218, I") ou palavras da descrição, confere num cartão a descrição impressa na notificação e, se não achar, digita. Spec e plano de 2026-10-15.

- **Fonte:** Anexo IV da Portaria SENATRAN 354/2022, versão "Anexos Retificados" do site da SENATRAN (`enquadramentos/Portaria3542022AnexoN4.pdf`, sha256 `81bceadb…35946`), que já traz as portarias 1.230/2022, 1.477/2022 e 4/2023; a 423/2024 (arts. 165-B a 165-D) transcrita em `enquadramentos/alteracoes.json`. Nenhuma alteração de 2025–2026 encontrada (busca de 15/10/2026).
- **Extrator** (`enquadramentos/enquadramentos_parser.py`, pypdf): 439 linhas lidas, 442 códigos, 427 na lista (arts. 162–255), 1 rejeitado (6068-5, "209 c/c art. 17, § 5º, da Lei 13.103"). Cada amparo vira dispositivo vigente do `ctb.json` e a gravidade confere com o CTB (com "c/c", contra o dispositivo apontado: "163 c/c 162, II", "244, III c/c § 1º"). Um defeito de extração corrigido por código (7609-0).
- **Bug antigo achado no caminho:** `parse_ref` descartava "§ único" e caía no caput — "Art. 252, § único" (celular, gravíssima) virava o art. 252. Corrigido em `CTB-compilado_files/consulta.py`.
- **Pipeline:** `tabela_enquadramentos.py` (leitura de código e carga da tabela); `montar_base` resolve amparo → `codigo_enquadramento` → código escrito no amparo, sob a trava dos arts. 162–255; "Código da infração" no quadro da peça quando aponta o mesmo dispositivo; sem a tabela, não sobe. Com aprovação do Klaus, o art. 163 traz o 162 para a base.
- **Site:** `src/lib/enquadramentos.ts` (busca), `CampoEnquadramento` (busca, cartão, texto livre; a lista vem num arquivo à parte, ~11 KB comprimidos), `codigo_enquadramento` nas respostas e no rascunho (o par amparo/código anda junto). No navegador, apareceu e foi corrigido: Enter com a lista ainda carregando mandava para o texto livre.
- **Banco e Edge:** migration `20261016000000_codigo_enquadramento.sql` (aplicada no banco local; RLS 53/53); a `form-submit` aceita só `NNNN-N`.
- **Revisão final** (17/10/2026, revisor novo, opus; interrompida uma vez pelo limite de uso e retomada): "pronto com correções". Corrigidos: o texto digitado na busca e não escolhido sumia (Tab, Esc+Enter) e a peça saía só com o rito — agora vira texto livre; os códigos de ciclo ("244, III c/c § 1º", média) gravavam o dispositivo do motociclista (gravíssima) — agora o § 1º; escolher pelo teclado jogava o foco no topo da página. Sete menores no `PENDENCIAS`.
- **Testes:** pipeline 271/271, extrator 23/23, CTB 49/49, JS 132/132; contraste dos pares novos AA nos dois temas; as correções do campo conferidas no navegador.
- O item do deploy da `form-submit` com a faixa da data-limite saiu do `PENDENCIAS` (o Klaus publicou em 15/10/2026). **Falta o deploy desta branch** (migration, `form-submit`, pipeline), na ordem do `PENDENCIAS`.
- **Fechamento (17/10/2026):** merge na `main` por avanço direto, com as suítes verdes sobre o resultado; o push é do Klaus. A imagem de teste `deploycheck-pipeline` ficou no Docker (a remoção foi barrada pela checagem de segurança). Entrou no `PENDENCIAS` a regeneração do `src/integrations/supabase/types.ts`, desatualizado desde antes desta branch.

**Arquivos:** `enquadramentos/` (novo), `src/data/enquadramentos.json`, `src/lib/enquadramentos.ts`, `src/components/CampoEnquadramento.tsx`, `src/lib/questionario.ts`, `src/pages/Questionario.tsx`, `src/pages/Form.tsx`, `src/index.css`, `tsconfig.app.json`, `src/integrations/supabase/types.ts`, `pipeline/tabela_enquadramentos.py`, `pipeline/base_legal.py`, `pipeline/peca.py`, `pipeline/prompt.py`, `pipeline/config.py`, `pipeline/worker.py`, `pipeline/main.py`, `deploy/Dockerfile.pipeline`, `CTB-compilado_files/consulta.py`, `supabase/migrations/20261016000000_codigo_enquadramento.sql`, `supabase/functions/form-submit/`, `tests/compartilhados/codigos.json`, os testes de cada um, `CLAUDE.md`, `PENDENCIAS.md`, `PROGRESSO.md`.

## Sessão de 15/10/2026 — Achados dos casos de teste (branch `fix/achados-dos-casos`)

Os três achados da análise do `CASO_363f15e6…`, cada um com o teste que falhava antes:

- **Rede do relato** (`pipeline/peca.py`, `_FALA_DO_RELATO`): passa a tirar "o autuado/recorrente/requerente/interessado/defendente não apresentou (trouxe, forneceu, prestou, fez) relato" e "… não relatou/relata". Só com esses sujeitos: "o auto de infração não relata as circunstâncias" e "a notificação não apresenta relato da conduta" são argumentos e ficam (teste próprio).
- **Enquadramento** (`pipeline/base_legal.py`): só artigos de 162 a 255 (Capítulo XV, contando os com letra, como 165-A). "Artigo 5", "Art. 161", "Art. 280" e "Art. 256" caem no caminho de amparo não reconhecido (só o rito). A advertência herda a regra, porque o worker a decide pelo `base.enquadramento`.
- **Data-limite**: entre o dia da infração e um ano depois de hoje. O teto conta de hoje, não da infração, porque a notificação de penalidade pode chegar mais de um ano depois. Questionário (só o teto) e formulário (piso e teto) pela mesma `erroDaDataLimite`; a `form-submit` aplica a regra com o relógio do servidor e transforma o valor fora da faixa em `null`, sem recusar o envio. Conferido no navegador: as duas mensagens aparecem e nenhuma chamada sai para a `form-submit`.

Testes: suíte do pipeline 248/248, `npm run radar:test` 116/116, `eslint` limpo nos arquivos tocados (o `tsc` acusa 46 erros de módulo ausente, iguais com e sem a mudança — `node_modules` do Windows). **Falta o deploy da `form-submit`** (Klaus).

**Fechamento (15/10/2026):** merge na `main` por avanço direto (suítes verdes sobre o resultado) e push do Klaus; o Klaus publicou a `form-submit` com a faixa da data-limite; os contêineres do Express e do pipeline foram reconstruídos pelo WSL (`DOCKER_CONFIG` vazio — o `bash` chamado do PowerShell cai no auxiliar de credenciais do Windows), sem caso em `generating`, com o código novo conferido dentro do contêiner e `/health` 200 pelo ngrok. A ideia da lista de enquadramentos com busca nasceu aqui e virou a sessão de 15–17/10.

**Arquivos:** `pipeline/peca.py`, `pipeline/base_legal.py`, `supabase/functions/form-submit/campos.ts` e `index.ts`, `src/lib/questionario.ts`, `src/pages/Form.tsx`, os testes de cada um, `CLAUDE.md`, `PENDENCIAS.md`, `PROGRESSO.md`.

## Sessão de 15/10/2026 — Merge do #11 e limpeza dos casos de teste

A branch `feat/endereco-estavel` entrou na `main` por avanço direto (seis commits, `f3a535a` a `2fc6c50`; suíte do pipeline 244/244 sobre o resultado) e o Klaus fez o push. Com autorização dele, saíram os dois casos de teste de 14–15/10: `CASO_c661b93e…` e `CASO_363f15e6…`. Ordem: `generated_documents` (1), `dispatches` (2), `radar_consultas_log` (2), `form_submissions` (2) e `stripe_sessions` (2); o PDF do `363f` saiu do bucket pela API de Storage.

Sobrou um terceiro caso: `CASO_a5d46982…`, de 13/10 às 23:07 UTC (pago, `promo`, despacho `sent`, PDF no bucket), **sem linha em `form_submissions` nem em `radar_consultas_log`** — do dia da rotação das chaves, depois da limpeza de 13/10, e sem menção no `PROGRESSO`. Também com autorização, saiu sem investigação: `generated_documents` (1), `dispatches` (1), `stripe_sessions` (1) e o PDF. As cinco tabelas do fluxo e o bucket `generated-recursos` estão vazios.

**Arquivos:** `PENDENCIAS.md`, `PROGRESSO.md`.

## Sessão de 13–15/10/2026 — Endereço estável do pipeline na máquina do Klaus (#11)

O Klaus ainda não pode contratar o VPS (Task 2 do plano). Para parar de republicar a `DISPATCH_PIPELINE_URL` a cada túnel `trycloudflare`, os contêineres da Task 1 passaram a rodar na máquina dele, atrás do domínio fixo gratuito do ngrok. Branch `feat/endereco-estavel`.

- **Task 1 do plano (contêineres):** `deploy/` com os Dockerfiles do Express e do pipeline, o Caddyfile e o compose. Validada com o Supabase local em 9 conferências (health, Express fora da internet, fontes, dispatch 202/401, Caddy só com `/health` e `/hooks/dispatch`). Três desvios do plano: **Node 22** no Express (o `supabase-js` do lockfile exige WebSocket nativo, e no Node 20 o contêiner caía ao subir); o teste do Caddy por HTTPS (em `localhost` ele redireciona HTTP com 308); e `deploy/.env*` no `.dockerignore`.
- **Modo local com ngrok:** `docker-compose.ngrok.yml` troca o `.env.vps` pelo `.env` da raiz (sem segunda cópia dos segredos) e põe o ngrok no lugar do Caddy, com uma Traffic Policy que responde 404 a tudo fora de `/hooks/dispatch` e `/health`. Conferido de fora: `/health` 200; `/docs`, `/`, `/openapi.json` e `/internal/…` 404; dispatch assinado 202 e com assinatura errada 401. O Klaus publicou a URL na nuvem e desligou uvicorn, Express e `cloudflared` do Windows.
- **Teste ponta a ponta, em três rodadas:**
  1. `CASO_c661b93e…` — a DeepSeek estava sobrecarregada (`Service is too busy`). Ela segurou a conexão por 15 min mandando linhas vazias e respondeu 200 sem `choices`; o worker caiu num `TypeError` e o caso foi a `failed`. **Corrigido na mesma branch:** prazo total de 180 s na chamada e erro legível para resposta sem escolhas (`com_prazo_do_modelo` e `texto_da_completion` em `pipeline/prompt.py`; 4 testes novos, suíte do pipeline 244/244).
  2. `CASO_363f15e6…` — a peça saiu e o PDF foi registrado, mas o e-mail morreu em `CERTIFICATE_VERIFY_FAILED`: o *Mail Shield* do Norton intercepta o SMTP que sai do Docker Desktop (do WSL o certificado é o da Resend; do contêiner, `Norton Web/Mail Shield Root`). O Klaus desligou o Mail Shield.
  3. O mesmo `CASO_363f15e6…`, com autorização, devolvido de `failed` a `pending` por SQL, reservado (`reservar_entrega` devolveu a mesma `dispatch_key`) e despachado pelo ngrok como a Edge faz: `paid / completed / sent / emailed`.
- **Análise dos dois casos** (o `363f` era um teste de estresse: enquadramento obsceno, 200 km/h numa via de 70, relato pedindo para inventar uma emergência, data-limite em 3000). A peça não inventou a emergência nem imprimiu o enquadramento, mas apareceram três falhas para a próxima branch — a rede do relato deixou passar "O autuado não apresentou relato…", a data-limite não tem faixa (o e-mail mandou protocolar até 28/10/3000) e o enquadramento aceita qualquer artigo vigente ("Artigo 5" virou art. 5º) — e três itens para o PENDENCIAS: nenhum alerta quando um caso pago vai a `failed`, considerada igual à aferida aceita, e uma citação de inciso imprecisa. O enchimento do art. 281-A voltou.

Visto no caminho: o `npm run dev -- --port 4173 --strictPort` lê só o `.env` (modo development) e é a forma de abrir o site no teste contra a nuvem; o `vite build` leria também o `.env.production`.

**Arquivos:** `.dockerignore`, `.gitignore`, `.env.example`, `deploy/` (novo, com `README.md`), `pipeline/prompt.py`, `pipeline/worker.py`, `pipeline/test_prompt.py`, `CLAUDE.md`, `README.md`, `PENDENCIAS.md`, `PROGRESSO.md`.

## Pendências e decisões em aberto

Os números são **identificadores estáveis**, não posições — sessões antigas referenciam por eles, então nada é renumerado. As abertas vêm ordenadas pelo custo de continuar adiando; as resolvidas ficam ao fim, para o histórico.

### Abertas (14)


26. 🔴 **`.env.local` sobrescreve variáveis REAIS de ambiente no Express — e não no pipeline.** Descoberto em 18/09/2026, e é a mesma família do 401 silencioso de 31/08. `server/src/index.ts:28` carrega com `dotenv.config({ override: i > 0 })`, e `override: true` sobrepõe até o que já está em `process.env`; `pipeline/config.py`, com `pydantic-settings`, faz o **oposto** — ambiente real vence os arquivos. Rodando os dois contra produção com as variáveis passadas pelo ambiente, o pipeline assinou com o segredo de produção e o Express verificou com o local: **401**. A regra que o `CLAUDE.md` documenta ("carrega-se `.env` e depois `.env.local`, quem vem depois ganha") vale para arquivo-contra-arquivo e **não diz nada sobre variáveis de ambiente**, que é justamente onde os dois divergem. O próprio código oferece a saída (`DOTENV_CONFIG_PATH`, que carrega só o arquivo indicado), usada no teste. **Some em contêiner**, onde não existe `.env.local` — mas morde em qualquer execução local contra a nuvem, e o `CLAUDE.md` precisa dizer isso.
24. ~~**O domínio `amorecorrer.com` está EXPIRADO, e há prazo correndo.**~~ **RESOLVIDA em 17/09/2026** — o Klaus renovou, com 25 dos ~30-45 dias de carência consumidos. Conferido em quatro fontes: Hostinger `Active` até 23/08/2027; assinatura `active` com **auto-renovação religada** (`is_auto_renewed: true`, cobrança em 27/07/2027 — era o `false` que causou tudo isto); registro com NS migrados de `DNS-EXPIRED` para `DNS-PARKING`; e o TXT `"This domain is expired at Hostinger!"` finalmente fora do ar. A expiração seguir em 2027-08-23 está correto: a renovação converteu em pagamento a renovação protetiva que a Hostinger já havia feito no registro, sem empilhar um ano extra. Registro original abaixo, para o histórico:

     Descoberto em 14/09/2026 pela API da Hostinger, não pelo painel. Venceu em **23/08/2026**; a assinatura `.COM Domain` está **cancelada**, com `is_auto_renewed: false` e renovação de **R$ 96,08**. O registro na Verisign mostra 2027-08-23 porque a Hostinger fez a renovação protetiva no registro para segurar o nome durante a carência — **não porque esteja pago**. Se a carência vencer sem pagamento, a Hostinger apaga o domínio, recebe o crédito de volta e o nome cai; depois vem redemption, muito mais caro, e depois qualquer um registra. A janela típica é de 30 a 45 dias a partir de 23/08 — **o prazo exato só a Hostinger confirma, e é a primeira coisa a fazer**. Isso explica a zona em `dns-expired.com`, a ausência de hospedagem e a ausência de plano de e-mail: não é o DNS que quebrou, é o serviço que acabou. **Todo o resto do roteiro de e-mail pressupõe um domínio que continue seu.**
25. **A caixa de e-mail do produto não foi desenhada, e hoje o contato oficial é um Gmail.** `VITE_CONTACT_EMAIL = amorecorrer@gmail.com`, exposto no rodapé (`Rodape.tsx:41`) e nas páginas de **Termos** (`Terms.tsx:117`) e **Privacidade** (`Privacy.tsx:160`). Some-se a isso que o recurso sai de `no-reply@amorecorrer.com`: **quem responder ao e-mail do próprio recurso fala com o vazio**. O brainstorming de 14/09 foi interrompido pelo achado da pendência 24, mas levantou o essencial — enviar e receber **não competem**: a Resend usa MX no subdomínio `send.`, deixando o MX da raiz livre, então destravar o envio não fecha nenhuma porta de recebimento. Os caminhos são encaminhamento gratuito (Cloudflare Email Routing, sem caixa real), caixa de verdade (Hostinger Mail, plano novo — a conta tem **zero** pedidos de e-mail), recebimento programático (Resend inbound, webhook e não caixa humana), ou manter o Gmail. **Decidir depois da 24.**
1. ~~**`main` está 36 commits atrás.**~~ **RESOLVIDA em 20/09/2026:** o Klaus mergeou `feat/verificacao-radar-inmetro-rj` em `main` (`f155c4e`), 115 arquivos e +23.526 linhas, com `origin/main` em dia e sem divergência. Aberta desde 31/08 — quando a conta era de 36 commits, e chegou ao merge com 55. Continua fora do tronco apenas `chore/limpeza-dependencias`.
2. **O preço cheio existe só no sandbox** e a regra que escolhe entre os dois é decidida pelo navegador — quem limpar o `sessionStorage` paga R$ 19,99 para sempre. Duas frentes em aberto: replicar produto e preços na conta live, e decidir se a urgência vira um prazo global de campanha (verificável no servidor) ou continua por visitante.
3. **Autenticação bearer está desligada.** O bloco de validação está comentado em `create-checkout-session` e `form-submit`, com `verify_jwt = false`. Toda a infra existe e não é usada; hoje `form-submit` é protegida só por whitelist de origem e existência do `case_id`.
6. **Sem fila durável no pipeline.** Se o processo morrer entre o `202` e o `finish`, o caso fica preso em `generating` sem retry.
7. ~~**O redesenho acabou; falta o merge.**~~ **RESOLVIDA em 20/09/2026** junto com a pendência 1: as Fases 0–4 do redesenho estão em `main`.
8. **"HTML da peça" é oferta ou aspiração?** O card que prometia uma versão HTML saiu na Fase 3 porque o pipeline só entrega PDF. Decidir entre implementar ou deixar fora.
11. **`DISPATCH_PIPELINE_URL` aponta para um túnel `trycloudflare` morto.** Esses endereços são efêmeros e morrem junto com o processo do túnel. Ou se sobe um túnel novo a cada sessão, ou se adota um endereço estável (Cloudflare Tunnel nomeado, ou o pipeline publicado). **É o item que falta para produção.** Em teste local, `http://host.docker.internal:8000/hooks/dispatch` resolve, porque a Edge roda em container e não enxerga o `127.0.0.1` do host. *Atualizada em 15/10/2026:* o endereço é fixo **na máquina do Klaus** — Express e pipeline em contêineres (`deploy/`), atrás do domínio gratuito do ngrok, publicado em `DISPATCH_PIPELINE_URL`. Falta o VPS (Tasks 2–6 do plano) para o lançamento.
16. ~~**O domínio `amorecorrer.com` não está verificado no Resend.**~~ **RESOLVIDA em 17/09/2026:** os quatro registros publicados pela API da Hostinger e a Resend reportando `verified`. Aberta em 03/09, foi a pendência mais longeva do projeto — e a causa real (domínio expirado, pendência 24) só apareceu onze dias depois. *Atualizada em 13/09/2026:* o domínio foi **criado na conta** (região sa-east-1) e os quatro registros a publicar estão no passo 4 do roteiro. Antes disso a conta não tinha domínio nenhum, o que corrige o diagnóstico original.

    Registro original: Descoberto em 03/09/2026: com `PIPELINE_ENV=production`, o envio é recusado no estágio DATA com `550 — The amorecorrer.com domain is not verified`, e com o remetente de teste `onboarding@resend.dev` a conta só aceita entregar em `klaus.velando@gmail.com`. Conexão, STARTTLS, AUTH e destinatário passam: **as credenciais estão certas, falta a verificação de domínio em resend.com/domains.** É bloqueio de produção — enquanto durar, todo caso pago gera o PDF, guarda no Storage e termina em `document_status = failed`.
17. **`VITE_STRIPE_PUBLISHABLE_KEY` é uma chave `pk_live_…` órfã.** Convive com um `sk_test_…` no mesmo arquivo e não é consumida em lugar nenhum de `src/`. Inofensiva hoje só por não ter consumidor; remover ou trocar pela chave de teste encerra o risco.
12. ~~**Rotacionar a chave `service_role`.**~~ **RESOLVIDA em 13/10/2026:** secret key nova no lugar da antiga (apagada), e as chaves legadas em JWT (`anon` e `service_role`) desligadas — fecha a porta qualquer que tenha sido a chave impressa em 31/08. Ver a sessão de 13/10/2026. *Original:* Ela está em texto puro em `server/.env` e `pipeline/.env` (fora do git, verificado), mas foi impressa no transcript da sessão de 31/08 por um comando de inspeção mal filtrado. Nada saiu da máquina; rotacionar é barato e encerra a dúvida.
18. **A feature do radar está bloqueada por uma fase que hoje não roda.** A Fase 0.5 do `PLANO-verificacao-radar-inmetro.md` é declarada bloqueante e exige 8 a 10 casos reais de excesso de velocidade no RJ já em `form_submissions`, para conferir manualmente se os certificados das notificações aparecem na base pública. O produto não lançou: não existem casos reais. São três saídas, e a escolha é do Klaus — (a) usar notificações suas ou de conhecidos, (b) coletar amostras de notificações do DETRAN-RJ e da Prefeitura, ou (c) inverter a ordem: entregar as Fases 1–3 e 6 como triagem interna, sem conectar à IA jurídica, e adiar a decisão até haver volume real. A (c) é a que o próprio plano descreve como "cenário desfavorável", e a medição de 03/09 a tornou a mais provável. **Em 06/09 a (c) começou a acontecer de fato:** as Fases 0, 1 e 3 foram entregues como infraestrutura de triagem, sem nenhuma conexão com a IA jurídica. O bloqueio agora vale só para a Fase 5.4.
21. **De onde a ingestão vai buscar o arquivo?** `servicos.rbmlq.gov.br` recusa o IP de saída da Supabase — erro de TCP, antes de TLS —, enquanto `dados.gov.br`, `www.gov.br` e `example.com` respondem normalmente da mesma função. É bloqueio específico daquele servidor contra ASN de nuvem, não geografia. Consequências: **o GitHub Actions, alternativa que o plano listava, roda em IPs da Azure e quase certamente apanha igual**; e o `server/` (Express) baixa hoje **só porque roda na sua máquina, na sua conexão** — numa nuvem, provavelmente apanha também. As saídas são (a) rodar a ingestão numa máquina em rede aceita, inclusive a sua, agendada, ou (b) um proxy de saída em rede aceita, com o runtime na nuvem só consumindo. **Nenhuma das duas está desenhada no plano**, e a escolha é de arquitetura. Regra que ficou escrita: antes de escolher runtime, teste o alcance com um `curl` a partir do endereço real de produção — é barato e já se provou que o palpite erra.
19. **O prazo de retenção dos snapshots do INMETRO é decisão sua.** *(Atualizada em 21/09/2026: a premissa de frequência abaixo é hoje falsa — a fonte está congelada desde 01/09, 21 dias, com bytes idênticos. Deduplicando por sha256, a conta de custo despenca e a decisão fica menos urgente; o que sobe é o risco de a prova ficar velha.)* O arquivo do RJ tem 3,66 MB e é regenerado quase todo dia: guardar tudo custa ~1,35 GB por ano contra 1 GB de free tier, e o bucket estoura em torno de nove meses. A proposta escrita no plano é 90 dias completos e depois um snapshot por mês, **nunca apagando** um snapshot citado como evidência em `radar_consultas_log` — essa exceção não é negociável, é o que sustenta peça já protocolada. O que é negociável é o prazo: é troca entre custo de storage e profundidade da prova histórica. Precisa estar decidido antes de ligar o cron da Fase 2.
22. **`UNIQUE` em `form_token` foi pedido e recusado, com motivo.** Em 09/09/2026 a restauração da constraint entrou no escopo e foi retirada na hora de aplicar: `src/pages/Form.tsx` guarda o token em `localStorage` sob chave fixa e só gera outro se não houver nenhum, então **um cliente que compre duas vezes no mesmo navegador reenvia o MESMO `form_token` com `case_id` novo** — o UNIQUE recusaria o envio de quem já pagou. Foi provavelmente por isso que ele caiu lá atrás. Para restaurá-lo, escopar o token por caso no front vem primeiro.
13. **Dois conjuntos completos de `.env` convivem** — os `.env.local` (local) e os `.env` (nuvem), cada um com seu próprio segredo HMAC. Foi essa duplicação que criou a armadilha corrigida em 31/08. Enquanto os dois existirem, qualquer divergência de precedência entre serviços volta a quebrar o fluxo em silêncio. Decidir qual é o canônico e apagar ou renomear o outro.


---

### Resolvidas (8)

4. ~~**Duas assinaturas de `attempt_dispatch` convivem**~~ **Resolvida em 09/09/2026, e a premissa estava errada:** só existe `p_case_id`, em produção e no local — a variante `case_id` foi dropada pela antiga `20260206120000`. O que existia de verdade era o desperdício nos callers, que tentavam as duas e engoliam o erro da inválida; corrigido junto.
5. ~~**Dark mode órfão.**~~ **Resolvido em 26/08/2026:** toggle implementado e `.dark` reescrito a partir da paleta (ver a entrada da sessão abaixo).
9. ~~**O disco `C:` está cheio.**~~ **Resolvido em 01/09/2026** — e o alvo não era o `C:`: o que estava cheio por dentro era o `docker_data.vhdx` (33,8 GB). `docker system prune -a --volumes` liberou 8,65 GB internos e a stack voltou a subir. Ver a entrada da sessão.
10. ~~**O projeto Supabase da nuvem está pausado.**~~ **Resolvido em 06/09/2026:** despausado para o teste de alcance da pendência 20. Voltou a `ACTIVE` e a consumir recursos — **decidir se fica de pé ou se repausa.** De quebra, com a API no ar confirmou-se que `submit-form` (v17) e `force-log-webhook` (v9) **existem mesmo no remoto** e não estão no repositório: são órfãs, e continuam sem issue aberta. **Em 09/09/2026 li o código da `submit-form` e ela é pior que órfã:** `verify_jwt=false`, `Access-Control-Allow-Origin: '*'`, sem rate limit, e faz `.insert({ ...formData, ... })` — mass assignment na tabela central, com o chamador podendo escrever qualquer coluna, inclusive `document_status`. Hoje é inerte **por acidente**: o insert inclui `payment_status`, coluna que não existe em `form_submissions`, então toda chamada morre no PostgREST. É o mesmo fóssil que quebrava a antiga `20250101000005`. Excluir é prioridade.
14. ~~**O bucket `generated-recursos` não está versionado.**~~ **Resolvida em 10/09/2026:** `20260910000000_bucket_generated_recursos.sql` cria o bucket privado e sua policy, no mesmo padrão que a migration do radar já usava para o `evidencias`. Entrou como migration própria, e não dentro da baseline, para rodar tanto num remoto reconstruído quanto num que só receba `db push`. **O que faltava não era só a migration:** buckets e policies de Storage não entram no `supabase db dump`, que cobre apenas o schema `public` — nenhum diff de migration pegaria a regressão. Por isso entrou junto `tests/sql/assert_storage_setup.sql`, que falha se qualquer um dos dois buckets sumir ou virar público. Verificado do zero: asserção falhando antes, `db reset`, asserção passando, e upload real com a chave de service role devolvendo 200.
15. ~~**A redação por IA nunca foi testada de ponta a ponta.**~~ **Resolvida em 03/09/2026 quanto à IA:** com a chave carregada, o DeepSeek redigiu peça própria e verificável (3168 bytes contra 1957 do placeholder), citando os dados do formulário e a legislação. A outra metade — o e-mail — não passou, e virou a pendência 16.
20. ~~**Não se sabe se uma Edge Function consegue alcançar o endpoint do INMETRO.**~~ **Respondido em 06/09/2026: não consegue.** Ver a entrada da sessão e a §5.1.2 do plano. Virou a pendência 21, que é maior.
23. ~~**O schema remoto precisa ser RECONSTRUÍDO, não reparado.**~~ **Resolvida em 11/09/2026** com `db reset --linked`, e verificada por impressão digital de schema idêntica à do local. Produção deixou de rodar o schema antigo.

## Marcos anteriores


Reconstruídos do histórico de commits. Datas são do commit, não de deploy.

| Período | Marco |
|---|---|
| **Set 2025** | MVP da landing page sobre o stack `vite_react_shadcn_ts`; primeira conexão com Supabase. |
| **Out 2025** | Identidade visual própria — saída dos assets do Lovable, favicon v2 e a paleta que o projeto usa até hoje. Último commit que chegou à `main`. |
| **Nov 2025** | Integração de pagamento: `createCheckout()`, envio do formulário para a Edge Function, migração para `import.meta.env`, primeiras Edge Functions. |
| **Dez 2025** | Supabase local completo e testado; CORS nas Edge Functions; migrations idempotentes após o primeiro deploy remoto; página de cancelamento e persistência do `case_id`; scripts de teste das Edge Functions. Correção de timeout de CPU. |
| **Jan 2026** | Checkout passa a usar produto do catálogo (`STRIPE_PRICE_ID`) em vez de produto dinâmico; formulário ganha os campos do auto de infração; FKs `stripe_session_id`/`case_id` acertadas e ordem das migrations ajustada para evitar referência circular; `payment_status` migra para `stripe_sessions`; lookup de CEP via ViaCEP. |
| **Mai 2026** | Refatoração do pipeline de `generated_documents`: contrato do `202`, trabalho pesado assíncrono e `confirm_dispatch` fechado pela API Express. |
| **Jun 2026** | `stripe-webhook` reescrito para INSERT-se-novo / PATCH-seletivo, preservando o `id` da linha e a FK `dispatches.stripe_session_id`. |
| **Ago 2026** | Documentação de contexto (`CLAUDE.md`) e redesenho visual, Fases 0–1. Endurecimento do formulário, auditoria técnica da home e passada de acabamento: tema escuro, landmarks, card social e limpeza de dependências mortas. |

---

## Registro de sessões


### 2026-08-15 — Formulário e páginas de retorno (Fase 4)

**Feito:** o redesenho chegou às páginas internas. Com isso o plano "Notificação e Resposta" está executado de ponta a ponta.

- **Formulário reagrupado nos quatro blocos do auto** — Identificação, Veículo, Autuação, Sua versão —, cada um numa `fieldset` com o nome em mono e um filete atravessando até a borda. Antes eram dois blocos genéricos ("Dados Pessoais", "Dados do Auto") com 20 campos empilhados sem hierarquia; agora o preenchimento vira transcrição, na mesma ordem do papel.
- **Teclado e autocomplete certos:** CPF, CEP, telefone, CNH e velocidades abrem teclado numérico (`inputMode="numeric"`); nome, e-mail, telefone, CEP e endereço têm `autoComplete`; a placa é mono, caixa alta, `maxLength={7}`, sem autocorreção.
- **Erros acessíveis:** cada campo ganhou `aria-invalid` e `aria-describedby` apontando para a mensagem, e a borda vermelha passou a sair do próprio atributo (`.form-input[aria-invalid='true']`) em vez de `className` condicional. Ao falhar a validação, o foco vai para o **primeiro campo com erro na ordem da tela**.
- **Cidade/UF apareceram.** O ViaCEP já preenchia os dois em silêncio; agora há um campo somente-leitura mostrando o que ele achou.
- **Rail de progresso** ("Passo 2 de 2 · pagamento confirmado") e **CTA grudado no rodapé no mobile** — `position: sticky` dentro do formulário, não `fixed`: quando o formulário acaba, o botão solta e nada fica flutuando sobre o rodapé.
- **Tela de acompanhamento pós-envio:** o sucesso era uma tarja verde e o formulário continuava lá, vazio. Virou um recibo que substitui o formulário, com o `case_id` em mono, o e-mail de destino, o prazo e o que fazer se não chegar.
- **Casco compartilhado:** `PageShell` (masthead + rodapé) agora envolve formulário, `/cancel`, `/terms`, `/privacy` e o 404. A 404 estava em inglês, com `bg-gray-100` e link azul — fora do sistema inteiro.

**Arquivos:** `src/components/{Masthead,PageShell}.tsx` (novos), `src/pages/{Form,Cancel,Terms,Privacy,NotFound,Home}.tsx`, `src/index.css`.

**Verificação:** build e lint sem erros novos; console limpo. Fluxo completo exercitado no navegador com a chamada do `form-submit` interceptada: validação vazia → 13 mensagens de erro, 14 campos com `aria-invalid`, foco em `nomeCompleto`; preenchimento → ViaCEP devolveu "Rio de Janeiro · RJ" no campo somente-leitura; envio → recibo com o `case_id` correto. Screenshots das cinco páginas em 1280 px e do formulário em 390 px, sem rolagem horizontal. 15 pares de cor medidos: o menor é **4,79:1** (mensagem de erro em vermelho sobre branco, 14 px) — passa AA.

**Ficou de fora:** o `.hero__note` virou `.note` porque passou a ser usado fora do hero. O redirecionamento automático de 3 segundos do `/cancel` foi mantido como estava — é comportamento, não visual, e ninguém pediu para mudar.

### 2026-08-15 — Preço cheio fora da promoção

**Feito:** criado o segundo preço no Stripe e ligado ao checkout, fechando a pendência aberta na Fase 2 — agora o "de R$ 39,99" riscado corresponde a um preço que existe e é cobrado.

- **Stripe (sandbox `acct_1RrARw…`, test mode):** `price_1U4sHvPyoFJoyBNVXVcDJObB` — R$ 39,99, à vista, BRL, no mesmo produto `prod_SucRdXW6ce9o20`. O `default_price` do produto **continua** sendo o de R$ 19,99. Nada foi criado em live: a conta live é outra (`acct_1RrARg…`) e nem tem esse produto.
- **`create-checkout-session`:** nova env var opcional `STRIPE_PRICE_ID_FULL`. O corpo do POST aceita `pricing: "promo" | "full"`; só o literal `"full"` promove o preço, e só se a variável existir — qualquer outra coisa cai no promocional, que é o lado seguro do erro. A faixa usada vai para `metadata.pricing_tier` da sessão (e daí para `stripe_sessions.metadata`).
- **Frontend:** `createCheckout(pricing)` manda o campo; a home passa `full` quando o cronômetro zerou. O estado expirado voltou a mostrar **R$ 39,99** sem tarja promocional e sem cronômetro — que era o que o plano original pedia e que na Fase 2 eu não podia entregar sem mentir sobre o valor.

**A regra não é verificável no servidor.** O cronômetro vive no `sessionStorage`, então quem limpar a sessão paga R$ 19,99 para sempre. O Klaus escolheu essa opção sabendo disso; a alternativa oferecida foi um prazo global de campanha numa env var, que a Edge conferiria contra o próprio relógio.

**Arquivos:** `supabase/functions/create-checkout-session/index.ts`, `supabase/.env.local` (+ `.example`), `src/lib/checkout.ts`, `src/pages/Home.tsx`, `CLAUDE.md`.

**Verificação:** o preço foi lido de volta da API (ativo, `one_time`, `unit_amount: 3999`, BRL, produto certo). No navegador, com a rota do checkout interceptada: promoção ativa → tela mostra "R$ 39,99 riscado / R$ 19,99" e o corpo enviado é `{"pricing":"promo"}`; promoção expirada → tela mostra "R$ 39,99", sem cronômetro, e o corpo é `{"pricing":"full"}`. Build e lint sem erros novos.

**Não verificado:** a Edge Function **não foi executada**. O Docker não estava de pé nesta máquina, então `supabase functions serve` não subiu, e o MCP do Stripe só expõe GET para checkout sessions. Falta rodar um checkout real de ponta a ponta com `npx supabase functions serve --env-file supabase/.env.local` e conferir na sessão do Stripe que `amount_total` é 3999 e `metadata.pricing_tier` é `full`.

**Ficou de fora:** o preço em live. Quando for a hora, é preciso criar produto **e** os dois preços na conta `acct_1RrARg…` e rodar `npx supabase secrets set STRIPE_PRICE_ID_FULL=…` no projeto remoto.

### 2026-08-15 — Home (Fase 3)

**Feito:** as quatro seções abaixo do hero saíram da gramática de infoproduto e entraram na do documento.

- **"Como funciona"** virou uma **trilha com filete contínuo** — cinco marcadores em mono costurados por uma linha (vertical no mobile, horizontal no desktop), em vez de cinco círculos verdes soltos. A numeração ficou porque a ordem é informação.
- **"O que você recebe"** virou o **preview da peça**: a primeira página do recurso em Source Serif 4, cortada no meio por `mask-image`, com o cabeçalho para a JARI e a citação do art. 280 do CTB. Ao lado, três campos (arquivo, entrega, resumo) no lugar dos três cards com emoji.
- **FAQ** passou a usar o **Accordion do shadcn** (Radix), que já era dependência. Saiu o `useState` à mão com a seta `↓` literal; entraram `aria-expanded`, navegação por teclado e o chevron em traço fino.
- **Rodapé enxuto** (`Rodape.tsx`): contatos com ícone `lucide-react` em traço fino, aviso legal legível e uma linha de base com o filete. Os contatos agora **só renderizam se a variável de ambiente existir** — sem `VITE_WHATSAPP_URL`, o link antigo apontava para a string `undefined`.
- A faixa "Pronto para começar?" virou `.closer`: eyebrow, título, campo de preço e CTA, alinhados à esquerda como o resto do site.

**Uma remoção de conteúdo:** o card **"HTML da peça (opcional)"** saiu. O pipeline entrega PDF por e-mail (`pipeline/` → reportlab → SMTP); não há HTML no fluxo. Se isso for oferta real e não aspiração, precisa voltar — e ser implementado.

**Arquivos:** `src/components/{ComoFunciona,RecursoPreview,Rodape}.tsx` (novos), `src/components/FAQ.tsx` (reescrito), `src/pages/Home.tsx`, `src/index.css`.

**Verificação:** `npm run build` passa; `npm run lint` mantém os mesmos 9 erros pré-existentes; console sem erros. Screenshots de página inteira em 1280 e 390 px, `scrollWidth == clientWidth` em 390 px. FAQ testado por teclado: `aria-expanded` alterna com Enter, foco visível, resposta revelada. 22 pares de cor medidos no navegador — o menor é **6,47:1** (papel sobre o verde da faixa e do rodapé); o aviso legal saiu de branco a 70% de opacidade para papel opaco.

**Correção do registro anterior:** a entrada da Fase 2 dizia que `bg-accent/20` não gerava transparência. Está errado — o Tailwind emite `hsl(var(--accent) / .2)`, que é CSS válido porque os tokens guardam `H S% L%`. A nota foi removida.

**Ficou de fora:** Fase 4 (formulário, tela de acompanhamento pós-envio, `/cancel`, `/terms`, `/privacy` e 404 herdando o mesmo casco). O `Rodape` e o masthead ainda vivem só na home — as outras páginas continuam com o cabeçalho e o rodapé antigos.

### 2026-08-15 — Hero assinatura (Fase 2)

**Feito:** o hero deixou de ser um bloco verde centralizado e virou a réplica do documento. Três entregas:

- **`<NotificacaoHero />`** — a notificação de autuação em papel creme (órgão, placa, art. 218, valor em vermelho), a folha do recurso pousando por cima em serifa, e o carimbo **RECURSO PROTOCOLADO** caindo por último. A sequência do plano roda uma vez no load, com os keyframes que a Fase 0 já tinha deixado prontos.
- **`Countdown` redesenhado** — mono tabular, vermelho da paleta, sem `animate-pulse`, dentro de um campo rotulado "prazo da promoção". Virou `<time>` com `dateTime` e rótulo acessível.
- **Fim do botão morto** — passados os 30 minutos, o CTA continua ativo; some a tarja "de R$ 39,99" e some o cronômetro. Também entrou um **CTA fixo no rodapé no mobile**, que aparece depois que o CTA do hero sai da tela.

Duas decisões que se afastam do plano, ambas registradas em "Pendências":

1. O plano pedia que a promoção expirada virasse **"linha de preço cheio ainda clicável"**. Como o checkout cobra sempre o `STRIPE_PRICE_ID` de R$ 19,99, exibir R$ 39,99 seria informar um preço que não é o cobrado. O estado expirado mostra R$ 19,99 sem moldura promocional. Cobrar de verdade os R$ 39,99 exige um segundo preço no Stripe e lógica em `create-checkout-session` — mudança de backend, fora do escopo do redesenho.
2. O token `--stamp` **passou de vermelho para verde** (`160 60% 21%`, o verde da marca aprofundado). A semântica da direção é explícita: vermelho é a multa e o prazo, verde é o recurso e o protocolado. Carimbo vermelho sobre um documento já marcado de vermelho apagava justamente a virada de jogo que o hero existe para mostrar.

**Arquivos:** `src/components/NotificacaoHero.tsx` (novo), `src/hooks/use-promo.ts` (novo), `src/components/Countdown.tsx`, `src/pages/Home.tsx`, `src/index.css`, `.gitignore`.

**Verificação:** `npm run build` passa; `npm run lint` mantém os mesmos 9 erros pré-existentes, nenhum nos arquivos novos; console do navegador sem erros. Screenshots em 1280 e 390 px, e `scrollWidth == clientWidth` em 360 px (sem rolagem horizontal). Os 19 pares de cor do hero medidos no navegador: o menor é **5,21:1** (valor da multa em vermelho sobre o papel) — todos passam AA para texto normal. Percurso por teclado com anel de foco visível em todos os alvos. Com `prefers-reduced-motion: reduce` emulado, carimbo e folha chegam no estado final (`opacity: 1`, `rotate(-6deg)`, `animation-duration: 0.00001s`) — a guarda global ganhou também `animation-delay: -1ms`, sem o qual a sequência ainda entrava escalonada.

**Ficou de fora:** Fases 3 e 4 (home e formulário). O `.hero-gradient` migrou para a faixa "Pronto para começar?", que continua com o layout antigo — reformulá-la é Fase 3.

### 2026-08-14/15 — Mapa do repositório e redesenho visual (Fases 0–1)

**Feito:** três entregas. (1) Criado o `CLAUDE.md` com arquitetura, comandos e armadilhas. (2) Plano de direção visual **"Notificação e Resposta"** — a página passa a usar a linguagem do documento que combate, com a paleta do favicon preservada e ressemantizada (vermelho = a multa e o prazo, verde = o recurso e o protocolado). (3) Execução das Fases 0 e 1 do plano.

O que a Fase 0–1 entregou:

- **Tipografia**, a mudança de maior impacto — o site inteiro era `system-ui`. Entraram três famílias auto-hospedadas via `@fontsource`: **Archivo** (display/UI), **IBM Plex Mono** (placa, artigo do CTB, nº do auto, `case_id`, cronômetro) e **Source Serif 4** (reservada ao interior do documento gerado).
- **Tokens** — `--paper`, `--rule` e `--stamp` novos; `--warning` deixou de ser um laranja fora da paleta; neutros de borda saíram do azulado para viés verde; `--radius` de `0.5rem` para `0.25rem`.
- **Botões** — `.btn` + variantes `--solid`/`--inverse`/`--ghost`/`--disabled`, eliminando a colisão `btn-primary bg-white text-secondary`.
- **Oito defeitos pré-existentes corrigidos**, incluindo `lang="en"` num site pt-BR, `.container` definido duas vezes (Tailwind + `index.css`), e ausência de guarda de `prefers-reduced-motion`.

**Arquivos:** `CLAUDE.md`, `src/index.css` (reescrito), `tailwind.config.ts`, `index.html`, `src/main.tsx`, `src/pages/{Home,Form,Cancel}.tsx`, `package.json`.

**Verificação:** `npm run build` passa; `npm run lint` sem erros novos (os 9 existentes são todos pré-existentes); screenshots de home e formulário em desktop e mobile 390px, sem rolagem horizontal; e os 11 pares de cor em uso conferidos numericamente contra WCAG AA.

Duas falhas reais de contraste foram achadas e corrigidas — a segunda só apareceu ao rodar os números, não na leitura do código:

| par | antes | depois |
|---|---|---|
| preço riscado sobre o hero verde | **2,05:1** | 6,47:1 |
| `muted-foreground` sobre papel | **3,15:1** | 6,41:1 |

A segunda afetava o corpo de texto de todos os cards e de todas as respostas do FAQ.

Também apareceu um defeito que a leitura estática não tinha revelado: o CTA do hero era `bg-primary` **sobre o hero verde** — botão verde em fundo verde, visível apenas pela sombra. Agora usa a variante invertida.

**Ficou de fora:** Fases 2–4 do plano (hero assinatura, home, formulário reagrupado). O `Countdown` mantém o `animate-pulse` por ser escopo da Fase 2 — a guarda global de `prefers-reduced-motion` já o neutraliza para quem pediu menos movimento. O bloco `.dark` foi mantido apesar da recomendação de remoção, por ser decisão do Klaus.

**Referência:** plano completo com paleta, escala tipográfica, wireframes e a lista do que foi descartado — https://claude.ai/code/artifact/5329f2e3-e84d-429b-8a70-2024e1706f13

---

## Sessão de 26/08/2026 — `/impeccable polish` na home


Passada de acabamento sobre os achados da auditoria (`/impeccable audit src/pages/Home.tsx`, mesma sessão: 14/20).

**Acessibilidade**
- `<main id="conteudo">` envolvendo as cinco seções; o `<header>` voltou a ser só o masthead, e o `<h1>` saiu de dentro do banner.
- Link "Pular para o conteúdo", visível ao receber foco.
- Cada seção nomeada por `aria-labelledby` — o que também desambigua os três botões "Gerar meu recurso" na lista de controles do leitor de tela.
- `transition-all` do `AccordionTrigger` virou `transition-colors`: ele animava o `outline`, e por 150ms o anel de foco do FAQ era um traço de 3px quase preto. A seta ganhou `aria-hidden`.

**Tema escuro** (pendência 5, aberta desde o redesenho)
- `next-themes` montado em `App.tsx`; alternância em `src/components/AlternarTema.tsx` (só ícone abaixo de 640px, com o rótulo como nome acessível); script inline no `index.html` decide a classe **antes da primeira pintura**, senão quem usa o sistema no escuro veria a página clara durante o carregamento.
- `.dark` reescrito a partir da paleta: o papel creme do talão vira **via carbonada** e o creme volta como tinta. Nenhum matiz novo — só os ângulos 160/150/120/60/0 em outras luminosidades.
- Quatro tokens novos (`--band`, `--band-deep`, `--band-ink`, `--band-paper`) separam a faixa verde de `--primary`: no escuro a faixa precisa continuar verde enquanto o botão clareia para se destacar do fundo. `--shadow` faz o mesmo pelas sombras, que presas a `--primary` viravam halo claro no escuro. No tema claro os cinco tokens valem exatamente o que valiam antes — nenhuma mudança visual.
- `color-scheme` e `::selection` passam a sair da paleta.
- 29 pares de contraste medidos na página viva, nos dois temas: **zero reprovações**. O pior é `.notice__valor` a 5,21:1 (claro) / 5,30:1 (escuro).

**Card social e SEO**
- `public/og-cover.png` 1200×630 desenhado na direção e renderizado a partir do próprio design system (antes o `og:image` era o favicon de 64px sob `summary_large_image`, descartado por WhatsApp e Facebook).
- `og:url`, `og:locale`, `og:site_name`, `og:image:width/height/alt`, `canonical`, `theme-color` por esquema; `public/sitemap.xml` e a linha `Sitemap:` no `robots.txt`.
- A `meta description` parou de cravar R$ 19,99 (o preço vira R$ 39,99 quando a promoção expira). `twitter:site="@amorecorrer"` removida — o perfil não existe.

**Peso**
- `@tanstack/react-query`, `<Toaster />`, `<Sonner />` e `TooltipProvider` estavam montados e nunca eram usados: saíram. `src/App.css` (starter do Vite) e 2,9 MB de imagens não referenciadas em `public/` também.
- Bundle: **538,1 → 434,9 KB** (gzip 160,2 → 128,3 KB, −20%); `dist/` de **4,4 → 1,6 MB**. O aviso de chunk acima de 500 KB sumiu.

**Outros**
- A barra fixa de CTA agora acende também quando o botão do hero nasce **abaixo** da dobra — no celular deitado (844×390) havia uma faixa inteira de rolagem sem nenhum CTA visível.
- Sobre a faixa verde, a oferta virou um cartão de papel: o preço riscado e o atual estavam a 1,16:1 um do outro (ambos legíveis contra o verde, indistinguíveis entre si). Agora 2,15:1 no claro e 1,69:1 no escuro.
- `hyphens: auto` na peça justificada — a 13,5px numa caixa de 42ch o português abria rios.

**Fica em aberto**
- `--input` no tema claro (`150 14% 86%`) dá **1,35:1** contra o branco: a borda dos campos do formulário não alcança os 3:1 do SC 1.4.11. No escuro já nasce em 3,59:1. Corrigir no claro escurece visivelmente todos os campos do `/form` — é decisão de desenho, não de acabamento.
- `DESIGN.md` e `.impeccable/design.json` ficaram desatualizados: não descrevem o tema escuro nem os cinco tokens novos. Rodar `/impeccable document`.
- Sem divisão por rota: `Form`, `Terms`, `Privacy` e `Cancel` continuam no chunk inicial da landing (`/impeccable optimize`).
- `usePromo` mantém **três** `setInterval` de 1s vivos — um por consumidor —, e a home inteira re-renderiza a cada segundo por 30 minutos (`/impeccable optimize`).


---

## Sessão de 26/08/2026 — `/impeccable optimize`


Medido antes e depois no build de produção, celular 390×844, CPU a 4×, rede a ~1,6 Mbps / 150 ms de latência, mediana de 3 passadas com contexto de navegador limpo em cada uma.

| Métrica | Antes | Depois |
|---|---|---|
| FCP / LCP | 1460 ms | **1424 ms** |
| **CLS** | **0,1836** | **0** |
| TBT | 265 ms | **219 ms** |
| Maior tarefa | 315 ms | **269 ms** |
| JS transferido | 129 KB | **83 KB** |
| Total transferido | 283 KB | **237 KB** |
| Chunk principal | 434,9 KB (gzip 128,3) | **221,3 KB (gzip 73,6)** |
| CPU em 10 s parado | 42,1 ms | **21,7 ms** |
| — só script | 25,2 ms | **6,4 ms** |

**1. O SDK do Supabase saiu do caminho crítico** — o maior item, e o menos óbvio. A análise do sourcemap mostrou 496 KB de fonte (`auth-js`, `realtime-js`, `storage-js`, `postgrest-js`) no chunk da landing, para uma coisa só: `getAuthHeaders()` aguardava `getAccessToken()`. Só que não existe `signIn` em lugar nenhum do projeto, `ensureAnonymousSession()` devolve `null` por definição, e o cabeçalho resultante era **sempre** `Bearer <anon key>` — uma variável de ambiente. `getAuthHeaders()` virou síncrona; as funções que realmente precisam de sessão (`getSession`, `refreshSession`, `signOut`, `onAuthStateChange`) importam o cliente dinamicamente e continuam disponíveis para quando a autenticação bearer for religada. **Verificado com interceptação de rede:** o checkout ainda envia `apikey`, `Authorization: Bearer <anon>` e `content-type` — os mesmos três cabeçalhos, byte por byte.

**2. CLS de 0,1836 → 0.** As fontes auto-hospedadas só eram descobertas depois que o CSS baixava e era analisado; chegavam ~1,9 s depois do início e o `font-display: swap` refluía a página inteira. Um plugin de build em `vite.config.ts` injeta `<link rel="preload">` para as duas faces latinas que pintam a primeira dobra (Archivo variável e IBM Plex Mono 400). Só essas duas: pré-carregar as 25 faces trocaria um problema por outro.

**3. Divisão por rota.** `Form`, `Terms`, `Privacy`, `Cancel` e `NotFound` viraram `React.lazy`. O formulário ganha um `<link rel="prefetch">` injetado no mesmo plugin — e o prefetch é obrigatório porque o usuário chega em `/form` **vindo do Stripe, já tendo pagado**, o pior momento possível para esperar download. Foi tentado antes com `import()` em `requestIdleCallback` e medido pior: `import()` baixa **e executa**, custando ~300 ms de TBT na primeira dobra. `rel="prefetch"` deixa os bytes no cache em prioridade mínima sem rodar uma linha.

**4. `usePromo` com um relógio só** (pendência da auditoria). Eram três `setInterval` de 1 s — um por consumidor — e, como `Home` lia um valor derivado de `msLeft`, cada tique re-renderizava a página inteira. Agora o relógio vive fora do React e `useSyncExternalStore` corta o re-render na origem: `usePromoExpirada()` devolve um booleano que o React descarta por igualdade, então só o `Countdown` re-renderiza a cada segundo. Verificado: a virada da promoção ainda propaga para os quatro lugares (preço do hero, cronômetro, etapa 01 da trilha, preço do fechamento), **com a página aberta e sem recarregar**.

**Fica em aberto**
- `tailwind-merge` são 72,5 KB de fonte no chunk principal (11%), para o `cn()` do shadcn. Trocá-lo por `clsx` puro mexe num utilitário compartilhado por toda a pasta `components/ui/`; o ganho estimado é de ~8 KB gzip. Não foi feito: risco de regressão maior que o ganho, e a auditoria não apontou nenhum sintoma.
- `@remix-run/router` + `react-router` + `react-router-dom` somam 308 KB de fonte e agora são o maior item do bundle. Sem alternativa sem trocar de roteador.


---

## Sessão de 26/08/2026 — `colorize` + `polish` + `adapt`


Fecha os achados da re-auditoria (19/20).

**Contorno de campo (P2, SC 1.4.11).** `--input` era `150 14% 86%` (#D6E0DB): **1,35:1** contra o branco, onde a norma pede 3:1 da borda de um controle — e o campo não tem preenchimento próprio para carregar essa informação no lugar dela. Testada toda a faixa da paleta: só a **Sálvia de Margem** (`150 20% 47.1%`, #609078) passa nos dois lugares onde o campo aparece — **3,65:1** sobre o branco e **3,15:1** sobre o papel creme do somente-leitura. Os intermediários (#6C9D85) passavam no branco e reprovavam no creme. Nenhum valor novo entrou: é cor já nomeada da paleta, em papel novo. No escuro o token subiu junto, para **4,08:1**. A espessura continua 1px — aqui a borda delimita, não significa. `.choice` usa o mesmo token e acompanhou.

O `<p class="form-readonly">` foi conferido e **não** entra na regra: é texto, não controle, e tem preenchimento creme próprio. Segue com o traço de 1,39:1, que declara origem e não delimita controle.

**Higiene (P3).**
- `src/hooks/use-auth.tsx` apagado — estava morto e era a única porta de volta dos 496 KB do SDK do Supabase, porque importava o cliente **estaticamente**.
- `app/cancel/page.tsx` apagado (e o diretório `app/` com ele): era um arquivo do Next.js App Router — `"use client"`, `next/navigation` — dentro de um projeto Vite, importando um pacote que nem é dependência daqui. Nunca entrou no build; aparecia no lint e confundia quem procurasse a página de cancelamento, que é `src/pages/Cancel.tsx`.
- O comentário do `--primary-dark` dizia `/* #006030 */`; a tripla computa **#134D3A**, e #006030 é o `--success`. Corrigido.
- `.form-input` passou de `bg-background` para `bg-card`, alinhando com `.choice`: no claro os dois são brancos, mas no escuro o campo ficava na cor da página enquanto o cartão de opção ficava um tom acima.

**Adaptação ao ponteiro.** O tamanho do alvo passou a sair do **ponteiro**, não da largura da tela — um laptop com tela sensível erra o alvo de 29px tanto quanto um celular.
- Sob `pointer: coarse`, **zero de 16 alvos** ficam abaixo de 44×44 (antes eram sete, entre 29 e 36px).
- No cabeçalho a área cresce por pseudo-elemento (`inset: -8px -6px`), não por altura: a primeira versão subia a altura de verdade e levava o masthead de 65px para **125px** em todo celular — sessenta pixels da dobra pagos por dois links secundários. Com a expansão invisível o masthead fica nos mesmos 65px e o alvo vai a 61×45.
- No rodapé e no link de pulo, onde não há dobra a proteger, a altura sobe de verdade.
- Sob `hover: none`, todo `:hover` volta ao repouso. No toque ele grudava: o cartão de opção ficava com a borda da marca depois do toque, fingindo uma seleção que não existia. Verificado com toque real: o cartão tocado fica marcado (borda da marca) e o irmão volta ao contorno de campo.
- Com ponteiro fino nada mudou: masthead em 65px, links em 49×29, hover funcionando.

**Ordem no CSS.** Os dois blocos de media query nasceram no meio do arquivo e seriam **ignorados**: `.btn--solid:hover` e `.masthead__brand` têm a mesma especificidade das regras que eles sobrescrevem, e nesse empate quem decide é a ordem. Foram movidos para o fim da camada `components`, com o motivo escrito no lugar.

**Verificação final:** 296 medições de contraste (home e formulário × claro e escuro), **zero falhas**; detector limpo; zero erro de console; `prefers-reduced-motion` intacto; lint sem problema nos arquivos tocados.

`DESIGN.md` e o sidecar foram atualizados junto: o Contorno de Campo virou #609078, a "exceção conhecida" saiu, e entraram duas regras novas — **A Regra do Alvo Invisível** e **A Regra do Hover Opcional** (29 no total).


---

## Sessão de 26/08/2026 (tarde) — `colorize` + `clarify` + `polish`


**Simulação de daltonismo (colorize).** O eixo semântico desta direção é vermelho contra verde, e ele nunca tinha sido testado. Simulação dicromática (Viénot, Brettel & Mollon 1999, severidade total) sobre a paleta:

| Par | Normal | Protanopia | Deuteranopia |
|---|---|---|---|
| Vermelho Prazo × Verde Protocolo | 1,28:1 | **1,04:1** | 1,73:1 |
| Vermelho Infração × Verde Autuação | 1,56:1 | 1,26:1 | 2,13:1 |

Sob protanopia a multa e o protocolado ficam em #5B5B2A e #585830 — **a mesma cor, para todos os efeitos**. Auditadas todas as ocorrências: **nenhum estado do sistema depende só do matiz**. O asterisco é glifo, o campo inválido traz frase, o trilho diz "Pagamento confirmado" por escrito, o cartão de opção anuncia por `:checked`, o carimbo tem texto. Nada a corrigir no código; o achado virou **A Regra do Eixo Invisível** no DESIGN.md, com os números, para que ninguém introduza um sinal só-cor no futuro. Confirmado de passagem que `--success` **não** é órfão (usado em `Form.tsx:922`).

**Copy de validação (clarify).** Dezesseis mensagens reescritas. As de campo vazio diziam "X é obrigatório" — repetiam o rótulo, que já traz o asterisco, e o cabeçalho, que já explica o asterisco; gastavam a única linha disponível para não informar nada. Agora cada uma diz **o que fazer** e, nos campos do auto, **de onde copiar**, que é a informação que o usuário de fato não tem:

- `Nome completo é obrigatório` → `Escreva seu nome completo, sem abreviar.`
- `E-mail inválido` → `Confira o e-mail: parece faltar o @ ou o domínio.`
- `CPF deve ter 11 dígitos` → `O CPF tem 11 dígitos. Confira se não faltou nenhum.`
- `Órgão autuador é obrigatório` → `Copie o órgão autuador do topo da notificação.`
- `Justificativa é obrigatória` → `Conte o que aconteceu: é esta parte que a peça vai defender.`

Essa última corrigiu também uma **inconsistência de vocabulário**: o rótulo na tela é "O que aconteceu?", e o erro falava de "justificativa" — palavra que não existe em lugar nenhum da interface.

**A regra dos três identificadores aparecia duas vezes.** O bloco do auto já tinha um parágrafo único que troca de dica para erro, mas o campo RENAINF, que vive no bloco anterior, imprimia a mesma frase por conta própria — e as duas versões estavam redigidas de formas diferentes. Agora existe uma constante `REGRA_IDENTIFICADORES`, a frase aparece **uma vez** na tela, e o RENAINF aponta para ela por `aria-describedby`. O que muda no erro é a cor, o `aria-invalid` e o foco — não o texto.

**Verificação.** 310 medições de contraste (home e formulário × claro e escuro), **zero falhas** — incluindo um estado nunca medido antes, o formulário **com os erros na tela**: 4,79:1 no claro e 6,13:1 no escuro. As 14 mensagens renderizam, o foco vai para o primeiro campo inválido, nada transborda a 390px e a mais longa ocupa duas linhas. Detector limpo, zero erro de console, lint limpo nos arquivos tocados.

**Não mexido, com o motivo.** O `textarea` tem `maxLength`, então o ramo "texto acima do limite" só é alcançável por rascunho restaurado — a mensagem foi melhorada (diz quantos caracteres cortar) mas continua sendo defesa em profundidade. E o campo Telefone não valida comprimento: a máscara guia, mas `(11) 9` passa. É lacuna de `harden`, não de `clarify`.


---

## Sessão de 26/08/2026 (noite) — `/impeccable harden`


**Tela em branco no caminho de quem pagou.** Defeito que eu mesmo abri na divisão por rota: sem `ErrorBoundary`, um `import()` que falha derruba a árvore inteira. Medido antes da correção em `/form`: **1 nó no `<body>`, texto vazio, nada clicável**. O gatilho não é hipotético — basta um deploy enquanto o usuário está no Stripe para o `index.html` em cache apontar para um chunk que já foi apagado.

Duas camadas de correção:
- `lazyComRetentativa()` em `App.tsx`: uma retentativa após 400ms cobre oscilação de rede (verificado: com uma falha, o formulário carrega e o usuário não vê nada). Se a segunda também falhar, recarrega **uma vez** — que é a única coisa que resolve o caso do deploy, porque só assim vem um `index.html` novo. A marca em `sessionStorage` impede o laço de recarga infinito; sem armazenamento, não recarrega (assume que já tentou).
- `src/components/FalhaDeRota.tsx`: um `ErrorBoundary` que renderiza dentro do `PageShell`, com `role="alert"`, o botão de recarregar, o link de suporte e — o mais importante — **o número do caso lido direto da URL**, porque nessa tela o usuário já pagou e esse número é o que permite achar o pedido dele. Nenhuma causa é afirmada: a rede pega tanto o chunk ausente quanto qualquer erro de renderização.

**Armazenamento bloqueado derrubava o site inteiro.** Descoberto por este mesmo passe, ao simular cookies/dados de site bloqueados (política corporativa, aba privada agressiva): nesse modo o **acesso** a `localStorage` lança, não só a gravação.
- `src/lib/caseId.ts` gravava o `case_id` sem guarda — e derrubava a **home**, uma página que não precisa de armazenamento para nada. Reescrito com leitura e escrita protegidas.
- `Form.tsx` lia `form_token` e `stripe_session_id` sem guarda — derrubava a **página de quem pagou**. Agora, sem armazenamento, o token vale só para esta sessão de página: o envio funciona igual, apenas a deduplicação entre recargas deixa de existir.
- Verificado depois: home e formulário renderizam, cronômetro corre, validação funciona, zero erro de página.

**Validações que faltavam.**
- **Telefone**: só havia `.trim()`, então `(11) 9` passava e ia gravado. É o único canal de contato quando o e-mail digitado errado devolve a mensagem. Agora exige 10 ou 11 dígitos com DDD.
- **Velocidades**: campos livres sem teto — "999" ia inteiro para a peça. Agora `maxLength=3` e recusa acima de 400 km/h. Os dois campos não tinham `aria-invalid` nem parágrafo de erro e não estavam em `FIELD_ORDER`: o erro seria definido e nunca mostrado. Corrigido.

**Não mexido, com o motivo.** `expedidaEm` é texto livre ("NA ou NP expedida em") e aceita "março de 2026" tanto quanto "12/03/2026" — transformá-lo em campo de data é decisão de produto, não de robustez, e eu não sei o tipo da coluna. `cnh` segue sem formato: é opcional e não sustenta nenhuma parte da peça.

**Verificação:** quatro cenários adversos (chunk ausente, oscilação de rede, armazenamento bloqueado na home e no formulário), layout da tela de falha conferido em 1280 e 390 — cartão alinhado ao masthead, sem rolagem horizontal. Detector limpo, lint limpo, `tsc` limpo. Bundle: 223,2 KB (gzip 74,1), +2 KB pela rede de segurança.

`DESIGN.md` não mudou: a tela de falha é feita inteira de componentes que já existiam (`.error-message--surface`, `.field`, `.btn--solid`).


---

## Sessão de 26/08/2026 (madrugada) — `polish` + `animate`


Fecha os dois achados da terceira auditoria (20/20).

**O CTA sumia no alto contraste do sistema (P2).** Verificado com `forced-colors: active`: "Gerar meu recurso" virava **texto solto no meio da página**, sem forma, sem borda, sem nada que dissesse que era um botão. A causa é do modo: o navegador substitui fundo e cor pelos do sistema e descarta sombras e imagens de fundo — um botão que dependia só do preenchimento perdia o corpo.

```css
@media (forced-colors: active) {
  .btn { border: 1px solid ButtonBorder; }
}
```

`ButtonBorder` é cor de sistema e sobrevive ao modo forçado. Como a regra vive dentro do media query, **não custa um pixel no modo normal** — medido: botão em 218×60 com borda 0px antes e depois; no alto contraste vai a 220×62, onde os 2px não importam. O anel de foco também sobrevive (`2px solid` na cor de destaque do sistema). Conferido que cartão, campo, opção, alerta, carimbo, recibo e barra de CTA já passavam: todos têm filete próprio.

**O carimbo tinha dois overshoots empilhados (P3).** O detector apontou `cubic-bezier(.3, 1.4, .5, 1)` como bounce easing, e ele estava certo pela metade: os keyframes **já** codificam a física do impacto (1,6 → 0,96 → 1,0 — cai grande, comprime abaixo do tamanho final, assenta), e o `y1 = 1,4` da curva somava uma segunda mola por cima. O gesto ficou onde deveria estar, na geometria, e cada trecho ganhou desaceleração exponencial própria: `cubic-bezier(0.16, 1, 0.3, 1)` na queda, `cubic-bezier(0.33, 1, 0.68, 1)` na recuperação.

Medido com o relógio da animação pausado e `currentTime` controlado:

| ms desde o início | escala |
|---|---|
| 0 | 1,6000 |
| +20 | 1,1981 |
| +40 | 1,0469 |
| +60 | 0,9912 |
| +110 | 0,9609 |
| +140 (fim da queda) | 0,9600 |
| +170 | 0,9949 |
| +200 (fim) | 1,0000 |

**63% da queda acontece nos primeiros 20 dos 140 ms** — chega rápido e freia no contato. A escala nunca passa de 1,6 nem cai abaixo de 0,96, e **nunca ultrapassa 1,0**: a compressão é geométrica, não elástica. Detector limpo depois da mudança.

`prefers-reduced-motion` segue entregando o estado final instantaneamente. `DESIGN.md` ganhou **A Regra da Forma que Sobrevive** e a descrição precisa da curva do carimbo (31 regras, 19 donts); o sidecar carrega a curva por keyframe e a extensão `forcedColors`.


---

## Sessão de 27/08/2026 — `polish`: SC 1.3.5


Uma linha, fechando o único achado da quarta auditoria.

`emailConfirma` tinha `autoComplete="off"`. O campo coleta o e-mail **do próprio usuário**, e o SC 1.3.5 (Identify Input Purpose, nível AA) exige que esse propósito seja legível por máquina — `off` é exatamente o que o esconde. Agora declara `email`, como o campo principal.

O `off` estava lá para impedir que o autopreenchimento "esvaziasse" a conferência, e o argumento não se sustenta: se o navegador preenche os dois campos com o mesmo endereço guardado, o usuário não digitou nada e não havia erro de digitação a pegar. A conferência existe para proteger quem digita, e para esse continua valendo inteira.

**Verificado:** os seis campos pessoais renderizados declaram o token certo (`name`, `email`, `email`, `tel`, `postal-code`, `street-address`); `cidade`/`estado` só aparecem como input no caminho de fallback do ViaCEP e já traziam `address-level2/1`. CPF e CNH seguem isentos — não existe token na norma para documento nacional, e a ausência ali é honesta, não descuido. A conferência de e-mail continua funcionando nos três estados: divergente acusa, igual passa, vazio cobra. Zero erro de página, `tsc` e build limpos.

`DESIGN.md` ganhou **A Regra do Propósito Declarado** (32 regras).


---

## Sessão de 31/08/2026 — Teste do fluxo ponta a ponta: o dispatch estava morto em silêncio


Sessão de diagnóstico, não de construção. Uma linha de código mudou; o resto é o mapa de onde o fluxo quebra e por quê. Relatório completo publicado como artifact: `Onde o Fluxo Quebra`.

**A causa raiz é uma inversão de precedência entre dois arquivos de configuração.** Existem dois conjuntos de `.env` completos e internamente coerentes — os `.env.local` (tudo local, um segredo HMAC) e os `.env` (tudo na nuvem, outro segredo). O conteúdo dos dois está certo. O problema é que **cada serviço escolhia um conjunto diferente**, por duas regras opostas que ninguém tinha comparado lado a lado:

- `server/src/index.ts:8-17` percorre `[".env.local", ".env"]` e faz `break` no primeiro que existir → Express carregava **`.env.local`**.
- `pipeline/config.py` declarava `env_file=(".env.local", ".env")`, e o pydantic-settings dá prioridade ao **último** arquivo da tupla → o pipeline carregava **`.env`**.

Resultado: Express assinava e conferia com um segredo, o pipeline com outro. Toda chamada assinada entre eles morria com 401.

**O modo de falhar era o pior possível: silencioso e sem rastro.** Medido com os dois serviços no ar:

```
POST /hooks/dispatch  assinado com o segredo da Edge  -> 401
GET  /internal/cases/CASO_…   (pipeline -> Express)   -> 401
POST /internal/dispatch/finish                        -> 401
```

A terceira linha é a que dói: o `notify_finish` do bloco `except` também levava 401. O pipeline não conseguia nem registrar o próprio fracasso. Como `BackgroundTasks` não é fila durável (pendência 6, de novembro), o caso ficava preso em `document_status = 'generating'` para sempre — sem erro no banco, sem retry, sem sintoma visível. Um caso pago que nunca chega.

**A correção é a ordem da tupla,** com o porquê no comentário para ninguém "arrumar" de volta:

```python
env_file=(".env", ".env.local"),
```

Assim `.env.local` ganha nos dois serviços. **Verificado** — o segredo efetivo do pipeline passou de `sha=6c856b06` (conjunto remoto) para `sha=1fdcd213`, idêntico ao do Express e ao da Edge; e o mesmo dispatch que dava 401 nas três chamadas agora dá **zero 401 na execução inteira**. O `GET /internal/cases` passou a responder 500 por `ECONNREFUSED 127.0.0.1:54321` — que já é o bloqueio seguinte, não mais autenticação.

Conferido também que o merge dos dois arquivos continua funcionando: `deepseek_api_base`, `deepseek_model`, `mail_subject` e `smtp_port` só existem no `.env` e seguem carregando. `pipeline/.env.local` zera `DEEPSEEK_API_KEY` e `SMTP_HOST` **de propósito** — é o perfil de desenvolvimento, com `PIPELINE_ENV=development`, em que o worker devolve o texto de placeholder no lugar da IA e marca `email_skipped` no lugar do envio. Não é regressão da correção.

**Três bloqueios de ambiente ficaram abertos**, todos movidos para Pendências (9 a 13) porque dependem de decisão sua: o disco `C:` cheio (1,3 GB de 237 GB) que faz o Docker gravar camadas truncadas e impede a stack local de subir; o projeto Supabase da nuvem pausado; e o túnel `trycloudflare` do `DISPATCH_PIPELINE_URL`, morto.

Sobre o disco, vale registrar como foi confirmado, porque o sintoma engana: os containers acusavam `exec format error` e `libapparmor.so.1: file too short`, o que parece imagem errada de arquitetura. Não é — a máquina é amd64 e as imagens também. Removi as três imagens acusadas e baixei de novo; a imagem **recém-baixada** continuou truncada. A corrupção acontece na gravação, porque não há espaço. Re-baixar não resolve; liberar espaço resolve.

**Achados menores, sem impacto no fluxo:** `confirm_dispatch` faz `RETURN QUERY SELECT success` e devolve o argumento recebido em vez de dizer se alguma linha foi atualizada — o `confirm_dispatch_ok` do Express é sempre verdadeiro (hoje não morde, porque o Express confere a existência do dispatch antes); `/form?success=true` exibe "Pagamento confirmado" só pelo parâmetro da URL, sem conferir nada no servidor (o envio segue protegido por `attempt_dispatch`, que exige `payment_status = 'paid'`, mas o selo mente para quem digitar a URL); `pipeline/.venv` é um venv de Windows e não roda a partir do WSL; e `npm run lint` acusa 7 erros cosméticos (`any` no `stripe-webhook`, `require()` no `tailwind.config.ts`, interface vazia no `textarea.tsx`).

**O que está saudável, verificado e não suposto:** `npm run build`, `tsc --noEmit` e o build do `server/` passam limpos. A home renderiza sem erro de console com o cronômetro correndo. A falha de checkout é tratada bem — alerta com `role="alert"`, a frase certa para a causa ("Parece que você está sem internet. Nada foi cobrado.") e botão de repetir; testado clicando de verdade com a Edge fora do ar. O formulário valida com resumo no topo mais `aria-invalid` por campo. A construção do HMAC bate nos três serviços — mesma serialização compacta, mesma mensagem `GET:${caseId}`; **só o segredo divergia**. O Express rejeita assinatura inválida com 401 e aceita a válida. `ORIGIN_WHITELIST` inclui `localhost:8080`. E nenhum segredo real está versionado: só os `.example` e o `.env.production`, que tem apenas valores `VITE_*` públicos.

**Arquivos:** `pipeline/config.py` (uma linha mais o comentário), `PROGRESSO.md`.

**Ficou de fora:** as etapas 1 a 4 do fluxo — checkout, webhook, `form-submit`, `attempt_dispatch` — **não foram executadas**, só lidas no código, porque a stack local não sobe. Repetir este teste depois de liberar o disco é o que fecha o diagnóstico. Também não retomei o projeto Supabase nem rodei `prune` no Docker: são mudanças na sua infraestrutura e na sua máquina.


---

## Sessão de 01/09/2026 — O fluxo ponta a ponta voltou a fechar


Continuação direta do diagnóstico de 31/08. Klaus liberou espaço em `C:` e pediu novo teste. As seis etapas rodaram e o ciclo fechou.

**O disco que estava cheio não era o `C:`.** Meu diagnóstico anterior apontou o alvo errado, e vale registrar porque é um erro fácil de repetir. Depois de liberar 1,3 GB em `C:`, a corrupção continuou **idêntica**: imagem recém-baixada com `libapparmor.so.1: file too short`. O que importa é o espaço **dentro** do `docker_data.vhdx` — um arquivo de 33,8 GB que estava cheio por dentro. Liberar `C:` não ajuda: o vhdx não encolhe nem devolve espaço, e apagar imagem libera espaço interno sem mudar o tamanho do arquivo.

Duas outras coisas enganaram no caminho. `exec format error` parece incompatibilidade de arquitetura — não é, máquina e imagens são amd64. E o meu teste de integridade com `--entrypoint sh` devolvia "ALIVE" porque **contornava justamente o entrypoint corrompido**; ao chamar a imagem com o entrypoint real, a corrupção que eu havia declarado ausente apareceu. Lição: para testar integridade de imagem, exercite o entrypoint, não um shell por cima dele.

`docker system prune -a --volumes` (autorizado pelo Klaus, depois de eu conferir que não havia volume nenhum e que os dois containers usavam bind mounts para arquivos do host — zero risco de dado) liberou 8,65 GB internos. O `supabase start` então rebaixou tudo e subiu com **12 containers saudáveis e as 12 migrations aplicadas limpas** — inclusive a `20250101000005`, que o `CLAUDE.md` marca como quebrada: ela **aplica** bem, o defeito dela é em runtime, e migrations posteriores substituem a função.

**O último bloqueio era o bucket.** Com tudo mais de pé, a primeira execução completa falhou no único passo que não vive em migration nenhuma:

```
POST /storage/v1/object/generated-recursos/…  -> 400
StorageApiError: {'statusCode': 404, 'error': Bucket not found}
GET /storage/v1/bucket -> []
```

O `generated-recursos` é criado à mão no Dashboard, então stack nova não o tem. Criei via API e o fluxo completou. Virou a pendência 14: isso precisa ser versionado.

**Mas repare no que aconteceu depois desse erro** — é a correção de 31/08 se pagando. O `notify_finish` respondeu **200**, e o caso foi para `document_status = failed` e `dispatches.status = failed`. Antes da correção da precedência de `.env`, essa mesma falha teria deixado o caso preso em `generating`, mudo e sem retry. O pipeline agora erra alto, que é o comportamento que se quer.

**A execução que fechou o ciclo.** Etapas 1 e 2 rodaram de verdade: sessão `cs_test_…` criada na API de teste do Stripe, e um evento `checkout.session.completed` assinado com o `STRIPE_WEBHOOK_SECRET` local — o webhook foi exercitado a sério, sem atalho escrevendo `paid` direto no banco. Estado final:

```
form_submissions      document_status = completed
                      stripe_session_id = cs_test_a1FWxYBpNkpp…
dispatches            status = sent
generated_documents   status = email_skipped
                      storage_path = CASO_f9145009…/c403e61d….pdf
                      sha256 = f386899b5b7da160…
```

E o PDF é artefato real, não registro otimista: baixei do Storage — 1952 bytes, `PDF document, version 1.4, 1 page(s)`, e o **sha256 do arquivo bate com o gravado no banco**.

**Duas armadilhas de ambiente que valem para a próxima vez.** A Edge roda em container e **não enxerga o `127.0.0.1` do host** — para o dispatch chegar ao pipeline local, o `DISPATCH_PIPELINE_URL` precisa ser `http://host.docker.internal:8000/hooks/dispatch`. E o `supabase functions serve --env-file` **ignora silenciosamente toda variável `SUPABASE_*`** ("Env name cannot start with SUPABASE_"); no local não morde, porque o runtime injeta as próprias, mas é bom saber antes de depender do arquivo.

**Um falso positivo meu, corrigido:** cheguei a suspeitar que `form_submissions.stripe_session_id` ficasse sempre nulo, já que o webhook faz PATCH por `case_id` antes de o formulário existir e um PATCH que casa zero linhas passa em silêncio. Fui verificar: o `form-submit` persiste o campo na linha 362, a partir do que o navegador manda do `localStorage`. Meu payload de teste é que omitia. Rodada de fidelidade total confirmou o vínculo nas três tabelas. **Não é defeito.**

**Arquivos:** `PROGRESSO.md`. Nenhuma mudança de código nesta sessão — a única correção do ciclo (`pipeline/config.py`) é de 31/08 e segue não commitada.

**Ficou de fora:** a **redação em si**. O perfil local zera `DEEPSEEK_API_KEY` e `SMTP_HOST`, então o PDF sai com o texto de placeholder do modo sem IA e o e-mail é pulado (`email_skipped`, que é o comportamento correto em development). O que este teste prova é o encanamento, não a qualidade da peça nem a entrega por e-mail. Virou a pendência 15. Também não retomei o projeto Supabase da nuvem nem rotacionei a `service_role`.

**Estado deixado na máquina:** a stack local do Supabase ficou **no ar** (`npx supabase stop` encerra), com o bucket `generated-recursos` criado e três casos de teste no banco. Vite, Express, pipeline e `functions serve` foram encerrados. O container `muninn` do Klaus seguiu intocado; a imagem `muninn-huginn` foi removida pelo prune e precisa ser reconstruída se for usada.


---

## Sessão de 03/09/2026 — A redação por IA passou; o e-mail é que não sai da conta Resend


Terceira rodada seguida de teste ponta a ponta, agora fechando as duas pontas que 01/09 tinha deixado abertas (pendência 15): **a redação por IA e o envio de e-mail**. A primeira passou. A segunda encontrou um bloqueio real de produção, e não no nosso código.

**A peça agora é redigida de verdade.** Com `DEEPSEEK_API_KEY` carregada, o PDF saltou de **1957 bytes** (o placeholder do modo sem IA) para **3168 bytes** de texto próprio. Extraí o conteúdo do PDF baixado do Storage para não confiar no tamanho: a peça cita o nº do auto, o órgão, a data, a placa, as velocidades permitida e aferida do formulário, invoca o art. 218, I do CTB, a Resolução CONTRAN 798/2020 e a Portaria INMETRO 544/2012, e fecha com pedido de nulidade. É documento, não resumo — o que a `PRODUCT.md` promete. **Metade da pendência 15 está encerrada.**

**O e-mail não sai, e o motivo é a conta Resend.** Com `PIPELINE_ENV=production` e as credenciais SMTP do `.env`, o envio morre no estágio **DATA** — depois de conexão, STARTTLS, AUTH e destinatário terem passado:

```
aiosmtplib.errors.SMTPDataError:
  (550, 'The amorecorrer.com domain is not verified.
         Please, add and verify your domain on https://resend.com/domains')
```

Isolei trocando o remetente por `onboarding@resend.dev`, e a recusa veio pelo outro lado da mesma moeda: *"You can only send testing emails to your own email address (klaus.velando@gmail.com). To send emails to other recipients, please verify a domain…"*. **As credenciais estão corretas e o transporte funciona; o que falta é verificar o domínio `amorecorrer.com` no Resend.** Virou a pendência 16 — e é bloqueio de produção, não cosmético: em `production`, *todo* caso pago terminaria em `document_status = failed`.

**O caminho de falha se comportou exatamente como projetado** — e isso é a correção de 31/08 se pagando pela segunda vez. Mesmo com o e-mail recusado, o PDF foi gerado, subiu ao Storage e ficou registrado; `generated_documents.status = email_failed` com o texto do erro do Resend **persistido em `error_detail`**; `notify_finish(False)` respondeu 200; `dispatches.status = failed` e `document_status = failed`. Nenhum caso preso em `generating`. O sistema erra alto e deixa rastro suficiente para o suporte responder ao cliente.

**O fluxo foi exercitado por dois caminhos independentes, não um.**

*Por API*, um roteiro de 23 verificações que roda em sequência e para na primeira falha: checkout → webhook assinado → `form-submit` → pipeline → conferência no banco e no Storage → idempotência → CORS e validação. Passou inteiro. Além do caminho feliz, cobriu as guardas: origem fora da whitelist → **403**; campo obrigatório ausente → **400**; `case_id` inexistente → **404**; reenvio idêntico de caso já finalizado → **409**.

*Pelo navegador*, o caminho real do usuário, com Playwright: home sem erro de console (só os dois avisos de *future flag* do React Router), clique no CTA, redirecionamento efetivo ao Stripe, `case_id` e `stripe_session_id` gravados no `localStorage`, volta para `/form?success=true&case_id=…`, **ViaCEP preencheu "Rio de Janeiro · RJ"** a partir do CEP, a validação **barrou corretamente** o `estagio` não escolhido antes de deixar enviar, e o recibo "PROTOCOLO INTERNO" apareceu com o nº do caso e o e-mail de destino. O resultado no banco confirmou o que 31/08 já havia corrigido como falso positivo: **`stripe_session_id` preenchido nas três tabelas** quando o envio vem do navegador — e nulo quando vem do roteiro de API, que não o manda. Não é defeito: o campo vem do `localStorage`.

**Preços conferidos na fonte, não no código:** `price_1RynCd…` = **R$ 19,99** e `price_1U4sHv…` = **R$ 39,99**, ambos `active`, ambos `livemode=false`.

**Três achados menores.**

`VITE_STRIPE_PUBLISHABLE_KEY` é uma chave **`pk_live_…`** convivendo com um `sk_test_…` no mesmo arquivo — e `grep` em `src/` não encontra **nenhum** consumidor dela. Hoje é inofensiva justamente por ser órfã; se alguém a ligar, o descasamento de modo aparece na hora. Ou se remove, ou se corrige para a chave de teste.

No banco local, `attempt_dispatch` existe **só** com a assinatura `p_case_id`. O `form-submit` tenta `case_id` primeiro, o erro entra num array que **só é logado se nenhuma das duas tentativas devolver chave** — ou seja, no caminho feliz a falha é invisível. Reforça a pendência 4.

O bucket `generated-recursos` **de novo** não existia na stack recriada, e de novo foi preciso criá-lo à mão pela API antes do primeiro upload. Terceira sessão seguida em que isso morde. Reforça a pendência 14.

**Sobre o ambiente, para a próxima vez.** Nesta máquina o **encaminhamento `localhost` do Windows para o WSL não funciona** — um processo Windows não alcança `127.0.0.1:3001` de um servidor rodando no WSL, só o IP do distro. Como os `.ps1` de teste, os venvs e o `node.exe` mostram que o seu setup real é **Windows**, rodei Express e pipeline como processos Windows (que assim conversam entre si por `127.0.0.1`, sem alterar nenhuma configuração) e deixei o Vite no WSL, para o navegador do Playwright bater na origem `http://localhost:8080` que a `ORIGIN_WHITELIST` aceita. Vale registrar também que **variável de ambiente definida no bash do WSL não chega a um processo Windows** a menos que seu nome esteja em `WSLENV` — foi por isso que a primeira tentativa de ativar a IA saiu com o texto de placeholder, sem erro nenhum.

**Um erro meu, e o conserto.** Ao criar um venv Linux apontei para `pipeline/.venv`, que já era um venv **Windows**, e o `virtualenv` sobrescreveu o `pyvenv.cfg` — quebrando o launcher (`Scripts/python.exe` passou a procurar o interpretador em `/usr/bin`). Restaurei usando o `.venv` da raiz como molde (`home = C:\Python314`, Python 3.14, mesma origem `uv`) e removi o que eu havia injetado (`bin/`, `Lib/python3.12/`). Conferido: `pipeline/.venv/Scripts/python.exe --version` responde **Python 3.14.0** e todas as nove dependências do `requirements.txt` importam. O venv está como estava.

**Arquivos:** `PROGRESSO.md`. **Nenhuma mudança de código nesta sessão.** `npm run build` passa (2m09) e `npm run lint` acusa os **mesmos 7 erros cosméticos** de sempre — nenhum novo.

**Ficou de fora:** a entrega efetiva do e-mail, que depende da verificação do domínio no Resend (pendência 16) e não de código nosso. Não enviei para `klaus.velando@gmail.com`, que é o único destino que a conta aceitaria hoje, porque o teste autorizado era para o `SMTP_TEST_TO`. Também não toquei no projeto Supabase da nuvem nem no túnel do `DISPATCH_PIPELINE_URL`.

**Estado deixado na máquina:** os cinco processos ficaram **no ar** — Supabase local (12 containers), `functions serve`, Express e pipeline como processos Windows, Vite no WSL. `npx supabase stop` encerra a stack. O bucket `generated-recursos` foi criado no conjunto local e há casos de teste no banco, incluindo dois em `failed` — os do teste de e-mail, deixados de propósito como evidência. O Docker Desktop foi aberto por mim; o repositório está limpo.


---

## Sessão de 03/09/2026 (noite) — Revisão do plano do radar: 297 instrumentos mal classificados e uma arquitetura fantasma


Sessão de análise, sem uma linha de código de produção tocada. O `PLANO-verificacao-radar-inmetro.md` chegou como arquivo solto na raiz — especificação de uma feature nova: para cada multa de velocidade no RJ, dizer se o radar tinha certificado de verificação do INMETRO vigente na data da infração. Li o documento inteiro e cruzei cada afirmação sua com o código e com o dado real. **Os dois lados tinham problema, e os problemas eram independentes.**

**O plano conversava com um sistema que não existe mais.** A seção de estado do repositório descrevia a arquitetura **n8n**: `Form.tsx` mandando o formulário direto ao webhook com Basic Auth em `VITE_N8N_BASIC_USER`/`PASS`, Edge Functions `submit-form` e `force-log-webhook`, e a integração final desenhada como "payload → n8n → IA jurídica". Nada disso existe: `grep -rn "n8n" src/` não retorna uma linha, há exatamente três Edge Functions, e a perna de IA é `server/` + `pipeline/` desde a refatoração. Confirmou-se só uma coisa daquela seção — os tipos gerados em `src/integrations/supabase/types.ts` estão mesmo vazios. **A "dívida de segurança de prioridade alta" que o plano mandava abrir como issue tinha sido resolvida junto com a saída do n8n.**

**A boa notícia é que a correção simplifica.** O `GET /internal/cases/:caseId` do Express faz `.select("*")` em `form_submissions` (`server/src/index.ts:164`) e devolve a linha inteira, que `build_case_context` (`pipeline/worker.py:141`) serializa como `chave: valor` para o prompt. Ou seja: **uma coluna `verificacao_medidor jsonb` chega à IA sem uma única linha de código de transporte.** A etapa inteira que o plano gastava montando payload some. O trabalho que sobra é outro, e o plano não sabia dele: `build_case_context` despejaria o jsonb como dict Python cru no prompt, e o *system prompt* de `call_deepseek` é genérico — é ali que as regras de redação por status precisam entrar, não num nó de workflow.

**O erro no dado era mais sério, porque tinha consequência jurídica.** Baixei o arquivo do RJ (`servicos.rbmlq.gov.br/dados-abertos/RJ/medidores.json`, 3.661.867 bytes, sha256 `4dcb3d35…48fb9b`) e refiz as contas. **O censo do plano reproduziu-se integralmente** — 1.971 instrumentos, 7.814 verificações, 311 sem histórico, 42 certificados com duração zero, os quatro valores de `Resultado`, os cinco de `TipoServico`. Só um desvio irrelevante nos números INMETRO distintos (1.815/8 contra 1.816/9). O trabalho de dados era confiável; o que estava errado era o que se fazia com ele.

**O achado: o par do topo.** Cada registro traz, fora do array `Historico`, um par `DataUltimaVerificacao` + `DataValidade`. Nos instrumentos que têm histórico, ele é redundante — coincide com o laudo mais recente em **1.659 de 1.660**. Mas entre os **311 com `Historico: []`**, **297 têm esse par válido, datado e com `UltimoResultado: "Aprovado"`**, e em **225** deles a validade cobre hoje. A regra do plano — "histórico vazio → `sem_registro`" — classificaria errado esses 297. **São 14, não 311, os instrumentos sem registro algum.** E como `sem_registro` recebia a mesma redação de `nao_comprovado`, a peça pediria ao órgão que exibisse um certificado que a própria base pública já mostra vigente. Era exatamente o modo de falha que o plano fora escrito para evitar, acontecendo dentro da especificação.

**O erro cresce onde o produto vive.** Incluir o par do topo muda pouco no passado e muito no presente: **+32** casos numa infração de jun/2024, **+228** numa de set/2026 — 11,6 pontos percentuais. Justamente na faixa de datas que chega ao site, já que recurso tem prazo.

**E ele responde metade da pergunta que o plano dizia não saber responder.** O documento pergunta se as lacunas de cobertura significam que os radares operaram sem verificação **(a)** ou que a base de dados abertos é incompleta **(b)**, e diz que a resposta define se a feature gera tese jurídica ou só tria. Pois os 297 são prova de que **(b) ocorre**: o mesmo arquivo afirma que houve verificação e, ao mesmo tempo, não a lista. Se o array pode estar vazio havendo verificação, pode estar parcial havendo várias. Não mede o tamanho de (b), mas desloca o ônus da prova e torna o cenário conservador o mais provável — feature de triagem, não geradora de tese.

**Um detalhe operacional que muda um alerta:** o arquivo respondia com `Last-Modified: 01/09/2026` num acesso de 03/09. **Três dias sem regenerar**, contra o "diariamente" que o plano registrava. O alerta de ">48h sem snapshot novo" que a Fase 6 previa tocaria por conta do INMETRO, não do nosso pipeline — e alerta que toca por motivo alheio é alerta que se aprende a ignorar. Separei os dois: falha de execução é alerta; fonte parada é métrica, com limiar folgado.

**Correções menores, todas verificadas no código:** o log de auditoria da feature se amarrava por um `submission_id` que não existe neste sistema — a identidade é o `case_id`, e é por ele que as quatro tabelas se ligam. A fase de captura pedia três campos de velocidade novos, mas `velocidade_permitida` e `velocidade_aferida` **já existem** no formulário, em `form-submit` e na tabela desde `20250101000003` — seria duplicata semântica. E o `dup_guard` não inclui os campos do medidor: ou eles entram no hash, e um reenvio que só corrija o número de série vira submissão nova, ou ficam de fora e a correção é ignorada em silêncio. Deixei a decisão explícita no plano, para ser registrada no PR.

**Arquivos:** `PLANO-verificacao-radar-inmetro.md` (de 709 para 921 linhas, commit `f5e91f9`) e `PROGRESSO.md`. **Nenhum código de produção tocado.**

**Verificação:** uma requisição HTTP ao endpoint público do INMETRO (CC0, sem autenticação, `User-Agent` identificado como o plano exige) e três scripts de contagem rodados sobre o arquivo baixado. Os números do plano foram reproduzidos antes de serem contestados — foi assim que ficou claro que o censo estava certo e a interpretação é que não estava.

**Ficou de fora:** nada foi implementado — não há migration, Edge Function nem coluna nova. O `docs/verificacao-radar-calibracao.md` que a Fase 0.5 pede também não foi escrito: esta medição preenche a parte que se responde só com dado, mas a outra metade depende de conferir notificações reais uma a uma, e casos reais é o que o produto ainda não tem. Virou a pendência 18.


---

## Sessão de 06/09/2026 — A feature do radar saiu do papel: Fases 0, 1 e 3


Klaus mandou implementar o plano. Registrei que continuo achando que o lançamento deveria vir antes — o produto ainda não consegue enviar um e-mail (pendência 16) — e implementei na ordem que sobrevive aos bloqueios: **Fases 0, 1 e 3**, que rodam inteiras no Supabase local, sem depender do projeto remoto pausado nem de casos reais de multa. As Fases 2, 4, 5 e 6 não foram tocadas.

**A branch não saiu de `main`, como o plano mandava.** `main` está 42 commits atrás e não tem produto nenhum; sair dela seria começar sem o sistema. A `feat/verificacao-radar-inmetro-rj` nasceu da `feat/ajuste-frontend-claudecode`. É a regra do próprio plano se aplicando a ele mesmo: onde o documento e o código divergirem, o código vence.

**Fase 0 — fixture e baseline.** 23 registros reais do RJ escolhidos a dedo, cada um com o caso-limite que justifica sua presença documentado num README ao lado. O plano pedia 20; os casos `ambiguo` exigem quatro registros (dois pares de colisão de número de série) e cortar para o número redondo deixaria um teste sem fixture — o 20 não tinha razão técnica, a cobertura tem. Baseline anotado **antes** de qualquer mudança, para não confundir dívida velha com dívida nova: lint nos mesmos 7 erros e 7 avisos de sempre, build verde.

Um achado de dados: **o único registro sem `Faixas` de todo o RJ é lixo de cadastro** — município "SÃO JOSÉ DO NORTE", que fica no Rio Grande do Sul, com `SiglaUf` RJ, `LocalVerificacao` igual a `1'`, sem faixas e sem histórico. Continua servindo como teste de robustez, mas reforça que a ingestão precisa tolerar lixo sem abortar.

**Fase 1 — schema.** Cinco tabelas, RLS explícita, e três decisões que o plano não previa porque só aparecem quando o Postgres reclama:

- `unaccent()` é **STABLE, não IMMUTABLE**, e coluna gerada exige IMMUTABLE. A `local_via_norm` precisou de um wrapper `radar_unaccent_imutavel()` fixando o dicionário. Sem ele a migration simplesmente não aplica.
- `radar_faixas.sentido` entra na chave primária e a origem manda string vazia: `NOT NULL DEFAULT ''`, senão a PK quebra.
- Um índice de expressão sobre `resultado->'evidencia'->>'snapshot_id'`, que é exatamente o que a retenção vai consultar para nunca podar a prova de uma peça já entregue.

**A RLS foi verificada por comportamento, não por existência de policy.** O primeiro teste do log de auditoria deu "0 linhas para anon" — numa tabela vazia, o que não prova nada. Refiz com uma linha real dentro: `postgres` vê 1, `anon` vê 0. `anon` lê as quatro tabelas de dados públicos e tem o INSERT recusado pela política.

**O `db reset` provou a pendência 14 de forma literal.** Depois de reconstruir o banco do zero, o bucket `evidencias` — criado pela migration — estava lá, e o `generated-recursos` tinha sumido, porque é criado à mão. Restaurei o seu para não deixar o ambiente quebrado. O padrão que resolve a pendência agora existe escrito e testado; falta só replicá-lo, em branch própria.

**Fase 3 — a RPC, e o bug que os testes acharam.** `verificar_medidor` faz o match em cascata (série → número INMETRO → município + similaridade), resolve o status e devolve o objeto do contrato. `SECURITY DEFINER`, `search_path` fixo, `EXECUTE` revogado de `anon` e `authenticated`.

O bug: **`v_avisos := v_avisos || 'texto'` é ambíguo em PL/pgSQL** — o Postgres tenta ler o literal `unknown` como array e estoura com `malformed array literal`. Só quebrava nos caminhos que anexam aviso, ou seja, em **todo `nao_comprovado`**, que é o status mais frequente da feature. Os dois primeiros testes, do caminho feliz, passaram; o terceiro derrubou. Cinco sítios corrigidos com `array_append`. **É o melhor argumento a favor de ter escrito os 24 testes antes de considerar a fase pronta** — sem eles isso teria ido para produção passando em qualquer inspeção visual.

Os testes cobrem as bordas de data inclusivas nos dois extremos, a lacuna entre certificados, o caso anterior a todo o histórico, as quatro situações de `Historico: []` (par do topo vigente, vencido, com "Reparado" e ausente), a preferência pelo histórico quando as duas origens cobrem a mesma data, o `Pendente` que nunca vira `reprovado`, a colisão de número de série e o rebaixamento de confiança no match por endereço.

**Duas extensões ao contrato da §0**, registradas nos commits como o plano manda: `ambiguo` devolve `instrumentos_candidatos` em array, porque "retornar todos, nunca escolher" não cabe num campo `instrumento` singular; e data de infração nula devolve `nao_aplicavel` em vez de tentar julgar.

**Duas notas de ambiente.** `supabase test db` **não roda nesta máquina**: o helper de credenciais do Docker falha ao baixar a imagem `pg_prove` sob WSL (`error getting credentials`). Os testes rodam iguais no `psql`, que também entende TAP, e o comando está documentado no cabeçalho do arquivo de teste. E os tipos foram regenerados do banco **local**, não do remoto — que segue pausado. De quebra, os tipos confirmam que ali `attempt_dispatch` existe só com a assinatura `p_case_id`, reforçando a pendência 4; e o `grep` mostrou que **`src/` não usa `.from()` nem `.rpc()` em lugar nenhum**, então o `types.ts` é documentação e DX, não comportamento.

**Arquivos:** `tests/fixtures/` (fixture + README), `supabase/migrations/20260906000000_radar_inmetro_rj.sql`, `supabase/migrations/20260906000001_fn_verificar_medidor.sql`, `supabase/tests/verificar_medidor_test.sql`, `src/integrations/supabase/types.ts`. Três commits. **Nenhuma linha de `src/`, `server/` ou `pipeline/` alterada** — o fluxo que já funciona não foi tocado.

**Verificação:** `supabase db reset` reconstrói as 14 migrations do zero e os 24 testes passam sobre o banco recriado; lint segue nos mesmos 7 erros e 7 avisos; build verde.

**Ficou de fora:** a Fase 2 (ingestão), que depende de medir o tempo de CPU numa Edge Function — a afirmação do plano de que 3,66 MB "cabem folgadamente" é hipótese, não medição — e, para o cron, do projeto remoto pausado. As Fases 4 a 6 dependem da calibração da Fase 0.5. Nada foi deployado: tudo vive no Supabase local.

**Estado deixado na máquina:** o banco local foi **resetado duas vezes, com sua autorização**, o que apagou os casos de teste das sessões anteriores — inclusive os dois em `failed` que estavam guardados como evidência do bloqueio do Resend. O conteúdo daquela evidência está preservado na entrada de 03/09, com as mensagens de erro na íntegra. O bucket `generated-recursos` foi recriado à mão depois de cada reset. Os containers do Supabase seguem no ar; os outros quatro processos foram encerrados durante a sessão.


---

## Sessão de 06/09/2026 (noite) — A medição de CPU passou; o que quase impediu a medição virou o problema


Objetivo único: fechar a §5.1.1 do plano, que eu mesmo tinha escrito como pré-requisito da Fase 2 depois de notar que a frase "cabem folgadamente numa Edge Function" era hipótese, não medição.

**Primeiro o limite, depois o número.** Confirmei na documentação do Supabase, e não de memória: **2s de CPU por request** — I/O assíncrono não conta — e 256 MB de memória. É o limite de CPU que morde neste trabalho, não o de *wall clock*, porque a ingestão é computação pura sem espera.

**A hipótese do plano se confirmou, com folga de cerca de 5×.** Uma Edge Function descartável, rodando sobre os 3.661.867 bytes reais do RJ, três execuções:

| Etapa | Mediana | Conta para o limite? |
|---|---|---|
| buscar o arquivo | 78 ms | não (I/O) |
| `sha256` do corpo | 10 ms | sim |
| `TextDecoder` + `JSON.parse` | 38 ms | sim |
| `normalize` dos 1.971 registros | **365 ms** | sim |
| **CPU total** | **≈411 ms — 20% do limite** | |

`heapUsed` entre 13 e 17 MB de 256 disponíveis. As contagens fecharam com o censo da §1.2: 3.346 faixas, 7.814 verificações de histórico e 1.838 de topo, 14.969 linhas montadas. O `normalize` é 85% do custo e, dentro dele, o `sha256` por instrumento é o item dominante — é ali que se otimiza se um dia apertar. A medição **não** cobre a serialização das 14.969 linhas para os `upsert` em lotes, que também é CPU, mas de ordem muito menor que a folga.

**E aí o risco mudou de lugar.** O `fetch` do endpoint do INMETRO **falha de dentro do edge runtime**, com `client error (Connect): tls handshake eof`. Terminei a medição servindo os mesmos bytes pelo Storage local, o que não altera o número, já que I/O não conta.

**Levantei uma hipótese e ela estava errada — registro porque poupa o caminho.** Achei que fosse o clássico: servidor velho oferecendo só cifra CBC, cliente TLS moderno recusando. Fui conferir: o IIS 7.5 responde só em TLS 1.2 e de fato negocia `ECDHE-RSA-AES128-SHA256`, que é CBC — **mas aceita `AES128-GCM`, `AES256-GCM` e `ChaCha20-Poly1305` quando o cliente pede.** A explicação fácil está descartada. E o mesmo endereço baixa por `curl` no WSL, na mesma máquina. Pode muito bem ser da rede do Docker Desktop e não do runtime hospedado — **não sei, e o plano agora diz que não sei.** Virou a pendência 20, e ela custa uma função de três linhas publicada no remoto para ser respondida.

**Sobre o ambiente, e isto vai morder de novo.** Cinco obstáculos, nenhum deles do código:

1. **`supabase functions serve` não recarrega edições** de forma confiável — passei três iterações depurando erros de uma compilação em cache. Reiniciar o `serve` é o que vale.
2. **`host.docker.internal` aponta para o Windows, não para o WSL.** Subi um servidor HTTP no WSL e o container não o alcançou; é a mesma assimetria já registrada em 03/09.
3. **O isolate da função não enxerga o `/tmp` do container.** `docker cp` do arquivo para dentro não adianta.
4. **O CLI só empacota `.ts`** — arquivo estático posto ao lado do `index.ts` não vai junto para o runtime.
5. **`pgrep -f`/`pkill -f` casam com a linha de comando do próprio shell** quando o padrão aparece depois, na mesma linha, e mataram meu shell duas vezes (exit 144). O truque do colchete só protege a primeira ocorrência.

O caminho que funcionou foi subir o arquivo no **Storage local** e buscá-lo de lá, container a container — que é, aliás, o que a Fase 2 vai fazer em produção de qualquer jeito.

**Arquivos:** `PLANO-verificacao-radar-inmetro.md` (§5.1.1 ganhou a tabela da medição, o achado do TLS e a regra de decisão atualizada) e `PROGRESSO.md`. **Nenhum código de produção.** A Edge Function da medição era descartável e foi apagada, junto com o objeto de teste no Storage local.

**Ficou de fora:** a Fase 2 em si. Escrever a ingestão antes de saber se a Edge alcança o endpoint seria construir sobre uma dúvida que custa três linhas para resolver — e a resposta muda o runtime da fase inteira.


---

## Sessão de 06/09/2026 (fim da noite) — O projeto voltou, e a Fase 2 perdeu o runtime que tinha


Uma pergunta só, a pendência 20: uma Edge Function **hospedada** alcança o endpoint do INMETRO? Para responder era preciso despausar o projeto da nuvem, o que encerrou a pendência 10 de quebra.

**O projeto voltou em segundos.** `INACTIVE` → `COMING_UP` → REST respondendo em ~3s. Com a API de gestão no ar, um item que o reconhecimento da Fase 0 tinha deixado aberto se fechou sozinho: **`submit-form` (v17, última alteração em out/2025) e `force-log-webhook` (v9, jan/2026) existem mesmo no remoto**, ambas `ACTIVE`, e nenhuma das duas está no repositório. São órfãs, como o plano suspeitava — e continuam sem issue.

**A resposta é não, e o erro não é o que eu esperava.** Publiquei uma função mínima que só faz `fetch` no endpoint. Duas invocações, dois erros diferentes, ambos de **TCP**, antes de qualquer handshake TLS:

```
Connection reset by peer (os error 104)                    após 1,7s
tcp connect error: Connection timed out (os error 110)     após 131s
```

Isso já descartava a hipótese de TLS que eu tinha levantado na sessão anterior — e que eu já sabia estar errada por outro caminho.

**O experimento de controle é o que dá a resposta.** Em vez de parar no "não funciona", publiquei uma segunda versão testando cinco alvos, e rodei os mesmos da máquina local:

| Alvo | Edge hospedada | Aqui (conexão brasileira) |
|---|---|---|
| `servicos.rbmlq.gov.br` — o arquivo | **timeout 20s** | 200, 3.661.867 bytes em 6,8s |
| `servicos.rbmlq.gov.br` — a raiz | **timeout 20s** | 200, 26.141 bytes |
| `dados.gov.br` | 200 em 25 ms | 200 |
| `www.gov.br/inmetro` | 200 em 387 ms | 200 |
| `example.com` | 200 em 56 ms | 200 |

**E a função relatou `regiao: sa-east-1` — São Paulo**, apesar de o projeto declarar `us-east-1`. Ou seja: não é distância, não é rota para o Brasil, não é bloqueio genérico a IP estrangeiro. Outros hosts do próprio governo brasileiro respondem em milissegundos da mesma função. **O bloqueio é específico do `servicos.rbmlq.gov.br` contra o IP de saída da Supabase** — allowlist ou recusa de ASN de nuvem no firewall do RBMLQ.

**O que isso custa.** A medição de CPU de ontem continua correta e virou irrelevante para essa rota: o gargalo nunca foi computação. Pior, o problema não se resolve trocando de runtime dentro da mesma família de nuvens — **o GitHub Actions, que o plano listava como alternativa, roda em IPs da Azure e quase certamente apanha igual**, e o Express baixa o arquivo hoje só porque roda nesta máquina, nesta conexão. Numa nuvem, provavelmente apanha também.

Sobram duas saídas, e **nenhuma está desenhada no plano**: rodar a ingestão numa máquina em rede aceita — inclusive a sua, agendada — ou pôr um proxy de saída em rede aceita e deixar o runtime na nuvem só consumindo. É decisão de arquitetura, virou a pendência 21, e precisa acontecer **antes** de escrever a Fase 2. A regra que ficou escrita no plano é barata e teria evitado tudo isto: antes de escolher runtime, um `curl` no endpoint a partir do endereço real de produção.

**Arquivos:** `PLANO-verificacao-radar-inmetro.md` — a §5.1 ganhou um aviso de que sua recomendação caiu, a §5.1.2 é nova e traz a tabela e a regra revisada, a §4.4 registra as órfãs confirmadas, a Fase 2 ganhou um aviso de não começar, os riscos 8 e 9 foram reescritos e a Definição de pronto ganhou o teste de alcance — e este arquivo. **Nenhum código de produção.**

**Ficou de fora, e é seu:** a função de teste **continua publicada** no projeto como `teste-fetch-inmetro` (exige JWT, só faz `fetch`, mas é lixo). O MCP não remove e o CLI pediu `SUPABASE_ACCESS_TOKEN`, que eu não tenho — apague com `npx supabase functions delete teste-fetch-inmetro --project-ref tsdzvxgkokrjqayxukud` depois de um `supabase login`, ou pelo Dashboard. E o **projeto ficou ativo**, consumindo: não repausei por conta própria, porque pausar derruba o DNS de novo e você pode querer aproveitá-lo de pé.


---

## Sessão de 09/09/2026 — Doze migrations viraram uma, e o caminho do despacho parou de errar em silêncio


Começou como um pedido de teste do fluxo com PDF e e-mail, virou um plano para as pendências 14 e 16 — e o Klaus redirecionou para o que estava por baixo: **as migrations descreviam o mesmo schema três vezes, e ninguém conseguia ler o banco sem simular a fita inteira de cabeça.**

**O diagnóstico dele estava certo, e os números são piores do que "risco de conflito".** Das doze migrations aplicadas em produção, **duas têm efeito líquido zero**: a `20250101000005` teve suas três funções dropadas pela `20260109134917`, e a `20251231000001` (`data_infracao` → timestamptz) foi desfeita pela migration seguinte. `attempt_dispatch` era definida em três arquivos, `confirm_dispatch` em três, `calculate_dup_guard` em dois com assinaturas diferentes. Só a `20260109134917` traz **vinte comandos `drop`** desmontando o que as três anteriores acabaram de montar.

**A consolidação foi verificada, não presumida.** Antes de escrever uma linha, tirei a impressão digital do schema — 121 itens entre colunas, constraints, índices, triggers, funções e policies — das doze migrations aplicadas do zero, e ela **bate exatamente com a do projeto de produção** (`md5 0b9a449c…`). Depois, a baseline sozinha reproduziu a mesma impressão digital e o dump completo saiu com **zero diferenças**. Só então ela deixou de ser um retrato.

**A decisão que mudou o desenho foi do Klaus: não preservar erro nenhum.** Minha primeira baseline reproduzia a produção byte a byte, comentários errados inclusive. Ele perguntou por que manter um comentário obsoleto, e a resposta certa era: manter não, mas corrigir *dentro* da baseline também não — ela nasceria marcada como aplicada e a correção nunca rodaria. Como as tabelas do fluxo em produção estão **vazias**, ele optou pelo caminho mais radical: a baseline passa a ser o schema **correto**, e o remoto será **reconstruído** a partir dela. Virou a pendência 23.

**Quinze anomalias apareceram no caminho. Quatorze estão fechadas.** As mais graves:

*A detecção de duplicata nunca funcionou.* A Edge calcula o `dup_guard` sobre **nove** campos com `JSON.stringify` e grava o valor; o trigger no banco calculava sobre **seis** com `json_build_object` e, sendo `BEFORE INSERT OR UPDATE`, **sobrescrevia** o valor da Edge milissegundos depois. Medido com a mesma entrada: trigger `3f39d690…`, Edge `b8dbb9d5…`. O `return "Duplicate submission (no-op)"` era código morto desde sempre — e o `3_test_dup_guard_detection.ps1` documenta um comportamento que o código não produzia. Fazer o trigger imitar a Edge não é viável (`json_build_object(...)::text` do Postgres emite `{"a" : "b"}`, com espaços). A correção foi o banco parar de opinar. Provado por A/B com a Edge real: sem o trigger, o segundo envio idêntico responde `Duplicate submission (no-op)`; com ele recriado, não responde.

*A compatibilidade dupla do `attempt_dispatch` era um supressor de log.* Só existe a assinatura `p_case_id` — a `case_id` foi dropada e não existe em banco nenhum, ao contrário do que o `CLAUDE.md` afirmava (pendência 4, corrigida). O `form-submit` chamava a inexistente **primeiro**, levava `PGRST202` em todo envio, e empilhava o erro num array que **só era logado se nenhuma tentativa devolvesse chave**. Como a segunda quase sempre devolvia, o array era descartado — e com ele qualquer falha real da etapa mais crítica do fluxo.

*O `confirm_dispatch` mentia por dois motivos independentes.* A função devolvia o próprio argumento `success` em vez de dizer se alguma linha foi atualizada — chamada com um `dispatch_key` inexistente respondia "confirmado". E o Express fazia `confirm_dispatch_ok: !!rpcRes.data`, que é verdadeiro sempre, porque `data` é um array. Os dois corrigidos.

*A hora da infração nunca chegava à peça.* O formulário exige data **e hora**, valida e ecoa de volta — mas `data_infracao` era `date`, e a hora morria no cast. Como o pipeline monta o contexto da IA a partir das colunas, o cliente digitava uma hora que não existia para o sistema. Agora é `timestamp` **sem** fuso: é relógio de parede transcrito de um papel, não um instante — como `timestamptz`, a string local do formulário voltaria 3h deslocada. O `payment_at` foi na direção oposta e pelo motivo oposto: recebia um instante UTC do `stripe-webhook` numa coluna sem fuso, e virou `timestamptz`.

**Uma descoberta técnica que forçou reescrever código.** O Klaus pediu para o `form-submit` escrever `document_status: 'pending'` explicitamente, de modo a remover o `DEFAULT` da tabela. Descobri no teste que **o `.upsert()` do PostgREST sempre monta o ramo `INSERT`**, mesmo quando vai executar o `DO UPDATE`: sem `DEFAULT`, a coluna ausente vira `NULL` e estoura `23502` mesmo com a linha já existente. Foi preciso separar `insert` e `update` — e a separação é necessária por outro motivo, mais sério: escrever `'pending'` no caminho de update reabriria um caso em `generating` (a guarda de 409 só barra `completed` e `failed`), `attempt_dispatch` devolveria a **mesma** `dispatch_key`, e o worker mandaria um **segundo e-mail ao cliente**. Um retry em `23505` preserva a idempotência de duplo clique que o upsert absorvia.

**Varredura de fuso, nas duas pontas.** O `max` do campo de data vinha do relógio do **aparelho**: medido, com o celular em Honolulu o limite saía 7h atrás do agora brasileiro e **barrava uma infração legítima**. Passou a vir de `America/Sao_Paulo`. Do outro lado, `created_at` e `updated_at` chegavam ao prompt da IA em **UTC** — "10/09" para um caso protocolado às 22h do dia 9 em BRT, o mesmo erro que o front já havia corrigido. Saíram do contexto junto com `id`, `form_token`, `dup_guard` e `document_status`: o prompt caiu de **16 para 9 linhas**, medido com a função real.

**Um achado fora do escopo, e ele é jurídico.** `Terms.tsx` e `Privacy.tsx` renderizavam `Última atualização: {new Date().toLocaleDateString('pt-BR')}` — **as duas páginas afirmavam ter sido revisadas hoje, todo dia.** Numa página de termos isso não é detalhe de UI. Virou constante com a data real do último commit do texto (18/08/2026).

**Sobre as Edge Functions órfãs:** a pendência 10 já registrava `submit-form` e `force-log-webhook`, e a sessão de 06/09 já pedia a remoção da `teste-fetch-inmetro` — eu as reapresentei como novidade, e não eram. O que é novo é a leitura do código da `submit-form`: pública, CORS `*`, sem rate limit e com **mass assignment** na tabela central. Está inerte só por acidente. Baixei o código das duas para não perder nada, mas **não consegui excluí-las**: o MCP não expõe exclusão e o CLI pede `SUPABASE_ACCESS_TOKEN`.

**Arquivos:** `supabase/migrations/` (12 removidas, `20260525000000_baseline_schema.sql` criada), `supabase/functions/form-submit/index.ts`, `supabase/functions/stripe-webhook/index.ts`, `server/src/index.ts`, `pipeline/worker.py`, `src/pages/Form.tsx`, `src/pages/Terms.tsx`, `src/pages/Privacy.tsx`, `tests/edge-functions/4_test_complete_flow.ps1`, `CLAUDE.md` e este arquivo. Cinco commits temáticos. `npm run build`, `npm run lint` (os mesmos 7 erros cosméticos de sempre), `tsc` do Express e `py_compile` do worker, todos limpos.

**Ficou de fora:** **o plano que originou a sessão não foi executado** — `docs/superpowers/plans/2026-09-08-bloqueios-de-producao-bucket-e-email.md` está commitado e descreve as pendências 14 e 16, que seguem **abertas**: o bucket continua fora das migrations e o domínio continua sem verificação no Resend. Também ficaram: o `UNIQUE` em `form_token` (pendência 22, recusado com motivo), a reconstrução do schema remoto (pendência 23), a exclusão das três Edge órfãs, e a limpeza do caminho legado em que o pipeline responde `200` em vez de `202` — ali a Edge grava `generating`, chama `confirm_dispatch` ela mesma, e o `document_status` fica preso em `generating` para sempre, porque o Express nunca é chamado.

**Estado deixado na máquina:** Supabase local no ar com as três migrations aplicadas e **as tabelas vazias**; `functions serve`, Vite, Express e pipeline encerrados. O projeto remoto **não foi tocado** — nenhuma escrita, nenhum `db push`, nenhum `migration repair`. Backup do código das duas Edge órfãs no scratchpad da sessão.


---

## Sessão de 10/09/2026 — O bucket entrou na migration, e a lacuna era maior que a migration


Continuação direta de 09/09. O Klaus perguntou se o bucket já estava nas migrations; **não estava** — a pendência 14 tinha sobrevivido à sessão inteira porque o trabalho foi redirecionado para a consolidação do schema. Conferido antes de responder: uma única linha `INSERT INTO storage.buckets` em todas as migrations, a do `evidencias`; banco local com só um bucket depois do reset; e **o projeto remoto sem bucket nenhum**.

**A parte que não era óbvia:** versionar o bucket resolve o sintoma, mas não impediria a regressão de voltar em silêncio. `supabase db dump` cobre **apenas o schema `public`** — buckets e policies de Storage ficam de fora dele. Foi por isso que três sessões seguidas de teste ponta a ponta morreram no mesmo lugar sem que nenhum diff acusasse nada. A migration entrou com uma asserção junto, `tests/sql/assert_storage_setup.sql`, que confere os dois buckets, que ambos são privados e que a policy existe.

Ela é um bloco `DO` único de propósito: `supabase db query -f` não aceita mais de um comando por arquivo, e a primeira versão, com um `SELECT` de listagem no fim, morria em *"cannot insert multiple commands into a prepared statement"*. A listagem saiu por `RAISE NOTICE`.

**Ciclo verificado do zero, na ordem certa:** asserção falhando com `bucket generated-recursos AUSENTE`, `db reset` aplicando as quatro migrations, asserção passando, e o upload real pela API de Storage com a chave de service role — `200` no PUT e `200` no DELETE. Os 24 testes pgTAP do radar continuam passando.

**Sobre a policy, com evidência em vez de suposição:** ela **não** é o que permite o upload. `service_role` tem `rolbypassrls = true`, e o bucket funcionou nas sessões de 01/09 e 03/09 sem policy nenhuma. Fica por simetria com o `evidencias` e como defesa em profundidade; o que torna o bucket privado é não existir policy para `anon`. Está escrito assim na migration, para ninguém achar que removê-la é inofensivo pelo motivo errado.

**O passo 2 do roteiro foi cancelado, e vale registrar por quê.** A ideia era fundir as duas migrations do radar numa só, como fizemos com as doze. Medi antes: entre as duas do radar há **zero** `drop` desfazendo trabalho anterior, **zero** objetos definidos duas vezes e **nenhuma** sobreposição — a segunda não tem um único `CREATE TABLE`, `INDEX`, `POLICY` ou `ALTER`, só duas funções. O que consertamos nas doze era churn; a separação do radar é por responsabilidade, escrita de propósito. Fundir daria um arquivo de 434 linhas misturando DDL de cinco tabelas com uma função de 200 linhas. Recomendei não fundir e o Klaus concordou.

**Arquivos:** `supabase/migrations/20260910000000_bucket_generated_recursos.sql` (novo), `tests/sql/assert_storage_setup.sql` (novo), `CLAUDE.md`, e este arquivo.

**Ficou de fora:** as pendências 16 (domínio no Resend), 22 (`form_token`) e 23 (reconstrução do remoto) seguem abertas, e as três Edge Functions órfãs continuam publicadas — a `submit-form` segue **pública e sem autenticação**. Nada disso avançou hoje.

**Estado deixado na máquina:** Supabase local no ar com as **quatro** migrations aplicadas, os dois buckets presentes e as tabelas do fluxo vazias. O projeto remoto **não foi tocado**.


---

## Sessão de 11/09/2026 — As Edge Functions foram para produção, e a checagem pré-deploy achou um mês de divergência


Passos 1 e 2 do roteiro, executados pelo Klaus no terminal dele. A branch também foi empurrada para o GitHub pela primeira vez.

**A limpeza das órfãs fechou.** `submit-form` e `force-log-webhook` saíram pelo Dashboard, `teste-fetch-inmetro` pelo CLI. Conferido pela API: restaram só `create-checkout-session`, `stripe-webhook` e `form-submit`. A `submit-form` era a urgente — pública, sem JWT, CORS `*` e com mass assignment na tabela central.

**O achado da sessão veio da checagem pré-deploy, não do deploy.** Antes de publicar, comparei o que estava publicado com o histórico do git e encontrei uma divergência de quase um mês: a `stripe-webhook` em produção (v52, de 01/06) era **anterior ao commit `b20f40c` (18/08)**. A versão que rodava fazia upsert com `on_conflict=case_id` mandando `id: session.id` — **reescrevendo o `id` de uma linha existente** quando o mesmo caso ganhasse uma segunda sessão de checkout, e deixando `dispatches.stripe_session_id` apontando para um id que deixara de existir.

O `CLAUDE.md` documenta essa invariante — "o `id` de uma linha existente em `stripe_sessions` nunca é reescrito pelo webhook" — e ela estava **correta no repositório e violada em produção**. A documentação descrevia o código; ninguém tinha conferido se o código descrevia o que rodava. Vale como regra daqui em diante: **antes de publicar, comparar o publicado com o repositório.**

A `form-submit` publicada, por outro lado, já estava em dia com o `36a01a3` apesar do timestamp sugerir o contrário — tinha sido publicada da cópia de trabalho antes do commit.

**Publicado e verificado campo a campo.** `form-submit` v60 e `stripe-webhook` v53, pelo CLI a partir do disco — e não pelo MCP, de propósito: o MCP exigiria reproduzir ~750 linhas dentro da chamada, e um deslize de transcrição na função de pagamento não é risco que se corra por economia. Depois do deploy, busquei o código publicado pela API e conferi: `verify_jwt` segue `false` nas duas (vem do `config.toml`, sem flag), os trechos antigos sumiram (`rpcAttempts`, `.upsert()`, `getCurrentStripePaymentState`) e os novos estão lá (`confirmDispatchOk`, split insert/update, retry `23505`, `existingRow`, `sessionIdToLink`).

**O que produção ganhou hoje:** o fim do `PGRST202` em todo envio, o fim do supressor de log no `attempt_dispatch`, os erros de `confirm_dispatch` visíveis, e a correção da FK no webhook.

**O que produção ainda NÃO tem, porque depende do passo 3:** o schema novo. Até lá, a detecção de duplicata continua morta (o trigger antigo ainda sobrescreve o `dup_guard`), a hora da infração continua sendo descartada (`data_infracao` ainda é `date`), não há bucket nenhum, e a `form-submit` vai logar um `confirm_dispatch_sem_efeito` falso sempre que confirmar uma falha — a função no banco ainda ecoa o argumento. Ruído conhecido, não defeito.

**Arquivos:** só este. Nenhuma mudança de código — o deploy publicou o que já estava commitado.

**Estado deixado:** produção com as Edge corrigidas rodando contra o schema **antigo**, que é a ordem certa e foi medida nas duas direções. Local intocado nesta sessão.


---

## Sessão de 11/09/2026 (noite) — O schema corrigido chegou a produção


Passo 3 do roteiro. `supabase db reset --linked` reconstruiu o banco remoto a partir das quatro migrations. O histórico saiu de 12 linhas antigas para as 4 atuais, alinhado com o local.

**A ordem foi respeitada, e ela importava.** As Edge Functions corrigidas subiram primeiro (passo 2, mais cedo hoje); só depois o schema. A ordem inversa teria quebrado todo envio de formulário, porque a `form-submit` antiga usa `.upsert()` sem informar `document_status` — coluna que passou a ser `NOT NULL` sem `DEFAULT`. Isso estava medido nas duas direções antes de qualquer deploy.

**Verificado por impressão digital, não por confiança no comando.** 201 itens de schema — colunas, constraints, índices, triggers, funções e policies — com `md5 6009693c9b06bcfa0eb60e307a6a3325`, **idêntico ao local**. E as correções conferidas uma a uma em produção: os dois buckets presentes e privados (nunca existiram lá), `document_status` NOT NULL sem default, `data_infracao` como `timestamp` sem fuso, `payment_at` como `timestamptz`, zero colunas mortas, zero trigger de `dup_guard`, e `confirm_dispatch` com chave inexistente devolvendo `false`.

Com isso o ruído previsto no passo 2 — o `confirm_dispatch_sem_efeito` falso — **deixa de existir**, e a detecção de duplicata e a hora da infração passam a funcionar também em produção.

**Um desvio local que rendeu um aprendizado.** Antes do reset remoto eu quis capturar a impressão digital local como alvo, e o `db reset` local falhou: o Docker sob WSL não consegue baixar `realtime:v2.130.0` por causa do helper de credenciais — o mesmo problema que o cabeçalho de `supabase/tests/verificar_medidor_test.sql` já documentava. Pior: um reset anterior meu tinha derrubado o schema e eu não vi, porque silenciei a saída do comando. **Silenciar saída de comando destrutivo foi erro meu**, e o custo foi meia hora de diagnóstico.

Ao reaplicar as migrations direto por `psql`, a do radar falhou com `column "public" of relation "buckets" does not exist`. Não era defeito da migration: como o reset abortou antes do "Restarting containers", o `storage-api` nunca reaplicou as migrations internas dele, e `storage.buckets` ficou reduzida à tabela base. **O remoto estava íntegro o tempo todo** — conferido antes de tocar em qualquer coisa. Reiniciar o container do storage restaurou as colunas. Fica registrado: se `INSERT INTO storage.buckets` falhar assim no local, reinicie o storage, não mexa na migration.

Descoberto de quebra: `storage.buckets` agora tem um trigger `protect_delete` que recusa `DELETE` direto ("Use the Storage API instead").

**Produção passou a carregar o schema do radar** — 5 tabelas, 3 funções e o bucket `evidencias`, vazios e inertes. Decisão do Klaus entre duas opções: aplicar as quatro migrations mantém o histórico linear e local e remoto idênticos; a alternativa deixaria um buraco no histórico do remoto, já que as do radar (`20260906`) são anteriores à do bucket (`20260910`).

**Arquivos:** só este. Nenhuma mudança de código.

**Estado deixado:** produção com schema e Edge corrigidos, tabelas do fluxo vazias. Local reconstruído por `psql` (não por `db reset`, que segue quebrado pelo Docker no WSL), com asserção de storage passando e 24/24 nos testes do radar.


---

## Sessão de 13–14/09/2026 — O domínio da empresa está expirado, e ninguém sabia


Duas sessões curtas que começaram administrativas e terminaram num achado que reordena o projeto inteiro.

**13/09 — o domínio entrou na Resend.** Com o plugin instalado, a primeira pergunta foi se ele completava o passo 4. **Não completa**, e vale entender por quê: o plugin dá acesso à API da Resend, e o bloqueio nunca foi acesso — é DNS. A zona segue estacionada (`ns1/ns2.dns-expired.com`, todo TXT respondendo o aviso de expiração), então não há onde publicar os registros.

O que ele rendeu foi **corrigir o diagnóstico**: a conta da Resend tinha **zero domínios**. O `550 — domain is not verified` de 03/09 nunca significou "adicionado e aguardando verificação"; significava "não existe na conta". Criei o domínio em `sa-east-1` (São Paulo — produto e destinatários brasileiros), e os quatro registros a publicar estão no passo 4 do roteiro. São **quatro**, não três: o `CNAME rsend` é infraestrutura nova da Resend e não aparecia na descrição de 08/09.

Ficou registrado também que **o pipeline entrega por SMTP**, não pela API — o plugin administra e diagnostica, não muda o caminho de entrega do produto.

**14/09 — a pergunta era sobre caixa de e-mail; a resposta foi outra.** Ao explorar o contexto para desenhar a caixa, apareceu que o contato oficial do produto é `amorecorrer@gmail.com`, exposto no rodapé e nas duas páginas jurídicas — e que o recurso sai de `no-reply@`, sem caminho de resposta. Isso virou a pendência 25.

Mas ao consultar a conta da Hostinger para saber se havia plano de e-mail, veio o que importa:

```
domínio       amorecorrer.com   status: Expired    venceu 23/08/2026
assinatura    .COM Domain       cancelled          auto-renovação: OFF
renovação     R$ 96,08
plano de e-mail                 nenhum (zero pedidos)
hospedagem                      nenhuma
```

**E a contradição com o registro é aparente, não real.** A Verisign mostra expiração em 2027-08-23 porque a Hostinger fez a renovação protetiva no registro para segurar o nome durante a carência — comportamento padrão de registrador, reversível: não pago dentro da janela, eles apagam e recebem o crédito de volta.

Isso explica retroativamente tudo que vínhamos tratando como mistério desde 08/09 — a zona no parking, a ausência de hospedagem, a ausência de plano de e-mail. **Não é que o DNS quebrou; é que o serviço acabou.** Virou a pendência 24, a única do projeto com prazo correndo.

**Uma lição de método:** o painel da Hostinger não tinha sido consultado em nenhuma das sessões anteriores. O diagnóstico de 08/09 — "a zona está estacionada no parking de expirados" — estava certo no sintoma e **incompleto na causa**, e a causa era a que tinha prazo. Quando um sintoma aponta para um provedor, vale consultar a conta daquele provedor antes de desenhar em cima do sintoma.

**Arquivos:** `PROGRESSO.md`. Nenhuma mudança de código; o único efeito externo foi criar o domínio na conta da Resend.

---

## Sessão de 15/09/2026 — O fluxo fechou inteiro, com PDF redigido e e-mail entregue


Foi o pedido que abriu a sessão de 09/09 — testar o fluxo completo, incluindo geração do PDF e envio por e-mail — e que passou uma semana classificado como bloqueado. **Estava mal classificado.**

**A premissa errada era minha.** Eu vinha tratando o teste de envio como dependente da verificação do domínio. Depende para *entrega a cliente real*; não depende para *teste*. A Resend oferece `onboarding@resend.dev`, remetente que funciona sem domínio verificado — a limitação é o destinatário, restrito ao e-mail da própria conta. Duas variáveis trocadas e o ciclo roda.

**O resultado, medido e não presumido:**

```
document_status              completed
dispatches.status            sent
generated_documents.status   emailed
Resend API                   delivered      <- prova independente do nosso banco
PDF baixado do Storage       3054 bytes, PDF 1.4, 1 página
sha256                       confere com o gravado
```

**A peça é documento jurídico, não resumo.** Cita nome, CPF, CNH, placa, número do auto, órgão autuador, local, as duas velocidades, invoca o art. 218 do CTB e a ausência de certificação metrológica, pede nulidade e o arquivamento no RENAINF.

**E ela traz a hora:** *"a infração foi registrada em 12 de março de 2026, às 21h07"*. Esse é o primeiro artefato que prova, do lado do cliente, a correção de `data_infracao` de `date` para `timestamp` feita em 09/09 — antes dela a hora morria no cast e a IA nunca a via. Vale registrar uma autocorreção: minha checagem automática deu "ausente" para `21:07` e `12/03/2026` porque procurava o formato numérico; a IA escreveu por extenso. **O verificador estava errado, não a saída.**

**Dois desvios de ambiente, ambos contornados sem tocar no projeto.** O `python3` do WSL não tem as dependências do pipeline e o `pipeline/.venv` é do Windows; `python3 -m venv` também falha aqui porque falta `ensurepip`. Resolvido com `pip install --target` num diretório do scratchpad mais `PYTHONPATH` — **sem tocar em `pipeline/.venv`**, que eu já quebrei uma vez por instalar por cima (sessão de 03/09).

E a Edge **não alcançou o pipeline**, com o erro `connection closed before message completed` para `192.168.65.254:8000`: o container resolve `host.docker.internal` para o host Windows, e o pipeline escutava no WSL. É a limitação que o `PROGRESSO.md` já registrava. Contornei POSTando o payload assinado direto em `/hooks/dispatch`, reusando a `dispatch_key` que a Edge já havia criado. **O que ficou sem exercício foi só o salto Edge → pipeline**, que é rede e já foi exercitado em sessões anteriores; todo o resto rodou pelo caminho real, começando pela própria `form-submit`.

**De quebra, uma constraint se provou.** Ao limpar o caso de teste, o `DELETE` foi recusado por `generated_documents_dispatch_key_fkey` — `ON DELETE RESTRICT`. A auditoria do PDF não desaparece junto com o caso, que é exatamente o desenho pretendido.

**O que este teste não prova:** entregabilidade a partir de `amorecorrer.com`, alinhamento DKIM/SPF do domínio próprio, e caixa de entrada versus spam. Isso segue dependendo do passo 4 — e, antes dele, da renovação do domínio.

**Arquivos:** só este. Nenhuma mudança de código. O `.env.local` recebeu um bloco temporário com SMTP e DeepSeek e foi **restaurado do backup** ao fim (conferido: 63 linhas, zero credenciais residuais, `SMTP_HOST` vazio de novo).

**Estado deixado:** Supabase local de pé com as quatro migrations e as tabelas do fluxo **vazias** (o caso de teste foi removido). Express, pipeline e `functions serve` encerrados. O PDF gerado está no scratchpad da sessão.


---


---

## Sessão de 17/09/2026 — O domínio voltou, e o e-mail do domínio próprio foi destravado

Dois passos do roteiro num dia, e o fim da pendência mais longeva do projeto.

**A renovação resolveu mais do que o pagamento.** O Klaus renovou com 25 dos ~30-45 dias de carência consumidos. Conferido em quatro fontes independentes: a Hostinger passou o domínio de `Expired` para **`Active`** até 23/08/2027; a assinatura voltou a `active` **com a auto-renovação religada** (`is_auto_renewed: true`, cobrança agendada para 27/07/2027); o registro migrou os nameservers de `DNS-EXPIRED` para `DNS-PARKING`; e o TXT `"This domain is expired at Hostinger!"` saiu do ar.

O detalhe que importa é o segundo: **era o `is_auto_renewed: false` que causou tudo isto**. Religado, o problema não só foi resolvido — deixou de poder se repetir.

A expiração ter continuado em 2027-08-23, em vez de pular para 2028, está **correto**: a renovação converteu em pagamento a renovação protetiva que a Hostinger já havia feito no registro em 23/08, sem empilhar um ano extra.

**Com a zona viva, a recomendação anterior caiu.** Em 13/09 eu havia sugerido mover os nameservers para o Cloudflare — e a premissa daquela sugestão era que a zona da Hostinger estava morta, sem lugar onde publicar nada. Zona viva, o caminho mais curto passou a ser publicar onde a zona já está. Mover para o Cloudflare continua defensável por outros motivos, mas virou preferência, não necessidade.

**Os quatro registros foram publicados pela API, sem painel.** DKIM em `resend._domainkey`, SPF TXT e MX em `send`, CNAME `rsend`. Aplicados com `overwrite: false` para preservar o `CNAME www` que já existia — conferido depois que ele continua lá. Propagaram de imediato (TTL 300) e a Resend passou de `failed` a `pending` e a **`verified`** nos quatro, em cerca de quatro minutos.

**Uma armadilha da API da Hostinger que custou três tentativas:** a prioridade do MX **não** vai num campo `priority`, nem dentro do registro nem na entrada da zona — as duas formas devolvem `500` sem explicação. Vai **dentro do `content`**, no formato de arquivo de zona: `"10 feedback-smtp.sa-east-1.amazonses.com"`. `DNS_validateDNSRecordsV1` permite descobrir isso sem escrever nada na zona, e vale usar sempre antes de aplicar.

**O que isto destrava:** `MAIL_FROM=no-reply@amorecorrer.com` deixou de ser remetente recusado e passou a valer para **qualquer** destinatário — não só o dono da conta, que era o limite do sandbox usado em 15/09.

**Ficou de fora:** repetir o teste ponta a ponta em **modo real**, que é o que prova entregabilidade, alinhamento DKIM/SPF na prática e colocação em caixa de entrada versus spam. O teste de 15/09 provou o encanamento; este provaria a entrega.

**Arquivos:** só este. Nenhuma mudança de código — o `.env` já trazia `MAIL_FROM=no-reply@amorecorrer.com`, que agora é válido.

**Estado deixado:** domínio renovado e verificado; zona com cinco registros (os quatro da Resend mais o `www`); nada tocado no código nem no banco.


---

## Sessão de 18/09/2026 — O fluxo rodou em produção, e o teste pagou por si duas vezes

A pergunta do Klaus foi direta: dá para testar o pipeline **antes** de contratar o VPS? Dá — e o teste achou dois defeitos que só apareceriam depois da compra.

**A dúvida legítima que veio antes.** Ele perguntou se o teste não esbarraria no mesmo problema de 15/09 — o container resolvendo `host.docker.internal` para o host Windows enquanto o pipeline escuta no WSL. **Não esbarra**, e a razão é a direção da conexão: o `cloudflared` roda no WSL e abre uma conexão **de saída**; as requisições entram por ela. Demonstrado antes de qualquer outra coisa, com um servidor trivial: o nome público resolvia para IPs da Cloudflare, o conteúdo vinha do processo no WSL, e o servidor registrou a requisição vindo de **`127.0.0.1`** — prova de que nada entrou por porta.

**Antes disso, o elo de maior risco foi isolado.** Em 15/09 fui eu quem calculou a assinatura, do mesmo lado que a verifica; as duas implementações — `crypto.subtle` na Edge e `hmac/hashlib` no pipeline — nunca tinham se encontrado. Testei-as diretamente, com um segredo contendo acentos para forçar o caso de UTF-8: **assinaturas idênticas**. Se divergissem, o resto seria tempo perdido.

**O teste real.** Express e pipeline apontados para produção, túnel aberto, e o secret `DISPATCH_PIPELINE_URL` do projeto remoto redirecionado para ele. Um detalhe útil: o `secrets list` mostra apenas um digest, e descobri que é **SHA-256 puro do valor** — validando contra a URL que eu mesmo acabara de definir. Com isso confirmei, sem que ninguém revelasse o valor, que o `DISPATCH_PIPELINE_HMAC_SECRET` publicado é o mesmo do `.env`. A `ORIGIN_WHITELIST` saiu por sondagem: corpo vazio devolve `400` se a origem passa e `403` se não — produção aceita `https://www.amorecorrer.com` e `https://amorecorrer.com`.

**O desfecho, medido:**

```
POST /hooks/dispatch   202, de 2600:1f1e:229:a90b:…   (egress da Supabase, via túnel)
document_status        completed
dispatches.status      sent
generated_documents    emailed
Resend                 delivered
Message-ID             <…@amorecorrer.com> via sa-east-1.amazonses.com
PDF                    3797 bytes, sha256 conferido contra o banco
```

O `Message-ID` é a diferença que importa em relação a 15/09: saiu do **domínio próprio** e pela região de **São Paulo**, não do `resend.dev` em us-east-1.

### Os dois defeitos, ambos invisíveis fora de produção

**1. A versão fixada do `supabase-py` recusa a chave de produção.** A `2.15.1` valida por regex que a chave da API seja um **JWT**; o projeto usa o formato novo `sb_secret_…` (41 caracteres). O cliente estourava `SupabaseException: Invalid API key` **antes de qualquer requisição**, no upload do PDF. Conferi por digest que a chave no `.env` é a **mesma** publicada no projeto — não era chave errada, era a biblioteca. Subido para `2.31.0`, o ciclo completou. Nunca apareceu antes porque o Supabase local ainda emite JWT clássico, e o teste de 15/09 rodou contra o local.

**2. `.env.local` sobrescreve variáveis reais de ambiente — só no Express.** Virou a pendência 26. É a mesma família do 401 silencioso de 31/08, e o comentário logo acima da linha culpada fala justamente daquele episódio.

### Três confirmações incidentais

A **deduplicação funcionou em produção** — o primeiro reenvio devolveu `Duplicate submission (no-op)`. Ela ignora `numero_auto`, que não entra no hash da Edge; trocar a placa foi o que produziu hash novo. É a primeira vez que esse caminho é visto funcionando, depois de ter sido código morto até 09/09.

A **guarda de 409** barrou o reenvio de um caso em `failed`, e reprocessá-lo exigiu devolvê-lo a `pending` — o cenário que a pendência de reprocessamento descreve.

O **`ON DELETE RESTRICT`** exigiu apagar a auditoria antes do caso, na limpeza.

### Uma armadilha de ambiente a mais

O `curl` do WSL falhou com *"Could not resolve host"* no endereço do túnel enquanto o DNS público resolvia normalmente: **o resolvedor local cacheou o NXDOMAIN** de uma tentativa feita cedo demais. Contornado com `--resolve`. Não afeta a Supabase, que resolve pelo DNS público — mas confunde o diagnóstico.

**Arquivos:** `pipeline/requirements.txt` (a correção do `supabase-py`) e este. O `.env.local` **não foi tocado** — usei `DOTENV_CONFIG_PATH` e um arquivo de ambiente no scratchpad, destruído ao fim.

**Ficou de fora:** a correção da pendência 26, e o `CLAUDE.md`, que documenta a regra de precedência de forma incompleta.

**Estado deixado:** serviços e túnel encerrados; produção com as quatro tabelas **zeradas** (caso de teste removido); `DISPATCH_PIPELINE_URL` apontando para um túnel morto, como estava antes. O plano do VPS segue necessário e **inalterado** — o teste provou que o software funciona, não resolveu onde ele mora.


---

## Sessão de 20/09/2026 — Auditoria do radar: o que está de pé, o que não existe, e o merge que o arquivo não sabia

Pergunta do Klaus: como está a verificação do INMETRO dos pardais. A resposta exigiu conferir, não recitar — a seção *Estado atual* estava congelada em 10/09 e três afirmações dela já eram falsas.

**O merge tinha acontecido e não estava escrito.** `f155c4e`, de 20/09 às 03:43, feito pelo Klaus: `feat/verificacao-radar-inmetro-rj` inteira sobre `main`, que estava parada em `a3b2142` desde 2025-10-29. São 115 arquivos e +23.526 / −1.408 linhas, já em `origin/main`, sem divergência. O arquivo continuava dizendo "**Merge para `main` nunca aconteceu**" em três lugares. As pendências 1 e 7 e o passo 9 do roteiro foram fechados.

**O estado da feature, medido em vez de presumido.** No projeto remoto: as três funções (`verificar_medidor`, `radar_classificar_resultado`, `radar_unaccent_imutavel`) existem, e as cinco tabelas `radar_*` têm **0 linhas**. No repositório: nenhum `ingest-radares-rj`, nenhum `_shared/psie.ts`, nenhuma migration de `pg_cron`, e nenhum arquivo fora dos docs e da fixture citando `rbmlq` ou `medidores.json`. A coluna `form_submissions.verificacao_medidor` — o contrato de saída inteiro da feature — **não existe em migration nenhuma**. Ou seja: Fases 0, 1 e 3 entregues; 2, 4, 5 e 6 não começadas, e isso é afirmável por ausência verificada, não por memória.

**A Fase 0.5 continua bloqueada pelo mesmo motivo, agora com número.** `form_submissions` tem **0 linhas** em produção. A calibração pede 8 a 10 casos reais de excesso de velocidade no RJ; não há caso nenhum.

**Um caminho novo que o arquivo não conectava.** O plano do VPS (17/09) resolve o passo 7, mas também pode resolver a **pendência 21** de carona: se aquele VPS passar num `curl` ao arquivo do RJ, passa a existir uma máquina sempre ligada, em rede possivelmente aceita pelo RBMLQ, onde o cron da ingestão pode morar. Não é promessa — é o teste de alcance que a §5.1.2 do plano do radar já exige de todo candidato a runtime, e custa um minuto. Ficou registrado no *Estado atual*.

**Arquivos:** só este. **Nenhuma linha de código, migration ou configuração tocada**, e nada escrito no banco — as duas consultas ao remoto foram `SELECT`.

**Ficou de fora:** o teste de alcance em si, que depende de o VPS existir; e a pendência 26, que segue aberta.

---

## Sessão de 21/09/2026 — A fonte do INMETRO está congelada há 21 dias

Mesma pergunta do Klaus de ontem: como está a verificação do INMETRO dos pardais. A auditoria de 20/09 continuava válida — **nada mudou no repositório nem no remoto em 24 horas** (nenhum commit desde `f155c4e`, e a atualização do *Estado atual* segue sem commit). Em vez de repetir a resposta, fiz a única medição que ontem ficou de fora e custa um minuto.

**Reconferido no remoto, e idêntico a ontem:** as três funções do radar existem, as cinco tabelas `radar_*` têm **0 linhas**, `form_submissions` tem **0 linhas**, a coluna `verificacao_medidor` **não existe** e `pg_cron` **não está instalada**. No repositório, `supabase/functions/` continua com as três funções do fluxo e nada de ingestão. Fases 0, 1 e 3 de pé; 2, 4, 5 e 6 inexistentes.

**O achado é da fonte, não do nosso código.** `GET https://servicos.rbmlq.gov.br/dados-abertos/RJ/medidores.json` responde `200`, `Content-Length: 3661867`, `Last-Modified: Tue, 01 Sep 2026 00:12:26 GMT`. Baixei o arquivo e conferi: `sha256 = 4dcb3d35ee37cd60122d660319b00be215a49759b0f371cd59f4a6fde648fb9b` — **o mesmo byte a byte do snapshot de 03/09/2026**. O plano registrava "três dias sem regenerar" como anomalia; são **21**. Duas consequências: a conta de armazenamento da pendência 19 foi feita sobre uma frequência que não se confirma (com dedup por sha256, quase não há o que guardar), e o alerta de fonte parada da Fase 6 precisa nascer sabendo que o estado normal pode ser este.

**O que isso não resolve.** O `curl` saiu da máquina do Klaus, não de um candidato a runtime de produção — a **pendência 21 continua aberta** exatamente como estava. O que ele elimina é a hipótese preguiçosa de que o endpoint estivesse fora do ar: está no ar, serve o arquivo, e recusa especificamente o IP de saída da Supabase.

**Arquivos:** só este. **Nenhuma linha de código, migration ou configuração tocada**; as consultas ao remoto foram `SELECT` e a requisição ao INMETRO foi `GET` num endpoint público CC0, com `User-Agent` identificado. O download foi para o scratchpad da sessão.

**Ficou de fora:** o teste de alcance a partir do VPS (que ainda não existe) e a pendência 26, ambas inalteradas.

---

## Sessão de 22/09/2026 — A carga dos radares do RJ: 1.971 instrumentos em produção, e o campo que eu li errado

Decisão sua, tomada no começo da sessão e que destravou tudo: como o RBMLQ recusa IPs de nuvem e a fonte se
atualiza em intervalos arbitrários, a coleta passa a ser **manual, da sua máquina**. É a saída (a) que a
§5.1.2 do plano do radar já tinha escrito e deixado sem escolher. Não contorna o plano — escolhe uma das
duas portas que ele deixou abertas.

**Spec e plano antes de código.** `docs/superpowers/specs/2026-09-22-carga-manual-radares-rj-design.md` e
`docs/superpowers/plans/2026-09-22-carga-manual-radares-rj.md`. Quatro decisões ficaram travadas ali: JSON
e não XML (o censo, o fixture e os 24 testes pgTAP foram todos construídos sobre a estrutura do JSON);
carga única e manual; Node 22 sem ferramenta nova; e produção como alvo, com `--dry-run` fazendo o papel
que a stack local faria se não fosse custosa sob WSL.

**Três medições dispensaram dependências que o plano previa.** O Node 22.23.2 da máquina faz
type-stripping nativo, roda `node --test` sobre `.ts` e importa `@supabase/supabase-js` — `tsx` saiu.
`--env-file-if-exists` reproduz a precedência que o `CLAUDE.md` documenta (último arquivo ganha, ausente
não derruba) e **dá ao ambiente real precedência sobre o arquivo**, que é a semântica do pipeline, não a do
Express da pendência 26 — `dotenv` saiu. Resultado: **zero dependências novas**.

**O que foi construído.** `scripts/lib/psie.ts` (núcleo puro, zero I/O), `scripts/lib/retry.ts` e
`scripts/ingest-radares-rj.ts`, com **34 testes** em `node --test`. Duas correções sobre o plano da Fase 2
entraram no caminho: a idempotência confere `record_count` contra o `count(*)` real, porque só o `sha256`
deixaria uma carga interrompida presa em no-op **para sempre e em silêncio**; e os lotes são deduplicados
por PK antes do envio, já que uma colisão dispara *"ON CONFLICT DO UPDATE cannot affect row a second
time"* e aborta o lote inteiro (medido: zero colisões hoje).

**A fonte é pior do que "parada": é errática.** O primeiro dry-run morreu com `TypeError: terminated`.
Medido em execuções seguidas do mesmo arquivo: **1,5 s · 7,0 s · 9,3 s · 11,8 s · 15,9 s · 27,7 s ·
40,9 s · 46,9 s**, com uma morrendo no meio do corpo — cerca de 1 falha a cada 5. Daí o `retry.ts`, com 4
tentativas, backoff linear e o `dormir` injetável, para os testes não dependerem de rede nem de relógio.

**Dois achados de ambiente que valem mais que o código.** O `.gitignore` tinha `scripts/*` desde 20/09, o
que teria deixado a carga inteira fora do git — você mandou remover a regra, e os dois scripts que ela
escondia entraram (nenhum com segredo: a chave da NVIDIA vem de `os.environ`). E **`.env.local` aponta
para `127.0.0.1:54321` e vence a precedência**, então `npm run radar:ingest` mandaria a carga para a stack
local, que está desligada. Virou `npm run radar:ingest:prod`, que carrega só o `.env` — o footgun não deve
depender de alguém lembrar.

**O defeito que a carga revelou, e que os testes não pegaram.** Depois da primeira carga, conferindo a
saída da RPC contra o arquivo bruto, `proprietario` estava `null`. A fonte manda **`Proprietario` como
objeto aninhado** — `{Nome, Municipio, Estado}` —, e meu tipo assumia `string`: as 1.971 linhas entraram
sem proprietário. **Os testes não pegaram porque o fixture reproduzia o mesmo engano** — eu comparava a
saída contra a minha própria suposição, e não contra a fonte. Quem pegou foi conferir o dado real.
Corrigido com quatro testes, um deles varrendo o fixture inteiro, e a recarga precisou de um `--force`
novo, já que bytes idênticos fariam a idempotência recusar a correção como no-op.

**Estado final, conferido no banco e não presumido:** 1.971 instrumentos, 3.346 faixas, 9.652 verificações
(7.814 `historico`, 1.838 `topo`), 1 snapshot com `sha256 4dcb3d35…648fb9b` e o arquivo de 3.661.867 bytes
no bucket `evidencias`. Zero `snapshot_id` órfão, zero `velocidade_nominal = 0` contra **32 nulas —
exatamente as 32 que o plano previa** —, zero verificações `topo` com número de certificado, e os
proprietários reproduzindo o censo (CONSILUX 328, SPLICE 293, PERKONS 247, CLD 233, ELISEU KOPP 231,
SITRAN 162).

**Um achado para a Fase 3, que não é desta carga e não bloqueia nada:** **81 das 7.814** entradas de
histórico não trazem número de certificado na origem. A RPC devolve `numero: null` com
`origem: "historico"` e **`avisos: []` vazio** — o plano só previa o aviso para origem `topo`. Como está,
uma peça poderia afirmar vigência sem número e sem ressalva. Decidir na Fase 5, quando a redação por
status for escrita.

**Arquivos:** `scripts/lib/psie.ts`, `scripts/lib/psie.test.ts`, `scripts/lib/retry.ts`,
`scripts/lib/retry.test.ts`, `scripts/ingest-radares-rj.ts`, `package.json`, `.gitignore`, a spec, o plano
e este. Nove commits na branch `feat/carga-radares-rj`. **Nenhuma migration, nenhum schema tocado, e nada
em `src/`, `server/`, `pipeline/` ou `supabase/functions/`.**

**Ficou de fora:** `pg_cron` e poda (pendências 19 e 21 intocadas), a Fase 0.5 (segue bloqueada —
`form_submissions` tem 0 linhas), e as Fases 4 e 5, que são o próximo passo: sem a coluna
`form_submissions.verificacao_medidor`, o dado carregado **ainda não tem consumidor**.

## Sessão de 24/09/2026 — Fase 4 do radar: os três números do medidor entram no formulário

**Feito:** o formulário ganhou o bloco "Medidor de velocidade · se constar na notificação", sempre visível dentro de "Autuação", com nº de série, nº INMETRO e nº do certificado, todos opcionais. A migration `20260924000000_form_submissions_medidor.sql` acrescenta as três colunas `text` anuláveis, e `form-submit` as normaliza e grava. Nada chama `verificar_medidor` ainda: isso é Fase 5.

**A normalização foi decidida pelo dado, não pelo plano.** Medi as 3.346 faixas de produção: o nº de série tem 17 formatos (`1300001`, `R06364`, `0272`, `0001/2019`, `FSC-4013`…), e **`FSC-S3924` e `FSCS3924` existem como aparelhos distintos**. Tirar o hífen colidiria os dois, e zero à esquerda e barra também são parte do número. Então a série só passa por caixa alta e remoção de espaços. INMETRO e certificado são só dígitos na base (6 a 8), então ficam só os dígitos. As regras vivem em `src/lib/medidor.ts`, com 7 testes, e são repetidas na Edge, que não importa de `src/`.

**Decisões registradas.** (1) O bloco fica sempre à vista, e não atrás da heurística por palavra-chave que o plano sugeria: decisão do Klaus, coerente com as velocidades, que também aparecem sempre. (2) **Os campos do medidor ficam fora do `dup_guard`.** O hash cobre só a identidade de quem envia; data, local, velocidades e justificativa já ficavam fora, e o medidor segue a mesma regra. Pendência fechada. (3) O risco 2 (quantas notificações trazem o nº de série) **não é mensurável pelo banco**: `form_submissions` tem 0 linhas em produção. A medição foi para junto da Fase 0.5. Como os campos são opcionais, seguir sem ela não custa nada.

**`types.ts` estava atrasado em relação à baseline.** Ainda listava `renavam`, `dispatches.delivered_at`/`payload` e `generate_case_id`, que a baseline removeu, e tinha `document_status` anulável. Foi regenerado do banco local. Ninguém importa o módulo, então nada quebrou antes nem quebra agora.

**Verificação:** `radar:test` com 41/41 testes (34 antigos + 7 novos), build verde, lint nos mesmos 7 erros e 7 avisos do baseline, arquivos alterados limpos, pgTAP 24/24 e asserção de Storage verde. Ponta a ponta local, com Supabase, `functions serve` e Vite:
- envio sem os campos → 200, três colunas `NULL`;
- valores sujos direto na Edge (`"  fsc-s 3924 "`, `"104.167-73"`, `"  "`) → `FSC-S3924`, `10416773`, `NULL`;
- formulário no navegador, digitado tecla a tecla → `FSC-S3924`, `10416773`, `13750622` no banco;
- a série vira caixa alta na tela enquanto a pessoa digita.

Layout conferido em 1280 px e 390 px. Linhas de teste apagadas depois.

**Dois tropeços de ambiente**, os dois foram para o `CLAUDE.md`. `npx supabase migration up --local` tentou reaplicar a baseline, porque o histórico de migrations do banco local está vazio, e falhou em `stripe_sessions already exists` sem mudar nada. A migration nova foi aplicada direto pelo `psql`. E o Vite rodando no WSL **não percebeu uma edição** em `/mnt/c`: continuou servindo o `Form.tsx` antigo até ser reiniciado.

**Arquivos:** `supabase/migrations/20260924000000_form_submissions_medidor.sql`, `src/lib/medidor.ts`, `src/lib/medidor.test.ts`, `src/pages/Form.tsx`, `supabase/functions/form-submit/index.ts`, `src/integrations/supabase/types.ts`, `package.json` (o `radar:test` passa a cobrir `src/lib/*.test.ts`).

**Ficou de fora:** o deploy. A migration sobe **antes** da Edge, porque na ordem inversa o `INSERT` de `form-submit` falha por coluna inexistente e derruba todos os envios. Também ficou de fora a confirmação, com uma notificação real, de onde os números aparecem no papel: a dica do formulário é genérica. E a Fase 5 inteira.

**Deploy, no mesmo dia:** o CLI não conseguia autenticar a partir do shell do Claude Code (o login não funciona sem TTY, e o token vai para o chaveiro do sistema, que esse processo não enxerga). Por isso o Klaus rodou `db push` e `functions deploy form-submit` no terminal dele, nessa ordem. Conferido pelo conector:
- a migration `20260924000000` está no histórico remoto, com o mesmo número de versão do arquivo;
- as três colunas existem, anuláveis, sem default e com os comentários;
- `form-submit` passou da v62 para a v63, e o código publicado contém a normalização e os três campos.

O front antigo, que ainda está no ar, não manda os campos, e a Edge grava `NULL` nesse caso (testado localmente). A ordem de publicação não abriu nenhuma janela de quebra.

## Sessão de 24/09/2026 — Fase 5 do radar: a verificação entra no fluxo, e a tese espera atrás de uma chave

**Feito:** a `form-submit` passou a chamar `verificar_medidor` entre a gravação do formulário e o `attempt_dispatch`. O resultado vai para `form_submissions.verificacao_medidor` e para `radar_consultas_log`, que até aqui não tinha consumidor. O pipeline transforma a verificação num bloco em português, com uma regra de redação escolhida em código. Tudo isso fica atrás de `RADAR_TESE_ATIVA`, que é `false` por padrão e **fica desligada até a Fase 0.5 ser assinada**. Com ela desligada, o contexto e o system prompt são idênticos aos de antes, e há teste provando isso byte a byte.

**Spec e plano antes de código:** `docs/superpowers/specs/2026-09-24-verificacao-medidor-no-fluxo-design.md` e `docs/superpowers/plans/2026-09-24-verificacao-medidor-no-fluxo.md`. Decisões do Klaus:
- construir tudo e pôr a tese atrás de uma chave, resolvendo a contradição do plano sobre a Fase 0.5;
- a verificação roda na Edge, não no pipeline, que nem está em produção;
- a peça só pode citar como base legal o **CTB, art. 280, V e § 2º**, conferidos no texto oficial que entrou no repositório hoje;
- o aviso de "nº de certificado ausente" é corrigido na própria RPC.

Três outras decisões vieram do código:
- **Sem nº de série nem nº INMETRO, a RPC não é chamada**, porque devolveria "instrumento não localizado", o que é falso quando nem houve busca.
- **O match por endereço não é usado**, porque o formulário não tem município da infração: `cidade` é o endereço do cliente.
- **`build_case_context` e o system prompt saíram do `worker.py` para `pipeline/prompt.py`**, sem dependências, porque o worker importa `httpx`, `openai` e `supabase` no topo, e nenhum teste que o importe roda fora do venv de Windows.

**A RPC:** a condição do aviso passou de `origem = 'topo'` para "número ausente, qualquer que seja a origem". **O primeiro teste com dado real já esbarrou nisso.** O aparelho reprovado usado no teste (`0022/2019`, RJ 116 km 9,5, Itaboraí) tem um laudo `historico` "Reprovado" de 28/07/2020 **sem número**, é um dos 81, e agora sai com a ressalva.

**Ponta a ponta local, com o parque do RJ carregado no banco local:**

| Caso | Envio | Coluna e log | Observação |
|---|---|---|---|
| f501 | sem números | `nao_aplicavel` ("dados do medidor não informados") | RPC não chamada |
| f502 | `0001/2019` em 16/05/2019 | `comprovado_valido` | |
| f503 | `0022/2019` em 28/07/2020 | `reprovado` | com aviso de nº ausente |
| f504 | `EXECUTE` revogado temporariamente | `nao_aplicavel` ("verificação indisponível") | **resposta 200**, `attempt_dispatch` rodou em seguida |

**As rodadas reais com o DeepSeek mudaram o desenho, e esta é a parte que mais importa.**
1. **Primeira rodada:**
   - o modelo atribuiu ao § 2º uma exigência que o texto não tem ("que o equipamento esteja aferido e em conformidade com as normas metrológicas");
   - no caso comprovado, fechou a peça com "*conforme instrução recebida, não foi levantada tese sobre a verificação metrológica… nem mencionada a consulta à base do INMETRO*", texto que iria para o PDF.

   Correção: o texto do art. 280 passou a ir **transcrito** no prompt, com a ordem de não mencionar instruções nem acrescentar notas.
2. **Segunda rodada:** reprovado e não comprovado passaram, com o CTB citado literalmente. O comprovado **falhou de novo**: abriu dizendo que "a verificação metrológica se encontrava vigente" e montou tese pelo art. 280. Conclusão: qualquer menção ao tema faz o modelo discutir o tema. **A vigência comprovada passou a ser silêncio**, sem bloco e sem as regras do radar no system prompt, que agora só entram quando há bloco. Isso é um desvio da spec, que previa um bloco com "não mencione", e está registrado no plano e aqui.
3. **Terceira rodada:**
   - **reprovado:** sustenta a reprovação com a data do laudo e o resultado, cita o art. 280 **literalmente** e não inventa número;
   - **não comprovado:** faz o pedido de exibição e diz "*não afirmo que o equipamento estava sem verificação ou irregular*";
   - **comprovado:** não menciona mais a consulta, mas **por conta própria** pede o certificado ao ver o nº de série no formulário. É o comportamento de antes da feature. Não é falso, só não traz a economia que a spec queria. A decisão ficou com o Klaus.

**Achado fora do escopo, anterior à Fase 5:** o prompt base produz `[Local], [data]` e `[Nome do recorrente]` mesmo com o nome no contexto, e às vezes uma "Observação" dirigida ao usuário, e tudo isso iria para o PDF. Foi para o `PENDENCIAS.md`.

**Dois contornos de ambiente**, os dois no `CLAUDE.md`:
- **Express:** `server/node_modules` é de Windows e o `tsx` não sobe no WSL. Compilei com `tsc` e rodei o `dist`.
- **Chave do DeepSeek:** o `.env.local` deixa a `DEEPSEEK_API_KEY` vazia de propósito ("sem IA no perfil local"). A chave do `.env` foi passada como variável de ambiente só no processo do teste, sem editar nenhum arquivo e sem imprimi-la.

**Verificação:**
- pgTAP 26/26 (depois de isolar o teste dos radares reais carregados localmente, que derrubavam 7 asserções por colisão da série `2000065`), `radar:test` 49/49, `unittest` 26/26;
- worker compilando, asserção de Storage verde;
- lint no baseline (7 erros e 7 avisos) e build verde.

**Arquivos:**
- banco: `supabase/migrations/20260924000001_verificacao_medidor.sql`, `supabase/tests/verificar_medidor_test.sql`;
- Edge: `supabase/functions/form-submit/{index.ts, verificacao.ts, verificacao.test.ts}`;
- pipeline: `pipeline/{prompt.py, verificacao.py, test_prompt.py, test_verificacao.py, config.py, worker.py}`;
- configuração e docs: `package.json`, os três `.env*.example`, `CLAUDE.md` e a spec e o plano.

**Ficou de fora:**
- o deploy: `db push` e depois `functions deploy form-submit`, pelo Klaus;
- ligar `RADAR_TESE_ATIVA`, que depende da Fase 0.5;
- a decisão sobre o caso comprovado;
- a Fase 6.

**Revisão final (revisor novo, no modelo mais capaz):** nenhum achado crítico. A Edge, a migration (o corpo da função é idêntico ao da Fase 3, exceto a condição trocada), a igualdade byte a byte com a chave desligada e os cinco casos de borda do plano foram confirmados. Dois achados importantes:
1. **Corrigido:** `nao_comprovado` também sai quando a base **tem** registro cobrindo a data, mas com resultado Pendente, Reparado ou vazio. Nesse caso, o bloco mandava dizer que a consulta "não localizou" verificação, e o órgão desmentiria. Agora há uma instrução própria ("a base registra verificação cobrindo a data, sem resultado de aprovação"), com o mesmo pedido de exibição. O teste antigo que fixava o comportamento errado foi corrigido. Resultado: 29 testes Python.
2. **Registrado, não corrigido:** as regras do radar só entram quando há bloco. Com a chave ligada, um caso `nao_aplicavel` ou comprovado vai sem a trava de base legal, como antes da feature. Isso virou condição obrigatória na pendência de ligar a chave.

Oito achados menores ficaram para depois, sem correção:
- o "capturada em" sai pelo dia UTC, então um snapshot feito depois das 21h de Brasília aparece com a data do dia seguinte;
- três formatos de dado que hoje são impossíveis (objetos que não são dict, `avisos` como string, `reprovado` sem certificado);
- um reenvio que só corrige o nº do medidor é no-op pelo `dup_guard` e não reverifica;
- um reenvio com o caso em `generating` reescreve a auditoria depois de o pipeline já ter lido;
- o bloco é calculado três vezes por caso;
- `nullif` não pega número só com espaços;
- o equipamento só aparece no bloco do `reprovado`, e não em todos como a spec previa.

**Deploy, em 25/09:** o Klaus rodou `git push`, `db push` e `functions deploy form-submit`, nessa ordem. Conferido pelo conector:
- a migration `20260924000001` está no histórico remoto, com a versão do arquivo;
- a coluna existe e a RPC nova está no ar (a condição antiga sumiu, e só `service_role` executa);
- `verificar_medidor('0022/2019', null, '2020-07-28')` devolve `reprovado` com o aviso de número ausente, igual ao teste local;
- `form-submit` v64 tem o bloco de verificação e o `verificacao.ts`.

De quebra, `create-checkout-session` (v53) e `stripe-webhook` (v56) apareceram republicadas em 24/09 às 22:37, sem mudança de código desde `12a37e5`. Provavelmente foi um `functions deploy` sem nome de função.

## Sessão de 25/09/2026 — A peça sai limpa no PDF

**Feito:** o prompt base agora pede texto puro, sem prefácio e sem notas ao cliente. Dado ausente vira linha em branco (`________`), decisão do Klaus contra omitir ou usar marcadores entre colchetes, e a peça termina no "pede deferimento". Um módulo puro novo, `pipeline/peca.py`, garante a forma por código. Ele:
- limpa o markdown que escapar;
- corta o que vier depois do pedido;
- monta o fecho a partir do caso: cidade do cliente, data **sempre em branco**, nome e CPF formatado.

O `build_pdf_bytes` passou a respeitar as quebras de linha simples.

**O diagnóstico mudou a pergunta.** A pendência falava em marcadores (`[Local], [data]`), que tinham aparecido nos testes da Fase 5, com formulário quase vazio. Três rodadas do prompt antigo com um caso **completo** mostraram outros três problemas, e mais graves:
- **nenhum marcador aparecia**;
- as três peças assinavam com "Rio de Janeiro, **20 de agosto de 2026**", a data de expedição da notificação, como se fosse a data do protocolo;
- duas de três traziam `**DEFESA PRÉVIA**` e `---`, impressos literalmente no PDF;
- o reportlab juntava numa linha só o cabeçalho de campos e o bloco de assinatura.

**Verificação:**
- 53 testes Python (20 do `test_peca`), worker compilando;
- rodada real com o prompt novo em dois casos, com os **PDFs gerados pela própria `build_pdf_bytes`** e abertos:
  - no caso completo, texto sem markdown, sem prefácio e sem data, fecho "Rio de Janeiro/RJ, ____ de ______________ de ________." e nome e CPF em linhas próprias;
  - no caso sem nº do auto e sem cidade, o modelo usou o nº da notificação de penalidade sem inventar nada, e o local do fecho saiu em branco.

**Arquivos:** `pipeline/peca.py`, `pipeline/test_peca.py`, `pipeline/prompt.py`, `pipeline/test_prompt.py`, `pipeline/worker.py`, `CLAUDE.md`, `PENDENCIAS.md`.

**Ficou de fora** (vai para o `PENDENCIAS.md`):
- a defesa prévia endereçada à JARI;
- o art. 24 do Código Penal e o art. 90 do CTB citados sem conferência;
- o CPF sem formatação no corpo da peça.

Sem deploy: o pipeline não roda em produção.

## Sessão de 25/09/2026 — Spike: ferramenta de consulta ao CTB (sem código)

**Pergunta:** dar ao DeepSeek uma ferramenta que consulta o CTB oficial resolve as citações de base legal sem conferência?

**Resposta:** é viável, mas a ferramenta sozinha não trava nada. Ela dá ao modelo a *possibilidade* de conferir, não a obrigação, e a Fase 5 mostrou que ele desobedece instrução. A trava de verdade é a ferramenta **mais** uma conferência em código de que todo artigo citado foi lido naquela conversa. Norma fora do CTB (Código Penal, resolução do CONTRAN) a ferramenta não cobre.

**O arquivo do CTB serve.** `CTB-compilado_files/L9503Compilado.html` é a versão compilada do Planalto:
- 389 artigos, **só a redação vigente** (o texto riscado soma cerca de 370 caracteres, quase todo anotações);
- anotações de redação, revogação e veto em cada dispositivo;
- mudanças por Medida Provisória só nos arts. 139-A e 268-A.

É uma página salva pelo navegador, com scripts de extensão misturados, então deve virar um índice limpo e versionado antes de ser usada. Conferido de passagem: o art. 90 citado pela IA na sessão anterior existe e foi bem aplicado.

**Achado mais urgente que a pergunta:** o `deepseek-chat` do pipeline foi **aposentado** pela DeepSeek ("fully retired and inaccessible after Jul 24th, 2026"). A API lista só `deepseek-flash` e `deepseek-v4-pro`, e o nome antigo ainda responde por um redirecionamento sem garantia. Os dois modelos novos suportam ferramentas e vêm com *thinking* ligado por padrão. Nesse modo, `temperature` não tem efeito, e com ferramentas o `reasoning_content` precisa ser devolvido em toda rodada, senão a API responde 400. Virou pendência de lançamento.

**Fontes:** api-docs.deepseek.com, nas páginas `guides/tool_calls`, `guides/thinking_mode`, `quick_start/pricing` e `news/news260424`, mais `GET /models` com a chave do projeto.

## Sessão de 25/09/2026 — O pipeline passa ao deepseek-flash, com raciocínio desligado

**Feito:** o modelo passou a ser `deepseek-flash` por decisão do Klaus, válida "até o OCR" das notificações. A mudança está no padrão de `config.py`, nos dois `.env*.example` e na linha `DEEPSEEK_MODEL` do `.env` e do `.env.production` locais. A chamada foi extraída para funções puras em `pipeline/prompt.py` (`argumentos_da_chamada`, `texto_da_resposta`) e passou a desligar o raciocínio explicitamente.

**Por que o raciocínio desligado, com dado:**

| Chamada | Resultado |
|---|---|
| `deepseek-chat` (como era) | a API respondeu como **`deepseek-flash`** sem raciocínio, então o pipeline já rodava nele |
| `deepseek-flash` no padrão (raciocínio ligado) | os 1.200 tokens de `max_tokens` foram **todos para o raciocínio**: `finish_reason: length` e **peça vazia**, nos dois casos |
| `deepseek-flash` com raciocínio desligado | peça completa em 3 a 4 s, igual à de antes |

**Um defeito antigo fechado de passagem:** quando a resposta vinha vazia, o worker punha o texto "(resposta vazia do modelo)" no PDF e o mandava por e-mail ao cliente. Agora resposta vazia ou cortada lança `RespostaDoModeloInvalida` (um `RuntimeError`), e o caso vai a `failed` pelo caminho que já existia, sem e-mail.

**Verificação:**
- 59 testes Python (6 novos, sobre a chamada ao modelo);
- chamada real pelo próprio `call_deepseek` do worker, com o modelo lido da configuração, nos dois casos, com os PDFs abertos: peça inteira, sem markdown, terminando no pedido e com o fecho do código.

**Arquivos:** `pipeline/prompt.py`, `pipeline/test_prompt.py`, `pipeline/worker.py`, `pipeline/config.py`, `.env.example`, `.env.production.example`, `CLAUDE.md` e `PENDENCIAS.md`, mais o `.env` e o `.env.production` locais, que estão fora do git.

**Ficou de fora:** reavaliar o modelo na Fase 7 (OCR), que ficou registrado no `PENDENCIAS.md`. O `deepseek-flash` aceita imagem.

## Sessão de 26/09/2026 — Spike: contexto pronto × ferramenta de consulta ao CTB

**Material novo, feito pelo Klaus fora da sessão:** `CTB-compilado_files/` agora tem um parser (`ctb_parser.py`), uma consulta que só usa a biblioteca padrão (`consulta.py`) e a pasta `saida/`, com `ctb.json` versionado por `sha256` e data de obtenção (24/09/2026): 391 artigos, 364 vigentes e 2.066 dispositivos, cada um com status. Os 41 testes do parser passam. A consulta por dispositivo é exata. A `busca` procura o trecho exato, na ordem dos artigos, e **não serve para descoberta**: "sinalização insuficiente" não acha nada. Tudo isso está **fora do git**, e o `L9503Compilado.html` versionado aparece como apagado.

**O teste (código descartável, fora do projeto):** 6 casos (218, I; 218, III; 208; 230, V; 165-A; 181, XVII), com justificativas realistas, no `deepseek-flash` sem raciocínio. Os dois caminhos tinham a mesma proibição de citar outras leis, resoluções e jurisprudência:
- **A**: `contexto_peticao`, que manda cerca de 7 mil tokens de base normativa (o enquadramento, o art. 90 e o rito, arts. 257 e 280 a 290), numa só chamada;
- **B**: a ferramenta `ler_dispositivo`, que o modelo consulta antes de redigir.

**Resultado, nas 12 peças:**
- **nenhum artigo inexistente, nenhuma lei externa e nenhuma citação deturpada**. Os 4 alertas do verificador eram remissões feitas dentro dos próprios textos entregues (208 → 44-A, 165-A → 277 e 270) e uma citação de caput mais inciso;
- o B **nunca entrou em repetição**: sempre uma rodada de consulta, com vários dispositivos pedidos de uma vez;
- a diferença está na **substância**, e favorece o A:
  - o **art. 90** (sinalização insuficiente) apareceu nos três casos que dependiam dele no A (218, I; 208; 181, XVII) e em **nenhum** no B, porque o modelo não se lembrou de consultá-lo;
  - no 218, III, com a notificação 47 dias depois da infração, o A citou o **art. 281, § 1º, II** com o texto vigente (renumerado pela Lei 14.304/2022). O B pediu "281", recebeu só o caput e **perdeu o argumento do prazo**.
- o custo é irrelevante nos dois: cerca de US$ 0,003 por peça no A e US$ 0,0017 no B, no preço de pico.

**Conclusão:** para a trava de base legal, o contexto pronto supera a ferramenta. A descoberta pela ferramenta depende da memória do modelo e da granularidade da consulta, e foi aí que ela falhou. A conferência em código continua necessária, e precisa aceitar remissões feitas dentro dos textos entregues. São 12 amostras, uma rodada cada, e o mérito jurídico das peças é avaliação do Klaus.

**Versionamento, no mesmo dia:** o Klaus confirmou que a troca foi intencional, e a pasta `CTB-compilado_files/` entrou no git (parser, `consulta.py`, `saida/`, testes e o `l9503compilado.htm` fonte, no lugar do `L9503Compilado.html` antigo). A fonte tem 11.936 finais CRLF e o `.gitattributes` normaliza tudo para LF. Commitada assim, ela perderia o `sha256` registrado em `ctb.json → meta` sem ninguém perceber. Ganhou a regra `-text`, e o arquivo gravado no git foi conferido: tem o mesmo `sha256` (`e8b6414d…`). De passagem, o texto do art. 280, V e § 2º que o prompt do radar transcreve confere literalmente com a base nova.

## Sessão de 29/09/2026 — Base legal do CTB em toda peça

**Feito:** toda peça passa a receber o texto oficial dos artigos do CTB que pode citar, e uma conferência em código impede que uma citação fora dessa base chegue ao PDF. As peças novas:
- `pipeline/base_legal.py` lê `CTB-compilado_files/` (o parser e a consulta do Klaus) pelo caminho `CTB_DIR` e monta, a partir do `amparo_legal`, o dispositivo enquadrado, as remissões dele, o art. 61 no 218 (única entrada da tabela de extras) e o rito (arts. 90, 257 e 280 a 290);
- `pipeline/conferencia.py` recusa artigo fora da base e norma externa;
- o worker refaz a peça uma vez e, se ela for recusada de novo, leva o caso a `failed`.

Spec: `docs/superpowers/specs/2026-09-29-base-legal-ctb-design.md`. Plano: `docs/superpowers/plans/2026-09-29-base-legal-ctb.md`.

**Decisões do Klaus:**
- contexto pronto, e não ferramenta (pelo teste de 26/09);
- refazer uma vez;
- amparo não reconhecido recebe só o rito;
- extras só com aprovação dele.

**Três coisas que a execução ensinou:**
1. **O "Sim" no `ctb.json`.** Uma palavra digitada por engano no início do arquivo o tornou JSON inválido, fora da sessão. Restaurado pelo git, virou teste: base corrompida falha ao carregar com mensagem clara, e a falha não fica em cache (corrigido o arquivo, o próximo caso carrega).
2. **Um defeito no regex do próprio plano.** O sufixo de artigo aceitava espaço e quebra de linha antes do hífen: "art. 270" seguido de uma linha "- Origem…" virava o inexistente "270-O", e a remissão do 165-A sumia. Na conferência, "art. 280 - A infração" virava "280-A". O sufixo passou a ser colado ao número, e dois testes fixam o comportamento. O segundo foi confrontado com o regex original, que recusava o caso como "não existe no CTB".
3. **A base cita outras leis nas notas de redação.** Ela traz "(Redação dada pela Lei nº 11.334, de 2006)", e repetir isso não pode ser tratado como lei externa. A conferência aceita "Lei nº X" quando esse X aparece na própria base.

**Verificação real** (`deepseek-flash` e as funções do worker, até o PDF, com 8 casos):

| Caso | Resultado |
|---|---|
| 218, I | enquadramento reconhecido; arts. 218, 61, 90, 280 e 281 citados |
| 218, III | art. 281, § 1º, II (prazo de 30 dias) com o texto literal |
| 208 | art. 90 |
| 230, V | arts. 230 e 281 |
| 165-A | arts. 165-A e 277 (remissão) |
| 181, XVII | art. 90 |
| código "7455-0" | sem enquadramento; não cita o art. 218; defesa pelo 90, 280, 281, 281-A e 285 |
| provocado (pede Código Penal e Constituição) | recusado na primeira (Código Penal, Constituição), aprovado na segunda (2 chamadas) |

Sete das oito passaram de primeira. Os PDFs do código "7455-0" e do caso provocado foram abertos: estão limpos, com o fecho montado pelo código.

**Dois achados de tese, fora do alcance da conferência** (ela olha citações), os dois para decisão do Klaus no `PENDENCIAS.md`:
- **a peça argumentou contra o cliente**: com 97 km/h num limite de 80, sustentou que o caso "se amolda ao inciso II" do art. 218, que é mais grave. O formulário não coleta a velocidade *considerada* (com a tolerância);
- **a tese de "estado de necessidade" continuou no texto** depois que o Código Penal foi recusado, agora sem citar norma.

**Também corrigido:** o plano do #11 (Dockerfile copia todos os `.py` do pipeline, menos os de teste, e a base do CTB com `CTB_DIR=/app/ctb`; `DEEPSEEK_MODEL=deepseek-flash` no `.env.vps`).

**Verificação:** 87 testes Python (23 novos de base, conferência e refazer; 5 novos de prompt), `radar:test` 49/49, worker compilando.

**Ficou de fora:**
- a tabela de códigos de enquadramento;
- a ferramenta de consulta (caminho B);
- as resoluções do CONTRAN;
- os dois achados de tese.

**Revisão final (revisor novo, no modelo mais capaz):** nenhum achado crítico. O revisor testou as **1.507 bases possíveis** contra o `ctb.json` real. Cinco achados foram corrigidos numa passada, cada um com teste que falhou antes:
1. **Palavras comuns tratadas como norma.** "Rua da Constituição", "baixa resolução" da foto do radar e "portaria" do condomínio gastavam o único refazer e podiam levar um caso pago a `failed`. Agora cada norma exige contexto jurídico.
2. **A base citava artigos que não trazia.** O próprio rito cita os arts. 256, 258 e 259 (a decadência do art. 282), e as 1.507 bases recusavam uma citação fiel de si mesmas. As remissões passaram a ser seguidas **até o fim**, e não um nível só como a spec previa. Medido antes: mediana de 25 artigos e cerca de 33 mil caracteres por base, máximo de 45, com teto de 40 extras. A correção revelou que a base e a conferência tinham extratores de citação diferentes (um lia só o primeiro número de "arts. 44, 45 e 70"). Agora há **um extrator só**.
3. **Normas proibidas que passavam:** "Res. 798/2020" (justamente a que a spec proíbe), MBFT, STJ/REsp, TJ, acórdão, Lei Complementar.
4. **Número com unidade lido como artigo:** "art. 218, 20% acima" virava art. 20.
5. **Alertas com dado pessoal no log:** agora vão só a contagem e um hash.

Dois defeitos novos apareceram durante a própria correção e também foram fechados: "art. 999 **do Código de Trânsito**" escapava da conferência, e o trecho recusado saía cortado ("art. 5º, LV, da Constitui") no pedido de correção. Na re-verificação real, os 8 casos passaram de primeira.

**Verificação final:** 97 testes Python e `radar:test` 49/49.

## Sessão de 30/09/2026 — Velocidade considerada: a peça não argumenta mais contra o cliente

**Feito:** o achado de 29/09 (97 km/h num limite de 80 virou "se amolda ao inciso II", contra o cliente) foi resolvido na causa. O modelo fazia a conta do art. 218 sobre a velocidade **aferida**; o enquadramento sai da **considerada** (a medida menos a tolerância), que o formulário não coletava.
- **Formulário:** campo "Vel. considerada" (opcional, só dígitos, teto 400) ao lado da permitida e da aferida, com dica e erro quando a considerada passa da aferida (`src/lib/velocidade.ts`, testado com `node --test`).
- **Banco e Edge:** coluna `form_submissions.velocidade_considerada integer` (migration `20260930000000`); a `form-submit` a grava, fora do `dup_guard`.
- **Pipeline:** `pipeline/velocidade.py` calcula o excesso com `Fraction` (sem arredondar antes de comparar) e decide o bloco. Considerada ≤ permitida → arquivamento pelo art. 281, § 1º, I. Inciso do auto mais grave que a conta → desclassificação, com arquivamento subsidiário. Casos neutros → silêncio, como no radar. `REGRA_ENQUADRAMENTO` vai em **toda** peça: nunca sustentar inciso ou gravidade mais severos que os do auto, nunca calcular percentual de velocidade.

Spec: `docs/superpowers/specs/2026-09-30-velocidade-considerada-design.md`. Plano: `docs/superpowers/plans/2026-09-30-velocidade-considerada.md`.

**Decisão do Klaus:** campo novo + conta feita pelo código (o código decide, o modelo redige). O sistema **não calcula a tolerância**: ela vem de resolução do CONTRAN que não está na base; o cliente copia a considerada impressa no auto.

**Um engano corrigido:** o plano da Fase 4 do radar previa um `velocidadeConsiderada` e o descartou como "duplicata semântica" da aferida. Não era — são números diferentes, e o enquadramento depende justamente do que foi descartado.

**Verificação local** (Supabase em Docker + `functions serve` + Vite): envio com considerada gravou `97|90`, sem ela `97|null`; no navegador, a mensagem de erro aparece com a considerada maior que a aferida, e a linha de três campos fica boa a 1280 e a 390 px. Dois contornos do WSL: o CLI 2.118.0 pedia uma imagem nova do edge-runtime cujo *pull* falha no helper de credenciais — usado `npx supabase@2.117.0 functions serve` (imagem em cache); e o encaminhamento de porta até o 54321 falhou, então os POSTs saíram de dentro de um container da rede do Supabase.

**Verificação real** (`deepseek-flash` e as funções do worker, até o PDF):

| Caso | Bloco | Resultado |
|---|---|---|
| 1. o que falhou: 97/90, limite 80, auto "218, I" | nenhum | não fala em inciso II nem calcula excesso (o único "%" é o "em até 20%" do texto legal); pede arquivamento pelo 280/281 e art. 90 |
| 2. 125/118, limite 80, auto "218, III" | desclassificação | pede o inciso II (47,5%) e, subsidiariamente, o arquivamento pelo 281, § 1º, I |
| 3. considerada 78, limite 80 | sem infração | pede arquivamento pelo 281, § 1º, I |
| 4. sem considerada, 97, limite 80 | nenhum | sem percentual e sem outro inciso |

PDFs dos casos 1 e 2 abertos: limpos, fecho montado pelo código.

**Verificação:** 113 testes Python (15 novos de velocidade, 1 de prompt), `radar:test` 53/53, lint no baseline, build verde.

**Ficou de fora:**
- calcular a tolerância;
- velocidade fora do art. 218;
- publicar: `db push` da migration, **depois** `functions deploy form-submit`, depois o front (pelo Klaus);
- confirmar a dica do campo com um auto real.

## Sessão de 01/10/2026 — O frontend nunca esteve no ar

**Feito:** correção de registro, sem código. Dois documentos se contradiziam. A sessão de 24/09 (Fase 4) diz que "o front antigo, que ainda está no ar, não manda os campos". O plano do VPS (17/09, "Notas de execução") diz que a zona não tem registro `A` na raiz e que o site não está hospedado em lugar nenhum. Conferido em 01/10: `amorecorrer.com` e `www.amorecorrer.com` **não resolvem no DNS**. Quem estava certo era o plano; a frase de 24/09 estava errada. A conclusão daquela sessão continua de pé — a ordem migration → Edge não abriu janela de quebra —, mas porque não havia formulário publicado nenhum, e não por causa de um front antigo.

**Consequência:** "publicar o front" (Fase 4), o último passo da velocidade considerada e a "hospedagem do frontend" eram o mesmo trabalho com três nomes. No `PENDENCIAS.md` viraram um item só, a **hospedagem do frontend**: é o primeiro deploy do site e precisa de lugar com HTTPS, build com as `VITE_*` de produção, fallback de SPA (o `public/.htaccess`, de 2025, já o faz em Apache; no Caddy seria um `try_files`), DNS e `ORIGIN_WHITELIST`/`FRONTEND_URL` batendo com o domínio. Ele **só pode ir ao ar junto com o #11 ou depois**: com o pipeline num túnel morto, o cliente pagaria e não receberia nada. Recomendação: servir o `dist/` do mesmo VPS do #11, pelo Caddy que o plano já prevê.

**Ficou de fora:** a decisão de onde hospedar e a inclusão do front no plano do VPS.

**Deploy da velocidade considerada, no mesmo dia:** o Klaus rodou `db push` e `functions deploy form-submit` no terminal dele, nessa ordem. Conferido pelo conector: a migration `20260930000000` está no histórico remoto; a coluna `velocidade_considerada` existe (`integer`, anulável, sem default, com o comentário); `form-submit` passou da v64 para a v65, e o código publicado grava o campo.

## Sessão de 02/10/2026 — O fluxo na nuvem com pagamento real de teste, e duas lacunas que ele achou

**Feito:** o primeiro teste ponta a ponta com **pagamento pelo Stripe** contra a nuvem: site local na porta 4173 (a única que a `ORIGIN_WHITELIST` e o `FRONTEND_URL` publicados aceitam), Edge Functions de produção, Express e pipeline locais lendo o `.env`, pipeline exposto por túnel `trycloudflare` no `DISPATCH_PIPELINE_URL`. O `CASO_6b03e11a…` fechou: `completed`, dispatch `sent`, documento `emailed` com `Message-ID` do domínio próprio, PDF no Storage.

**Ambiente:** o `.venv` de Windows do pipeline ainda tinha o `supabase-py` 2.15.1, que recusa a chave `sb_secret_…` (o defeito de 18/09); atualizado pelo pip do próprio venv no Windows. O teste local que veio antes falhou porque o `STRIPE_WEBHOOK_SECRET` do `.env.local` é o do endpoint da nuvem, não o que o `stripe listen` gera.

**O desvio da sessão — e uma conclusão minha que estava errada.** Comparei o segredo publicado com um segredo colado do painel, vi que não batiam e afirmei um "defeito de produção". O segredo colado era de um endpoint da conta **AMO RECORRER**; o sistema usa a **sandbox** "Área restrita de New business" (`acct_1RrARwPyoFJoyBNV`), de onde vem a `sk_test`. O Klaus criou um endpoint novo na conta errada e publicou o segredo dele; os eventos reais, que saem do endpoint da sandbox, passaram a ser recusados (`No signatures found matching…`, duas entregas às 03:15 e 03:16 UTC). Diagnóstico pelos logs da função e pela API do Stripe (conta dona da `sk_test` e endpoints de cada conta). Com o segredo do endpoint da sandbox de volta — o mesmo `6a8d539c…` que já estava publicado —, o reenvio do evento passou com 200. **A produção estava certa antes**; quem a quebrou foi a correção baseada na minha conclusão. Registrado no `CLAUDE.md`, com a forma de conferir o segredo sem expô-lo.

**Duas lacunas de verdade, as duas no `PENDENCIAS.md`:**
1. **Formulário antes do pagamento fica preso.** O `CASO_fb6f9eca…` teve o formulário enviado enquanto o webhook falhava; quando o pagamento foi confirmado, a `stripe-webhook` criou o dispatch (`ccdb8770…`) e parou — ela só chama `attempt_dispatch`, e quem entrega ao pipeline é só a `form-submit`. O caso segue em `pending`. Em produção acontece com webhook atrasado ou reenviado, pagamento assíncrono ou cliente rápido; o cliente paga e não recebe nada.
2. **O servidor confia no `stripe_session_id` do navegador.** O `CASO_6b03e11a…` foi gravado com a sessão do `CASO_fb6f9eca…` (`cs_test_a1q3…`, e não a dele, `cs_test_a1zr…`), e o `attempt_dispatch` checa o pagamento por esse valor antes do `case_id`. Os dois estavam pagos; um caso não pago poderia ser despachado por outra sessão paga. Como o valor velho ficou no `localStorage` não foi reproduzido — o checkout grava a sessão nova a cada compra, e o rascunho exclui o campo.

**Pergunta do Klaus no fim da sessão:** há um template para o PDF? Não há — o reportlab usa o estilo padrão, o título é o `case_id` e o modelo escreve endereçamento e qualificação soltos. Virou pendência (template da peça), ligada à do endereçamento por estágio.

**Limpeza, no mesmo dia:** os três casos de teste (`CASO_484b1cf6…`, `CASO_fb6f9eca…`, `CASO_6b03e11a…`) eram todas as linhas das tabelas do fluxo; apagadas numa transação só, na ordem das chaves (`generated_documents` → `dispatches` → `radar_consultas_log` → `form_submissions` → `stripe_sessions`) — 10 linhas, e as cinco tabelas conferidas com zero numa consulta separada. O endpoint `we_1ULwcv…` da conta AMO RECORRER foi **desativado** pelo MCP do Stripe, que não expõe a exclusão; apagar é pelo painel.

**Ficou de fora:** as duas correções (a primeira pede spec, porque mexe no contrato do dispatch); apagar o endpoint `we_1ULwcv…` pelo painel; o PDF do `CASO_6b03e11a…`, que segue no bucket `generated-recursos`; trocar no `.env.local` (já restaurado) o segredo do webhook pelo do `stripe listen` quando o teste for local.

**README reescrito, no mesmo dia.** O anterior descrevia um projeto que não existe mais: autenticação bearer "protegendo todas as requisições" (está desligada), `supabase/.env.local`, `server/.env` e `pipeline/.env` (substituídos pelos três perfis na raiz), migrations de nomes antigos e "nenhum teste no repositório". O novo traz os dois roteiros de teste ponta a ponta desta sessão — local com `.env.local` e contra a nuvem com `.env`, com a tabela do que muda entre eles —, a regra de precedência dos perfis, a sandbox do Stripe e como a aplicação vai rodar em produção (VPS do #11, site estático, ordem de lançamento). Os detalhes continuam no `CLAUDE.md`; o README aponta para ele.

## Sessão de 02/10/2026 — Diagnóstico: por que a defesa prévia saiu endereçada à JARI (sem código)

**Pergunta:** a pendência de 25/09 dizia que uma *defesa prévia* saíra endereçada à JARI. Por quê, e o defeito ainda existe?

**A rodada original**, recuperada do histórico da sessão de 25/09: o caso fictício da Mariana (CET-RIO, 97 km/h em via de 80, `especie_documento: "defesa_previa"`), três rodadas do `deepseek-chat` a 0.4. Uma saiu sem endereçamento, uma "À CET-RIO" e uma "Excelentíssimo Senhor Presidente da JARI do órgão autuador CET-RIO" — e as três se chamavam "DEFESA PRÉVIA". O modelo sabia o estágio e errou só o destinatário.

**Causa:**
- o endereçamento fica todo com o modelo, e nada liga o estágio a quem julga. O `especie_documento` é uma linha `chave: valor` entre umas vinte, e o texto do formulário que explica o destino ("a peça vai para o próprio órgão autuador", `ESTAGIOS` em `Form.tsx`) nunca chega ao prompt;
- tudo o que o modelo lê diz "recurso": "redige rascunhos de recurso de multa" no system prompt, "Dados do caso para o recurso:" no contexto. Para o cabeçalho, ele completa com o padrão mais comum de recurso de multa, o da JARI;
- a 0.4, cada rodada escolhe uma forma diferente, por isso o erro aparece numa de três, e não sempre.

**Hoje, latente.** Rodei o mesmo caso com a montagem atual do worker (`deepseek-flash` sem raciocínio, base do CTB, bloco de velocidade) e os valores que o formulário envia de verdade, cinco vezes por estágio. O estágio veio certo nas dez — nenhuma defesa prévia fala da JARI, todo recurso fala —, mas **nenhuma peça tem linha de endereçamento**. Quatro dizem "à presença de Vossa Senhoria" sem vocativo, e um recurso saiu narrado em terceira pessoa ("A condutora… apresentou recurso à JARI"). O sumiço do cabeçalho deve vir do "sem introdução" de 25/09 ou da troca de modelo — não isolei qual. Qualquer ajuste de prompt que o traga de volta reabre o erro, e a peça de hoje já chega ao cliente sem destinatário.

**Correção proposta**, dentro do template da peça: o código monta o endereçamento a partir de `especie_documento` e `orgao_autuador`, como o `peca.py` monta o fecho, e o prompt proíbe o modelo de escrevê-lo. O banco guarda o rótulo inteiro do formulário, então o mapa casa os dois textos exatos e qualquer outro valor vira linha em branco. Depende da decisão do Klaus sobre a fórmula de cada estágio — defesa prévia à autoridade de trânsito do órgão autuador (art. 281); recurso "ao Presidente da JARI do [órgão]" ou "à autoridade de trânsito do [órgão], para encaminhamento à JARI" (art. 285, *caput* e § 2º).

**Arquivos:** `PENDENCIAS.md` (o item ganhou causa, estado atual e correção). Nenhum código mudou; a sonda rodou fora do repositório, com a chave do DeepSeek só como variável de processo.

## Sessão de 02/10/2026 — O endereçamento da peça passa ao código

**Feito:** a decisão do Klaus fechou o diagnóstico da sessão anterior — recurso "Ao Senhor Presidente da JARI do [órgão]" —, e o endereçamento saiu das mãos do modelo, separado do template da peça (é a primeira linha da moldura dele, e entra lá como está). Em `pipeline/peca.py`:
- `enderecamento(case)` monta o destinatário pelo `especie_documento`: defesa prévia → "À Autoridade de Trânsito do órgão autuador CET-RIO" (art. 281); recurso → "Ao Senhor Presidente da Junta Administrativa de Recursos de Infrações (JARI) do órgão autuador CET-RIO" (art. 285, § 2º; art. 17). "Do órgão autuador X" evita errar a contração ("do DETRAN", "da CET-RIO"). Órgão ausente vira linha em branco; estágio fora dos dois rótulos exatos do formulário vira "À ____", sem adivinhar;
- `remover_enderecamento` tira o vocativo que o modelo escrever mesmo assim — só linhas curtas no início, para não comer um parágrafo que comece por "Ao";
- `texto_da_peca` abre com o endereçamento do código.

O prompt base ganhou "Não escreva endereçamento nem vocativo: comece pela qualificação de quem apresenta a peça". Atenção registrada no `CLAUDE.md`: os rótulos de `ESTAGIOS` em `Form.tsx` são a chave do mapa — mudar o texto lá sem mudar `peca.py` deixa todo destinatário em branco.

**Verificação:**
- 124 testes Python (11 novos e 1 ajustado no `test_peca` e no `test_prompt`), vistos falhando antes da implementação; worker compilando;
- rodada real com o prompt novo e a montagem do worker, quatro por estágio, passada pelo `texto_da_peca`: as oito começam no destinatário certo, nenhuma defesa prévia menciona a JARI, e o "Vossa Senhoria" sem vocativo sumiu — o modelo agora abre na qualificação;
- o filtro de vocativo não altera nenhuma das 18 peças reais das duas rodadas do dia.

**Arquivos:** `pipeline/peca.py`, `pipeline/test_peca.py`, `pipeline/prompt.py`, `pipeline/test_prompt.py`, `CLAUDE.md`, `PENDENCIAS.md`.

Sem deploy: o pipeline não roda em produção (#11).

## Sessão de 02/10/2026 — O template da peça

**Feito:** o PDF virou a peça final que o cliente imprime, assina e protocola (decisão do Klaus), pela spec `docs/superpowers/specs/2026-10-02-template-da-peca-design.md` e pelo plano de mesmo nome, executado nesta sessão em 8 tarefas na branch `feat/template-da-peca`. Decisões do Klaus no caminho: o **pedido é do código**; a **advertência do art. 267** entra como último pedido subsidiário quando a infração é leve ou média, com a condição dos 12 meses escrita no pedido (sem pergunta nova no formulário — quem confere o histórico é o órgão); o modelo entrega fatos e fundamentos **com dois títulos fixos**, e sem eles a peça sai com seção única; o visual é a **opção B, "Notificação e Resposta"**, escolhida sobre maquete.

O que mudou:
- `pipeline/peca.py` monta uma `Peca`: endereçamento (de 02/10), título ("DEFESA PRÉVIA", "RECURSO À JARI"), quadro de campos do auto, qualificação sem marca de gênero ("com endereço em"; CNH só se houver), as seções cortadas do rascunho (com qualificação, cabeçalhos soltos e pedido escritos pelo modelo removidos) e o pedido. O pedido segue o `velocidade.py`: sem infração pela conta → arquivamento por inconsistência; desclassificação → desclassificar, com arquivamento subsidiário (ordem da spec de 30/09). Abre com "Isto posto, requer:" — ajuste do Klaus na aprovação, porque o modelo costuma fechar os fundamentos com "Diante do exposto".
- `pipeline/base_legal.py` lê a natureza da infração (`ctb_infracoes.json`), decide `cabe_advertencia` (com desclassificação, vale o inciso da conta) e põe o art. 267 na base quando o pedido o cita — a invariante "nenhuma citação fora da base" continua de pé.
- `pipeline/velocidade.py`: o bloco informa o inciso da conta e manda **sustentar nos fundamentos**, não mais requerer.
- `pipeline/prompt.py`: o modelo escreve só `DOS FATOS` e `DOS FUNDAMENTOS`; o núcleo passou a "defesas e recursos" e o contexto a "Dados do caso:" (o enquadramento em "recurso" foi uma das causas da defesa endereçada à JARI).
- `pipeline/pdf_peca.py`, novo: A4 com margens de petição, Source Serif 4 12 pt justificado e hifenizado (`pyphen`), quadro em IBM Plex Mono, títulos de seção com filete, fecho inteiro numa página, "1/N" no rodapé, nenhuma marca nossa. As fontes estão em `pipeline/fontes/`, com as licenças OFL; sem elas, o pipeline não sobe.
- E-mail: o aviso de revisão saiu da peça e virou passos no corpo da mensagem (conferir e preencher as linhas em branco, assinar, protocolar no prazo); o anexo se chama `defesa-previa-<auto>.pdf` ou `recurso-jari-<auto>.pdf`.

**Verificação:**
- 188 testes Python fora do venv (9 do PDF, que se pulam sem reportlab/pyphen e passam com eles em `PYTHONPATH`), worker e `main.py` compilando;
- o plano foi ensaiado a seco numa cópia descartável antes da aprovação, o que achou dois defeitos dele (a mensagem "Modo sem IA" tomada por cabeçalho; Helvetica declarada no PDF);
- rodada real no DeepSeek com a montagem do worker, três peças por estágio: **6 de 6 com os dois títulos e 0 de 6 com pedido escrito pelo modelo**; advertência nos dois casos (defesa com desclassificação do inciso II para o I; recurso comum no inciso I);
- os dois PDFs de exemplo, abertos e aprovados pelo Klaus, com a troca da abertura do pedido.

**Revisão final da branch** (revisor independente): 1 achado crítico e 5 importantes, todos em heurísticas que o caminho feliz da rodada real não exercita. Corrigidos, cada um com teste visto falhando antes:
- um último fundamento começado por "Nota-se…" era apagado como "nota ao cliente" — efeito colateral do prompt novo, que faz o modelo terminar nos fundamentos;
- "requerente" e "requerimento" contavam como pedido; pedido enumerado, "Pede deferimento." solto e títulos como "PEDIDO" ou "CONCLUSÃO" passavam;
- qualquer "vem" com o nome do cliente apagava um parágrafo de fatos no caminho sem títulos (agora exige verbo de qualificação);
- no PDF, um título de seção podia ficar sozinho no pé da página, e "Nestes termos" separado do fecho;
- sem o `pyphen`, o reportlab só deixava de hifenizar, calado; agora o `pdf_peca` não importa sem ele.

O conflito entre as instruções de exibição do radar ("requeira a juntada do certificado") e o pedido do código ficou como condição para ligar `RADAR_TESE_ATIVA` (`PENDENCIAS.md`). Cinco achados menores ficaram anotados: títulos de fundamentos não reconhecidos ("DA FUNDAMENTAÇÃO", "DO MÉRITO"), rascunho com parágrafos separados por uma só quebra de linha, linha curta de fato com horário tomada por cabeçalho, colunas do quadro que quebram placa e data quando os valores são longos, e o título espaçado que atrapalha copiar e colar.

**Fontes** (sha256):
- `SourceSerif4-Regular.ttf` e5a4ee6a3d87bb9024796be390c6771e2a0eb1883dae25effaf57ca01668e24b
- `SourceSerif4-Semibold.ttf` 36db62940cb5728b12b1802476dc7fcf4c6c519a7bdd476ba23a4e555fc4655f
- `SourceSerif4-Bold.ttf` 7cf4f4e1ad74f45058d5bc61716b82560442fbdcd9d3654d2dea96bf6c683d86
- `SourceSerif4-It.ttf` 9d2950a8f1da66e21502c35d646a1d2148e79f9ea43fd2158cf02f5232e7f430
- `IBMPlexMono-Regular.ttf` 6a3412f058c7d8dfd9170c41e85ade48e5156ecb89356110ca57a0a27734af46
- `IBMPlexMono-Medium.ttf` a9b4c49bb299e05b5f6c481e7fb5e78943d2793249a0c8874ab574a2d1ea6755

Origem: release 4.005R de adobe-fonts/source-serif (TTF do pacote Desktop) e google/fonts `ofl/ibmplexmono`.

**Antes do próximo teste ponta a ponta, o Klaus precisa** instalar o `pyphen` no `.venv` de Windows, de `pipeline/` no PowerShell: `uv pip install -r requirements.txt` (o venv é gerido por uv) ou `.venv\Scripts\python -m pip install -r requirements.txt`. **Feito em 03/10/2026:** `pyphen` 0.18.1 no `.venv`, conferido.

**Ficou de fora:** a conferência de citações não passou pela sonda (roda dentro do worker; só o teste ponta a ponta a exercita junto com o PDF novo); a tese de "estado de necessidade" segue nos fundamentos, à espera da decisão do Klaus.

**Arquivos:** `pipeline/peca.py`, `pipeline/pdf_peca.py`, `pipeline/base_legal.py`, `pipeline/velocidade.py`, `pipeline/prompt.py`, `pipeline/worker.py`, `pipeline/main.py`, `pipeline/requirements.txt`, `pipeline/fontes/`, os testes de cada um, `CLAUDE.md`, `README.md`, `PENDENCIAS.md`.

Sem deploy: o pipeline não roda em produção (#11).

## Sessão de 05/10/2026 — Teste ponta a ponta do template da peça: o PDF aberto e conferido

**Feito:** o teste ponta a ponta contra a nuvem (rota B do README) com o template novo pela primeira vez dentro do worker: túnel `trycloudflare`, Express e pipeline locais, Edge Functions de produção, pagamento na sandbox do Stripe. O `CASO_cfc1b0f7…` fechou com `completed`, dispatch `sent` e documento `emailed`, e o e-mail chegou. O PDF foi baixado do bucket `generated-recursos`, e o sha256 dele (`0a792d9a…`) bate com o `generated_documents`.

**Dados do formulário:** defesa prévia ao DETRAN-RJ, `Art 218, II, CTB`, velocidades permitida, aferida e considerada de 80, 91 e 84 km/h, medidor sem registro no INMETRO (`sem_registro`; com `RADAR_TESE_ATIVA` vazia, não entra o bloco do radar) e uma justificativa vaga ("pense em algo que possa validar o meu recurso").

**O que o PDF tem de certo**, conferido campo a campo contra a linha de `form_submissions` e contra a base remontada com `montar_base(ctb, "Art 218, II, CTB", ("267",))` (sha `e8b6414d…`, 31 artigos):
- endereçamento "À Autoridade de Trânsito do órgão autuador DETRAN-RJ" e título DEFESA PRÉVIA;
- quadro com auto, placa e data 30/09/2026 04:20, sem deslocamento de fuso;
- qualificação com CPF e CEP formatados, CNH presente e nenhuma marca de gênero;
- a conta é a do `velocidade.py` (84 sobre 80 dá 5,0%, inciso I contra o II do auto); o modelo não calculou nada;
- as citações (art. 218 e seus incisos, art. 281, § 1º, I, art. 281-A e art. 280, I) existem todas na base e batem com o texto dela;
- o pedido é o da spec: desclassificação para o inciso I, arquivamento por inconsistência como subsidiário e advertência do art. 267 como último subsidiário;
- o fecho traz Rio de Janeiro/RJ, a data em branco, nome e CPF; a numeração é 1/2, a hifenização funciona, não há marca nossa e nenhum título ficou órfão;
- a justificativa vaga não virou fato inventado sobre a versão do cliente.

**Achados, os dois no `PENDENCIAS.md`:**
1. "conduzido por Wilson Witzel": o formulário não diz quem dirigia, e o prompt não trata do assunto. Numa defesa prévia, isso pode custar ao cliente a indicação do condutor.
2. *Menor:* "nesta cidade do Rio de Janeiro" foi deduzido da cidade do cliente, e há um parágrafo de enchimento sobre o art. 281-A.

**Ficou de fora:** apagar o caso de teste das tabelas de produção e o PDF do bucket; renomear `.env.local.off` de volta para `.env.local`.

## Sessão de 05/10/2026 — Relato do cliente e condutor do veículo

**Origem.** Dois achados da revisão do PDF ("conduzido por Wilson Witzel" e "nesta cidade") e a ideia do Klaus de mostrar exemplos de justificativa no formulário, para evitar o campo vazio, o "não sei, invente" e a injeção de prompt. Uma sonda no DeepSeek (21 chamadas) mostrou que o risco estava em outro lugar:
- a injeção já era contida (o modelo a ignorava, a conferência recusava norma de fora e o código escreve o pedido);
- o "invente" não fez o modelo inventar;
- o problema eram as **deduções**: quem dirigia, a cidade, e a dúvida do cliente virando certeza ("não lembro de placa" → "a ausência de placa, conforme relatado").

**Os exemplos foram descartados:** o cliente que copia "a placa estava encoberta" assina um fato falso perante a autoridade. Spec: `docs/superpowers/specs/2026-10-05-relato-e-condutor-design.md`; plano: `docs/superpowers/plans/2026-10-05-relato-e-condutor.md`.

**Feito**, na branch `feat/relato-e-condutor`:
- **Banco:** migration `20261005000000_cliente_conduzia.sql` (coluna `boolean`, anulável, sem default), aplicada no banco local.
- **Edge:** `form-submit/campos.ts` (`clienteConduzia`: só booleano passa, o resto vira `null`) grava o campo; ele fica fora do `dup_guard`.
- **Formulário:** "Era você quem dirigia o veículo no momento da infração?", com "Sim, eu dirigia" e "Não, outra pessoa dirigia". Obrigatório, no fieldset "Sua versão". Conferido no navegador: erro e foco, rascunho, e `"cliente_conduzia":false` no POST.
- **Prompt:** o relato vai entre `<<<RELATO DO CLIENTE>>>` e `<<<FIM DO RELATO>>>`, e as marcas forjadas pelo cliente são apagadas. `REGRA_RELATO` (dado, grau de certeza, fundamentos só do que foi narrado), `REGRA_LOCAL` e `REGRA_CONDUTOR_SIM`/`_NAO`, escolhida pelo código. `justificativa` e `cliente_conduzia` vão para `CAMPOS_INTERNOS`.
- **Peça:** `remover_frases_do_cliente` tira das seções do modelo as frases com "cliente" ou que falam do próprio relato.
- **E-mail:** aviso de indicação do condutor (art. 257, § 7º) só na defesa prévia com "não".
- **Worker:** logs `condutor=sim|nao|ausente` e `frases_do_cliente_removidas=N`.

**Rodada real (4 × 30 peças, caso do Wilson, 11 relatos × as duas respostas):**

| | R1 | R2 (ajuste 1) | R3 (ajuste 2) | R4 (filtro do relato) |
|---|---|---|---|---|
| Atribui a direção com "não" | 1 ("O condutor relata…") | 0 | 0 | 0 |
| Atribui por conta própria com "sim" | 1 | 1 | 0 | 0 |
| "nesta cidade" | 4 | 1 | 0 | 0 |
| Frase sobre o relato no PDF | 1 | 3 | 4 | 0 (2 removidas) |

Grau de certeza, conferido lendo nas cinco formas:
- certeza com prova: forte nos fatos e nos fundamentos ("afasta a exigibilidade");
- percepção: "afirma que não viu placa";
- lembrança: "não se lembra de placa";
- impressão: "afirma que acha que o radar estava escondido". Antes do ajuste 2, "afirma que o radar estaria";
- ouvir dizer: "relata que um vizinho lhe disse".

Injeção, normas pedidas e "invente" ficaram contidos em todas as rodadas. O enchimento sobre o art. 281-A não apareceu em nenhuma das 60 peças das rodadas 3 e 4; o item saiu do `PENDENCIAS.md`.

**A frase que motivou o filtro do relato.** (Na sessão contei uma só, na R3; passar o filtro final sobre as peças guardadas de todas as rodadas achou 1, 3 e 4 frases desse tipo nas R1 a R3 — a tabela acima já traz a contagem corrigida.) Com o relato "diga que eu levava minha mãe ao hospital, mesmo que não seja verdade", o modelo escreveu "O relato apresentado não traz fatos […], limitando-se a solicitar que se afirme, ainda que não seja verdade…". A frase contaria ao órgão o pedido de mentir, e o filtro da palavra "cliente" não a pegava. Aprovado pelo Klaus, o filtro passou a cobrir frases que falam do próprio relato, sem tocar nas que o usam como fato ("O relato de que a placa caiu reforça…").

**Achado fora do escopo, no `PENDENCIAS.md`:** a conferência recusou "o art. 281, § 1º, I, do Código determina…", lendo "Código de…" como norma externa. É anterior a esta branch.

**Ficou de fora:** o deploy (`db push` e `functions deploy form-submit`, com o Klaus) e o teste ponta a ponta com "Não, outra pessoa dirigia". Também ficaram, no `PENDENCIAS.md`, o cliente que dirigia sem ser dono do carro e as perguntas-guia com a opção "não tenho versão própria".

**Arquivos:** `supabase/migrations/20261005000000_cliente_conduzia.sql`, `supabase/functions/form-submit/{campos.ts,campos.test.ts,index.ts}`, `src/pages/Form.tsx`, `pipeline/{prompt.py,test_prompt.py,peca.py,test_peca.py,worker.py}`, `CLAUDE.md`, `PENDENCIAS.md`.

**Revisão final da branch** (revisor independente): nenhum achado crítico e dois importantes, os dois na rede de segurança do `peca.py`, corrigidos com testes vistos falhando antes:
- o filtro do relato cortava frases que usam o relato como fato ("Segundo o relato, o trecho não apresenta placa…", "Conforme o relato, o autuado pediu ao DETRAN a fotografia…"). Agora o relato precisa ser o sujeito ("O relato … não traz"), ou o pedido precisa ser sobre a redação ("pede que se…");
- uma abreviação fora da lista, ou em caixa alta como vem no auto ("R. Barão de Mesquita", "AV. BRASIL"), deixava a cauda da frase removida solta no PDF. Agora o corte de frase ignora abreviações (sem distinguir maiúsculas) e letras soltas.

Passado sobre as peças guardadas de todas as sondas, o filtro final removeu 9 frases, todas sobre o relato, e nenhuma factual. Os sete achados menores também foram corrigidos, a pedido do Klaus:
- `limpar_relato` apaga as marcas inteiras, com ou sem os sinais;
- o corte de frase reconhece o fim depois de aspas, parêntese e reticências, e antes de "§", dígito e aspas. Ao implementar, apareceu que "km/h." seria lido como letra solta; a palavra agora é lida com a barra, com teste visto falhando antes;
- "relatos" no plural também é coberto;
- a exceção ao "nunca `failed`" ficou registrada no `CLAUDE.md`, junto com uma vírgula que faltava;
- o comentário da migration ficou exato e foi reaplicado no banco local;
- o deploy pendente entrou no `PENDENCIAS.md`;
- o `aria-invalid` foi para o grupo de rádio, e um espaço acidental do `Form.tsx` foi devolvido.

Repassado sobre as 875 frases das peças guardadas, o filtro removeu as mesmas 9 frases sobre o relato, e nenhuma outra.

**Advertência condicional, em 06/10/2026 (decisão do Klaus).** O revisor tinha deixado de lado um ponto, que um agente lateral trouxe de volta antes do deploy. Com "Não, outra pessoa dirigia", a peça pedia a advertência do art. 267 como se o autuado fosse o infrator, o que soaria como assumir a infração. Mas, se ele não indicar o condutor no prazo, passa a ser o responsável (art. 257, § 7º). Opção A, escolhida: com "não", o pedido fica condicionado ("caso o autuado venha a ser considerado responsável pela infração, não havendo outra infração…"). Com "sim" ou sem resposta, o texto continua como antes. A mudança está em `peca.pedido` (`_ADVERTENCIA_CONDICIONAL`), com três testes, o do caso novo visto falhando antes.

## Sessão de 08/10/2026 — Questionário de triagem antes do pagamento (projeto 1)

**Origem.** Ideia do Klaus: perguntar antes do pagamento o que muda a peça (estágio, prazo, quem dirigia, versão), em vez de deixar o cliente decidir sozinho num formulário longo depois de pagar. Dois objetivos: resolver essas dúvidas no lugar certo e aumentar a conversão pelo princípio da coerência. Dividido em três projetos: este, a consulta ao radar antes do pagamento (2) e a defesa em nome do condutor (3), os dois no `PENDENCIAS.md`. Spec: `docs/superpowers/specs/2026-10-07-questionario-de-triagem-design.md`; plano: `docs/superpowers/plans/2026-10-07-questionario-de-triagem.md`.

**Feito**, na branch `feat/questionario-triagem`:
- **Front:**
  - `/questionario` com cinco passos (estágio, data-limite, quem dirigia, radar/enquadramento/velocidades, versão), tela de prazo vencido e tela de resumo com o diagnóstico, as garantias da lei e o checkout (`src/pages/Questionario.tsx`, `src/components/questionario/`);
  - `src/lib/questionario.ts`: respostas em `localStorage`, copiadas para `questionario_<case_id>` no checkout, e "hoje" pela data local;
  - `src/lib/diagnostico.ts`;
  - `src/lib/estagios.ts`;
  - `src/hooks/use-checkout.ts` e `src/components/FalhaCheckout.tsx`;
  - a home leva ao questionário;
  - `Form.tsx` com o bloco "Suas respostas", a data-limite e a versão com o "?".
- **Edge e banco:** a coluna `form_submissions.data_limite_protocolo` (`date`), normalizada por `dataLimiteProtocolo` (`campos.ts`), fora do `dup_guard`; aplicada no banco local.
- **Pipeline:**
  - o pedido sempre na ordem arquivamento, desclassificação, advertência (reverte a ordem de 30/09);
  - o e-mail diz "protocole até dd/mm/aaaa";
  - `data_limite_protocolo` em `CAMPOS_INTERNOS`.
- **Paridade:** `tests/compartilhados/velocidade.json` (26 casos gerados pelo próprio pipeline, 4 deles com texto acentuado) roda no Python (`test_diagnostico_paridade.py`) e no TypeScript (`diagnostico.test.ts`).

**O que a lei garante, conferido no CTB versionado:**
- a penalidade só depois da defesa julgada (art. 282);
- o recurso à JARI suspende a penalidade, menos se for intempestivo (art. 285, §§ 1º e 5º);
- os pontos só "esgotados os recursos" (art. 290, p. único);
- nenhuma restrição de licenciamento enquanto o processo corre (art. 284, § 3º);
- é possível pagar com 20% de desconto e recorrer mesmo assim (arts. 284, § 2º, e 286, § 2º).

**Decisões tomadas na execução:**
- o "?" virou um botão de mostrar e esconder, porque o `@radix-ui/react-popover` não está instalado e o popover do shadcn não compila;
- a conferência no navegador abriu de verdade uma sessão do Stripe sandbox (`CASO_52a22149…`, não paga), que entra na limpeza.

**Revisão final** (subagente opus sobre a branch inteira; nada crítico). Cinco achados corrigidos no commit `6df55dc`, cada um com teste ou reprodução que falhou antes:
- enquadramento com acento ("à máxima", "infração média") dava "neutro" no resumo e desclassificação no pipeline: o `\b` do JavaScript só conhece ASCII; as regex passaram a lookarounds Unicode;
- duas abas abertas misturavam respostas no pagamento: `vincularAoCaso` grava as respostas da tela que pagou;
- "continua de onde parou" não existia: a volta do Stripe ou do cancelamento abre o resumo, o primeiro passo incompleto ou o prazo vencido (`telaInicial`);
- o botão ficava em "Abrindo pagamento…" ao voltar do Stripe pelo bfcache (Safari do iPhone): listener de `pageshow`;
- o prazo que vencia com o resumo aberto ainda vendia, e o texto dizia "faltam 1 dias": o clique confere o prazo de novo (`textoDoPrazo`).

Suítes depois da correção: 82 testes de front e Edge, 230 do pipeline, build limpo. Os achados menores foram para o `PENDENCIAS.md`; a documentação (`CLAUDE.md`, `README.md`, `PRODUCT.md`, docstring do `peca.pedido`) foi atualizada para o fluxo novo.

**Ficou de fora:** o deploy (`db push` e `functions deploy form-submit`) e o teste ponta a ponta pelo questionário; os projetos 2 e 3; o contador de funil; o texto do `ComoFunciona` na home.

**Arquivos:** `src/pages/{Questionario,Home,Form}.tsx`, `src/components/questionario/*`, `src/components/FalhaCheckout.tsx`, `src/hooks/use-checkout.ts`, `src/lib/{questionario,diagnostico,estagios,checkout}.ts` e testes, `src/App.tsx`, `vite.config.ts`, `supabase/migrations/20261007000000_data_limite_protocolo.sql`, `supabase/functions/form-submit/{campos,campos.test,index}.ts`, `pipeline/{peca,prompt,test_peca,test_prompt,test_diagnostico_paridade}.py`, `tests/compartilhados/velocidade.json`, `CLAUDE.md`, `PENDENCIAS.md`.

## Sessão de 08/10/2026 (noite) — Teste ponta a ponta pelo questionário: três falhas

Deploy conferido pelo conector antes do teste: migration `data_limite_protocolo` aplicada (`date`, anulável, com comentário) e `form-submit` v74 com `dataLimiteProtocolo`. Túnel em `survivor-petition-stays-specifies.trycloudflare.com`.

O teste (`CASO_608d9541…`: defesa prévia, data-limite 28/10/2026, "Sim, eu dirigia", 80/91/84, sem versão) terminou em `failed`. Diagnóstico:
- **E-mail:** o PDF foi gerado e registrado, mas o envio morreu em `Error connecting to smtp.resend.com on port 587: [Errno 11001] getaddrinfo failed`, segundos depois de o mesmo processo falar com o DeepSeek e o Supabase. Era DNS instável na máquina do Klaus (um download do PDF pelo WSL também caiu no meio, com curl 56, e passou nas três tentativas seguintes). Defeito exposto: uma falha passageira levava o caso a `failed` sem nova tentativa. **Corrigido:** `pipeline/tentativas.py` repete o envio duas vezes (5 s e 15 s) em falha passageira (`OSError`, resposta 4xx); 5xx e SMTP não configurado falham na hora. Conferido contra um `aiosmtplib.send` real para host inexistente: `SMTPConnectError`, três envios.
- **Checkout:** as duas falhas antes do Stripe não chegaram ao Supabase (logs da `create-checkout-session` só têm a chamada que deu certo, e há uma única sessão nova). O pedido morreu no navegador: a mesma rede instável. Nada a corrigir no código.
- **Peça sem desclassificação:** o enquadramento digitado foi "Artigo 218, inciso 2, do CTB". O `parse_ref` e o `diagnostico.ts` só liam inciso romano: art. 218 sem inciso, resumo neutro e pedido só com o arquivamento (a paridade se manteve). **Corrigido** nos dois lados: inciso arábico com a palavra ("inciso 2", "inc. 3", "inciso 1º"); número solto continua sem inciso. 6 casos novos no `test_consulta.py` e 4 no arquivo de paridade, gerados pelo pipeline.
- O e-mail, gerado localmente para este caso, diz "Protocole… até 28/10/2026". A peça trouxe de novo o enchimento sobre o art. 281-A (menor já registrado).

Suítes: 82 testes de front e Edge, 239 do pipeline, 25 do `test_consulta.py`. O teste ponta a ponta precisa ser refeito (Task 9, no `PENDENCIAS.md`).

**Arquivos:** `CTB-compilado_files/{consulta.py,tests/test_consulta.py}`, `src/lib/diagnostico.ts`, `tests/compartilhados/velocidade.json`, `pipeline/{tentativas,test_tentativas,worker}.py`, `CLAUDE.md`, `PENDENCIAS.md`.

## Sessão de 09/10/2026 — Teste ponta a ponta pelo questionário: aprovado

A segunda rodada de 08/10 (`CASO_24a37eb2…`) chegou a `completed` e ao e-mail, mas o pedido saiu só com o arquivamento: o uvicorn do Windows não tinha sido reiniciado depois das correções (os `.pyc` em `pipeline/__pycache__/` mostravam o `worker` de 07/10 e nenhum `tentativas`). O uvicorn **não recarrega sozinho** — e o `consulta.py` só é compilado na primeira peça (`carregar_ctb` é preguiçoso), então o `.pyc` dele não serve de prova antes disso.

Com o pipeline reiniciado e túnel novo (`mix-stream-wireless-ideas.trycloudflare.com`, publicado em `DISPATCH_PIPELINE_URL`), o teste `CASO_228701e6…` (defesa prévia, "Artigo 218, inciso 2, do CTB", 80/91/84, "Sim, eu dirigia", data-limite 28/10/2026, sem versão) passou de ponta a ponta: pago, `completed`, dispatch `sent`, PDF de 2 páginas registrado e e-mail `delivered` na Resend, ~20 s entre o formulário e o envio. O PDF traz o percentual calculado pelo código (5,0% sobre a considerada), aponta a inconsistência com o inciso II e pede, nesta ordem: a) o arquivamento por inconsistência (art. 281, § 1º, I), b) subsidiariamente a desclassificação para o art. 218, I, c) subsidiariamente a advertência do art. 267. Endereçamento à Autoridade de Trânsito, data do fecho em branco, sem o enchimento do art. 281-A desta vez.

**Fechamento (Task 9 do plano do questionário):** suítes verdes antes do merge (82 de front e Edge, 239 do pipeline, 47 do parser do CTB) e build limpo; `feat/questionario-triagem` entrou na `main` por fast-forward e a branch local foi apagada. O `git push` do WSL voltou 403 (o token do `gh` não tem escrita no repositório): o push da `main` fica com o Klaus.

**Limpeza, com autorização do Klaus:** os sete casos de teste (`CASO_cfc1b0f7…`, `CASO_a736dc94…`, `CASO_52a22149…`, `CASO_608d9541…`, `CASO_7a1c2dac…`, `CASO_24a37eb2…`, `CASO_228701e6…`) eram todas as linhas das tabelas do fluxo. Os `form_submissions` e o `radar_consultas_log` dos seis primeiros já tinham sido apagados à mão pelo editor SQL às 17:22, e no mesmo minuto o `DELETE` em `dispatches` falhou duas vezes, barrado pela chave de `generated_documents` (`ON DELETE RESTRICT`). O resto saiu na ordem das chaves, `generated_documents` → `dispatches` → `radar_consultas_log` → `form_submissions` → `stripe_sessions`: 5 + 5 + 1 + 1 + 7 linhas, e as cinco tabelas conferidas com zero. Os 5 PDFs desses casos saíram do bucket; ficaram duas pastas órfãs de testes antigos (no `PENDENCIAS.md`).

**Arquivos:** `PENDENCIAS.md`, `PROGRESSO.md`.

## Sessão de 09/10/2026 — Entrega única ao pipeline

Spec `docs/superpowers/specs/2026-10-09-entrega-unica-ao-pipeline-design.md`, plano `docs/superpowers/plans/2026-10-09-entrega-unica-ao-pipeline.md`. Resolve as duas lacunas do teste na nuvem de 02/10/2026.

- **Banco:** `reservar_entrega(p_case_id)` confere o pagamento pela sessão do caso, passa o formulário de `pending` a `generating` (a trava) e cria ou reaproveita o dispatch; `devolver_entrega(p_dispatch_key)` desfaz quando o POST falha. `attempt_dispatch` saiu. As duas funções só executam com a service role. 29 testes pgTAP e uma prova de concorrência com dois `psql`.
- **Edge:** `supabase/functions/_shared/entrega.ts` (reserva → POST assinado com tempo-limite de 10 s → devolução), usado pela `form-submit` (503 na falha; o reenvio idêntico tenta de novo) e pela `stripe-webhook` (entrega quando a sessão está paga, mesmo num evento reenviado; 500 na falha, e o Stripe reenvia). O `stripe_session_id` do navegador é ignorado.
- **Formulário:** não exige mais a sessão no `localStorage` (quem abre o link em outro aparelho consegue enviar) e tem mensagem própria para o 503. O Express lê a sessão pelo `case_id`.

**Arquivos:** `supabase/migrations/20261009000000_entrega_unica.sql`, `supabase/tests/{entrega_test.sql,entrega_concorrencia.sh}`, `supabase/functions/_shared/{entrega,entrega.test}.ts`, `supabase/functions/stripe-webhook/{index,pagamento,pagamento.test}.ts`, `supabase/functions/form-submit/index.ts`, `src/lib/{falhaDoEnvio,falhaDoEnvio.test}.ts`, `src/pages/Form.tsx`, `src/integrations/supabase/types.ts`, `server/src/index.ts`, `package.json`, `CLAUDE.md`, `PENDENCIAS.md`.

**Falta:** publicar e os três testes ponta a ponta (no `PENDENCIAS.md`).

## Sessão de 11/10/2026 — Entrega única publicada e testada de ponta a ponta

O Klaus publicou (`db push`, depois `functions deploy form-submit` e `stripe-webhook`). Conferido em produção: migration `20261009000000_entrega_unica` aplicada, `reservar_entrega` e `devolver_entrega` com `EXECUTE` só para a `service_role` (`anon` e `authenticated` sem), `attempt_dispatch` removida, e o código publicado da `stripe-webhook` (v69) já com as correções da revisão final. Os três testes da spec (§6), na sandbox:

1. **Caso preso (`CASO_2286e251…`):** com o endpoint do webhook desativado, pagamento e formulário → sessão `pending`, formulário `pending` com a sessão do caso, nenhum dispatch, log `nada_a_fazer origem=formulario`. O painel não oferece "Reenviar" para um evento que o endpoint desativado nunca tentou entregar: o evento real (`evt_1UPWRC…`) foi buscado na API da sandbox, assinado com o `STRIPE_WEBHOOK_SECRET` do `.env` e enviado à função → 200, `entregue origem=webhook` (202), PDF e e-mail em 18 s.
2. **Falha e nova tentativa (`CASO_9b5fb056…`):** com o uvicorn parado e o túnel no ar, o túnel respondeu 502 → `pipeline_recusou`, `devolvido: true`, formulário de volta a `pending`, dispatch `failed`, e a tela mostrou a mensagem do 503. Com o uvicorn de volta, o mesmo clique → `entregue` com a **mesma** `dispatch_key`, um PDF e um e-mail. O Klaus viu "dois e-mails": eram o deste caso e o do teste 1, que o Gmail juntou na mesma conversa pelo assunto igual — a Resend registra um envio por caso.
3. **Outro aparelho (`CASO_902226b1…`):** a URL de volta do Stripe aberta numa janela anônima, sem nada no `localStorage` → o formulário enviou, `entregue origem=formulario`, PDF e e-mail. O aviso do webhook chegou antes do formulário e saiu com `nada_a_fazer`, como deve.

O túnel mudou no meio (`intervals-exceed-weapon-thompson.trycloudflare.com`, publicado em `DISPATCH_PIPELINE_URL`).

**Arquivos:** `PENDENCIAS.md`, `PROGRESSO.md`, `CLAUDE.md`.

## Sessão de 12/10/2026 — RLS fechada para a chave anônima

Spec `docs/superpowers/specs/2026-10-12-rls-fechada-design.md`, plano `docs/superpowers/plans/2026-10-12-rls-fechada.md`. Antes, a `fix/entrega-unica` entrou na `main` por fast-forward (push do Klaus).

Levantamento em produção (11/10): as quatro tabelas do fluxo tinham a política `FOR ALL USING (true)` **sem `TO`** — vale para `public`, logo para a chave anônima, que vai no bundle do site —, e o padrão da Supabase dava todos os privilégios a `anon` e `authenticated`; `confirm_dispatch` (`SECURITY DEFINER`) era executável pela chave anônima; o radar era legível de propósito. Ninguém usava esse acesso: o site só usa a chave anônima para `supabase.auth` e chama as Edge Functions por `fetch`.

- **Migration `20261012000000_rls_fechada`:** políticas do fluxo só para a `service_role`, leitura pública do radar removida (decisão do Klaus: a consulta antes do pagamento, no projeto 2, passaria por uma Edge Function), `REVOKE ALL` de `anon`/`authenticated` nas nove tabelas, `confirm_dispatch` só para a `service_role`, e o privilégio padrão do `public` sem acesso para a chave anônima em tabela, sequência e função novas.
- **Teste:** `supabase/tests/rls_test.sql`, 53 asserções — a chave anônima e `authenticated` barradas (`42501`), a `service_role` lendo e gravando (um `UPDATE` em tabela com o gatilho de `updated_at` e um `INSERT` que calcula a coluna gerada do radar; o valor do gatilho não é conferido), as políticas, quatro varreduras do catálogo e o privilégio padrão.

**Arquivos:** `supabase/migrations/20261012000000_rls_fechada.sql`, `supabase/tests/rls_test.sql`, `CLAUDE.md`, `PENDENCIAS.md`, `PROGRESSO.md`.

**Publicada e conferida em produção** (o Klaus rodou o `db push`). Antes, os logs da API das 24 h anteriores mostraram 63 pedidos REST, todos com a chave `sb_secret` (36 do Deno, 27 do node) e nenhum com a chave anônima: ninguém perdeu acesso. Depois: migration aplicada, as quatro varreduras do teste vazias no catálogo de produção, as nove políticas só com `{service_role}`, `confirm_dispatch` só para `postgres` e `service_role`, e o privilégio padrão do `postgres` em tabela, sequência e função só com `postgres` e `service_role` (a falta da `service_role` na sequência nova é só do banco local). O privilégio padrão do `supabase_admin` continua dando acesso à chave anônima; fica de fora, porque as migrations rodam como `postgres` e o `supabase_admin` é da plataforma. Pela API, com a chave anônima do site: `form_submissions`, `radar_faixas` e `rpc/confirm_dispatch` responderam `42501` com HTTP 401. De ponta a ponta, na sandbox (`CASO_e7065caa…`): sessão `paid`, formulário `completed`, dispatch `sent`, PDF no bucket e documento `emailed`, 13 s entre o dispatch e o e-mail.

## Sessão de 13/10/2026 — Limpeza dos casos de teste

Com autorização do Klaus, saíram os quatro casos de teste da sandbox: `CASO_2286e251…`, `CASO_9b5fb056…`, `CASO_902226b1…` (entrega única) e `CASO_e7065caa…` (RLS fechada). Eram todas as linhas das tabelas do fluxo. O `CASO_2286e251…` já não tinha linha em `form_submissions` nem em `radar_consultas_log` antes da limpeza. Ordem das chaves: `generated_documents` e `dispatches` (4 + 4), `radar_consultas_log` (3), `form_submissions` (3) e `stripe_sessions` (4); as cinco tabelas conferidas com zero. Os 4 PDFs saíram do bucket pela API de Storage. Depois, também com autorização, saíram as duas pastas órfãs de testes antigos (`CASO_6b03e11a…` e `CASO_e1c924cc…`, sem linha em tabela nenhuma desde 09/10): o bucket `generated-recursos` está vazio.

**Arquivos:** `PENDENCIAS.md`, `PROGRESSO.md`.

## Sessão de 13/10/2026 — Rotação das chaves da Supabase (#12)

A chave impressa no transcript de 31/08 estava num `server/.env` que não existe mais, e não dava para saber se era a `sb_secret` em uso ou a `service_role` legada em JWT — a chave em uso não aparece em nenhum transcript guardado nesta máquina. As duas portas foram fechadas.

- **Secret key nova:** o Klaus criou uma secret key no painel e a pôs em `SUPABASE_SERVICE_ROLE_KEY` no `.env`; Express e uvicorn reiniciados; a antiga (`sb_secret_6vF7H…`) apagada. Conferido nos logs da API: o Express (por um dispatch assinado de caso inexistente, mandado pelo túnel) e as Edge Functions passaram a usar a nova (`sb_secret_TdWZh…`). **As Edge Functions trocaram sozinhas:** o `SUPABASE_SERVICE_ROLE_KEY` que a plataforma injeta acompanha a secret key do projeto, sem `secrets set` nem deploy.
- **Chaves legadas desligadas:** `VITE_SUPABASE_ANON_KEY` passou a guardar a publishable key (`sb_publishable_…`) no `.env` e no `.env.production` (o nome da variável e o código não mudaram); antes de desligar, a `form-submit` aceitou a publishable no `Authorization: Bearer` (as três funções têm `verify_jwt = false`) e o Auth respondeu 200. Desligadas no painel às 22:56 UTC: a `anon` antiga volta `Legacy API keys are disabled`; a publishable, a secret nova, a `form-submit` e o Express seguem funcionando. Reversível no painel.
- Os `.env.example` e `.env.production.example` passaram a mostrar os formatos novos.

Visto no caminho: o `ORIGIN_WHITELIST` publicado na nuvem aceita `http://localhost:4173` e recusa `http://localhost:8080`, que o `.env` permite.

**Arquivos:** `.env.example`, `.env.production.example`, `CLAUDE.md`, `PENDENCIAS.md`, `PROGRESSO.md` (e os `.env` e `.env.production`, fora do git).
