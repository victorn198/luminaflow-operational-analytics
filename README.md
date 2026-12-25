# LuminaFlow Operational Analytics

[Português](README.pt-BR.md) · [Power BI project](power_bi/LuminaFlow.pbip) · [Stakeholder guide: calculation rules and worked examples (PT-BR)](docs/como-calculamos.md) · [Metric definitions](docs/metrics.md) · [Verify in Desktop](docs/desktop-acceptance.md)

**Which products need attention before the next replenishment review?** In the reviewed DummyJSON sample, Sportbike Motorcycle had 20 units sold and zero in stock. Applying the report’s illustrative 25% buffer produces a **25-unit shortfall**. That is a reason to review the SKU, not an instruction to buy 25 units. The source has no warehouse-level inventory, lead-time or cost data.

**[90-second case study and reproducible results (no sign-in)](docs/case-study.md)** · See the motorcycle category example where a positive aggregate stock balance hides three SKU shortages. This is static source evidence, not current Desktop rendering.

## Read the two decisions separately

| Question | Result from the reviewed source | How to use it |
|---|---|---|
| What changed commercially? | December net revenue was **294,677.98**, versus **188,532.12** in November. Weighted discount rose from **10.81% to 13.34%**, a **2.53 percentage-point** increase. | The periods are simulated, the currency is unspecified, and mix can change the weighted rate. Select a category or client state and compare the same two months. |
| How much stock falls short of the illustrative targets? | **435 units across 40 SKUs**. The catalog held 9,779 units; five of the 194 products had no observed demand and received no speculative target. | Use category/brand to narrow the catalog. Client state does not locate inventory. Never offset one SKU’s shortage with another SKU’s surplus. |

The sample contains 208 synthetic carts and 800 line items. A product can occur twice in one cart; counting distinct cart/product pairs would discard 12 lines. The [source readout and assumptions](docs/decisions-and-limitations.md) distinguish source arithmetic, DAX definitions and actual Desktop testing.

![Historical Power BI Desktop capture of Operational Overview](assets/screenshots/operational-overview.png)

*Historical capture of the earlier report. The labels and numbers pictured are not acceptance evidence for this revision.*

## Try it

1. Clone the repository and open [LuminaFlow.pbip](power_bi/LuminaFlow.pbip) in Power BI Desktop with PBIP/PBIR support.
2. Refresh the public DummyJSON source with anonymous access. The source is mutable; a later refresh may produce different numbers.
3. Open **Operational Overview**, choose a category, then a client state. Compare the commercial cards with the catalog shortfall table, then reset the four slicers. For numerical checks, run the [read-only DAX queries](scripts/desktop_acceptance.dax) in Desktop.

Power Query imports products, clients and cart lines. Calendar, Clients and Products filter SalesLines in a star schema. PBIP, PBIR and TMDL are the versioned product; a website or PBIX binary is not required. See [model grain and relationships](docs/data-model.md), [the working map](CONTEXT.md), [the engineering checks](.github/workflows/quality.yml) and [security boundaries](SECURITY.md).

Repository code and authored assets: [MIT](LICENSE). The third-party synthetic data remains subject to its source terms.

[Numerical trust: independent reference, negative controls and Desktop acceptance](verification/README.md).
