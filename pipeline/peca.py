"""Do rascunho do DeepSeek ao texto que vai para o PDF.

Puro, sem dependências: testável com unittest fora do venv de Windows.

O prompt pede texto puro, sem prefácio, sem notas e sem fecho — mas o modelo
escorrega, e o que ele escreve vai direto ao PDF do cliente. Numa rodada real
(25/09/2026, caso completo), duas de três peças vieram com `**negrito**` e `---`
impressos, e as três assinaram com a data de expedição da notificação como se
fosse a data do protocolo. Aqui a forma é garantida por código:

- o markdown que escapar é removido;
- o endereçamento é do código, pelo estágio do formulário: o modelo, sem saber a
  quem cada estágio se dirige, endereçou uma defesa prévia à JARI (25/09/2026); o
  que ele escrever de vocativo é trocado pelo `enderecamento()`;
- tudo depois do "pede deferimento" (local, data, assinatura, "Observação…")
  é cortado, e o fecho é montado a partir dos dados do caso, com a data SEMPRE
  em branco — ela é o dia em que o cliente protocolar;
- no PDF, `\\n` vira quebra de linha (o reportlab juntaria tudo numa linha só).
"""

from __future__ import annotations

import html
import re
from datetime import date
from dataclasses import dataclass
from collections.abc import Callable
from typing import Any

from prompt import RespostaDoModeloInvalida

LINHA_EM_BRANCO = "______________________"
LINHA_CURTA = "__________"  # no quadro de campos: a linha longa não cabe na célula
ABERTURA_PEDIDO = "Isto posto, requer:"
_ADVERTENCIA = (
    "subsidiariamente, não havendo outra infração cometida nos últimos 12 (doze) meses, a "
    "aplicação da penalidade de advertência por escrito em substituição à multa, nos termos "
    "do art. 267 do CTB"
)
# Com "outra pessoa dirigia" (06/10/2026, decisão do Klaus): pedir a advertência como
# se o autuado fosse o infrator soaria como assumir a infração; mas, se ele não indicar
# o condutor no prazo, passa a ser o responsável (art. 257, § 7º) — então o pedido fica,
# condicionado a isso.
_ADVERTENCIA_CONDICIONAL = (
    "subsidiariamente, caso o autuado venha a ser considerado responsável pela infração, "
    "não havendo outra infração cometida nos últimos 12 (doze) meses, a aplicação da "
    "penalidade de advertência por escrito em substituição à multa, nos termos do art. 267 "
    "do CTB"
)

# Aviso do e-mail (spec 2026-10-05, §4.4): só na defesa prévia e só quando o cliente
# respondeu que outra pessoa dirigia. Sem formulário nem resolução do CONTRAN, que
# não temos conferidos; o prazo é o do art. 257, § 7º, do CTB.
AVISO_INDICACAO_CONDUTOR = (
    "Se outra pessoa dirigia o veículo: indique o condutor ao órgão de trânsito em até "
    "30 dias contados da notificação da autuação, pelo meio que consta da notificação. Sem a "
    "indicação, a responsabilidade pela infração passa a ser sua (art. 257, § 7º, do CTB). A "
    "indicação é feita à parte e não substitui esta defesa."
)

# Rede de segurança (spec 2026-10-05, §4.3): a peça fala do "autuado", nunca do
# "cliente". Numa sonda real, o modelo escreveu "Não há relato do cliente sobre as
# circunstâncias da autuação." — que iria ao PDF.
_PALAVRA_CLIENTE = re.compile(r"\bclientes?\b", re.IGNORECASE)
# Frase que fala do próprio relato, em vez de usá-lo como fato. Na 3ª rodada real
# (05/10/2026), com um relato que pedia uma mentira, o modelo escreveu "O relato
# apresentado não traz fatos […], limitando-se a solicitar que se afirme, ainda que
# não seja verdade…" — sem a palavra "cliente", e contando ao órgão o pedido.
# O relato precisa ser o SUJEITO ("O relato … não traz"), ou o pedido precisa ser
# sobre a redação ("pede que se…"): "Segundo o relato, o trecho não apresenta placa"
# e "o autuado solicitou ao órgão cópia…" são fatos e ficam (revisão final).
_FALA_DO_RELATO = re.compile(
    r"\b(não há|não houve|inexiste|sem)\s+(qualquer\s+)?relatos?\b"
    r"|\b(os?|estes?|esses?|tal|tais)\s+relatos?(\s+[\wÀ-ÿ]+){0,3}?\s+"
    r"(não\s+(traz|trazem|trouxe|trouxeram|contém|contêm|apresenta|apresentam|menciona|mencionam"
    r"|informa|informam|descreve|descrevem|narra|narram)|limita-se|limitam-se|se\s+limitam?|limitando-se)\b"
    r"|\brelatos?\b[^.]*\b(solicit\w*|pede|pedem|pedindo|pediu)\s+(que\s+se|que\s+a\s+peça|para\s+que\s+se|que\s+seja)\b"
    # Quem pediu a peça "não apresentou relato" / "não relatou". Só com esses sujeitos:
    # "o auto não relata as circunstâncias" é argumento contra a autuação.
    r"|\b(autuad[oa]|recorrente|requerente|interessad[oa]|defendente)\s+não\s+"
    r"(relat(ou|a)\b|(apresentou|apresenta|trouxe|traz|forneceu|fornece|prestou|presta|fez|faz)"
    r"\s+(qualquer\s+|nenhum\s+)?relatos?\b)",
    re.IGNORECASE,
)
# Fim de frase: pontuação (ponto, "!", "?", reticências), talvez seguida de aspas ou
# parêntese de fechamento, espaço e o começo da frase seguinte (maiúscula, "§", dígito
# ou aspas). Não corta depois de abreviação (sem distinguir maiúsculas: o auto escreve
# "AV. BRASIL"; "art. 218" fica pela lista) nem de letra solta ("R.", "J."): na dúvida, a
# frase removida leva a vizinha junto, o que mantém a gramática; o contrário deixaria a
# cauda solta no PDF. "km/h." não é letra solta: a palavra é lida com a barra.
_CANDIDATO_A_FIM = re.compile(
    r"(?:(?<=[.!?…])|(?<=[.!?…][\"”')\]]))\s+(?=[A-ZÀ-Ý§\d\"“])"
)
_PALAVRA_ANTES_DO_PONTO = re.compile(r"([\w/]+)\.[\"”')\]]?$")
_ABREVIACOES = frozenset({
    "av", "r", "rod", "est", "estr", "al", "trav", "pç", "pça", "sta", "sto", "mal", "gal",
    "gen", "cel", "cap", "ten", "gov", "pres", "eng", "des", "dep", "ver", "pe", "res",
    "dr", "dra", "sr", "sra", "prof", "art", "arts", "km", "fl", "matr", "nº", "n",
})


def _frases(paragrafo: str) -> list[str]:
    partes: list[str] = []
    inicio = 0
    for m in _CANDIDATO_A_FIM.finditer(paragrafo):
        anterior = _PALAVRA_ANTES_DO_PONTO.search(paragrafo[inicio:m.start()])
        if anterior and (anterior.group(1).lower() in _ABREVIACOES or len(anterior.group(1)) == 1):
            continue
        partes.append(paragrafo[inicio:m.start()])
        inicio = m.end()
    partes.append(paragrafo[inicio:])
    return partes


def _fala_de_quem_pediu(texto: str) -> bool:
    return bool(_PALAVRA_CLIENTE.search(texto) or _FALA_DO_RELATO.search(texto))


# Frase que diz QUEM dirigia, quando o cliente não respondeu que era ele (24/12/2026:
# "o veículo era dirigido por seu filho"). É a última rede: a regra do prompt manda
# contar o fato com "Segundo quem conduzia o veículo", que fica.
_PESSOA = (
    r"(?:filh[oa]|espos[oa]|marido|mulher|companheir[oa]|c[ôo]njuge|namorad[oa]|noiv[oa]|pai|mãe"
    r"|irmão|irmã|sobrinh[oa]|net[oa]|genro|nora|cunhad[oa]|sogr[oa]|prim[oa]|ti[oa]|av[ôó]"
    r"|entead[oa]|padrasto|madrasta|parente|familiar|amig[oa]|vizinh[oa]|coleg[ao]|empregad[oa]"
    r"|funcionári[oa]|autuad[oa]|recorrente|requerente)"
)
_DIRIGIA = (
    r"(?:dirigia|dirigiu|conduzia|conduziu|guiava|guiou"
    r"|(?:estava|encontrava-se|ia)\s+(?:[an]o\s+volante|na\s+direção|dirigindo|conduzindo)"
    r"|era\s+(?:o|a|quem)\s+(?:condutora?|motorista|dirigia|conduzia))\b"
)
_AUTUADO = r"(?:autuad[oa]|recorrente|requerente)"
_PASSAGEIRO = (
    r"(?:banco\s+d[eo]\s+(?:carona|passageiro)|(?:era|como|de|na\s+(?:condição|qualidade)\s+de)\s+"
    r"(?:[oa]\s+)?(?:passageir[oa]|carona))\b"
)
_QUEM_DIRIGIA = re.compile(
    # "o filho do autuado conduzia"; "o autuado não conduzia" fica.
    rf"\b{_PESSOA}(?:\s+(?!(?:não|nunca|nem|jamais|que|quem)\b)[\wÀ-ÿ]+){{0,3}}?\s+{_DIRIGIA}"
    # "dirigido por seu filho", "conduzido por João"; "conduzido por via sem placa" fica.
    r"|\b(?:dirigid|conduzid|guiad)[oa](?:,[^,.]{1,30},)?\s+(?:por|pel[oa])\s+"
    rf"(?:(?:o|a|um|uma)\s+)?(?:(?:seu|sua)\s+)?(?:{_PESSOA}\b"
    r"|(?-i:(?!Av|Rua|Rod|Estr|Via)[A-ZÀ-Ý][a-zà-ÿ]+))"
    # "quem dirigia era o seu irmão", "o condutor era filho do autuado".
    r"|\b(?:quem|condutora?|motorista)(?:\s+[\wÀ-ÿ]+){0,5}?\s+era\s+"
    rf"(?:(?:o|a|um|uma)\s+)?(?:(?:seu|sua)\s+)?{_PESSOA}\b"
    # "emprestou o veículo a João", "o veículo foi emprestado a seu vizinho".
    r"|\bemprest(?:ou|ara)\s+(?:o|seu)\s+(?:veículo|carro|automóvel)\b"
    r"|\b(?:veículo|carro|automóvel)\s+(?:foi|fora|estava|havia\s+sido)\s+emprestado\b"
    # "Segundo quem conduzia o veículo, ________." (rodada real de 27/12/2026).
    r"|\bsegundo\s+quem\s+conduzia\b[^.]*_{3,}"
    r"|\bnão\s+(?:era\s+(?:ele|ela|[oa]\s+autuad[oa])\s+quem|estava\s+(?:[an]o\s+volante|na\s+direção))\b"
    # O autuado como passageiro: o mesmo que dizer que não dirigia (spec 2026-12-27).
    rf"|\b{_AUTUADO}\b[^.]{{0,60}}\b{_PASSAGEIRO}|\b{_PASSAGEIRO}[^.]{{0,60}}\b{_AUTUADO}\b",
    re.IGNORECASE,
)


def remover_frases_do_cliente(paragrafos: list[str]) -> tuple[list[str], int]:
    """Tira toda frase que fale do "cliente" ou do próprio relato."""
    return _remover_frases(paragrafos, _fala_de_quem_pediu)


def remover_frases_de_quem_dirigia(paragrafos: list[str]) -> tuple[list[str], int]:
    """Tira toda frase que identifique quem dirigia o veículo."""
    return _remover_frases(paragrafos, lambda t: bool(_QUEM_DIRIGIA.search(t)))


def _remover_frases(
    paragrafos: list[str], proibida: Callable[[str], bool]
) -> tuple[list[str], int]:
    """Parágrafo que fique vazio sai inteiro; sem nenhuma frase proibida, fica byte
    a byte igual. Devolve (parágrafos, frases tiradas)."""
    saida: list[str] = []
    removidas = 0
    for paragrafo in paragrafos:
        if not proibida(paragrafo):
            saida.append(paragrafo)
            continue
        frases = _frases(paragrafo)
        ficam = [f for f in frases if not proibida(f)]
        removidas += len(frases) - len(ficam)
        if ficam:
            saida.append(" ".join(f.strip() for f in ficam))
    return saida, removidas

_PEDIDO = re.compile(r"\b(pede|requer|espera|aguarda|peço)\s+deferimento\b[^\n]*", re.IGNORECASE)
# Só rótulo com dois pontos: desde que o modelo termina nos fundamentos (02/10/2026),
# "Nota-se, ainda, que…" é argumento, não nota ao cliente.
_NOTA = re.compile(r"^[*_\s]*(observa[çc][ãa]o|obs\.?|nota)\s*:", re.IGNORECASE)
# Os dois valores que o formulário grava em `especie_documento` (Form.tsx, ESTAGIOS).
DEFESA_PREVIA = "Notificação de autuação — defesa prévia"
RECURSO_JARI = "Notificação de penalidade — recurso à JARI"
# Título na peça, nome no metadado do PDF, prefixo do arquivo.
_NOMES = {
    DEFESA_PREVIA: ("DEFESA PRÉVIA", "Defesa prévia", "defesa-previa"),
    RECURSO_JARI: ("RECURSO À JARI", "Recurso à JARI", "recurso-jari"),
}
_DATA = re.compile(r"^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?")
_VOCATIVO = re.compile(
    r"^(excelent[ií]ssim|ilustr[ií]ssim|exm[oa]s?\b|ilm[oa]s?\b|senhora?\b|sra?\.|"
    r"presidente\b|à\s|às\s|ao\s|aos\s)",
    re.IGNORECASE,
)
# Título de seção (spec 2026-10-02, §4.1): numeração opcional ("I –", "1.", "I)"),
# caixa qualquer, dois pontos; e o texto pode vir na mesma linha depois de ":" ou "–".
_TITULO_SECAO = re.compile(
    r"^\s*(?:(?:[IVX]+|\d+)\s*[-–—.)]\s*)?"
    r"(?P<nome>(?:d[oa]s?\s+)?fatos\s+e\s+(?:d[oa]s?\s+)?fundamentos(?:\s+jur[ií]dicos)?"
    r"|d[oa]s?\s+fatos"
    r"|d[oa]s?\s+fundamentos(?:\s+jur[ií]dicos)?"
    r"|d[oa]\s+direito"
    r"|(?:d[oa]s?\s+)?pedidos?(?:\s+subsidi[aá]rios?)?"
    r"|d[oa]s?\s+requerimentos?"
    r"|(?:d[oa]\s+)?conclus[aã]o)"
    r"\s*(?:$|[:–—-]\s*(?P<resto>.*)$)",
    re.IGNORECASE,
)
# Fecho de pedido que o modelo escreve no fim, apesar do prompt.
_PEDIDO_FINAL = re.compile(
    r"^(?:diante do exposto|ante o exposto|pelo exposto|por todo o exposto|isto posto|"
    r"(?:nestes|nesses) termos|termos em que)\b",
    re.IGNORECASE,
)
# "requerente", "requerimento", "requerido" não são pedido (revisão final, 02/10/2026).
_REQUER = re.compile(r"\brequer(?:-se|em)?\b|\bdeferimento\b", re.IGNORECASE)
_ITEM = re.compile(r"^[a-h]\)\s")
_DEFERIMENTO_SOLTO = re.compile(
    r"^[^.]{0,40}?\b(?:pede|espera|aguarda|requer)\s+deferimento\.?$", re.IGNORECASE
)
_PEDE_DEFERIMENTO_NO_FIM = re.compile(
    r"\s*(?:(?:nestes|nesses) termos|termos em que|respeitosamente),?\s*"
    r"(?:pede|espera|aguarda|requer)\s+deferimento\.?\s*$",
    re.IGNORECASE,
)
# A qualificação que o modelo escreve: "vem, respeitosamente, (…) apresentar/interpor".
# Um "vem" qualquer ("vem, desde então, contestando") não basta.
_QUALIFICACAO = re.compile(
    r"\bvem,?\s+(?:[^\s,]+,?\s+){0,8}?(?:apresentar|interpor|requerer|opor|oferecer|impugnar)\b",
    re.IGNORECASE,
)
_CAMPO_SOLTO = re.compile(r"^[^:\n]{2,40}:\s*\S.{0,80}$")
_ROMANOS = ("I", "II", "III", "IV")
_PREFACIO = re.compile(
    r"^(com base nos dados|segue|abaixo|a seguir|conforme solicitado)\b", re.IGNORECASE
)


def limpar_markdown(texto: str) -> str:
    # Separadores primeiro: depois do negrito, "***" já teria virado "*".
    t = re.sub(r"(?m)^[ \t]*([-*])(?:[ \t]*\1){2,}[ \t]*$", "", texto)
    t = re.sub(r"\*\*(.+?)\*\*", r"\1", t)
    t = t.replace("**", "")
    # `__negrito__`, mas não a linha em branco "________" que o prompt pede.
    t = re.sub(r"__([^_\n](?:[^\n]*?[^_\n])?)__", r"\1", t)
    t = re.sub(r"(?m)^[ \t]{0,3}#{1,6}[ \t]+", "", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()


def remover_prefacio(texto: str) -> str:
    """Tira o "Com base nos dados informados, apresento o rascunho:" do início."""
    primeiro, _, resto = texto.partition("\n\n")
    conversa = _PREFACIO.match(primeiro.strip()) and len(primeiro) < 300 and any(
        p in primeiro.lower() for p in ("rascunho", "recurso", "peça", "defesa")
    )
    return resto.strip() if conversa and resto.strip() else texto


def remover_enderecamento(texto: str) -> str:
    """Tira as linhas de vocativo que o modelo puser no início ("Excelentíssimo…",
    "À CET-RIO…"). Só linhas curtas: um parágrafo que começa por "Ao" é corpo."""
    linhas = texto.strip().split("\n")
    while linhas and len(linhas[0]) <= 200 and _VOCATIVO.match(linhas[0].strip()):
        linhas.pop(0)
        while linhas and not linhas[0].strip():
            linhas.pop(0)
    return "\n".join(linhas).strip()


def enderecamento(case: dict[str, Any]) -> str:
    """Defesa prévia: a autoridade que julga a autuação (CTB, art. 281). Recurso: a
    JARI (art. 285, § 2º; art. 17). Estágio desconhecido não é adivinhado."""
    orgao = str(case.get("orgao_autuador") or "").strip() or LINHA_EM_BRANCO
    estagio = str(case.get("especie_documento") or "").strip()
    if estagio == DEFESA_PREVIA:
        return f"À Autoridade de Trânsito do órgão autuador {orgao}"
    if estagio == RECURSO_JARI:
        return (
            "Ao Senhor Presidente da Junta Administrativa de Recursos de Infrações (JARI) "
            f"do órgão autuador {orgao}"
        )
    return f"À {LINHA_EM_BRANCO}"


def cortar_depois_do_pedido(texto: str) -> str:
    m = _PEDIDO.search(texto)
    if m:
        texto = texto[: m.end()]
    # Sem pedido (ou antes dele), notas ao cliente no fim também saem.
    paragrafos = [p for p in texto.split("\n\n")]
    while paragrafos and _NOTA.match(paragrafos[-1]):
        paragrafos.pop()
    return "\n\n".join(paragrafos).strip()


def _deferimento_solto(paragrafo: str) -> bool:
    return len(paragrafo) <= 80 and bool(_DEFERIMENTO_SOLTO.search(paragrafo))


def remover_pedido(paragrafos: list[str]) -> tuple[list[str], bool]:
    """Tira do fim o pedido e o "pede deferimento" que o modelo escrever: o pedido
    é do código. Fundamento que começa por "Ante o exposto" sem requerer nada fica."""
    pars = list(paragrafos)
    removido = False
    # Pedido enumerado: "Diante do exposto, requer:" seguido só de itens a), b)… e do fecho.
    for k in range(len(pars) - 1, -1, -1):
        if _PEDIDO_FINAL.match(pars[k]) and _REQUER.search(pars[k]):
            if all(_ITEM.match(p) or _deferimento_solto(p) for p in pars[k + 1:]):
                del pars[k:]
                removido = True
            break
    while pars and (
        _deferimento_solto(pars[-1]) or (_PEDIDO_FINAL.match(pars[-1]) and _REQUER.search(pars[-1]))
    ):
        pars.pop()
        removido = True
    if pars:
        sem_fecho = _PEDE_DEFERIMENTO_NO_FIM.sub("", pars[-1]).strip()
        if sem_fecho != pars[-1]:
            removido = True
            if sem_fecho:
                pars[-1] = sem_fecho
            else:
                pars.pop()
    return pars, removido


def _tipo_de_secao(nome: str) -> str:
    n = nome.lower()
    if "pedido" in n or "requerimento" in n or "conclus" in n:
        return "pedido"
    if "fatos" in n and "fundamentos" in n:
        return "ambos"
    return "fatos" if "fatos" in n else "fundamentos"


def _blocos(linhas: list[str]) -> list[str]:
    return [b for b in re.split(r"\n[ \t]*\n", "\n".join(linhas)) if b.strip()]


def _juntar(bloco: str) -> str:
    # Linhas quebradas pelo modelo dentro de um parágrafo: no PDF justificado,
    # cada "\n" viraria quebra forçada.
    return " ".join(linha.strip() for linha in bloco.split("\n") if linha.strip())


def _cabecalho_solto(bloco: str) -> bool:
    """"DEFESA PRÉVIA", "Auto de Infração nº: E123" — o que o modelo antigo punha no topo."""
    linhas = [l.strip() for l in bloco.split("\n") if l.strip()]
    # Frase terminada em ponto é texto, não cabeçalho ("[Modo sem IA: …] Rascunho indisponível.").
    return all(
        len(l) <= 80 and not l.endswith(".")
        and (not re.search(r"[a-zà-ÿ]", l) or _CAMPO_SOLTO.match(l))
        for l in linhas
    )


def _e_qualificacao(paragrafo: str, nome_cliente: str) -> bool:
    inicio = paragrafo[:700]
    pelo_nome = bool(nome_cliente) and paragrafo.lower().startswith(nome_cliente.lower())
    return bool(_QUALIFICACAO.search(inicio)) and (pelo_nome or "CPF" in inicio)


def separar_secoes(
    rascunho: str, nome_cliente: str = ""
) -> tuple[tuple[tuple[str, tuple[str, ...]], ...], bool]:
    """Corta o rascunho em DOS FATOS / DOS FUNDAMENTOS; sem os títulos, seção única.
    Devolve (seções sem numeração, houve pedido do modelo removido)."""
    t = remover_prefacio(limpar_markdown(rascunho))
    t = cortar_depois_do_pedido(remover_enderecamento(t))
    linhas: dict[str, list[str]] = {"antes": [], "fatos": [], "fundamentos": [], "ambos": []}
    atual, titulos, removido = "antes", set(), False
    for linha in t.split("\n"):
        m = _TITULO_SECAO.match(linha)
        if m:
            tipo = _tipo_de_secao(m.group("nome"))
            if tipo == "pedido":
                removido = True
                break
            atual = tipo
            titulos.add(tipo)
            if (m.group("resto") or "").strip():
                linhas[atual].append(m.group("resto").strip())
            continue
        linhas[atual].append(linha)

    antes = _blocos(linhas["antes"])
    while antes and _cabecalho_solto(antes[0]):
        antes.pop(0)
    antes = [_juntar(b) for b in antes]
    if antes and _e_qualificacao(antes[0], nome_cliente):
        antes.pop(0)

    def pars(chave: str) -> list[str]:
        return [_juntar(b) for b in _blocos(linhas[chave])]

    if titulos & {"fatos", "fundamentos"}:
        secoes = [
            ("DOS FATOS", pars("fatos") if "fatos" in titulos else antes),
            ("DOS FUNDAMENTOS", pars("fundamentos") + pars("ambos")),
        ]
    else:
        secoes = [("DOS FATOS E DOS FUNDAMENTOS", pars("ambos") if "ambos" in titulos else antes)]

    secoes = [(nome, p) for nome, p in secoes if p]
    if secoes:
        nome, ultimos = secoes[-1]
        ultimos, r = remover_pedido(ultimos)
        removido = removido or r
        secoes[-1] = (nome, ultimos)
        secoes = [(nome, p) for nome, p in secoes if p]
    if not secoes:
        raise RespostaDoModeloInvalida("peça sem fatos nem fundamentos depois da limpeza")
    return tuple((nome, tuple(p)) for nome, p in secoes), removido


def _cpf(valor: Any) -> str:
    digitos = re.sub(r"\D", "", str(valor or ""))
    if len(digitos) == 11:
        return f"{digitos[:3]}.{digitos[3:6]}.{digitos[6:9]}-{digitos[9:]}"
    return str(valor).strip() if valor else "______________"


def formatar_cpf_do_cliente(texto: str, case: dict[str, Any]) -> str:
    """O modelo recebe o CPF só com dígitos e às vezes o repete assim. Só o do
    próprio cliente, e só se nenhum outro número do caso tiver os mesmos dígitos."""
    def digitos(chave: str) -> str:
        return re.sub(r"\D", "", str(case.get(chave) or ""))

    cpf = digitos("cpf")
    if len(cpf) != 11 or cpf in {digitos(k) for k in ("cnh", "renainf", "telefone", "numero_auto")}:
        return texto
    return re.sub(rf"(?<!\d){cpf}(?!\d)", _cpf(cpf), texto)


def _local(case: dict[str, Any]) -> str:
    cidade = str(case.get("cidade") or "").strip()
    uf = str(case.get("estado") or "").strip().upper()
    return f"{cidade}/{uf}" if cidade and uf else (cidade or LINHA_EM_BRANCO)


def fecho(case: dict[str, Any]) -> str:
    nome = str(case.get("nome") or "").strip() or LINHA_EM_BRANCO
    return (
        f"{_local(case)}, ____ de ______________ de ________.\n\n"
        "______________________________\n"
        f"{nome}\n"
        f"CPF {_cpf(case.get('cpf'))}"
    )


def _txt(case: dict[str, Any], chave: str) -> str:
    return str(case.get(chave) or "").strip()


def _estagio(case: dict[str, Any]) -> str | None:
    estagio = _txt(case, "especie_documento")
    return estagio if estagio in _NOMES else None


def titulo(case: dict[str, Any]) -> str | None:
    estagio = _estagio(case)
    return _NOMES[estagio][0] if estagio else None


def data_da_infracao(valor: Any) -> str:
    """O relógio de parede do auto (`timestamp` sem fuso): nunca se converte."""
    texto = str(valor or "").strip()
    m = _DATA.match(texto)
    if not m:
        return texto
    ano, mes, dia, hora, minuto = m.groups()
    return f"{dia}/{mes}/{ano}" + (f" {hora}:{minuto}" if hora else "")


def campos(case: dict[str, Any], codigo: str | None = None) -> tuple[tuple[str, str], ...]:
    auto = ("Auto de infração", _txt(case, "numero_auto") or LINHA_CURTA)
    placa = ("Placa", _txt(case, "placa").upper() or LINHA_CURTA)
    data = ("Data da infração", data_da_infracao(case.get("data_infracao")) or LINHA_CURTA)
    # O auto imprime o código; sem ele, a linha não aparece (spec 2026-10-15, §6.2).
    extra = (("Código da infração", codigo),) if codigo else ()
    if _estagio(case) == RECURSO_JARI:
        notificacao = ("Notificação de penalidade", _txt(case, "notificacao_penalidade") or LINHA_CURTA)
        return (auto, notificacao, placa, data) + extra
    return (auto, placa, data) + extra


def _cep(valor: Any) -> str:
    texto = str(valor or "").strip()
    digitos = re.sub(r"\D", "", texto)
    if len(digitos) == 8:
        return f"{digitos[:5]}-{digitos[5:]}"
    return texto or LINHA_CURTA


def qualificacao(case: dict[str, Any]) -> str:
    """Sem marca de gênero: o formulário não pergunta (spec 2026-10-02, §3.2)."""
    estagio = _estagio(case)
    auto = _txt(case, "numero_auto") or LINHA_EM_BRANCO
    partes = [
        _txt(case, "nome").upper() or LINHA_EM_BRANCO,
        f"CPF nº {_cpf(case.get('cpf'))}",
    ]
    cnh = _txt(case, "cnh")
    if cnh:  # quem recorre pode ser o proprietário que não dirigia
        partes.append(f"CNH nº {cnh}")
    partes.append(
        f"com endereço em {_txt(case, 'endereco') or LINHA_EM_BRANCO}, "
        f"CEP {_cep(case.get('cep'))}, {_local(case)}"
    )
    partes.append(f"e-mail {_txt(case, 'email') or LINHA_EM_BRANCO}")
    if estagio == RECURSO_JARI:
        notificacao = _txt(case, "notificacao_penalidade") or LINHA_EM_BRANCO
        ato = (
            f"interpor RECURSO contra a penalidade imposta na Notificação de Penalidade nº "
            f"{notificacao}, referente ao Auto de Infração nº {auto}"
        )
    else:
        peca = "DEFESA PRÉVIA" if estagio == DEFESA_PREVIA else LINHA_EM_BRANCO
        ato = f"apresentar {peca} em face do Auto de Infração nº {auto}"
    return ", ".join(partes) + f", vem, respeitosamente, {ato}, pelos fundamentos a seguir expostos."


def pedido(
    case: dict[str, Any],
    situacao_velocidade: str | None,
    inciso_da_conta: str | None,
    cabe_advertencia: bool,
) -> tuple[str, ...]:
    """O pedido é do código (spec 2026-10-02, §3.3): o modelo nunca formula um
    pedido contra o cliente nem esquece o principal. Na desclassificação, o
    arquivamento vem primeiro e a desclassificação é subsidiária (07/10/2026)."""
    recurso = _estagio(case) == RECURSO_JARI
    auto = _txt(case, "numero_auto") or LINHA_EM_BRANCO
    inconsistencia = (
        f"o arquivamento do Auto de Infração nº {auto} por inconsistência, nos termos do "
        "art. 281, § 1º, I, do CTB"
    )
    itens: list[str] = []
    if situacao_velocidade == "sem_infracao":
        motivo = "uma vez que a velocidade considerada no próprio auto não supera a máxima permitida"
        if recurso:
            itens.append(
                f"o provimento deste recurso, com o cancelamento da penalidade imposta e {inconsistencia}, {motivo}"
            )
        else:
            itens.append(f"{inconsistencia}, {motivo}")
    elif situacao_velocidade == "desclassificacao" and inciso_da_conta:
        alvo = (
            f"para o art. 218, {inciso_da_conta}, do CTB, compatível com a velocidade "
            "considerada no próprio auto"
        )
        # 07/10/2026, decisão do Klaus: o arquivamento primeiro, a desclassificação
        # como subsidiária (reverte a ordem da spec de 30/09/2026).
        if recurso:
            itens.append(
                f"o provimento deste recurso, com o cancelamento da penalidade imposta e {inconsistencia}"
            )
            itens.append(
                f"subsidiariamente, a desclassificação da infração {alvo}, com a readequação da penalidade"
            )
        else:
            itens.append(inconsistencia)
            itens.append(f"subsidiariamente, a desclassificação da infração {alvo}")
    elif recurso:
        itens.append(
            "o conhecimento e o provimento deste recurso, com o cancelamento da penalidade "
            f"imposta e o arquivamento do Auto de Infração nº {auto}"
        )
    elif _estagio(case) == DEFESA_PREVIA:
        itens.append(
            f"o acolhimento desta defesa prévia, com o arquivamento do Auto de Infração nº {auto} "
            "e a declaração de insubsistência do seu registro"
        )
    else:
        itens.append(f"o acolhimento desta peça, com o arquivamento do Auto de Infração nº {auto}")
    if cabe_advertencia:
        itens.append(
            _ADVERTENCIA_CONDICIONAL if case.get("cliente_conduzia") is False else _ADVERTENCIA
        )
    ultimo = len(itens) - 1
    return tuple(
        f"{'abcdefgh'[i]}) {item}{'.' if i == ultimo else ';'}" for i, item in enumerate(itens)
    )


def nome_arquivo(case: dict[str, Any]) -> str:
    estagio = _estagio(case)
    auto = re.sub(r"[^A-Za-z0-9-]", "", _txt(case, "numero_auto"))
    if estagio and auto:
        return f"{_NOMES[estagio][2]}-{auto}.pdf"
    case_id = re.sub(r"[^A-Za-z0-9_-]", "", _txt(case, "case_id"))
    return f"peca-{case_id}.pdf" if case_id else "peca.pdf"


def titulo_documento(case: dict[str, Any]) -> str:
    estagio = _estagio(case)
    nome = _NOMES[estagio][1] if estagio else "Peça"
    auto = _txt(case, "numero_auto")
    return f"{nome} — Auto nº {auto}" if auto else nome


def _data_br(valor: Any) -> str | None:
    """'2026-10-30' → '30/10/2026'; qualquer outra coisa → None (data impossível também)."""
    if not isinstance(valor, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", valor):
        return None
    ano, mes, dia = (int(p) for p in valor.split("-"))
    try:
        date(ano, mes, dia)
    except ValueError:
        return None
    return f"{dia:02d}/{mes:02d}/{ano}"


def resumo_do_cliente(case: dict[str, Any]) -> str:
    """O que o cliente informou, para ele conferir com a peça (spec 2026-12-24, §6).
    Vai só no e-mail. CPF e endereço ficam de fora: já estão na peça. Sem nada a
    mostrar, devolve ''."""

    def linha(chave: str) -> str:
        return " ".join(_txt(case, chave).split())

    velocidades = [
        (nome, linha(f"velocidade_{nome}")) for nome in ("permitida", "aferida", "considerada")
    ]
    velocidades = [(nome, valor) for nome, valor in velocidades if valor]
    conduzia = case.get("cliente_conduzia")
    quem = "você" if conduzia is True else "outra pessoa" if conduzia is False else ""
    if conduzia is False and case.get("cliente_passageiro") is True:
        quem += " (você era passageiro)"
    relato = _txt(case, "justificativa")
    itens = [
        ("Estágio", linha("especie_documento")),
        ("Auto de infração", linha("numero_auto")),
        ("Placa", linha("placa").upper()),
        ("Data da infração", data_da_infracao(case.get("data_infracao"))),
        ("Local", linha("local_infracao")),
        ("Órgão autuador", linha("orgao_autuador")),
        ("Enquadramento", linha("amparo_legal")),
        (
            "Velocidade " + " / ".join(nome for nome, _ in velocidades),
            " / ".join(valor for _, valor in velocidades) + " km/h" if velocidades else "",
        ),
        ("Quem dirigia", quem),
    ]
    linhas = [f"{rotulo}: {valor}" for rotulo, valor in itens if valor]
    if not linhas and not relato:
        return ""
    linhas.append(f'Seu relato:\n"{relato}"' if relato
                  else "Seu relato: nenhum. A defesa usa só os dados do auto.")
    return (
        "O QUE VOCÊ NOS INFORMOU\n"
        "Confira com a peça antes de protocolar. Este resumo é só para você: não o "
        "entregue ao órgão.\n\n" + "\n".join(linhas)
    )


def corpo_do_email(case: dict[str, Any]) -> str:
    """O aviso de revisão saiu da peça (o cliente protocola o PDF como está) e
    veio para cá, em passos (spec 2026-10-02, §4.7). O aviso de indicação do
    condutor entra só na defesa prévia com outra pessoa dirigindo (spec 2026-10-05)."""
    aviso = (
        f"{AVISO_INDICACAO_CONDUTOR}\n\n"
        if _estagio(case) == DEFESA_PREVIA and case.get("cliente_conduzia") is False
        else ""
    )
    prazo = _data_br(case.get("data_limite_protocolo"))
    passo_3 = (
        f"3. Protocole no órgão de trânsito até {prazo}, a data-limite que consta da sua "
        "notificação — no balcão, pelos Correios ou pelo site do órgão, conforme ele aceitar.\n\n"
        if prazo
        else "3. Protocole no órgão de trânsito até o prazo que consta da sua notificação — no "
        "balcão, pelos Correios ou pelo site do órgão, conforme ele aceitar.\n\n"
    )
    resumo = resumo_do_cliente(case)
    resumo = f"{resumo}\n\n" if resumo else ""
    return (
        "Olá,\n\n"
        "Sua peça está pronta, em anexo, para você imprimir e protocolar:\n\n"
        "1. Confira os dados e preencha à mão as linhas em branco.\n"
        "2. Assine no espaço indicado.\n"
        f"{passo_3}"
        f"{aviso}"
        "Revise o texto antes de protocolar: ele foi redigido com apoio de inteligência "
        "artificial a partir das informações que você enviou.\n\n"
        f"{resumo}"
        f"Identificação do pedido: {_txt(case, 'case_id')}\n\n"
        "Cordialmente,\nAmo Recorrer"
    )


@dataclass(frozen=True)
class Peca:
    """Tudo o que o PDF desenha, já em texto (pdf_peca.gerar_pdf só desenha)."""

    enderecamento: str
    titulo: str | None
    campos: tuple[tuple[str, str], ...]
    qualificacao: str
    secoes: tuple[tuple[str, tuple[str, ...]], ...]
    titulo_pedido: str
    abertura_pedido: str
    pedido: tuple[str, ...]
    fecho: str
    nome_arquivo: str
    titulo_documento: str
    pedido_do_modelo_removido: bool
    frases_do_cliente_removidas: int = 0
    frases_do_condutor_removidas: int = 0


def montar_peca(
    rascunho: str,
    case: dict[str, Any],
    situacao_velocidade: str | None = None,
    inciso_da_conta: str | None = None,
    cabe_advertencia: bool = False,
    codigo_da_infracao: str | None = None,
) -> Peca:
    secoes_cruas, removido = separar_secoes(rascunho, _txt(case, "nome"))
    limpas: list[tuple[str, tuple[str, ...]]] = []
    frases_removidas = 0
    do_condutor = 0
    for nome, paragrafos in secoes_cruas:
        ficam, n = remover_frases_do_cliente(list(paragrafos))
        frases_removidas += n
        if case.get("cliente_conduzia") is not True:
            ficam, n = remover_frases_de_quem_dirigia(ficam)
            do_condutor += n
        if ficam:
            limpas.append((nome, tuple(formatar_cpf_do_cliente(p, case) for p in ficam)))
    if not limpas:
        raise RespostaDoModeloInvalida("peça sem fatos nem fundamentos depois da limpeza")
    secoes = tuple(limpas)
    return Peca(
        enderecamento=enderecamento(case),
        titulo=titulo(case),
        campos=campos(case, codigo_da_infracao),
        qualificacao=qualificacao(case),
        secoes=tuple((f"{_ROMANOS[i]} – {nome}", p) for i, (nome, p) in enumerate(secoes)),
        titulo_pedido=f"{_ROMANOS[len(secoes)]} – DO PEDIDO",
        abertura_pedido=ABERTURA_PEDIDO,
        pedido=pedido(case, situacao_velocidade, inciso_da_conta, cabe_advertencia),
        fecho=fecho(case),
        nome_arquivo=nome_arquivo(case),
        titulo_documento=titulo_documento(case),
        pedido_do_modelo_removido=removido,
        frases_do_cliente_removidas=frases_removidas,
        frases_do_condutor_removidas=do_condutor,
    )


def paragrafo_para_pdf(texto: str) -> str:
    return html.escape(texto.strip()).replace("\n", "<br/>")
