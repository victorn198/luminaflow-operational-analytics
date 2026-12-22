import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const root=path.resolve(import.meta.dirname,'..');
const definition=path.join(root,'power_bi/LuminaFlow.SemanticModel/definition');
const parse=folder=>spawnSync('dotnet',['run','--no-build','--project',path.join(root,'scripts/tmdl'),'--',folder],{encoding:'utf8'});
test('Microsoft TOM deserializes the checked-in metadata',()=>{
  const r=parse(definition);
  assert.equal(r.status,0,r.error?.message ?? r.stderr);
  assert.match(r.stdout,/Microsoft TOM parsed [1-9]/);
});
test('TOM rejects malformed TMDL ignored by a field-name scan',t=>{
  const tmp=mkdtempSync(path.join(tmpdir(),'lumina-tmdl-'));
  t.after(()=>rmSync(tmp,{recursive:true,force:true}));
  cpSync(definition,tmp,{recursive:true});
  appendFileSync(path.join(tmp,'tables','Calendar.tmdl'),'\n\tunknownCalendarProperty: true\n');
  const r=parse(tmp);
  assert.equal(r.status,1,r.error?.message ?? r.stdout);
  assert.match(r.stderr,/TMDL could not be deserialized/i);
  assert.match(r.stderr,/unknownCalendarProperty/i);
});
