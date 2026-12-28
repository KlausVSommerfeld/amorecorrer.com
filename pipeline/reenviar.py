"""Reenvio manual de um caso pago sem entrega (spec 2026-12-27). No contêiner:

    docker exec -it deploy-pipeline-1 python reenviar.py CASO_… [--mesmo-assim]

Com o PDF guardado, reenvia o mesmo arquivo; sem PDF, refaz a peça pelo caminho
normal. Mostra a situação e pede confirmação antes de qualquer mudança.

--mesmo-assim: reenvia um caso já entregue (o cliente recebe a peça de novo).
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import re
import sys
from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx

from alerta import descrever
from peca import corpo_do_email, nome_arquivo
from tentativas import com_novas_tentativas
from worker import (
    baixar_do_storage,
    fetch_case_aggregate,
    notify_finish,
    post_signed_internal,
    reabrir_entrega,
    run_dispatch_pipeline,
    send_email_pdf,
)

# O mesmo prazo de reabrir_entrega, que é quem de fato trava.
EM_ANDAMENTO = timedelta(minutes=15)


def decidir(agg: dict[str, Any], mesmo_assim: bool, agora: datetime) -> tuple[str, str]:
    """(ação, explicação). Ações: reenviar, refazer, fechar, recusar."""
    status = (agg.get("case") or {}).get("document_status")
    dispatch = agg.get("dispatch") or {}
    documento = (agg.get("document") or {}).get("status")

    if (agg.get("stripe_session") or {}).get("payment_status") != "paid":
        return "recusar", "o pagamento deste caso não está confirmado."
    if status == "generating" and dispatch.get("updated_at"):
        if agora - datetime.fromisoformat(dispatch["updated_at"]) < EM_ANDAMENTO:
            return "recusar", "o caso está em andamento há menos de 15 minutos. Espere e tente de novo."
    if documento == "emailed" or status == "completed":
        if mesmo_assim and documento:
            return "reenviar", "a peça JÁ FOI ENVIADA; o cliente vai recebê-la de novo."
        if status != "completed":
            return "fechar", "o e-mail já saiu; falta só fechar o caso. Nada será enviado."
        if not documento:
            return "recusar", "o caso está encerrado e não tem peça registrada."
        return "recusar", "a peça já foi entregue. Para mandar outra vez, use --mesmo-assim."
    if documento:
        return "reenviar", descrever(status, documento) + ". O PDF guardado será reenviado."
    return "refazer", descrever(status, documento) + ". A peça será gerada e enviada."


async def _resultado_do_email(client, dk: str, status: str, **campos: Any) -> None:
    await post_signed_internal(client, "/internal/generated-documents", {
        "action": "email_result", "dispatch_key": dk, "status": status, "provider": "smtp", **campos})


async def _reenviar(client, case_id: str, agg: dict[str, Any], dizer, agora: datetime) -> int:
    case, doc = {**agg["case"], "case_id": case_id}, agg["document"]
    # Antes de reabrir: um arquivo que não confere não pode mudar o estado do caso.
    pdf = baixar_do_storage(doc["storage_path"])
    if not doc.get("sha256") or hashlib.sha256(pdf).hexdigest() != doc["sha256"]:
        dizer("O PDF guardado não confere com o registrado. Nada foi enviado.")
        return 1

    dk = agg["dispatch"]["dispatch_key"]
    entregue = case.get("document_status") == "completed"
    if not entregue and not await reabrir_entrega(client, case_id):
        dizer("O caso mudou enquanto você confirmava. Nada foi enviado; rode o comando de novo.")
        return 1

    # Chave nova: a Resend guarda a do primeiro envio por 24 h e recusa a mesma chave
    # com conteúdo diferente (o Message-ID muda). Uma só para as tentativas deste comando.
    chave = f"reenvio/{case_id}/{agora:%Y%m%dT%H%M%S}"
    try:
        msg_id = await com_novas_tentativas(
            lambda: send_email_pdf(case["email"].strip().lower(), pdf, case_id, dk,
                                   corpo_do_email(case), nome_arquivo(case), chave=chave),
            rotulo=f"reenvio case_id={case_id}",
        )
        if not msg_id:
            raise RuntimeError("SMTP não configurado")
    except Exception as e:
        dizer(f"O e-mail não saiu: {type(e).__name__}: {e}")
        if not entregue:
            await _resultado_do_email(client, dk, "email_failed", error_detail=str(e)[:4000], sent_at=None)
            await notify_finish(client, dk, False, error_detail=str(e)[:2000])
        return 1

    try:
        await _resultado_do_email(client, dk, "emailed", provider_message_id=msg_id,
                                  sent_at=datetime.now(timezone.utc).isoformat())
        if not entregue:
            await notify_finish(client, dk, True)
    except Exception as e:
        dizer(f"O E-MAIL SAIU, mas o registro falhou ({type(e).__name__}). "
              "Não rode de novo: o cliente receberia a peça duas vezes.")
        return 1
    dizer("E-mail enviado e caso fechado.")
    return 0


async def _refazer(client, case_id: str, dizer) -> int:
    reserva = await reabrir_entrega(client, case_id)
    if not reserva:
        dizer("O caso mudou enquanto você confirmava. Nada foi feito; rode o comando de novo.")
        return 1
    # O caminho normal grava, envia, fecha o caso e trata as próprias falhas.
    await run_dispatch_pipeline(json.dumps(
        {"case_id": case_id, "email": reserva["email"], "dispatch_key": reserva["dispatch_key"]}))
    final = (await fetch_case_aggregate(client, case_id))["case"]["document_status"]
    if final == "completed":
        dizer("Peça gerada e enviada.")
        return 0
    dizer(f"Não deu certo: o caso ficou em '{final}'. O motivo está no log acima.")
    return 1


async def executar(
    case_id: str,
    mesmo_assim: bool,
    confirmar: Callable[[str], bool],
    dizer: Callable[[str], None] = print,
    agora: datetime | None = None,
) -> int:
    agora = agora or datetime.now(timezone.utc)
    async with httpx.AsyncClient() as client:
        agg = await fetch_case_aggregate(client, case_id)
        acao, explicacao = decidir(agg, mesmo_assim, agora)
        dizer(f"{case_id}: {explicacao}")
        if acao == "recusar":
            return 1
        pergunta = "Fechar o caso?" if acao == "fechar" else f"Enviar para {agg['case']['email']}?"
        if not confirmar(pergunta):
            dizer("Cancelado. Nada mudou.")
            return 1
        if acao == "fechar":
            await notify_finish(client, agg["dispatch"]["dispatch_key"], True)
            dizer("Caso fechado.")
            return 0
        if acao == "reenviar":
            return await _reenviar(client, case_id, agg, dizer, agora)
        return await _refazer(client, case_id, dizer)


def _confirmar(pergunta: str) -> bool:
    try:
        return input(f"{pergunta} Digite sim para continuar: ").strip().lower() == "sim"
    except EOFError:  # sem o -it do docker exec não há como responder
        return False


def main() -> int:
    p = argparse.ArgumentParser(description="Reenvia ou refaz um caso pago sem entrega.")
    p.add_argument("case_id")
    p.add_argument("--mesmo-assim", action="store_true", help="reenvia um caso já entregue")
    args = p.parse_args()
    if not re.fullmatch(r"CASO_[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}", args.case_id):
        print("Número de caso inválido: use o CASO_… completo, como no aviso.")
        return 1
    try:
        return asyncio.run(executar(args.case_id, args.mesmo_assim, _confirmar))
    except httpx.HTTPStatusError as e:
        if e.response.status_code == 404:
            print("Caso não encontrado, ou o cliente ainda não enviou o formulário.")
        else:
            print(f"O Express respondeu {e.response.status_code}.")
        return 1


if __name__ == "__main__":
    sys.exit(main())
