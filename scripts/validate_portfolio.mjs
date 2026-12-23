import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const report = 'power_bi/LuminaFlow.Report', model = 'power_bi/LuminaFlow.SemanticModel';
const pagesDir = report + '/definition/pages', bookmarksDir = report + '/definition/bookmarks';
const relative = (...parts) => path.relative(root, path.resolve(root, ...parts));
const absolute = (f) => path.join(root, f);
const read = (f) => fs.readFileSync(absolute(f), 'utf8');
const json = (f) => JSON.parse(read(f));
const files = (dir) => fs.readdirSync(absolute(dir), {withFileTypes:true})
  .flatMap(e => e.isDirectory() ? files(path.join(dir,e.name)) : [path.join(dir,e.name)]);
const dirs = (dir) => fs.readdirSync(absolute(dir), {withFileTypes:true}).filter(e => e.isDirectory()).map(e => e.name);
const check = (ok, reason) => { if (!ok) throw new Error(reason); };
const setEqual = (left, right) => left.length === right.length && new Set(left).size === left.length
  && left.every(value => right.includes(value));
const exists = f => fs.existsSync(absolute(f));
const unquote = name => name.startsWith("'") ? name.slice(1,-1).replaceAll("''","'") : name;

// The fast check indexes declarations for report bindings. The Microsoft TOM check in CI
// separately deserializes full TMDL grammar and metadata; neither executes measures.
function fields() {
  const out = new Map();
  for (const file of files(model + '/definition/tables').filter(f => f.endsWith('.tmdl'))) {
    const text = read(file);
    const name = unquote(text.match(/^table ('(?:''|[^'])*'|[^\s=]+)/m)?.[1] || '');
    check(name && !out.has(name), 'Missing or duplicate TMDL table: ' + file);
    const declarations = new Map();
    for (const [,type,raw] of text.matchAll(/^(?:\t| {4})(column|measure) ('(?:''|[^'])*'|[^\s=]+)/gm)) {
      const key = unquote(raw); check(!declarations.has(key),'Ambiguous field: '+name+'.'+key);
      declarations.set(key,type);
    }
    out.set(name,declarations);
  }
  return out;
}

function checkVisualBindings(obj, tables, file, count, scope=new Map()) {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) { for (const value of obj) checkVisualBindings(value,tables,file,count,scope); return; }
  if (Array.isArray(obj.From)) {
    scope = new Map(scope);
    for (const source of obj.From) {
      if (source.Entity) check(tables.has(source.Entity),file+': unknown table '+source.Entity);
      scope.set(source.Name,source.Entity ?? null); // null denotes a derived/subquery scope.
    }
  }
  for (const [key,value] of Object.entries(obj)) {
    if (key === 'Column' || key === 'Measure') {
      const source = value.Expression?.SourceRef;
      if (source) {
        const resolved = source.Entity ?? scope.get(source.Source);
        check(resolved !== undefined,file+': unknown field alias '+source.Source);
        if (resolved !== null) {
          check(tables.get(resolved)?.get(value.Property) === key.toLowerCase(),
            file+': unknown '+key+' '+resolved+'.'+value.Property);
          count.bindings++;
        }
      }
    }
    checkVisualBindings(value,tables,file,count,scope);
  }
}

function validate() {
  for (const f of ['assets/screenshots/operational-overview.png','docs/data-model.md','docs/metrics.md']) check(exists(f),'Missing: '+f);
  const projectFiles = files('power_bi');
  for (const f of projectFiles) {
    check(!f.split(path.sep).includes('.pbi') && !['cache.abf','localSettings.json'].includes(path.basename(f)), 'Local Power BI state: '+f);
    if (/\.(json|pbip|pbir|pbism)$/.test(f) || path.basename(f) === '.platform') {
      try { json(f); } catch (err) { throw new Error('Invalid JSON: '+f+' ('+err.message+')'); }
    }
  }
  const project = json('power_bi/LuminaFlow.pbip');
  check(project.artifacts?.length === 1 && project.artifacts[0].report?.path === 'LuminaFlow.Report','Invalid project report reference');
  const binding = json(report + '/definition.pbir').datasetReference;
  check(binding?.byPath && !binding.byConnection && relative(report,binding.byPath.path) === path.normalize(model),'Invalid dataset reference');
  for (const [dir,type] of [[model,'SemanticModel'],[report,'Report']])
    check(json(dir+'/.platform').metadata?.type===type,'Invalid platform item type: '+dir);

  const tables = fields();
  const refs = [...read(model+'/definition/model.tmdl').matchAll(/^ref table (.+)$/gm)].map(m=>unquote(m[1].trim()));
  check(setEqual(refs,[...tables.keys()]),'Model table references do not match TMDL table files');
  const relationships = read(model+'/definition/relationships.tmdl');
  for (const [,raw] of relationships.matchAll(/^\s*(?:fromColumn|toColumn):\s*(.+)$/gm)) {
    const s=raw.trim().match(/^('(?:''|[^'])*'|[^.]+)\.('(?:''|[^'])*'|[^.]+)$/);
    check(s && tables.get(unquote(s[1]))?.get(unquote(s[2])) === 'column','Unknown relationship column '+raw);
  }

  const meta = json(pagesDir+'/pages.json'), pages=dirs(pagesDir), ids=new Map(), count={bindings:0,visuals:0};
  check(Array.isArray(meta.pageOrder) && setEqual(meta.pageOrder,pages) && pages.includes(meta.activePageName),'Page order/active page does not match the saved pages');
  for (const page of pages) {
    const dir=pagesDir+'/'+page, saved=json(dir+'/page.json');
    check(saved.name===page,'Page ID mismatch: '+page);
    const visuals=dirs(dir+'/visuals'); ids.set(page,new Set(visuals));
    for (const v of visuals) {
      const file=dir+'/visuals/'+v+'/visual.json', visual=json(file);
      check(visual.name===v,'Visual ID mismatch: '+file);
      checkVisualBindings(visual,tables,file,count); count.visuals++;
    }
  }

  const bookmarks=files(bookmarksDir).filter(f=>f.endsWith('.bookmark.json'));
  const actual=[];
  for (const f of bookmarks) {
    const b=json(f), state=b.explorationState, page=state?.activeSection;
    check(b.name===path.basename(f,'.bookmark.json'),'Bookmark ID mismatch: '+f); actual.push(b.name);
    check(ids.has(page),'Bookmark references missing active page: '+page);
    for (const v of b.options?.targetVisualNames ?? []) check(ids.get(page).has(v),'Bookmark references missing target: '+v);
    for(const [p,section] of Object.entries(state.sections ?? {})) {
      check(ids.has(p),'Bookmark references missing section: '+p);
      for(const v of Object.keys(section.visualContainers ?? {})) check(ids.get(p).has(v),'Bookmark references missing visual: '+v);
    }
  }
  const indexed = [];
  function bookmarkItems(items) {
    for(const i of items) {
      if(typeof i==='string') indexed.push(i);
      else if(Array.isArray(i.children)) bookmarkItems(i.children);
      else indexed.push(i.name);
    }
  }
  bookmarkItems(json(bookmarksDir+'/bookmarks.json').items);
  check(setEqual(indexed,actual),'Bookmark index and saved bookmark files differ');
  for (const pack of json(report+'/definition/report.json').resourcePackages) {
    for (const item of pack.items) {
      const dir=relative(report,'StaticResources',pack.name), f=relative(dir,item.path);
      check(f.startsWith(dir+path.sep) && exists(f),'Missing registered resource: '+item.path);
    }
  }
  console.log(`PBIP/PBIR static contracts passed: ${tables.size} tables, ${pages.length} page(s), ${count.visuals} visuals, ${count.bindings} column/measure bindings and ${actual.length} bookmark(s). No Desktop refresh/render.`);
}
try { validate(); } catch (err) { console.error(err.message); process.exitCode=1; }
