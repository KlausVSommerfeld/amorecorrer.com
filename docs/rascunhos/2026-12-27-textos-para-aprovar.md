# Textos para aprovar

**Rascunho de 27/12/2026. Nada disto está no site.** A parte de privacidade precisa da leitura de um advogado antes do lançamento.

---

## 1. Home: "Como funciona"

O texto atual começa pelo pagamento e diz que só o formulário depende do cliente. O fluxo hoje começa pela foto.

**Linha de cima:** Da notificação ao protocolo

**Introdução:** Cinco etapas, sem cadastro. Você responde e confere; a redação fica com a gente.

| | Título | Texto |
|---|---|---|
| 01 | Notificação | Fotografe a notificação ou envie o PDF. A leitura preenche os dados, e você confere. Se preferir, digite tudo. |
| 02 | Perguntas | Cinco perguntas rápidas sobre o caso. No fim, você vê o que a defesa vai pedir, antes de pagar. |
| 03 | Pagamento | Você paga R$ 19,99 no Stripe e volta direto para o formulário. |
| 04 | Conferência | Você completa os seus dados e confere os do auto. |
| 05 | Entrega | A IA redige a peça com base no CTB, e o PDF chega no seu e-mail para revisar, assinar e protocolar. |

O preço da etapa 03 continua acompanhando a promoção, como hoje.

---

## 2. Privacidade: o que falta dizer

A política não menciona a inteligência artificial nem o envio de dados para fora do país. Proponho três mudanças.

**Seção 2, item novo (2.4 Imagem da notificação):**

> Se você enviar uma foto ou o PDF da notificação, usamos a imagem só para ler os campos e preencher o formulário. Nós não guardamos a imagem.

**Seção 5, na lista de compartilhamento:**

> **DeepSeek (inteligência artificial):** para ler a imagem da notificação, quando você a envia, e para redigir a peça. Recebe a imagem, os dados do auto e o seu relato.

**Seção nova, "Transferência internacional":**

> Alguns dos serviços que usamos ficam fora do Brasil. O banco de dados e os arquivos ficam nos Estados Unidos. A DeepSeek, que lê a notificação e redige a peça, informa que trata e guarda dados na China. Se você não quiser que a imagem da notificação seja enviada, pode preencher os dados à mão. A redação da peça depende desse envio: sem ele, não conseguimos prestar o serviço.

**Aviso na página da foto** (hoje: "A imagem é enviada a um serviço de inteligência artificial só para ler os campos, e não é guardada."):

> A imagem é enviada à DeepSeek, um serviço de inteligência artificial na China, só para ler os campos. Nós não guardamos a imagem.

O texto atual afirma que a imagem "não é guardada". Isso vale para nós, mas não podemos garantir pela DeepSeek.

---

## 3. Uma mudança que recomendo antes de publicar o texto

**Hoje mandamos à DeepSeek mais do que ela precisa.** Na redação da peça vão também CPF, CNH, telefone, e-mail, endereço e CEP. Só que a qualificação e a assinatura são escritas pelo nosso código, não pela IA.

Proponho parar de enviar esses seis campos. O texto da seção 5 acima, que só cita imagem, dados do auto e relato, **só fica verdadeiro depois dessa mudança** e de tirar também o nome.

- **Risco:** pequeno, mas a peça muda quando o prompt muda. Precisa de uma rodada de teste com dados fictícios, como as anteriores.
- **Limite:** o relato pode trazer dados pessoais que o próprio cliente escreveu, e a foto da notificação traz nome e endereço.

---

## 4. Para o advogado

1. A base legal para enviar dados à China (LGPD, art. 33, e Resolução CD/ANPD nº 19/2024, que traz as cláusulas-padrão). Não sei se a DeepSeek aceita assinar essas cláusulas.
2. A DeepSeek não parece publicar um prazo de retenção nem um compromisso de não usar os dados em treinamento. Li isso em resumos de busca, não no contrato: precisa ser conferido nos termos da API.
3. A guarda dos registros sem prazo, até o cliente pedir a exclusão.
4. A seção 7 promete "criptografia em repouso", "monitoramento" e "backups seguros". Convém prometer só o que estiver confirmado.

Se a resposta sobre a China for ruim, dá para trocar de provedor de IA. Seria outro projeto, com novas rodadas de teste.
