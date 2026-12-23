# Metric dictionary

All money values are expressed in **unspecified monetary units**, not dollars or reais. The API identifies neither a currency nor real transaction dates. The published measures and sales comparisons refer to a simulation.

| Metric | Definition at the selected grain |
|---|---|
| Net Revenue / Gross Revenue | Sum of discounted / pre-discount line totals respectively. Never sum the cart total once for each line. |
| Discount Value / Weighted Discount Rate | Gross minus net; discount value divided by gross. Do not average line discount percentages. |
| Orders / Active Clients | Distinct cart IDs / client IDs on eligible sales lines. These are not additive across products. |
| Units Sold | Sum of quantities on all sales lines, including multiple occurrences of a product in the same cart. |
| Average Order Value | Selected net revenue divided by distinct carts with eligible lines. This is the selected items’ contribution per cart when filtered by product. |
| Current Stock | Catalog units on hand, summed over selected SKUs. If a selected SKU has unknown stock, a complete selection total is unavailable. |
| Target Stock | For each SKU with positive observed units: `max(10, ceil(units × 1.25))`. Sum these SKU targets. No positive observed demand means no target, not ten units. |
| Reorder Qty | Sum the positive gap `max(0, target − stock)` for each eligible SKU separately. Surplus for one SKU cannot fulfill another’s shortage. An eligible SKU with unknown stock blocks the complete gap total; a fully ineligible selection is blank. |
| Stock Status | One catalog SKU only: unknown stock → **Unknown Stock**; no eligible demand → **No Observed Demand**; otherwise **Out of Stock** (zero), **Low Stock** (below target), or **Healthy**. A multi-SKU selection has no single status. |

## Two different windows

**Commercial cards.** All six use the latest month containing *any* imported sale, compared with the preceding calendar month. Category, brand, client state and department filter the displayed amounts, never the month choice. If the selected category has no sales in that month, volume and revenue are zero; averages/rates without a denominator are blank. A zero comparison base has no relative percentage change. An empty snapshot has no anchor month. Net revenue, orders, units, AOV, and active-client changes are **relative percentages**. Weighted discount change is the **difference in percentage points**, blank if either rate is undefined.

**Inventory.** Stock is a catalog snapshot, not stock in the customer’s state. Demand here is the selected SKU’s units over **all** observed sales, ignoring calendar, state and department; category/brand still select SKUs. The heuristic is neither a forecast nor a purchase order. It does not model delivery lead time, supplier minimum quantities, allocations, costs or service levels.

The native **Regras de vendas** and **Regras de estoque** tabs and the [stakeholder guide](como-calculamos.md) explain these rules without DAX, including a map of all 39 measures.

## Checking the numbers

The [independent JavaScript reconciliation](../scripts/reconcile-model.mjs) accepts the saved responses from the official [carts projection](https://dummyjson.com/carts?limit=0&select=id,userId,products) and [product projection](https://dummyjson.com/products?limit=0&select=id,title,category,brand,stock), and prints only aggregate results and the input fingerprints:

```
node scripts/reconcile-model.mjs carts.json products.json
node scripts/reconcile-model.mjs carts.json products.json motorcycle
node --test tests/semantic-model.test.mjs
```

In the verified responses, 208 carts produced 800 lines for 194 catalog products. Twelve repeated cart/product occurrences were retained. December vs November 2025 gave net revenue **294,677.98 / 188,532.12** and weighted discounts **13.34% / 10.81%** (change **+2.53 pp**). Seven categories had no December sales: a category selection must not quietly switch the cards to November. For 189 products with observed demand, 40 positive gaps totaled **435 units**; five products had no observed demand. Stock across all 194 products was 9,779 units. This is independent arithmetic on a changeable synthetic source, **not a DAX-engine run or refreshed Desktop screenshot**.
