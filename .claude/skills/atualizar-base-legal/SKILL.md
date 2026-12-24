---
name: atualizar-base-legal
description: Roteiro para atualizar o CTB compilado (CTB-compilado_files/) ou a tabela de enquadramentos da SENATRAN (enquadramentos/) — parser, testes e a armadilha do sha256 byte a byte.
---

# Atualizar a base legal

- **Atualizar o CTB:** salve de novo `https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm` como `CTB-compilado_files/l9503compilado.htm`, rode `python ctb_parser.py l9503compilado.htm --out saida` e os 41 testes do parser (precisam de `beautifulsoup4`, `lxml` e `pytest`, fora do venv). O `sha256` novo aparece no log de cada peça (`base legal … ctb_sha256=`). O `.htm` é guardado byte a byte (`-text` no `.gitattributes`); sem isso, o `sha256` do `ctb.json → meta` deixaria de bater com o arquivo versionado. Depois, rode o extrator de enquadramentos de novo: o `test_tabela_enquadramentos` reprova tabela conferida contra outro CTB. Desde 15/10/2026 o `parse_ref` lê "§ único" (antes descartava e caía no caput: "Art. 252, § único", o celular, virava o art. 252).
- **Atualizar a tabela de enquadramentos:** procure portarias da SENATRAN que alterem o Anexo IV da Portaria 354/2022 depois do `conferido_em` de `enquadramentos/alteracoes.json`; acrescente os códigos lá (com a portaria em `origem`), atualize a data, rode `enquadramentos/enquadramentos_parser.py` e os 23 testes — os totais e as rejeições fixados mudam junto, e cada rejeição nova se confere antes de atualizar o teste (`enquadramentos/README.md`). Hoje: 442 códigos, 427 na lista, 1 rejeitado (6068-5, amparo com outra lei).
