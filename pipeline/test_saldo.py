"""Testes do aviso de saldo baixo do DeepSeek. Rodar de dentro de pipeline/:

    python3 -m unittest test_saldo -v

Sem rede nem e-mail, e sem gastar crédito. Nunca `unittest discover` (ver test_resend_smtp.py).
"""

import asyncio
import unittest
from decimal import Decimal

import httpx

import saldo


def resposta(valor="4.95", disponivel=True, moeda="USD"):
    return {"is_available": disponivel, "balance_infos": [
        {"currency": moeda, "total_balance": valor, "granted_balance": "0.00", "topped_up_balance": valor}]}


class TestLerSaldo(unittest.TestCase):
    def test_le_o_valor_em_dolar(self):
        self.assertEqual(saldo.ler_saldo(resposta("0.27")), (Decimal("0.27"), True))
        duas = resposta("9.99", moeda="CNY")
        duas["balance_infos"] += resposta("0.50")["balance_infos"]
        self.assertEqual(saldo.ler_saldo(duas), (Decimal("0.50"), True))

    def test_resposta_estranha_e_erro_e_nao_saldo_zero(self):
        for corpo in ({}, {"is_available": True}, {"is_available": True, "balance_infos": []},
                      resposta(moeda="CNY"), resposta("abc"), resposta("NaN"), [], None):
            with self.subTest(corpo=corpo), self.assertRaises(ValueError):
                saldo.ler_saldo(corpo)


class TestNivel(unittest.TestCase):
    def test_limites(self):
        for valor, disponivel, nivel in (("1.00", True, saldo.OK), ("0.99", True, saldo.AVISO),
                                         ("0.25", True, saldo.AVISO), ("0.24", True, saldo.URGENTE),
                                         ("0.00", False, saldo.URGENTE), ("-0.10", True, saldo.URGENTE),
                                         # Conta bloqueada é urgente mesmo com saldo aparente.
                                         ("4.95", False, saldo.URGENTE)):
            with self.subTest(valor=valor, disponivel=disponivel):
                self.assertEqual(saldo.nivel_do_saldo(Decimal(valor), disponivel), nivel)


class TestVigiaDoSaldo(unittest.TestCase):
    def montar(self):
        self.valor, self.emails, self.falha_email = "4.95", [], None

        async def consultar():
            return resposta(self.valor)

        async def enviar(assunto, corpo):
            if self.falha_email:
                raise self.falha_email
            self.emails.append((assunto, corpo))

        v = saldo.VigiaDoSaldo(consultar, enviar)

        def com(valor):
            self.valor = valor
            asyncio.run(v.rodar())
            return len(self.emails)
        return com

    def test_um_email_por_nivel(self):
        com = self.montar()
        self.assertEqual([com(v) for v in ("4.95", "0.95", "0.80", "0.20", "0.10")], [0, 1, 1, 2, 2])
        self.assertNotIn("URGENTE", self.emails[0][0])
        self.assertIn("URGENTE", self.emails[1][0])

    def test_queda_direta_ao_urgente_manda_um_so(self):
        com = self.montar()
        self.assertEqual([com(v) for v in ("4.95", "0.10", "0.10")], [0, 1, 1])
        self.assertIn("URGENTE", self.emails[0][0])

    def test_recarga_rearma_o_aviso(self):
        com = self.montar()
        self.assertEqual([com(v) for v in ("0.10", "5.00", "0.90", "0.10")], [1, 1, 2, 3])

    def test_recarga_pequena_nao_avisa_mas_rearma_o_urgente(self):
        com = self.montar()
        self.assertEqual([com(v) for v in ("0.10", "0.60", "0.10")], [1, 1, 2])

    def test_email_que_falha_tenta_de_novo(self):
        com = self.montar()
        self.falha_email = OSError("smtp fora do ar")
        with self.assertRaises(OSError):
            com("0.90")
        self.falha_email = None
        self.assertEqual([com("0.90"), com("0.90")], [1, 1])


class TestTexto(unittest.TestCase):
    def test_diz_o_saldo_o_que_para_e_onde_recarregar(self):
        for nivel in (saldo.AVISO, saldo.URGENTE):
            assunto, corpo = saldo.texto_do_saldo(Decimal("0.2"), True, nivel)
            with self.subTest(nivel=nivel):
                self.assertTrue(assunto.startswith("[Amo Recorrer]"))
                for trecho in ("US$ 0,20", "redação das peças", "leitura das fotos", "platform.deepseek.com"):
                    self.assertIn(trecho, corpo)

    def test_conta_bloqueada_e_dita_no_corpo(self):
        self.assertIn("recusando", saldo.texto_do_saldo(Decimal("0"), False, saldo.URGENTE)[1])
        self.assertNotIn("recusando", saldo.texto_do_saldo(Decimal("0.2"), True, saldo.URGENTE)[1])


class TestConsulta(unittest.TestCase):
    def consultar(self, base, status=200):
        pedidos = []

        def servidor(req):
            pedidos.append(req)
            return httpx.Response(status, json=resposta("0.50"))

        async def ir():
            async with httpx.AsyncClient(transport=httpx.MockTransport(servidor)) as c:
                return await saldo.consultar_saldo(c, base, "chave-teste")
        return asyncio.run(ir()), pedidos

    def test_so_consulta_o_saldo_com_a_chave(self):
        for base in ("https://api.deepseek.com", "https://api.deepseek.com/", "https://api.deepseek.com/v1"):
            with self.subTest(base=base):
                corpo, [req] = self.consultar(base)
                self.assertEqual((req.method, str(req.url)), ("GET", "https://api.deepseek.com/user/balance"))
                self.assertEqual(req.headers["authorization"], "Bearer chave-teste")
                self.assertEqual(corpo, resposta("0.50"))

    def test_erro_do_servidor_e_erro_e_nao_saldo_baixo(self):
        with self.assertRaises(httpx.HTTPStatusError):
            self.consultar("https://api.deepseek.com", 503)


if __name__ == "__main__":
    unittest.main()
