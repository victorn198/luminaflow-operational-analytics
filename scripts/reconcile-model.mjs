import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const sum = xs => xs.reduce((a, b) => a + b, 0);
const money = cents => cents / 100;
const simMonth = cartId => new Date(Date.UTC(2025, 0, 1 + (cartId - 1) * 37 % 365)).toISOString().slice(0, 7);
const priorMonth = month => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7) - 2, 1)).toISOString().slice(0, 7);

// Independent source oracle, not a DAX evaluator. It never outputs cart or client IDs.
export function reconcile(carts, products, { category, clientId } = {}) {
  const catalog = new Map(products.map(p => [p.id, p]));
  const scoped = p => !category || p.category === category;
  const units = new Map();
  const months = new Map();
  const categoryMonths = new Map();
  let lines = 0;
  const linePairs = new Set();
  let latest = null;
  for (const cart of carts) {
    const month = simMonth(cart.id);
    for (const line of cart.products) {
      const p = catalog.get(line.id);
      if (!p) throw Error('Unmapped sales-line product');
      lines++;
      linePairs.add(cart.id + ':' + line.id);
      latest = latest && latest > month ? latest : month;
      if (!categoryMonths.has(p.category) || categoryMonths.get(p.category) < month) categoryMonths.set(p.category, month);
      if (!scoped(p)) continue;
      // Client filters apply to commercial totals, never to the global per-SKU demand baseline.
      units.set(p.id, (units.get(p.id) ?? 0) + line.quantity);
      if (clientId !== undefined && clientId !== cart.userId) continue;
      if (!months.has(month)) months.set(month, { net: 0, gross: 0, units: 0, orders: new Set(), clients: new Set() });
      const m = months.get(month);
      m.net += Math.round(100 * line.discountedTotal); m.gross += Math.round(100 * line.total);
      m.units += line.quantity; m.orders.add(cart.id); m.clients.add(cart.userId);
    }
  }
  function period(month) {
    if (!month) return null;
    const m = months.get(month) ?? { net: 0, gross: 0, units: 0, orders: new Set(), clients: new Set() };
    return { month, net: money(m.net), gross: money(m.gross), units: m.units,
      orders: m.orders.size, clients: m.clients.size, averageOrder: m.orders.size ? money(m.net) / m.orders.size : null,
      discountRate: m.gross ? (m.gross - m.net) / m.gross : null };
  }
  const rows = products.filter(scoped).map(({ id, stock }) => {
    const observed = units.get(id) ?? 0;
    const target = observed > 0 ? Math.max(10, Math.ceil(observed * 1.25)) : null;
    const gap = stock == null || target === null ? null : Math.max(0, target - stock);
    return { stock, target, gap };
  });
  const eligible = rows.filter(r => r.target !== null);
  const current = period(latest), previous = period(latest && priorMonth(latest));
  return {
    source: { carts: carts.length, products: products.length, lines, repeatedCartProductPairs: lines - linePairs.size },
    current, previous,
    discountChangePP: current?.discountRate != null && previous?.discountRate != null
      ? 100 * (current.discountRate - previous.discountRate) : null,
    categoriesEndingBeforeGlobalMonth: [...categoryMonths.values()].filter(month => month < latest).length,
    inventory: { catalogSkus: rows.length, demandSkus: eligible.length, noDemandSkus: rows.length - eligible.length,
      unknownStockSkus: rows.filter(r => r.stock == null).length, zeroStockSkus: rows.filter(r => r.stock === 0).length,
      currentStock: rows.length && rows.every(r => r.stock != null) ? sum(rows.map(r => r.stock)) : null,
      targetStock: eligible.length ? sum(eligible.map(r => r.target)) : null,
      reorderQty: eligible.length && eligible.every(r => r.gap !== null) ? sum(eligible.map(r => r.gap)) : null,
      positiveGaps: eligible.filter(r => r.gap !== null && r.gap > 0).length },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cartsPath, productsPath, category] = process.argv.slice(2);
  if (!cartsPath || !productsPath) throw Error('Usage: node scripts/reconcile-model.mjs carts.json products.json [category]');
  const [cartRaw, productRaw] = [cartsPath, productsPath].map(path => readFileSync(path));
  const hash = bytes => createHash('sha256').update(bytes).digest('hex');
  console.log(JSON.stringify({ inputSha256: { carts: hash(cartRaw), products: hash(productRaw) },
    ...reconcile(JSON.parse(cartRaw).carts, JSON.parse(productRaw).products, { category }) }, null, 2));
}
