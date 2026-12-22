# What the LuminaFlow review can decide

## A source-backed replenishment example

The public [DummyJSON products](https://dummyjson.com/docs/products) and [carts](https://dummyjson.com/docs/carts) are synthetic. The reference check used the provider’s selective responses reviewed on **2026-12-22 UTC**. It did not execute Power Query or DAX in Desktop. On another refresh, first reconcile the source and grain; do not change a measure merely to recover an old screenshot.

The [independent reference command and exact projections](metrics.md#checking-the-numbers) let a reviewer repeat the calculation outside Power BI. Raw response SHA-256: carts `3ba67f5c6dea9a4e49805e3205782172ea4056107de9a6f0f22dc93e25f9ce2a`; products `d42fe3d19a0b6d8f1aca9a834e115dfab73443412e1e036f449d9444a947c3bb`. A new fingerprint can reflect a changed response, including formatting; compare the source aggregates before drawing a conclusion. Do not commit the raw responses.

| Check | Reviewed sample |
|---|---:|
| Catalog SKUs / total stock units | 194 / 9,779 |
| Carts / source line items / distinct cart-product pairs | 208 / 800 / 788 |
| SKUs with observed sales / SKUs with none | 189 / 5 |
| SKUs below their illustrative target / sum of their positive shortages | 40 / 435 |
| Sportbike Motorcycle: units sold / current stock / shortfall | 20 / 0 / 25 |

For an SKU with observed demand, the illustrative target is the larger of 10 and `ceil(units sold × 1.25)`. Only a positive shortfall contributes to the proposed review quantity. Applying one target to all sales and subtracting the lowest stock in the selection would return **3,022** units in this same sample. Pooling stock across products would hide individual shortages instead. Both answer the wrong question. An eligible product without a stock observation must block a complete-order total; five products without observed sales are not an excuse to invent demand.

The gap **is not a purchase order**. Shipment lead times, available-to-promise inventory, warehouse allocations, ordering constraints, costs and target service levels are not modeled. A stockout may warrant investigation even without an observable demand signal. Never interpret client state as inventory location.

## Compare a fixed commercial period

The source supplies no transaction date or currency. The model derives an operational date from a cart’s ID using a deterministic 2025 calendar so period comparison can be demonstrated. These are not actual trading months. All selected categories/states compare the same current and prior months, even if a category has no recent sales. The stock table instead describes the product catalog, using the observed demand history across dates and client locations.

| Simulated month | Net revenue, source units | Carts | Units | Weighted discount |
|---|---:|---:|---:|---:|
| November 2025 | 188,532.12 | 17 | 193 | 10.81% |
| December 2025 | 294,677.98 | 18 | 194 | 13.34% |

Discounts increased **2.53 percentage points**, not 23.4 points: 23.4% is the relative change in the rate. Ratios with an absent denominator say nothing about discount pressure. Revenue grew while units changed from 193 to 194; investigate mix before attributing the difference to demand or pricing. Seven categories, including motorcycle, had no December line in this sample. A November sale in such a category should not silently move its comparison month.

## Why this remains a Power BI project

The user needs product and geography slicers, a governed semantic model and ranked drill-in tables in Power BI. The errors above come from aggregating across SKUs or changing the comparison period under selection. A different frontend or database would not correct either definition; it would introduce a second implementation to reconcile. Keep PBIP/PBIR/TMDL and use an independent source-grain calculation plus [read-only Desktop checks](desktop-acceptance.md) for verification. No runtime or refresh-performance improvement is claimed without a paired Desktop measurement.

## Handling data and evidence

The public model retains only the needed client attributes: technical key, state and department. Identity/contact fields are not protected by hiding columns; they are excluded. The API can return nested address/company fields; Power Query must project only the required values into the model. Never commit raw user payloads, caches, local settings or credentials. See [the publication boundary](../SECURITY.md).

The project keeps one overview with four slicers and a reset bookmark scoped to those slicers. Existing native IDs and item folders remain stable. The checked-in image documents an earlier Desktop render and must not be passed off as a render of these changes.
