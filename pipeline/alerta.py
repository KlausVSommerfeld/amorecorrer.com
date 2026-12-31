"""Aviso ao operador: caso pago sem entrega (spec 2026-12-27).

A cada 5 minutos o pipeline pergunta ao Express quais casos pagos estão parados
e manda UM e-mail com a lista para ALERTA_EMAIL. O caso só é marcado como
avisado depois que o e-mail foi aceito; se não foi, a volta seguinte tenta de
novo. O aviso leva o número do caso e a situação, nunca dado do cliente.

Sem dependências de rede: as três operações entram de fora (ver main.py).
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta, timezone
from typing import Any

log = logging.getLogger(__name__)

INTERVALO_S = 300.0
COMANDO = "docker exec -it deploy-pipeline-1 python reenviar.py"
# O Brasil não tem horário de verão desde 2019; a imagem slim não traz a base de fusos.
_BRASILIA = timezone(timedelta(hours=-3))


def descrever(situacao: str, documento: str | None) -> str:
    """O que houve, a partir do document_status e do status em generated_documents."""
    if documento == "emailed":
        return "o e-mail saiu, mas o caso não foi fechado (o comando só fecha, sem reenviar)"
    if situacao == "failed":
        return ("a peça ficou pronta, mas o e-mail não saiu" if documento
                else "a peça não pôde ser gerada")
    if situacao == "generating":
        return ("o trabalho parou no meio, com a peça pronta; o e-mail pode ter saído" if documento
                else "o trabalho parou no meio, sem a peça")
    if situacao == "pending":
        return "o pedido não chegou ao pipeline"
    return situacao


def _hora(iso: str) -> str:
    return datetime.fromisoformat(iso).astimezone(_BRASILIA).strftime("%d/%m/%Y às %Hh%M")


def texto_do_alerta(casos: list[dict[str, Any]]) -> tuple[str, str]:
    n = len(casos)
    titulo = f"{n} caso pago sem entrega" if n == 1 else f"{n} casos pagos sem entrega"
    blocos = [
        f"{c['case_id']}\n"
        f"Situação: {descrever(c['situacao'], c.get('documento'))}.\n"
        f"Desde: {_hora(c['desde'])}\n"
        f"Para resolver: {COMANDO} {c['case_id']}"
        for c in casos
    ]
    corpo = (
        f"{titulo}:\n\n" + "\n\n".join(blocos)
        + "\n\nO comando mostra a situação e pede confirmação antes de enviar qualquer coisa. "
        "Este aviso sai uma vez por caso; se o caso falhar de novo depois do comando, sai outro.\n"
    )
    return f"[Amo Recorrer] {titulo}", corpo


class Varredura:
    def __init__(
        self,
        listar: Callable[[], Awaitable[list[dict[str, Any]]]],
        enviar: Callable[[str, str], Awaitable[None]],
        marcar: Callable[[list[str]], Awaitable[None]],
    ) -> None:
        self._listar, self._enviar, self._marcar = listar, enviar, marcar
        # Avisados cuja marcação falhou: a volta seguinte marca, sem mandar outro e-mail.
        self._por_marcar: list[str] = []

    async def _marcar_pendentes(self) -> None:
        if self._por_marcar:
            await self._marcar(self._por_marcar)
            self._por_marcar = []

    async def rodar(self) -> None:
        await self._marcar_pendentes()
        casos = await self._listar()
        if not casos:
            return
        await self._enviar(*texto_do_alerta(casos))
        self._por_marcar = [c["case_id"] for c in casos]
        await self._marcar_pendentes()
        log.warning("aviso de caso pago sem entrega enviado casos=%d", len(casos))


async def vigiar(
    rodar: Callable[[], Awaitable[None]],
    intervalo: float = INTERVALO_S,
    dormir: Callable[[float], Awaitable[None]] = asyncio.sleep,
    nome: str = "varredura de casos sem entrega",
) -> None:
    """Para sempre. Uma volta que falha (Express reiniciando, SMTP fora) só vai ao log."""
    while True:
        try:
            await rodar()
        except Exception as e:
            log.warning("%s falhou erro=%s", nome, type(e).__name__)
        await dormir(intervalo)
