"""Testes de registro.py. Rodar de dentro de pipeline/:

    python3 -m unittest test_registro -v

Nunca `unittest discover`: test_resend_smtp.py manda e-mail real ao ser importado.
"""

import json
import unittest
from pathlib import Path

from base_legal import carregar_ctb, montar_base
from conferencia import Recusa
from peca import DEFESA_PREVIA, montar_peca
from registro import Registro

CTB_DIR = str(Path(__file__).resolve().parent.parent / "CTB-compilado_files")

CASE = {
    "nome": "Mariana Souza Lima",
    "cpf": "52998224725",
    "especie_documento": DEFESA_PREVIA,
    "numero_auto": "E123456",
    "justificativa": 'Linha 1\nEu disse "não" à infração',
    "cliente_conduzia": False,
    "form_token": "TOKEN-SECRETO",
    "dup_guard": "GUARD-SECRETO",
}
RASCUNHO = (
    "DOS FATOS\n\nO veículo foi autuado.\n\n"
    "DOS FUNDAMENTOS\n\nO art. 280 do CTB exige requisitos."
)


class TestRegistro(unittest.TestCase):
    def novo(self):
        return Registro(case_id="CASO_x", dispatch_key="k", case=dict(CASE), modelo="deepseek-flash")

    def completo(self):
        r = self.novo()
        r.sistema, r.usuario = "regras", "dados"
        r.base = montar_base(carregar_ctb(CTB_DIR), "art. 218, I")
        r.situacao_velocidade, r.inciso_da_conta, r.advertencia = "desclassificacao", "I", True
        r.peca = montar_peca(RASCUNHO, CASE)
        r.pdf_sha256, r.pdf_caminho = "abc", "CASO_x/k.pdf"
        r.anotar_tentativa(RASCUNHO, [])
        return r

    def test_registro_completo(self):
        d = json.loads(self.completo().para_json())
        self.assertEqual(set(d), {
            "versao", "case_id", "dispatch_key", "gerado_em", "resultado", "erro",
            "dados_do_cliente", "ia", "base_legal", "decisoes", "peca", "pdf"})
        self.assertEqual((d["versao"], d["case_id"], d["dispatch_key"]), (1, "CASO_x", "k"))
        self.assertEqual(d["resultado"], "peca_gerada")
        self.assertIsNone(d["erro"])
        self.assertTrue(d["gerado_em"].endswith("+00:00"))
        self.assertEqual(d["ia"], {
            "modelo": "deepseek-flash", "sistema": "regras", "usuario": "dados",
            "tentativas": [{"rascunho": RASCUNHO, "recusas": []}]})
        self.assertEqual(set(d["base_legal"]), {
            "ctb_sha256", "ctb_obtido_em", "enquadramento", "codigo", "artigos"})
        self.assertIn("218", d["base_legal"]["artigos"])
        self.assertEqual(d["base_legal"]["artigos"], sorted(d["base_legal"]["artigos"]))
        self.assertEqual(d["decisoes"], {
            "situacao_velocidade": "desclassificacao", "inciso_da_conta": "I", "advertencia": True,
            "frases_do_cliente_removidas": 0, "frases_do_condutor_removidas": 0,
            "pedido_do_modelo_removido": False})
        self.assertEqual(d["peca"]["secoes"][0][1], ["O veículo foi autuado."])
        self.assertEqual(d["pdf"], {"sha256": "abc", "caminho": "CASO_x/k.pdf"})

    def test_sem_token_nem_guard(self):
        r = self.completo()
        texto = r.para_json().decode("utf-8")
        for proibido in ("TOKEN-SECRETO", "GUARD-SECRETO", "form_token", "dup_guard"):
            with self.subTest(proibido=proibido):
                self.assertNotIn(proibido, texto)
        self.assertEqual(r.case, CASE)

    def test_relato_inteiro_e_legivel(self):
        corpo = self.completo().para_json()
        self.assertEqual(json.loads(corpo)["dados_do_cliente"]["justificativa"], CASE["justificativa"])
        self.assertIn("infração".encode("utf-8"), corpo)

    def test_falha_antes_da_ia(self):
        d = json.loads(self.novo().para_json(erro=RuntimeError("sem base")))
        self.assertEqual(d["resultado"], "falhou")
        self.assertEqual(d["erro"], {"tipo": "RuntimeError", "mensagem": "sem base"})
        for chave in ("base_legal", "decisoes", "peca", "pdf"):
            with self.subTest(chave=chave):
                self.assertIsNone(d[chave])
        self.assertEqual(d["ia"]["tentativas"], [])
        self.assertEqual(d["dados_do_cliente"]["nome"], CASE["nome"])

    def test_duas_recusas(self):
        r = self.novo()
        r.anotar_tentativa("r1", [Recusa("t", "m")])
        r.anotar_tentativa("r2", [Recusa("t2", "m2")])
        self.assertEqual(json.loads(r.para_json(erro=RuntimeError("x")))["ia"]["tentativas"], [
            {"rascunho": "r1", "recusas": [{"trecho": "t", "motivo": "m"}]},
            {"rascunho": "r2", "recusas": [{"trecho": "t2", "motivo": "m2"}]}])


if __name__ == "__main__":
    unittest.main()
