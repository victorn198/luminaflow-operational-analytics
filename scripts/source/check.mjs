import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import parser from '@microsoft/powerquery-parser';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const contracts = {
  Clients: { route: 'users', select: 'id,address,company', columns: ['ClientId','State','Department'] },
  Products: { route: 'products', select: 'id,title,category,brand,price,stock', columns: ['ProductId','ProductName','Category','Brand','UnitPrice','StockUnits'] },
  SalesLines: { route: 'carts', select: 'id,userId,products,totalProducts', columns: ['CartId','CartLineNumber','ProductId','ClientId','UnitPrice','Quantity','GrossRevenue','DiscountPct','NetRevenue','OrderDate'] },
};
export const modelPath = name => path.join(root, 'power_bi/LuminaFlow.SemanticModel/definition/tables', name+'.tmdl');

export function expression(tmdl) {
  const part=tmdl.match(/^\tpartition [^\n]+ = m\r?\n\t\tmode: import\r?\n\t\tsource =\r?\n((?:\t\t\t\t[^\n]*\n?)+)/m);
  assert.ok(part,'missing native import M partition');
  return part[1].replace(/^\t{4}/gm,'').trim();
}

export async function checkPartition(name,tmdl) {
  const c=contracts[name], m=expression(tmdl);
  const parsed=await parser.TaskUtils.tryLexParse(parser.DefaultSettings,m);
  assert.ok(parser.TaskUtils.isParseStageOk(parsed), name+': invalid M syntax');
  const outputs=[...tmdl.matchAll(/^\s*sourceColumn: (.+?)\s*$/gm)].map(v=>v[1]).sort();
  assert.deepEqual(outputs,[...c.columns].sort(),name+': unexpected imported columns');
  const fetches=[...m.matchAll(/Web\.Contents\s*\(\s*"([^"]+)"/g)];
  assert.deepEqual(fetches.map(x=>x[1]),['https://dummyjson.com'],name+': query must use the single static source');
  assert.ok(m.includes('RelativePath = "'+c.route+'"') && m.includes('limit = "0"') && m.includes('select = "'+c.select+'"'),name+': request must project only declared source fields and all rows');
  assert.ok(m.includes('Source[skip] = 0') && m.includes('List.Count(Rows) = Source[total]') && m.includes('List.IsDistinct(Keys)'),name+': missing source completeness/identity guards');
  if(name==='Products') assert.ok(m.includes('StockUnits = Record.FieldOrDefault(Product, "stock", null)') && m.includes('StockUnits = nullable number') && m.includes('Record.HasFields(_, "stock")') && m.includes('Table.TransformColumnTypes(Typed, {{"StockUnits", Int64.Type}})'), 'stock projection must preserve individual unknowns with a nullable whole-number output');
  if(name==='SalesLines') assert.ok(m.includes('List.Positions(Items)') && m.includes('CartLineNumber = i + 1') && m.includes('List.Count(Cart[products]) = Cart[totalProducts]'),'sales grain: preserve native line occurrence, not unique product IDs');
  return name;
}

function check(ok, diagnostic){ if(!ok) throw new Error(diagnostic); }
const positiveInt = n => Number.isSafeInteger(n) && n > 0;
const nonNegative = n => typeof n==='number' && Number.isFinite(n) && n>=0;

export function auditResponses(pages) {
  const tables={};
  for(const [name,c] of Object.entries(contracts)) {
    const p=pages[name], rows=p?.[c.route];
    check(Array.isArray(rows) && rows.length>0 && Number.isSafeInteger(p.total) && rows.length===p.total && p.skip===0 && [0,rows.length].includes(p.limit),name+': incomplete source page');
    const ids=new Set(),allowed=new Set(c.select.split(','));
    for(const row of rows) {
      check(row && typeof row==='object' && Object.keys(row).every(k=>allowed.has(k)),name+': unexpected root field; refusing unprojected payload');
      check(positiveInt(row.id) && !ids.has(row.id),name+': missing or duplicate source key');
      ids.add(row.id);
    }
    tables[name]={rows,ids};
  }
  for(const u of tables.Clients.rows) check(typeof u.address?.state==='string' && u.address.state.trim()!=='' && typeof u.company?.department==='string' && u.company.department.trim()!=='','Clients: missing decision dimension');
  check(tables.Products.rows.some(p=>Object.hasOwn(p,'stock')),'Products: stock field absent from the entire response');
  for(const p of tables.Products.rows) check(typeof p.title==='string' && typeof p.category==='string' && (p.stock==null || (Number.isSafeInteger(p.stock) && nonNegative(p.stock))) && nonNegative(p.price),'Products: invalid stock, price or category');
  let lines=0;
  const pairs=new Set();
  for(const cart of tables.SalesLines.rows) {
    check(tables.Clients.ids.has(cart.userId),'SalesLines: unknown client');
    check(Array.isArray(cart.products) && positiveInt(cart.totalProducts) && cart.products.length===cart.totalProducts,'SalesLines: incomplete cart lines');
    for(const line of cart.products) {
      check(tables.Products.ids.has(line.id),'SalesLines: unknown product');
      check(positiveInt(line.quantity) && nonNegative(line.price) && nonNegative(line.total) && nonNegative(line.discountedTotal) && line.discountedTotal<=line.total && nonNegative(line.discountPercentage) && line.discountPercentage<=100,'SalesLines: invalid line values');
      lines++; pairs.add(cart.id+':'+line.id);
    }
  }
  return {clients:tables.Clients.ids.size,products:tables.Products.ids.size,carts:tables.SalesLines.ids.size,lines,repeatedCartSkuOccurrences:lines-pairs.size,missingBrand:tables.Products.rows.filter(r=>r.brand==null).length,unknownStock:tables.Products.rows.filter(r=>r.stock==null).length};
}

async function liveAudit() {
  const pairs=await Promise.all(Object.entries(contracts).map(async ([name,c])=>{
    const url=new URL('/'+c.route,'https://dummyjson.com');
    url.search=new URLSearchParams({limit:'0',select:c.select}).toString();
    const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
    check(response.ok,name+': public endpoint returned '+response.status);
    return [name,await response.json()];
  }));
  console.log('Live aggregate-only contract (not a Desktop refresh):',JSON.stringify(auditResponses(Object.fromEntries(pairs))));
}

if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  for(const name of Object.keys(contracts)) await checkPartition(name,await readFile(modelPath(name),'utf8'));
  console.log('Microsoft parser accepted 3 M partitions; imported columns and request scope verified (no refresh).');
  if(process.argv.includes('--live')) await liveAudit();
}
