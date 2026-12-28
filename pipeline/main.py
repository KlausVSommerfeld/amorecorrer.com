"""
HTTP entry for the dispatch pipeline (replacement for n8n webhook).

Run from `pipeline/` (cwd): python -m uvicorn main:app --host 0.0.0.0 --port 8000
"""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager

import httpx
from fastapi import BackgroundTasks, FastAPI, HTTPException, Request
from fastapi.responses import Response

from config import settings
from alerta import Varredura, vigiar
from worker import (
    enviar_alerta,
    listar_casos_sem_entrega,
    post_signed_internal,
    run_dispatch_pipeline,
    verify_incoming_hmac,
)
from pdf_peca import registrar_fontes
from tabela_enquadramentos import carregar_tabela

log = logging.getLogger(__name__)


async def _vigiar_entregas() -> None:
    async with httpx.AsyncClient() as client:
        async def marcar(case_ids: list[str]) -> None:
            await post_signed_internal(client, "/internal/casos-alertados", {"case_ids": case_ids})

        await vigiar(Varredura(lambda: listar_casos_sem_entrega(client), enviar_alerta, marcar).rodar)


@asynccontextmanager
async def _vida(_app: FastAPI):
    # "uvicorn.error" é o log que aparece ao subir; o do módulo só mostra avisos.
    if not settings.alerta_email:
        log.warning("ALERTA_EMAIL vazio: ninguém será avisado de caso pago sem entrega")
        yield
        return
    logging.getLogger("uvicorn.error").info("varredura de casos sem entrega ligada")
    tarefa = asyncio.create_task(_vigiar_entregas())
    yield
    tarefa.cancel()


app = FastAPI(title="Amo Recorrer dispatch pipeline", version="1.0", lifespan=_vida)

# Sem as fontes não há peça: acusar ao subir, não no meio de um caso pago.
registrar_fontes()

# Sem a tabela de enquadramentos, código impresso na notificação não vira
# dispositivo: acusar ao subir (spec 2026-10-15, §6.1).
carregar_tabela(settings.enquadramentos_json)


@app.post("/hooks/dispatch")
async def dispatch_hook(request: Request, background_tasks: BackgroundTasks) -> Response:
    raw_bytes = await request.body()
    try:
        text = raw_bytes.decode("utf-8")
    except UnicodeDecodeError as e:
        raise HTTPException(status_code=400, detail="invalid body encoding") from e

    sig = request.headers.get("x-signature")
    ok = verify_incoming_hmac(text, sig)
    if not ok:
        raise HTTPException(status_code=401, detail="invalid signature")

    background_tasks.add_task(run_dispatch_pipeline, text)
    log.info("dispatch accepted (202), background pipeline scheduled")
    return Response(status_code=202)


@app.get("/health")
async def health() -> dict:
    return {"ok": True}
