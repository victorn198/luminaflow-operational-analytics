# Change a visual and verify the saved report

**Inputs.** Start with the [report-to-model binding](../../../power_bi/LuminaFlow.Report/definition.pbir), [page index](../../../power_bi/LuminaFlow.Report/definition/pages/pages.json), [reset bookmark](../../../power_bi/LuminaFlow.Report/definition/bookmarks/reset_filters.bookmark.json) and [layout builder](../../../scripts/build_luminaflow_powerbi.mjs). Check model field names via the [semantic contract](../model/CONTEXT.md).

**Process.** Follow the page ID from the index to the visual's JSON. Determine whether the builder owns that element before editing generated output. The builder also removes obsolete visual directories: do not run it as a read-only test. For an intentional rebuild, use an isolated branch and review all affected visuals and bookmarks.

**Outputs.** Version the reviewed PBIR changes under [the report definition](../../../power_bi/LuminaFlow.Report/definition/) and corresponding builder changes when applicable. Update the [historical screenshot](../../../assets/screenshots/operational-overview.png) only from a verified visual state.

**Check.** From the repository root run `node --check scripts/build_luminaflow_powerbi.mjs` and `node scripts/validate_portfolio.mjs`. In Desktop open [the report project](../../../power_bi/LuminaFlow.pbip), change a slicer, reset filters and verify the intended table sorting and visuals persist. Repository validation checks artifact structure, not appearance or bookmark behavior.

**Evidence handoff.** Keep slicer geography separate from warehouse stock. Before taking a replacement screenshot, perform the [Desktop acceptance](../../desktop-acceptance.md): check the selected scopes, tab order, visible units, reset and visual sort. Never regenerate a look-alike with another renderer.
