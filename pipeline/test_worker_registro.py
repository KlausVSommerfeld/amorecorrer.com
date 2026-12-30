"""Testes do registro de auditoria no worker. Rodar de dentro de pipeline/:

    python3 -m unittest test_worker_registro -v

O worker é importado com dublês no lugar dos pacotes de rede e do `config`
(que leria o `.env` real): nenhum teste toca rede, banco ou e-mail.

Nunca `unittest discover`: test_resend_smtp.py manda e-mail real ao ser importado.
"""

import asyncio
import hashlib
import json
import sys
import types
import unittest
from pathlib import Path
from unittest import mock

# Importados antes dos dublês: as exceções comparadas aqui são as mesmas do worker.
import conferencia  # noqa: F401
import peca
import prompt
import registro  # noqa: F401

RAIZ = Path(__file__).resolve().parent.parent
PDF = b"%PDF"
CASO_ID = "CASO_00000000-0000-0000-0000-000000000001"
CHAVE = "chave-1"
BASE = f"{CASO_ID}/{CHAVE}"

CASE = {
    "case_id": CASO_ID,
    "email": "cliente@example.com",
    "nome": "Mariana Souza Lima",
    "cpf": "52998224725",
    "especie_documento": peca.DEFESA_PREVIA,
    "numero_auto": "E123456",
    "amparo_legal": "art. 218, I",
    "justificativa": "Meu filho dirigia.",
    "cliente_conduzia": False,
    "document_status": "generating",
    "form_token": "TOKEN-SECRETO",
}
RASCUNHO = (
    "DOS FATOS\n\nO veículo foi autuado.\n\n"
    "DOS FUNDAMENTOS\n\nO art. 280 do CTB exige requisitos."
)
RASCUNHO_RUIM = RASCUNHO + " Aplica-se o art. 24 do Código Penal."


class _BaseModel:
    @classmethod
    def model_validate(cls, dados):
        obj = cls()
        obj.__dict__.update(dados)
        return obj


class _Cliente:
    async def __aenter__(self):
        return self

    async def __aexit__(self, *_):
        return False


def _modulo(nome, **atributos):
    m = types.ModuleType(nome)
    m.__dict__.update(atributos)
    return m


def _importar_worker():
    settings = types.SimpleNamespace(
        pipeline_hmac_secret="HMAC-FALSO",
        express_internal_url="http://invalido",
        supabase_url="http://invalido",
        supabase_service_role_key="SERVICE-FALSA",
        storage_bucket="generated-recursos",
        deepseek_api_key="CHAVE-FALSA",
        deepseek_api_base="http://invalido",
        deepseek_model="deepseek-flash",
        radar_tese_ativa=False,
        ctb_dir=str(RAIZ / "CTB-compilado_files"),
        enquadramentos_json=str(RAIZ / "enquadramentos" / "saida" / "enquadramentos.json"),
        pipeline_env="development",
        smtp_host="",
        mail_from="",
    )
    dubles = {
        "httpx": _modulo("httpx", AsyncClient=_Cliente),
        "openai": _modulo("openai", AsyncOpenAI=mock.Mock()),
        "pydantic": _modulo("pydantic", BaseModel=_BaseModel),
        "supabase": _modulo("supabase", create_client=mock.Mock()),
        "config": _modulo("config", settings=settings),
        "pdf_peca": _modulo("pdf_peca", gerar_pdf=lambda _peca: PDF),
    }
    with mock.patch.dict(sys.modules, dubles):
        sys.modules.pop("worker", None)
        import worker
    return worker


worker = _importar_worker()


class TestWorkerRegistro(unittest.TestCase):
    def rodar(self, *, case=None, dispatch=None, ler=None, modelo=lambda: RASCUNHO,
              upload=None, express=None, email=None):
        """Roda o pipeline inteiro. `ler`, `upload`, `express` e `email` são falhas
        a injetar: recebem o argumento relevante e podem lançar."""
        self.eventos, self.uploads, self.pedidos, self.finish = [], [], [], []

        async def fetch(_client, _case_id):
            if ler:
                ler()
            return {"case": {**CASE, **(case or {})},
                    "dispatch": dispatch or {"dispatch_key": CHAVE, "status": "pending"}}

        async def chamar_modelo(usuario, sistema=None, historico=None):
            self.pedidos.append((usuario, sistema))
            return modelo()

        def subir(conteudo, caminho, tipo):
            self.eventos.append(f"upload {Path(caminho).suffix}")
            self.uploads.append((caminho, tipo, conteudo))
            if upload:
                upload(caminho)

        async def postar(_client, _path, corpo):
            self.eventos.append(corpo["action"])
            if express:
                express(corpo["action"])
            return {}

        async def enviar(*_args):
            self.eventos.append("email")
            if email:
                email()
            return "<id>"

        async def terminar(_client, _dk, sucesso, error_detail=None):
            self.finish.append(sucesso)

        corpo = json.dumps({"case_id": CASO_ID, "email": "x@example.com", "dispatch_key": CHAVE})
        with mock.patch.multiple(
            worker, fetch_case_aggregate=fetch, call_deepseek=chamar_modelo, upload_to_storage=subir,
            post_signed_internal=postar, send_email_pdf=enviar, notify_finish=terminar,
        ), self.assertLogs(level="INFO") as logs:
            asyncio.run(worker.run_dispatch_pipeline(corpo))
        self.log = "\n".join(logs.output)

    def registros(self):
        return [json.loads(c) for caminho, _, c in self.uploads if caminho.endswith(".json")]

    def test_sucesso_grava_pdf_registro_e_so_depois_email(self):
        self.rodar()
        self.assertEqual(self.eventos,
                         ["upload .pdf", "upload .json", "register_pdf", "email", "email_result"])
        self.assertEqual([(c, t) for c, t, _ in self.uploads],
                         [(f"{BASE}.pdf", "application/pdf"), (f"{BASE}.json", "application/json")])
        [d] = self.registros()
        self.assertEqual(d["resultado"], "peca_gerada")
        self.assertEqual(d["ia"]["tentativas"], [{"rascunho": RASCUNHO, "recusas": []}])
        self.assertEqual([(d["ia"]["usuario"], d["ia"]["sistema"])], self.pedidos)
        self.assertEqual(d["ia"]["modelo"], "deepseek-flash")
        self.assertEqual(d["dados_do_cliente"]["justificativa"], "Meu filho dirigia.")
        self.assertIs(d["dados_do_cliente"]["cliente_conduzia"], False)
        self.assertEqual(d["base_legal"]["enquadramento"], "art. 218, I")
        self.assertIsNotNone(d["decisoes"])
        self.assertIsNotNone(d["peca"])
        self.assertEqual(d["pdf"], {"sha256": hashlib.sha256(PDF).hexdigest(), "caminho": f"{BASE}.pdf"})
        texto = self.uploads[1][2].decode("utf-8")
        for segredo in ("CHAVE-FALSA", "HMAC-FALSO", "SERVICE-FALSA", "TOKEN-SECRETO"):
            self.assertNotIn(segredo, texto)
        self.assertNotIn("Meu filho dirigia", self.log)
        self.assertEqual(self.finish, [True])

    def test_passageiro_escolhe_a_regra(self):
        with mock.patch.dict(CASE, cliente_passageiro=True):
            self.rodar()
        [d] = self.registros()
        self.assertIn(prompt.REGRA_CONDUTOR_PASSAGEIRO, d["ia"]["sistema"])
        self.assertNotIn("cliente_passageiro", d["ia"]["usuario"])
        self.assertIs(d["dados_do_cliente"]["cliente_passageiro"], True)
        self.assertIn("condutor=passageiro", self.log)

    def test_dados_pessoais_vao_a_peca_e_nao_ao_modelo(self):
        pessoais = {"cnh": "04512345678", "telefone": "21987654321",
                    "endereco": "Rua das Laranjeiras, 120", "cep": "22240003"}
        self.rodar(case=pessoais)
        [(usuario, sistema)] = self.pedidos
        for valor in (CASE["nome"], CASE["cpf"], CASE["email"], *pessoais.values()):
            with self.subTest(valor=valor):
                self.assertNotIn(valor, usuario + sistema)
        self.assertIn(f"numero_auto: {CASE['numero_auto']}", usuario)
        [d] = self.registros()
        texto_da_peca = json.dumps(d["peca"], ensure_ascii=False)
        for valor in (CASE["nome"].upper(), "529.982.247-25", "04512345678", "Rua das Laranjeiras, 120"):
            with self.subTest(na_peca=valor):
                self.assertIn(valor, texto_da_peca)

    def test_escolhas_do_cliente_vao_ao_registro_e_nao_ao_modelo(self):
        escolhas = {"relato": "dispensou", "multa_de_radar": "sim", "dados_do_auto": "leitura", "enquadramento": "lista"}
        self.rodar(case={"escolhas_do_cliente": escolhas})
        [d] = self.registros()
        self.assertEqual(d["dados_do_cliente"]["escolhas_do_cliente"], escolhas)
        self.assertNotIn("dispensou", d["ia"]["usuario"] + d["ia"]["sistema"])

    def test_regra_da_defesa_previa_so_na_defesa_previa(self):
        for estagio, tem in ((peca.DEFESA_PREVIA, True), (peca.RECURSO_JARI, False), ("outro", False)):
            with self.subTest(estagio=estagio):
                self.rodar(case={"especie_documento": estagio})
                self.assertEqual(prompt.REGRA_DEFESA_PREVIA in self.registros()[-1]["ia"]["sistema"], tem)

    def test_numero_da_notificacao_de_penalidade_nao_vai_na_defesa_previa(self):
        # 30/12/2026: a peça citou o número nos fatos de uma defesa prévia.
        for estagio, vai in ((peca.DEFESA_PREVIA, False), (peca.RECURSO_JARI, True)):
            with self.subTest(estagio=estagio):
                self.rodar(case={"especie_documento": estagio, "notificacao_penalidade": "P987654321"})
                d = self.registros()[-1]
                self.assertEqual("P987654321" in d["ia"]["usuario"], vai)
                self.assertEqual(d["dados_do_cliente"]["notificacao_penalidade"], "P987654321")

    def test_regra_do_limite_da_via_so_na_multa_de_velocidade(self):
        for amparo, tem in (("art. 218, I", True), ("art. 208", False), ("texto livre", False)):
            with self.subTest(amparo=amparo):
                self.rodar(case={"amparo_legal": amparo})
                self.assertEqual(prompt.REGRA_LIMITE_DA_VIA in self.registros()[-1]["ia"]["sistema"], tem)

    def test_falha_do_registro_nao_impede_o_email(self):
        def upload(caminho):
            if caminho.endswith(".json"):
                raise RuntimeError("DADO-PESSOAL")

        self.rodar(upload=upload)
        self.assertIn("email", self.eventos)
        self.assertEqual(self.finish, [True])
        self.assertIn("RuntimeError", self.log)
        self.assertNotIn("DADO-PESSOAL", self.log)

    def test_duas_recusas_gravam_falhou(self):
        self.rodar(modelo=lambda: RASCUNHO_RUIM)
        self.assertEqual(self.eventos, ["upload .json"])
        [d] = self.registros()
        self.assertEqual(d["resultado"], "falhou")
        self.assertEqual([t["rascunho"] for t in d["ia"]["tentativas"]], [RASCUNHO_RUIM] * 2)
        self.assertTrue(all(t["recusas"] for t in d["ia"]["tentativas"]))
        self.assertEqual(d["erro"]["tipo"], "CitacaoForaDaBase")
        self.assertIsNone(d["peca"])
        self.assertEqual(self.finish, [False])

    def test_modelo_falha_grava_falhou(self):
        def modelo():
            raise prompt.RespostaDoModeloInvalida("resposta vazia do modelo")

        self.rodar(modelo=modelo)
        [d] = self.registros()
        self.assertEqual(d["resultado"], "falhou")
        self.assertEqual(d["ia"]["tentativas"], [])
        self.assertIn("Meu filho dirigia.", d["ia"]["usuario"])
        self.assertEqual(self.finish, [False])

    def test_express_recusa_depois_do_registro(self):
        def express(acao):
            if acao == "register_pdf":
                raise RuntimeError("500")

        self.rodar(express=express)
        self.assertEqual([d["resultado"] for d in self.registros()], ["peca_gerada"])
        self.assertEqual(self.finish, [False])

    def test_storage_fora_do_ar(self):
        def upload(_caminho):
            raise RuntimeError("fora do ar")

        self.rodar(upload=upload)
        self.assertEqual(self.eventos, ["upload .pdf", "upload .json"])
        self.assertEqual(self.finish, [False])

    def test_falha_do_email_mantem_o_registro(self):
        def email():
            raise RuntimeError("550")

        self.rodar(email=email)
        self.assertEqual([d["resultado"] for d in self.registros()], ["peca_gerada"])
        self.assertEqual(self.finish, [False])

    def test_caso_concluido_nao_toca_no_registro(self):
        self.rodar(case={"document_status": "completed"},
                   dispatch={"dispatch_key": CHAVE, "status": "sent"})
        self.assertEqual(self.uploads, [])

    def test_caso_nao_lido_nao_tem_registro(self):
        def ler():
            raise RuntimeError("404")

        self.rodar(ler=ler)
        self.assertEqual(self.uploads, [])
        self.assertEqual(self.finish, [False])


class TestSemChaveDoModelo(unittest.TestCase):
    """Sem DEEPSEEK_API_KEY, o cliente pagante recebia um PDF-placeholder."""

    def chamar(self, ambiente):
        with mock.patch.multiple(worker.settings, deepseek_api_key="", pipeline_env=ambiente):
            return asyncio.run(worker.call_deepseek("contexto"))

    def test_em_producao_falha(self):
        for ambiente in ("production", "Production"):
            with self.assertRaisesRegex(RuntimeError, "DEEPSEEK_API_KEY"):
                self.chamar(ambiente)

    def test_em_desenvolvimento_segue_com_o_aviso(self):
        self.assertIn("Modo sem IA", self.chamar("development"))


if __name__ == "__main__":
    unittest.main()
