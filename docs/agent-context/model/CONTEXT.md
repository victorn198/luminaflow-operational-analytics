# Change a calculation without changing its meaning

**Inputs.** Read the [source contract](../../source-contract.md) for API projections and the [data model](../../data-model.md) for grain, the [metric dictionary](../../metrics.md) for expected behavior, and the [decision log](../../decisions-and-limitations.md) for assumptions. Inspect [table definitions](../../../power_bi/LuminaFlow.SemanticModel/definition/tables/) and [relationships](../../../power_bi/LuminaFlow.SemanticModel/definition/relationships.tmdl) before changing a measure.

**Process.** Trace the affected filter path to the fact table. Use [SalesLines](../../../power_bi/LuminaFlow.SemanticModel/definition/tables/SalesLines.tmdl) for the measures it owns; a visual displaying a KPI is not its implementation. If the intended business meaning changes, amend the relevant dictionary or decision entry along with the implementation. For downstream references follow the [report contract](../report/CONTEXT.md).

**Outputs.** Keep the versioned TMDL and its business explanation at their existing paths. Desktop caches, live API payloads and local settings are not deliverables.

**Check.** Run `node scripts/validate_portfolio.mjs` at the repository root. This is a structural check, not a DAX execution test. Open the [PBIP](../../../power_bi/LuminaFlow.pbip) in Power BI Desktop, refresh the synthetic source, reconcile revenue against the [dictionary](../../metrics.md), and test the impacted measure at its intended grain and with a filter. If Desktop is unavailable, mark this check pending rather than treating valid JSON as semantic sign-off.

**Decision gates.** Use [the reviewed two-period and catalog reference](../../decisions-and-limitations.md). Reconcile missing stock, demand eligibility, summed SKU gaps and the fixed commercial anchor in [the native DAX query pack](../../../scripts/desktop_acceptance.dax). An offline source calculation is evidence for arithmetic, not proof that the Desktop engine ran the model.
