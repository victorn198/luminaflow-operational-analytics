# Change a visual and verify the saved report

**Inputs.** Start with the [report-to-model binding](definition.pbir), [page index](definition/pages/pages.json), [reset bookmark](definition/bookmarks/reset_filters.bookmark.json) and [layout builder](../../scripts/build_luminaflow_powerbi.mjs). Check model field names via the [semantic contract](../LuminaFlow.SemanticModel/CONTEXT.md).

**Process.** Follow the page ID from the index to the visual's JSON. Determine whether the builder owns that element before editing generated output. The builder also removes obsolete visual directories: do not run it as a read-only test. For an intentional rebuild, use an isolated branch and review all affected visuals and bookmarks.

**Outputs.** Version the reviewed PBIR changes under [the report definition](definition/) and corresponding builder changes when applicable. Update the [approved screenshot](../../assets/screenshots/operational-overview.png) only from a verified visual state.

**Check.** From the repository root run `node --check scripts/build_luminaflow_powerbi.mjs` and `node scripts/validate_portfolio.mjs`. In Desktop open [the report project](../LuminaFlow.pbip), change a slicer, reset filters and verify the intended table sorting and visuals persist. Repository validation checks artifact structure, not appearance or bookmark behavior.
