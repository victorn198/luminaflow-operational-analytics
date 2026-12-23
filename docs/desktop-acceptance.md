# Verify the report in Power BI Desktop

Open a disposable local clone of [the PBIP](../power_bi/LuminaFlow.pbip) in Power BI Desktop and refresh using the public DummyJSON source. The repository checks do not start Desktop, execute M or DAX in its engine, or certify visual rendering. Do not publish the report to perform these checks.

1. In [DAX query view](https://learn.microsoft.com/en-us/power-bi/transform-model/dax-query-view), paste [the four read-only queries](../scripts/desktop_acceptance.dax) into a new tab and run them. There is no model update to apply. Record Desktop version, refresh date and whether refresh completed; the API can change. Every category should use the same latest simulated month. Compare each available discount change with `100 × (current rate − prior rate)`. A missing comparison should be blank, not zero.
2. Compare different client states. Revenue is about the selected customers. The stock and shortfall columns describe the same catalog across states; never add them across the results. A category or brand selection in the report should narrow the product set.
3. Check the catalog total. With no eligible SKU missing stock, the total shortfall should match the known SKU gaps. A missing eligible stock must leave the total blank. The entire catalog should not receive a single SKU status. Inspect the top known gaps in result four; one product's surplus must not offset another's shortage.
4. In **Operational Overview**, select a category, then a state. Check that the simulated-month cards, full-history rankings and catalog table state their respective scopes. Use Reset; the four slicers should clear and the visual sort order should survive. Navigate the controls by keyboard and inspect the report in the actual Desktop window.

For visual-specific checks, including the type of change shown in each card and keyboard traversal, use the [report acceptance sheet](report-acceptance.md).

A worked example (illustrative, not an API result): SKU A sells 12 units and has 5 in stock; SKU B sells 4 units and has 40 in stock. A 25% buffer and 10-unit floor give targets of 15 and 10. The shortfalls are **10 and 0**: the operational total is **10**, not 15 from applying the target to combined demand and subtracting minimum stock, and not 0 from pooling all stock. That shortfall is not a purchase order: demand reflects simulated data and supplier or warehouse constraints are not modeled.

If a query or visual fails, capture its scope and exact observed value. A successful schema check or a historical screenshot does not substitute for this step. Close the disposable copy without committing local caches or saved query tabs.

**Machine-readable native check:** run [the three-scope export](../verification/native-audit.dax) on the refreshed model and [compare its unformatted CSV](../verification/README.md). Keep this gate pending until you actually have the native output.
