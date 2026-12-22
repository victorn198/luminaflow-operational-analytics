# Source contract: complete, anonymous collections before import

The report reads three public [DummyJSON](https://dummyjson.com/docs) collections. Every partition uses [Web.Contents](https://learn.microsoft.com/en-us/powerquery-m/web-contents) with the same literal base URL, a fixed relative path, an explicit field projection, a 30-second timeout and `limit=0`. No API key or raw cache belongs in the repository. In Desktop, choose anonymous access for `https://dummyjson.com` if prompted.

| Partition | Requested values | Imported grain and optional fields |
|---|---|---|
| Clients | `users: id,address,company` | One client: ID, state, department. The API currently ignores dotted nested selectors; requesting only `address.state` and `company.department` returned ID alone. The two nested records pass transiently through M, but no street address, name, contact, credentials, employer name or other personal attribute is imported or printed. |
| Products | `products: id,title,category,brand,price,stock` | One catalog product. A missing brand remains null. An individually omitted or null stock value stays blank; it is not zero. A negative/fractional stock or a stock field absent from the whole response fails the contract. An explicitly all-null stock column means inventory is unknown, not empty. |
| SalesLines | `carts: id,userId,products,totalProducts` | One **occurrence** in the cart's product list, keyed inside that snapshot by (CartId, CartLineNumber). The 1-based ordinal preserves repeated SKUs; it is not a durable cross-refresh ID if the provider reorders the list. The header's product count validates line completeness but is not imported. Gross and net are line amounts, not cart totals. |

All collections must be nonempty, begin at offset zero, contain the declared number of records and have unique positive collection keys. The M expressions fail on partial pages or invalid required values. The optional cross-endpoint audit also detects orphan product/client references without making the three import partitions refetch one another. A live service does not give a transactionally consistent multi-endpoint snapshot: if the upstream changes during acquisition, retry/check discrepancies; do not drop unmatched lines to force a pass.

## Why the cart key matters

An aggregate-only source check on 2026-12-22 observed 194 products, 208 clients, 208 carts and 800 line occurrences. Grouping by cart and SKU instead would yield only 788 distinct pairs. Of the 194 products, 92 had no brand; none had missing stock.

The cart-level net sum was 3,456,709.58. Repeating each cart net on each of its product lines and summing would report 15,469,677.88 (4.475×). The previous model **exposed** that misleading aggregate; the canonical net revenue measure already sums line amounts, not headers. The source does not specify a currency. These numbers describe that public response, not an immutable historical dataset or a Desktop refresh.

## Reproduce

From repo root with Node 22+:

```sh
npm ci --prefix scripts/source --ignore-scripts --no-fund --no-audit
node scripts/source/check.mjs
node --test tests/source-contract.test.mjs
# Optional network call. Prints only aggregate counts; no response files.
node scripts/source/check.mjs --live
```

The first command installs the locked [Microsoft Power Query parser](https://github.com/microsoft/powerquery-parser) in the test harness, not in the report. The offline check parses all three actual embedded M expressions, verifies the model/request projections and checks the guards are present. Independent fixtures exercise partial pages, duplicate collection IDs, incomplete cart lists, repeated SKUs, bad amounts and orphan keys. The optional live check runs the same shape/key checks against the projected responses; it does **not** run the M engine. A refresh in Power BI Desktop and visual/DAX checks remain separate acceptance steps.
