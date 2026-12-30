/** As duas peças que o produto redige. O `valor` vai para `especie_documento` e
 *  tem de bater byte a byte com DEFESA_PREVIA e RECURSO_JARI de pipeline/peca.py
 *  (`estagios.test.ts` confere): é por ele que a peça escolhe o destinatário. */
export const DEFESA_PREVIA = 'Notificação de autuação — defesa prévia'
export const RECURSO_JARI = 'Notificação de penalidade — recurso à JARI'

export const ESTAGIOS = [
  {
    valor: DEFESA_PREVIA,
    nome: 'Defesa da autuação',
    descricao:
      'O papel diz "notificação de autuação". A multa ainda não foi aplicada e a peça vai para o próprio órgão autuador.'
  },
  {
    valor: RECURSO_JARI,
    nome: 'Recurso à JARI',
    descricao:
      'O papel diz "notificação de penalidade" e traz o valor a pagar. A peça vai para a Junta Administrativa de Recursos de Infrações.'
  }
] as const

/** Na defesa prévia ainda não há notificação de penalidade: o campo some do formulário,
 *  e o que tiver ficado nele (de um rascunho ou da troca de estágio) não conta nem é enviado. */
export const notificacaoDePenalidade = (estagio: string, numero: string) =>
  estagio === RECURSO_JARI ? numero.trim() : ''

/** Dita a regra dos identificadores num lugar só: dica e erro do formulário leem daqui. */
export const regraDosIdentificadores = (estagio: string) =>
  estagio === RECURSO_JARI
    ? 'Preencha ao menos um destes três: nº do auto, nº da notificação ou o RENAINF do bloco anterior.'
    : 'Preencha ao menos um destes dois: nº do auto ou o RENAINF do bloco anterior.'

/** Tela de prazo vencido do questionário: o título é o `h1` da página, que recebe o foco e é lido ao abrir a tela. */
export const tituloDoPrazoVencido = (estagio: string) =>
  estagio === RECURSO_JARI
    ? 'O prazo para recorrer à JARI passou.'
    : 'O prazo da defesa prévia passou, mas o processo não acabou.'
