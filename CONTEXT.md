# Workspace map

| Change | First working contract |
| --- | --- |
| Source fields, grain, relationships, DAX, or replenishment assumptions | [Semantic model](docs/agent-context/model/CONTEXT.md) |
| Page visuals, slicers, bookmarks, layout, or screenshot evidence | [Report presentation](docs/agent-context/report/CONTEXT.md) |
| No-login stakeholder/recruiter case | [Case study](docs/case-study.md); [evidence-table gate](verification/test_recruiter_case.py) uses the same independent oracle, not Desktop. |

The shared product entry is [LuminaFlow.pbip](power_bi/LuminaFlow.pbip); [repository validation](.github/workflows/quality.yml) and an actual Desktop refresh test different things. For user-facing interpretation, keep the existing [metric dictionary](docs/metrics.md) and [decisions and limitations](docs/decisions-and-limitations.md) as the references.

**Stakeholder rules.** The native report tabs and [Portuguese methodology](docs/como-calculamos.md) share the text in `scripts/stakeholder-guide.mjs`. When a calculation changes, revise the business rules, regenerate the report and guide, and run the coverage tests.

**Release evidence.** For an inventory or period change, follow the [reviewed source readout](docs/decisions-and-limitations.md), then run the [Desktop acceptance queries](scripts/desktop_acceptance.dax) on a refreshed local copy. A checked-in screenshot is historical; consulting it or passing repository CI does not certify the new visuals. The [Desktop guide](docs/desktop-acceptance.md) lists the scope, grain and evidence to record.

**Review method.** [PStack](https://github.com/backnotprop/pstack/tree/8dc8b6a4d148e04599f0f09ea5043e7a8f87a343/skills) complements this map: separate model, ingestion, report, release and QA changes; challenge the proposed stock total against per-SKU evidence; test incomplete pages, missing stock, invalid references and a missing comparison before accepting a change. No runtime rewrite or performance claim follows from a faster structural check. [Source](docs/source-contract.md), [DAX](docs/desktop-acceptance.md) and [report](docs/report-acceptance.md) checks have different scopes.

[Numerical acceptance and field lineage](verification/README.md).
