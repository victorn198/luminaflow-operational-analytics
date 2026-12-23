import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const report = 'power_bi/LuminaFlow.Report';
const model = 'power_bi/LuminaFlow.SemanticModel';
const pages = `${report}/definition/pages`;
const page = '75493e09bc3089984a91';
const card = `${pages}/${page}/visuals/83cd64ffab2c5082c3d4/visual.json`;
const bookmark = `${report}/definition/bookmarks/reset_filters.bookmark.json`;

function edit(dir, relative, mutate) {
  const file = path.join(dir, relative);
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  mutate(doc);
  writeFileSync(file, JSON.stringify(doc));
}

const changes = [
  ['model path is wrong', (d) => edit(d, `${report}/definition.pbir`, v => v.datasetReference.byPath.path = '../Missing.SemanticModel'), /dataset reference/i],
  ['index references a missing page', (d) => edit(d, `${pages}/pages.json`, v => v.pageOrder[0] = 'not-a-page'), /page order/i],
  ['visual ID diverges from its directory', (d) => edit(d, card, v => v.name = 'not-this-card'), /visual id/i],
  ['KPI points to a nonexistent DAX measure', (d) => edit(d, card, v => Object.values(v.visual.query.queryState)[0].projections[0].field.Measure.Property = 'Nonexistent KPI'), /Nonexistent KPI/],
  ['bookmark resets a nonexistent visual', (d) => edit(d, bookmark, v => v.options.targetVisualNames[0] = 'unknown-visual'), /unknown-visual/],
  ['registered resource is missing', (d) => edit(d, `${report}/definition/report.json`, v => v.resourcePackages[0].items[0].path = 'missing-base-theme.json'), /missing-base-theme.json/],
  ['relationship column no longer exists', (d) => {
    const f=path.join(d, model, 'definition/relationships.tmdl'); writeFileSync(f, readFileSync(f,'utf8').replace('SalesLines.ProductId','SalesLines.NotAProduct'));
  }, /NotAProduct/],
];

for (const [name, change, message] of changes) {
  test(`rejects: ${name}`, (t) => {
    const dir = mkdtempSync(path.join(tmpdir(), 'lumina-portfolio-')); t.after(() => rmSync(dir,{recursive:true,force:true}));
    for (const part of ['power_bi','assets','docs']) cpSync(path.join(root,part),path.join(dir,part),{recursive:true});
    mkdirSync(path.join(dir,'scripts')); cpSync(path.join(root,'scripts/validate_portfolio.mjs'),path.join(dir,'scripts/validate_portfolio.mjs'));
    change(dir);
    const result = spawnSync(process.execPath, ['scripts/validate_portfolio.mjs'], {cwd:dir, encoding:'utf8'});
    assert.equal(result.status,1,`Unexpected status: ${result.stdout} ${result.stderr}`);
    assert.match(result.stderr,message);
  });
}
