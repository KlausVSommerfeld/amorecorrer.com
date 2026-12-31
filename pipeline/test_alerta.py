"""Testes do aviso de caso pago sem entrega. Rodar de dentro de pipeline/:

    python3 -m unittest test_alerta -v

Sem rede, banco ou e-mail. Nunca `unittest discover` (ver test_resend_smtp.py).
"""

import asyncio
import unittest

import alerta

C1 = "CASO_00000000-0000-0000-0000-000000000001"
C2 = "CASO_00000000-0000-0000-0000-000000000002"


def caso(case_id=C1, situacao="failed", documento=None, **extra):
    return {"case_id": case_id, "situacao": situacao, "documento": documento,
            "desde": "2026-12-28T15:04:05.123456+00:00", **extra}


class Mundo:
    """O Express e o SMTP: guarda o que foi avisado e marca como o banco faria."""

    def __init__(self, casos):
        self.casos, self.marcados, self.emails = casos, [], []
        self.falha_listar = self.falha_email = self.falha_marcar = None

    async def listar(self):
        if self.falha_listar:
            raise self.falha_listar
        return [c for c in self.casos if c["case_id"] not in self.marcados]

    async def enviar(self, assunto, corpo):
        if self.falha_email:
            raise self.falha_email
        self.emails.append((assunto, corpo))

    async def marcar(self, ids):
        if self.falha_marcar:
            raise self.falha_marcar
        self.marcados += ids


class TestVarredura(unittest.TestCase):
    def montar(self, casos):
        m = Mundo(casos)
        v = alerta.Varredura(m.listar, m.enviar, m.marcar)
        return m, lambda: asyncio.run(v.rodar())

    def test_sem_caso_nao_manda_email(self):
        m, rodar = self.montar([])
        rodar()
        self.assertEqual((m.emails, m.marcados), ([], []))

    def test_um_email_com_todos_e_uma_vez_so(self):
        m, rodar = self.montar([caso(C1), caso(C2, "pending")])
        rodar()
        rodar()
        [(assunto, corpo)] = m.emails
        self.assertIn("2 casos pagos sem entrega", assunto)
        self.assertIn(C1, corpo)
        self.assertIn(C2, corpo)
        self.assertEqual(m.marcados, [C1, C2])

    def test_email_que_falha_nao_marca_e_tenta_de_novo(self):
        m, rodar = self.montar([caso()])
        m.falha_email = OSError("smtp fora do ar")
        with self.assertRaises(OSError):
            rodar()
        self.assertEqual(m.marcados, [])
        m.falha_email = None
        rodar()
        self.assertEqual((len(m.emails), m.marcados), (1, [C1]))

    def test_marcacao_que_falha_nao_repete_o_aviso(self):
        # Sem isto, um Express com defeito só na marcação renderia um e-mail a cada 5 min.
        m, rodar = self.montar([caso()])
        m.falha_marcar = OSError("express")
        for _ in range(2):
            with self.assertRaises(OSError):
                rodar()
        m.falha_marcar = None
        rodar()
        self.assertEqual((len(m.emails), m.marcados), (1, [C1]))

    def test_caso_que_volta_a_falhar_avisa_de_novo(self):
        m, rodar = self.montar([caso()])
        rodar()
        m.marcados.clear()  # reabrir_entrega limpou o alertado_em
        rodar()
        self.assertEqual(len(m.emails), 2)


class TestVigiar(unittest.TestCase):
    def test_uma_falha_nao_para_a_varredura(self):
        voltas, esperas = [], []

        async def rodar():
            voltas.append(1)
            raise RuntimeError("DADO-PESSOAL")

        async def dormir(s):
            esperas.append(s)
            if len(esperas) == 3:
                raise asyncio.CancelledError

        with self.assertLogs("alerta", "WARNING") as logs, self.assertRaises(asyncio.CancelledError):
            asyncio.run(alerta.vigiar(rodar, dormir=dormir))
        self.assertEqual((len(voltas), esperas), (3, [300.0] * 3))
        self.assertIn("RuntimeError", logs.output[0])
        self.assertNotIn("DADO-PESSOAL", "".join(logs.output))

    def test_o_log_diz_qual_vigia_falhou(self):
        async def rodar():
            raise OSError

        async def dormir(_s):
            raise asyncio.CancelledError

        with self.assertLogs("alerta", "WARNING") as logs, self.assertRaises(asyncio.CancelledError):
            asyncio.run(alerta.vigiar(rodar, 3600.0, dormir, nome="consulta do saldo do DeepSeek"))
        self.assertIn("consulta do saldo do DeepSeek falhou erro=OSError", logs.output[0])


class TestTextoDoAviso(unittest.TestCase):
    def test_cada_situacao_diz_o_que_houve(self):
        for situacao, documento, trecho in (
            ("failed", "email_failed", "o e-mail não saiu"),
            ("failed", "generated", "o e-mail não saiu"),
            ("failed", None, "não pôde ser gerada"),
            ("generating", None, "parou no meio"),
            ("generating", "generated", "parou no meio"),
            ("pending", None, "não chegou ao pipeline"),
            ("generating", "emailed", "o e-mail saiu"),
        ):
            with self.subTest(situacao=situacao, documento=documento):
                self.assertIn(trecho, alerta.texto_do_alerta([caso(situacao=situacao, documento=documento)])[1])

    def test_traz_o_comando_e_a_hora_de_brasilia(self):
        assunto, corpo = alerta.texto_do_alerta([caso()])
        self.assertIn("1 caso pago sem entrega", assunto)
        self.assertIn(f"docker exec -it deploy-pipeline-1 python reenviar.py {C1}", corpo)
        self.assertIn("28/12/2026 às 12h04", corpo)

    def test_nada_alem_do_numero_do_caso(self):
        corpo = alerta.texto_do_alerta([caso(nome="Mariana", email="m@example.com", justificativa="relato")])[1]
        for pessoal in ("Mariana", "m@example.com", "relato"):
            self.assertNotIn(pessoal, corpo)


if __name__ == "__main__":
    unittest.main()
