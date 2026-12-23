import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { pages, markdown } from '../scripts/stakeholder-guide.mjs';
const root=path.resolve(import.meta.dirname,'..');
const read=p=>readFileSync(path.join(root,p),'utf8');
const report='power_bi/LuminaFlow.Report/definition/pages';
const model='power_bi/LuminaFlow.SemanticModel/definition/tables';
const json=p=>JSON.parse(read(p));
const sectionMeasures=pages.flatMap(p=>p.sections.flatMap(c=>c.measures));
test('stakeholder dictionary maps every semantic measure, including display helpers, exactly once',()=>{
 const actual=readdirSync(path.join(root,model)).filter(x=>x.endsWith('.tmdl')).flatMap(f=>
 [...read(model+'/'+f).matchAll(/^\tmeasure (?:'([^']+)'|([^ =]+)) =/gm)].map(x=>x[1]??x[2]));
 assert.equal(new Set(sectionMeasures).size,sectionMeasures.length);
 assert.deepEqual([...sectionMeasures].sort(),actual.sort());
 assert.equal(read('docs/como-calculamos.md'),markdown());
});
test('both native visible guide tabs carry exactly the published text in reading order without moving the overview or hidden drill targets',()=>{
 const index=json(report+'/pages.json'), ids=new Set();
 assert.equal(index.activePageName,index.pageOrder[0]);
 assert.deepEqual(index.pageOrder.slice(1),pages.map(p=>p.id));
 const overviewSubtitle=read(report+'/'+index.activePageName+'/visuals/72bc53efea1b4f71b2c3/visual.json');
 for(const page of pages){
  const dir=report+'/'+page.id, definition=json(dir+'/page.json');assert.equal(definition.displayName,page.tab);assert.ok(overviewSubtitle.includes(page.tab));assert.notEqual(definition.visibility,'HiddenInViewMode');
  const views=readdirSync(path.join(root,dir,'visuals')).map(d=>json(dir+'/visuals/'+d+'/visual.json')).sort((a,b)=>a.position.tabOrder-b.position.tabOrder);
  for(const v of views){assert.ok(!v.isHidden);assert.ok(!ids.has(v.name));ids.add(v.name);}
  const text=views.map(v=>v.visual.objects.general[0].properties.paragraphs.map(p=>p.textRuns.map(t=>t.value).join('')));
  assert.deepEqual(text,[[page.title,page.sub],...page.sections.map(c=>[c.title,...c.paragraphs])]);
  for(let i=0;i<views.length;i++){const a=views[i].position;assert.ok(a.x>=0&&a.y>=0&&a.x+a.width<=definition.width&&a.y+a.height<=definition.height);
   for(const {position:b} of views.slice(i+1))assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y);}
 }
});
test('worked examples reconcile to the published snapshot, not a live forecast',()=>{
 const docs=markdown(), source=read('docs/decisions-and-limitations.md');
 const fmt=n=>n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
 for(const [net,orders] of [[294677.98,18],[188532.12,17]]){assert.ok(source.includes(net.toLocaleString('en-US')));assert.ok(docs.includes(fmt(net/ orders)));}
 assert.equal((13.34-10.81).toFixed(2),'2.53');assert.ok(docs.includes('2,53 pontos percentuais'));
 const target=Math.max(10,Math.ceil(20*1.25));assert.ok(docs.includes('falta = '+target));
 assert.ok(source.includes('40 / 435'));assert.ok(docs.includes('435 unidades, distribuídas por 40 SKUs'));
});
