# LuminaFlow: start here

Use the [workspace map](CONTEXT.md) to select the model or report contract. The [project overview](README.md) is the human introduction; [security guidance](SECURITY.md) applies throughout. Keep Power BI project paths and IDs stable.

| Regra numérica ou vínculo de medida | Gate executável |
|---|---|
| Não agrupar linhas repetidas nem compensar estoque entre SKUs, não confundir %/pp ou nulo/zero | [Oráculo e testes de mutação](verification/README.md): `python verification/verify_numbers.py` e `python -m unittest discover -s verification` |
| Não declarar DAX executado por teste estático | [Consulta de três recortes e aceitação por export real](verification/native-audit.dax); manter a etapa Desktop pendente sem evidência. |
