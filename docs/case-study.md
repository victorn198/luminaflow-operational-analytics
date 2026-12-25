# LuminaFlow | Caso de BI: revisão de ruptura de estoque
[Português](#português--decisão-em-90-segundos) · [English](#english--the-90-second-decision) · [Projeto Power BI / Power BI project](../power_bi/LuminaFlow.pbip)

**Evidência estática de um projeto pessoal, não captura de dashboard nem execução do Power BI.** Os resultados abaixo são os da projeção da fonte sintética DummyJSON revisada em 22/12/2026, reproduzíveis pelo [oráculo independente](../verification/README.md). A API não fornece transações datadas, moeda, depósito ou SLA. A revisão nativa no Desktop permanece pendente.

**Static evidence from a personal project, not a dashboard capture or Power BI execution.** The results below come from the reviewed 2026-12-22 synthetic DummyJSON projection and its [independent oracle](../verification/README.md). The API supplies neither transaction dates, currency, warehouses nor SLAs. Native Desktop acceptance remains pending.

## Português — decisão em 90 segundos

**1. Problema.** O planejador quer saber o que revisar antes de repor. O estoque agregado não permite identificar rupturas por produto: uma sobra de uma moto não abastece outra.

**2. Evidência.** A categoria motorcycle tem 180 unidades em estoque, acima da meta agregada de 108; subtrair esses totais sugeriria falta igual a zero. Conferir SKU por SKU revela, ao contrário, **44 unidades de falta em três produtos**. É nesta fila que concentro a revisão. Os totais abaixo incluem toda a demanda observada; não são o consumo de um único mês.

## Tabela de evidência / Evidence table

<!-- CASE_EVIDENCE_BEGIN -->
| Recorte / Scope | SKUs | Demanda / Units sold | Estoque / Stock | Meta / Target | SKUs com falta / Short SKUs | Falta / Shortfall | Status por SKU / SKU status |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Catálogo / Catalog | 194 | 2417 | 9779 | 3256 | 40 | 435 | — |
| Categoria motorcycle / Motorcycle category | 5 | 84 | 180 | 108 | 3 | 44 | — |
| Sportbike Motorcycle | 1 | 20 | 0 | 25 | 1 | 25 | Out of Stock |
<!-- CASE_EVIDENCE_END -->

Os valores de meta e falta são para SKUs elegíveis; o estoque é a soma do catálogo selecionado. O status só se aplica a um único SKU. A tabela é conferida automaticamente contra os três recortes do oráculo pela [CI](../verification/test_recruiter_case.py).

**3. Regra.** Para cada SKU com demanda observada positiva, meta = máximo entre 10 e arredondamento para cima de (demanda × 1,25). Falta = máximo entre 0 e (meta − estoque); soma-se apenas a falta positiva de cada SKU. Na Sportbike Motorcycle, a meta é max(10, ⌈20 × 1,25⌉) = 25 e o estoque é zero. A falta resultante é 25. Sem demanda não há meta; estoque ausente é desconhecido, nunca zero. Se um SKU elegível tiver estoque desconhecido, a falta total completa fica em branco.

**4. Próxima ação.** Confirmar contagem física/reservas do SKU; se a ruptura persistir, cruzar lead time, lote mínimo e custo com o responsável de compras. Só então decidir prioridade e quantidade. A falta é uma indicação para revisão, não um pedido de compra nem uma previsão. Filtro de estado do cliente não localiza o estoque.

## English — the 90-second decision

**1. Problem.** A planner needs a review queue ahead of replenishment. One motorcycle's excess inventory does not cover another's stockout.

**2. Evidence.** The motorcycle category's stock (180 units) exceeds its summed target (108); pooling would suggest zero shortage. Per-SKU calculation instead identifies **44 units of shortage across three products** (see the evidence table). Use all observed demand, not a single month's sales.

**3. Rule.** For each SKU with positive observed demand, the illustrative target is max(10, ceil(demand × 1.25)). Sum only max(0, target − on-hand stock) per SKU. Sportbike Motorcycle sold 20 units and has zero stock: target 25 and shortage 25. No observed demand means no target; a missing stock value is unknown, not zero. Unknown stock on an eligible SKU blocks a complete shortfall total.

**4. Action.** Check the physical count and reservations. If still short, obtain supplier lead time, minimum order and cost from the purchasing owner before deciding what to replenish. This is a review signal, not a purchase order or a forecast; client state is not warehouse geography.

## Prova técnica / Technical proof

| Competência / Skill | Artefato / Where to inspect |
| --- | --- |
| Power Query (M) — projeção explícita, validação de paginação e chaves / explicit projection, page/key validation | [Contrato da fonte](source-contract.md) · [Products.tmdl](../power_bi/LuminaFlow.SemanticModel/definition/tables/Products.tmdl#L43) |
| Modelo dimensional / dimensional modeling — linha do carrinho, chaves e relacionamentos | [Data model](data-model.md) · [Relationships](../power_bi/LuminaFlow.SemanticModel/definition/relationships.tmdl) |
| DAX — contexto de filtro e iterador por SKU / filter context and SKU iterator | [Current Stock, Target Stock, Reorder Qty and Stock Status](../power_bi/LuminaFlow.SemanticModel/definition/tables/SalesLines.tmdl#L189-L227) · [Metric definitions](metrics.md) |
| Qualidade e rastreabilidade / quality and traceability — 800 ocorrências de linha e 788 pares distintos, preservar 12 ocorrências / preserve 12 repeated SKU occurrences | [Source ledger](../verification/source-ledger.json) · [Negative controls](../verification/test_numbers.py) |
| Comunicação com stakeholder / stakeholder communication | [Regras explicadas, com exemplos](como-calculamos.md) · [Decisions and limitations](decisions-and-limitations.md) |

### Reproduzir sem login / Reproduce without signing in

Leia este caso diretamente no GitHub; não é necessário instalar Power BI para entender a decisão. Para confirmar o cálculo offline em uma cópia do repositório com Python:

Read this case directly on GitHub; no Power BI installation is required to understand the decision. To confirm the offline calculation from a repository copy with Python:

```sh
python verification/verify_numbers.py
python -m unittest discover -s verification -p "test_*.py"
```

A primeira etapa verifica 39 medidas em três recortes e quatro controles de fonte por recorte contra o contrato; não executa DAX. O teste deste caso compara a tabela com `values(source-ledger.json)`. A [revisão de origem](../verification/README.md) também explica como conferir as duas projeções originais por SHA-256, se a fonte atual ainda corresponder aos hashes.

The first command checks the 39-measure, three-scope contract with four source controls per scope; it does not execute DAX. This case test compares the table with `values(source-ledger.json)`. The [source verification](../verification/README.md) explains how to compare both original projections by SHA-256 if the current source still matches.

### Avaliação nativa / Native acceptance — pendente / pending

A CI valida os artefatos TMDL/PBIR, vínculos de medidas e referências. A [captura anterior](../assets/screenshots/operational-overview.png) é histórica. O caso não declara atualização nativa, renderização atual, publicação em Power BI Service, RLS nem mudança de performance.

The CI validates TMDL/PBIR, metric bindings and reference numbers. The [earlier screenshot](../assets/screenshots/operational-overview.png) is historical. This case does not claim a native refresh, new render, Power BI Service deployment, RLS or performance improvement.

Abra uma cópia local do PBIP, atualize anonimamente, registre versão e instante, use os [testes de filtros, consultas e visual](desktop-acceptance.md) e execute [native-audit.dax](../verification/native-audit.dax) em DAX Query View. Exporte o resultado real; somente uma comparação aprovada do CSV com os dados atualizados permite validar os números do mecanismo nativo. Não confundir números do oráculo com exportação do Desktop.

Open a local copy of the PBIP, refresh anonymously, record the version and timestamp, follow the [filter, query and visual checks](desktop-acceptance.md) and run [native-audit.dax](../verification/native-audit.dax) in DAX Query View. Export its real result: only a matched CSV against the refreshed data can verify native engine numbers. Never pass oracle output off as a Desktop export.
