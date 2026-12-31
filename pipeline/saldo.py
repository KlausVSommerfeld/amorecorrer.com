"""Aviso ao operador: saldo baixo no DeepSeek (spec 2026-12-31).

Sem saldo a API recusa tudo (402) e todo pedido pago vai a `failed`. A cada hora o
pipeline consulta o saldo (consulta gratuita) e manda UM e-mail por nível para
ALERTA_EMAIL. O nível avisado fica só na memória: reiniciar o contêiner com o saldo
baixo repete o aviso. Consulta que falha não é saldo baixo: vai ao log (ver vigiar).
"""

from __future__ import annotations

import logging
from collections.abc import Awaitable, Callable
from decimal import Decimal, InvalidOperation
from typing import Any

import httpx

log = logging.getLogger(__name__)

INTERVALO_S = 3600.0
LIMITE_AVISO = Decimal("1.00")
LIMITE_URGENTE = Decimal("0.25")
OK, AVISO, URGENTE = 0, 1, 2


async def consultar_saldo(client: httpx.AsyncClient, base: str, chave: str) -> Any:
    url = base.rstrip("/").removesuffix("/v1") + "/user/balance"
    r = await client.get(url, headers={"Authorization": f"Bearer {chave}"}, timeout=15.0)
    r.raise_for_status()
    return r.json()


def ler_saldo(corpo: Any) -> tuple[Decimal, bool]:
    """(saldo em dólar, a conta aceita pedidos). Resposta que não se entende é erro."""
    try:
        [texto] = [b["total_balance"] for b in corpo["balance_infos"] if b["currency"] == "USD"]
        valor, disponivel = Decimal(texto), corpo["is_available"]
    except (KeyError, TypeError, ValueError, InvalidOperation) as e:
        raise ValueError("resposta de saldo inesperada") from e
    if not valor.is_finite() or not isinstance(disponivel, bool):
        raise ValueError("resposta de saldo inesperada")
    return valor, disponivel


def nivel_do_saldo(valor: Decimal, disponivel: bool) -> int:
    if not disponivel or valor < LIMITE_URGENTE:
        return URGENTE
    return AVISO if valor < LIMITE_AVISO else OK


def texto_do_saldo(valor: Decimal, disponivel: bool, nivel: int) -> tuple[str, str]:
    saldo = f"US$ {valor:.2f}".replace(".", ",")
    assunto = (f"URGENTE: DeepSeek quase sem saldo ({saldo})" if nivel == URGENTE
               else f"Saldo do DeepSeek baixo: {saldo}")
    recusando = "" if disponivel else "O DeepSeek já está recusando pedidos por falta de saldo.\n\n"
    corpo = (
        f"Saldo do DeepSeek: {saldo}.\n\n{recusando}"
        "Se ele acabar, param a redação das peças (todo pedido pago falha) e a leitura das fotos "
        "da notificação.\n\n"
        "Para recarregar: https://platform.deepseek.com/top_up\n\n"
        "Este aviso sai uma vez por nível. Depois da recarga, volta a valer.\n"
    )
    return f"[Amo Recorrer] {assunto}", corpo


class VigiaDoSaldo:
    def __init__(
        self,
        consultar: Callable[[], Awaitable[Any]],
        enviar: Callable[[str, str], Awaitable[None]],
    ) -> None:
        self._consultar, self._enviar = consultar, enviar
        self._avisado = OK

    async def rodar(self) -> None:
        valor, disponivel = ler_saldo(await self._consultar())
        nivel = nivel_do_saldo(valor, disponivel)
        if nivel > self._avisado:
            # Se o e-mail falhar, o nível não é dado como avisado: a volta seguinte tenta.
            await self._enviar(*texto_do_saldo(valor, disponivel, nivel))
            log.warning("aviso de saldo baixo do DeepSeek enviado nivel=%d", nivel)
        self._avisado = nivel
