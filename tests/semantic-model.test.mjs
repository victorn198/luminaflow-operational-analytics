import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const tmdl = readFileSync(new URL('../power_bi/LuminaFlow.SemanticModel/definition/tables/SalesLines.tmdl', import.meta.url), 'utf8');
function measure(name) {
  const entry = tmdl.indexOf(`\tmeasure '${name}' =`);
  assert.notEqual(entry, -1, name);
  return tmdl.slice(entry, tmdl.indexOf('\n\t\tformatString:', entry));
}

// Structural guards only: Desktop checks run against the DAX engine separately.
test('filtering the selected segment cannot roll the latest month back', () => {
  assert.match(measure('Latest Operational Month'), /REMOVEFILTERS\(\)/i);
  for (const metric of ['Net Revenue', 'Orders', 'Units Sold', 'Active Clients', 'Weighted Discount Rate']) {
    for (const period of ['Current Month', 'Previous Month']) {
      assert.match(measure(`${metric} ${period}`), /ALL\('Calendar'\)/i);
    }
  }
});
test('rate changes require observations; discount is a difference of percentage points', () => {
  assert.match(measure('Average Order Value MoM'), /ISBLANK/i);
  assert.match(measure('Weighted Discount Rate MoM'), /ISBLANK/i);
  assert.doesNotMatch(measure('Weighted Discount Rate MoM'), /DIVIDE/i);
});
test('catalog targets are SKU-specific and independent from customer geography or time', () => {
  assert.match(measure('Target Stock'), /SUMX\(/i);
  assert.match(measure('Target Stock'), /VALUES\('Products'\[ProductId\]\)/);
  assert.match(measure('Target Stock'), /REMOVEFILTERS\('Clients'\)/);
  assert.match(measure('Target Stock'), /REMOVEFILTERS\('Calendar'\)/);
  assert.match(measure('Reorder Qty'), /SUMX\(/i);
  assert.match(measure('Current Stock'), /ISBLANK/i);
  assert.match(measure('Stock Status'), /HASONEVALUE\('Products'\[ProductId\]\)/);
});


const { reconcile } = await import('../scripts/reconcile-model.mjs');
const products = [{ id: 1, category: 'A', stock: 2 }, { id: 2, category: 'B', stock: 100 },
                  { id: 3, category: 'Never', stock: 0 }];
const line = (id, quantity, gross, net) => ({ id, quantity, total: gross, discountedTotal: net });
const carts = [{ id: 1, userId: 1, products: [line(1, 4, 100, 90), line(1, 4, 100, 90)] },
               { id: 2, userId: 2, products: [line(2, 1, 10, 8)] }];

test('a later purchase by another category pins February, while historical SKU demand stays global', () => {
  const all = reconcile(carts, products);
  assert.deepEqual([all.current.month, all.current.orders, all.previous.orders, all.discountChangePP], ['2025-02', 1, 1, 10]);
  assert.deepEqual([all.source.lines, all.source.repeatedCartProductPairs], [3, 1]);
  const scoped = reconcile(carts, products, { category: 'A', clientId: 2 });
  assert.deepEqual([scoped.current.month, scoped.current.net, scoped.current.averageOrder, scoped.discountChangePP],
                   ['2025-02', 0, null, null]);
  assert.deepEqual([all.inventory.currentStock, all.inventory.targetStock, all.inventory.reorderQty], [102, 20, 8]);
  assert.deepEqual([scoped.inventory.currentStock, scoped.inventory.targetStock, scoped.inventory.reorderQty], [2, 10, 8]);
  assert.deepEqual([all.inventory.demandSkus, all.inventory.noDemandSkus, all.inventory.positiveGaps], [2, 1, 1]);
});
test('unknown stock blocks a complete suggestion, and no observed demand does not imply a ten-unit order', () => {
  const r = reconcile(carts, [{ ...products[0], stock: null }, ...products.slice(1)]);
  assert.equal(r.inventory.currentStock, null);
  assert.equal(r.inventory.reorderQty, null);
  assert.equal(r.inventory.targetStock, 20);
  const none = reconcile([], products);
  assert.deepEqual([none.current, none.discountChangePP, none.inventory.targetStock, none.inventory.reorderQty], [null, null, null, null]);
  const empty = reconcile(carts, products, { category: 'Never' });
  assert.deepEqual([empty.inventory.currentStock, empty.inventory.targetStock, empty.inventory.reorderQty], [0, null, null]);
});
