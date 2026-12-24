"""Registro de auditoria: um JSON por caso, ao lado do PDF no bucket privado.

Guarda o que se perdia: as instruções que o modelo recebeu, cada rascunho cru e
as recusas da conferência, junto dos dados do cliente e da peça final. Nunca vai
ao cliente nem ao log. Spec:
docs/superpowers/specs/2026-12-24-registro-de-auditoria-design.md.

Puro, sem dependências fora da stdlib: quem grava é o worker.
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Any

from base_legal import BaseLegal
from conferencia import Recusa
from peca import Peca

VERSAO = 1
# Credencial do navegador e hash de deduplicação: não são dados do cliente.
_FORA_DO_REGISTRO = frozenset({"form_token", "dup_guard"})


@dataclass
class Registro:
    """Preenchido pelo worker etapa a etapa: o que falta quando o caso falha sai `null`."""

    case_id: str
    dispatch_key: str
    case: dict[str, Any]
    modelo: str | None
    sistema: str | None = None
    usuario: str | None = None
    tentativas: list[dict[str, Any]] = field(default_factory=list)
    base: BaseLegal | None = None
    situacao_velocidade: str | None = None
    inciso_da_conta: str | None = None
    advertencia: bool | None = None
    peca: Peca | None = None
    pdf_sha256: str | None = None
    pdf_caminho: str | None = None

    def anotar_tentativa(self, rascunho: str, recusas: list[Recusa]) -> None:
        self.tentativas.append({"rascunho": rascunho, "recusas": [asdict(r) for r in recusas]})

    def _base_legal(self) -> dict[str, Any] | None:
        if self.base is None:
            return None
        return {
            "ctb_sha256": self.base.sha256,
            "ctb_obtido_em": self.base.obtido_em,
            "enquadramento": self.base.enquadramento,
            "codigo": self.base.codigo,
            "artigos": sorted(self.base.artigos),
        }

    def _decisoes(self) -> dict[str, Any] | None:
        if self.advertencia is None:
            return None
        return {
            "situacao_velocidade": self.situacao_velocidade,
            "inciso_da_conta": self.inciso_da_conta,
            "advertencia": self.advertencia,
            "frases_do_cliente_removidas": self.peca.frases_do_cliente_removidas if self.peca else None,
            "frases_do_condutor_removidas": self.peca.frases_do_condutor_removidas if self.peca else None,
            "pedido_do_modelo_removido": self.peca.pedido_do_modelo_removido if self.peca else None,
        }

    def para_json(self, erro: BaseException | None = None) -> bytes:
        dados = {
            "versao": VERSAO,
            "case_id": self.case_id,
            "dispatch_key": self.dispatch_key,
            "gerado_em": datetime.now(timezone.utc).isoformat(),
            "resultado": "falhou" if erro else "peca_gerada",
            "erro": {"tipo": type(erro).__name__, "mensagem": str(erro)} if erro else None,
            "dados_do_cliente": {k: v for k, v in self.case.items() if k not in _FORA_DO_REGISTRO},
            "ia": {
                "modelo": self.modelo,
                "sistema": self.sistema,
                "usuario": self.usuario,
                "tentativas": self.tentativas,
            },
            "base_legal": self._base_legal(),
            "decisoes": self._decisoes(),
            "peca": asdict(self.peca) if self.peca else None,
            "pdf": {"sha256": self.pdf_sha256, "caminho": self.pdf_caminho} if self.pdf_sha256 else None,
        }
        return json.dumps(dados, ensure_ascii=False, indent=2, default=str).encode("utf-8")
