# Change a calculation without changing its meaning

**Inputs.** Read the [data model](../../docs/data-model.md) for grain, the [metric dictionary](../../docs/metrics.md) for expected behavior, and the [decision log](../../docs/decisions-and-limitations.md) for assumptions. Inspect [table definitions](definition/tables/) and [relationships](definition/relationships.tmdl) before changing a measure.

**Process.** Trace the affected filter path to the fact table. Use [SalesLines](definition/tables/SalesLines.tmdl) for the measures it owns; a visual displaying a KPI is not its implementation. If the intended business meaning changes, amend the relevant dictionary or decision entry along with the implementation. For downstream references follow the [report contract](../LuminaFlow.Report/CONTEXT.md).

**Outputs.** Keep the versioned TMDL and its business explanation at their existing paths. Desktop caches, live API payloads and local settings are not deliverables.

**Check.** Run `node scripts/validate_portfolio.mjs` at the repository root. This is a structural check, not a DAX execution test. Open the [PBIP](../LuminaFlow.pbip) in Power BI Desktop, refresh the synthetic source, reconcile revenue against the [dictionary](../../docs/metrics.md), and test the impacted measure at its intended grain and with a filter. If Desktop is unavailable, mark this check pending rather than treating valid JSON as semantic sign-off.
