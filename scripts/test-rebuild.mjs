import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const report = 'power_bi/LuminaFlow.Report';
function digests(root, rel = '') {
  const dir = path.join(root,rel);
  return Object.fromEntries(readdirSync(dir,{withFileTypes:true}).flatMap(entry => {
    const name = path.join(rel,entry.name);
    if(entry.isDirectory()) return Object.entries(digests(root,name));
    const hash=createHash('sha256').update(readFileSync(path.join(root,name))).digest('hex');
    return [[name,hash]];
  }));
}
test('builder reproduces the saved report in an isolated copy', (t) => {
  const dir=mkdtempSync(path.join(tmpdir(),'lumina-builder-')); t.after(()=>rmSync(dir,{recursive:true,force:true}));
  mkdirSync(path.join(dir,'scripts'));
  cpSync(path.join(root,report),path.join(dir,report),{recursive:true});
  cpSync(path.join(root,'scripts/build_luminaflow_powerbi.mjs'),path.join(dir,'scripts/build_luminaflow_powerbi.mjs'));
  cpSync(path.join(root,'scripts/stakeholder-guide.mjs'),path.join(dir,'scripts/stakeholder-guide.mjs'));
  const original=digests(path.join(root,report));
  const run=spawnSync(process.execPath,['scripts/build_luminaflow_powerbi.mjs'],{cwd:dir,encoding:'utf8'});
  assert.equal(run.status,0,run.error?.message ?? (run.stderr+run.stdout));
  assert.deepEqual(digests(path.join(dir,report)),original,'Rebuilt report differs from checked-in PBIR. Review the changes; do not rebuild in the user checkout to test.');
});
