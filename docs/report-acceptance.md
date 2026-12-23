# Operational overview: what to verify in Power BI

The report file, not a screenshot, is the interactive deliverable. The available screenshot is a historical reference, not evidence of the current build. Open the [PBIP project](../power_bi/LuminaFlow.pbip) in Power BI Desktop for final acceptance.

| Question | Expected behavior |
|---|---|
| Where can a stakeholder inspect the calculations? | Select the visible Regras de vendas and Regras de estoque page tabs. Read every card and verify wrapping, contrast, keyboard order, and return to Operational Overview. The guide must not require opening the model. |
| Which calendar month am I looking at? | The Net Revenue title names the latest simulated month. All six cards share that month. Selecting a state or category with no orders that month must not silently switch to an older one. A missing average or rate is not zero. |
| What does the discount change mean? | The callout is a percentage of gross sales; its comparison is in **percentage points**. For example, moving from 10% to 12% is +2 pp, not +20%. The other five comparisons are relative percentages. The source does not specify a currency. |
| Why do the bars and cards differ? | The cards compare months. The bars rank the top 10 categories or 8 client states by net revenue across all dates, and the product table ranks the top 10 products on that same basis. Slicers still apply. Inspect a ranking in focus mode or via its options menu rather than estimating a value from bar length. |
| Who is short of stock? | Inventory Watch ranks modeled product gaps, not a regional stock balance or an order to place. Change client state or department: sales can change; catalog stock and all-date demand must not. Category and brand do apply. Unknown stock or no observed demand is not a supported recommendation. |
| Can I navigate without a mouse? | In reading view, traverse filters and Reset, then six cards, two charts and two tables. Check the spoken descriptions and read the actual numbers. Reset must restore the four slicers and leave the ranking sorts intact. Verify text/status is meaningful without its color. |

At 100% and fit-to-page, inspect the first card's dynamic title and the longest category, product and state names. Check clipping on the rightmost card and inventory columns. If a phone layout is required, verify it on a supported device/view before claiming mobile support.

**What the repository checks:** `node --test tests/report_presentation.test.mjs` reads the saved PBIR without writing to it. It checks native descriptions, tab order and canvas bounds, ranking scopes and limits, access to focus/options, KPI formats and small-text color contrast. It does **not** execute DAX, render pixels, drive a screen reader, or verify bookmark interaction in Desktop/Service.
