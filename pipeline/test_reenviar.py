"""Testes do comando de reenvio manual. Rodar de dentro de pipeline/:

    python3 -m unittest test_reenviar -v

O worker entra com os dublês do test_worker_registro: nada toca rede, banco ou e-mail.
"""

import asyncio
import hashlib
import json
import sys
import unittest
from datetime import datetime, timedelta, timezone
from unittest import mock

from test_worker_registro import CASE, CASO_ID, CHAVE, PDF, worker

with mock.patch.dict(sys.modules, {"worker": worker}):
    import reenviar

AGORA = datetime(2026, 12, 28, 15, 0, tzinfo=timezone.utc)
SHA = hashlib.sha256(PDF).hexdigest()


def agregado(status="failed", doc="email_failed", pago="paid", ha_minutos=60, sha=SHA):
    return {
        "case": {**CASE, "document_status": status},
        "stripe_session": {"payment_status": pago},
        "dispatch": {"dispatch_key": CHAVE, "status": "failed",
                     "updated_at": (AGORA - timedelta(minutes=ha_minutos)).isoformat()},
        "document": doc and {"status": doc, "storage_path": "p.pdf", "sha256": sha},
    }


class TestDecidir(unittest.TestCase):
    def test_decisoes(self):
        for args, mesmo_assim, esperado in (
            (dict(), False, "reenviar"),
            (dict(doc="generated", status="generating"), False, "reenviar"),
            (dict(doc=None), False, "refazer"),
            (dict(doc=None, status="pending"), False, "refazer"),
            (dict(doc=None, status="generating"), False, "refazer"),
            (dict(doc=None, status="generating", ha_minutos=14), False, "recusar"),
            (dict(doc=None, status="generating", ha_minutos=14), True, "recusar"),
            (dict(pago="pending"), False, "recusar"),
            (dict(pago="pending"), True, "recusar"),
            (dict(status="completed", doc="emailed"), False, "recusar"),
            (dict(status="completed", doc="emailed"), True, "reenviar"),
            (dict(status="completed", doc=None), True, "recusar"),
            (dict(status="generating", doc="emailed"), False, "fechar"),
            (dict(status="failed", doc="emailed"), False, "fechar"),
            (dict(status="failed", doc="emailed"), True, "reenviar"),
        ):
            with self.subTest(args=args, mesmo_assim=mesmo_assim):
                self.assertEqual(reenviar.decidir(agregado(**args), mesmo_assim, AGORA)[0], esperado)

    def test_sem_sessao_ou_dispatch(self):
        agg = agregado(doc=None, status="pending")
        agg["dispatch"] = None
        self.assertEqual(reenviar.decidir(agg, False, AGORA)[0], "refazer")
        agg["stripe_session"] = None
        self.assertEqual(reenviar.decidir(agg, False, AGORA)[0], "recusar")


class TestComando(unittest.TestCase):
    def rodar(self, agg, *, confirma=True, mesmo_assim=False, pdf=PDF, reabre=True, email=None, registrar=None):
        self.feitos, self.envios, self.docs, self.fim, self.saida, self.pipeline = [], [], [], [], [], []
        depois = {"case": {**agg["case"], "document_status": "completed"}}
        leituras = [agg, depois]

        async def fetch(_c, _id):
            return leituras.pop(0)

        async def reabrir(_c, _id):
            self.feitos.append("reabrir")
            return {"dispatch_key": CHAVE, "email": CASE["email"]} if reabre else None

        async def enviar(para, conteudo, case_id, dk, corpo, nome, chave=None):
            self.feitos.append("email")
            if email:
                raise email
            self.envios.append((para, conteudo, corpo, chave))
            return "<id>"

        async def postar(_c, _p, corpo):
            if registrar:
                raise registrar
            self.docs.append(corpo["status"])

        async def terminar(_c, _dk, ok, error_detail=None):
            self.fim.append(ok)

        async def pipeline(corpo):
            self.pipeline.append(json.loads(corpo))

        async def sem_espera(op, **_):
            return await op()

        with mock.patch.multiple(
            reenviar, fetch_case_aggregate=fetch, reabrir_entrega=reabrir, send_email_pdf=enviar,
            post_signed_internal=postar, notify_finish=terminar, run_dispatch_pipeline=pipeline,
            baixar_do_storage=lambda _p: pdf, com_novas_tentativas=sem_espera,
        ):
            return asyncio.run(reenviar.executar(
                CASO_ID, mesmo_assim, confirmar=lambda _t: confirma, dizer=self.saida.append, agora=AGORA))

    def test_reenvia_o_pdf_guardado_com_chave_nova(self):
        self.assertEqual(self.rodar(agregado()), 0)
        [(para, conteudo, corpo, chave)] = self.envios
        self.assertEqual((para, conteudo), (CASE["email"], PDF))
        self.assertIn(CASO_ID, corpo)
        self.assertTrue(chave.startswith(f"reenvio/{CASO_ID}/"))
        self.assertEqual((self.feitos, self.docs, self.fim), (["reabrir", "email"], ["emailed"], [True]))

    def test_sem_confirmar_nada_acontece(self):
        self.assertEqual(self.rodar(agregado(), confirma=False), 1)
        self.assertEqual((self.feitos, self.docs, self.fim), ([], [], []))

    def test_pdf_diferente_do_registrado_nao_sai(self):
        self.assertEqual(self.rodar(agregado(), pdf=b"outro"), 1)
        self.assertEqual((self.feitos, self.fim), ([], []))

    def test_pdf_sem_hash_registrado_nao_sai(self):
        self.assertEqual(self.rodar(agregado(sha=None)), 1)
        self.assertEqual(self.feitos, [])

    def test_caso_que_mudou_no_meio_nao_reenvia(self):
        self.assertEqual(self.rodar(agregado(), reabre=False), 1)
        self.assertEqual((self.feitos, self.fim), (["reabrir"], []))

    def test_email_que_falha_volta_a_failed(self):
        self.assertEqual(self.rodar(agregado(), email=OSError("smtp")), 1)
        self.assertEqual((self.docs, self.fim), (["email_failed"], [False]))

    def test_email_saiu_mas_registro_falhou_avisa_para_nao_repetir(self):
        self.assertEqual(self.rodar(agregado(), registrar=OSError("express")), 1)
        self.assertEqual((len(self.envios), self.fim), (1, []))
        self.assertIn("não rode de novo", self.saida[-1].lower())

    def test_entregue_com_mesmo_assim_nao_reabre_o_caso(self):
        self.assertEqual(self.rodar(agregado("completed", "emailed"), mesmo_assim=True), 0)
        self.assertEqual((self.feitos, self.fim), (["email"], []))

    def test_entregue_com_mesmo_assim_que_falha_continua_entregue(self):
        self.assertEqual(self.rodar(agregado("completed", "emailed"), mesmo_assim=True, email=OSError("x")), 1)
        self.assertEqual((self.docs, self.fim), ([], []))

    def test_fechar_nao_manda_email(self):
        self.assertEqual(self.rodar(agregado("generating", "emailed")), 0)
        self.assertEqual((self.feitos, self.fim), ([], [True]))

    def test_refazer_usa_o_caminho_normal(self):
        self.assertEqual(self.rodar(agregado(doc=None)), 0)
        self.assertEqual(self.feitos, ["reabrir"])
        self.assertEqual(self.pipeline, [{"case_id": CASO_ID, "email": CASE["email"], "dispatch_key": CHAVE}])


if __name__ == "__main__":
    unittest.main()
