import test from 'node:test'
import assert from 'node:assert/strict'
import { checkPublicBoundary } from './check-public-boundary.mjs'

const base = 'power_bi/LuminaFlow'
const report = base + '.Report', model = base + '.SemanticModel', tables = model + '/definition/tables/'
const binding = report + '/definition.pbir'
const culture = model + '/definition/cultures/en-US.tmdl'
const sampleId = n => '00000000-0000-4000-8000-' + String(n).padStart(12,'0')
function fixture() {
  const files = new Map([
    [base+'.pbip', JSON.stringify({artifacts:[{report:{path:'LuminaFlow.Report'}}]})],
    [binding, JSON.stringify({datasetReference:{byPath:{path:'../LuminaFlow.SemanticModel'}}})],
    [report+'/.platform', JSON.stringify({metadata:{type:'Report'},config:{logicalId:sampleId(1)}})],
    [model+'/.platform', JSON.stringify({metadata:{type:'SemanticModel'},config:{logicalId:sampleId(2)}})],
    [model+'/definition.pbism', '{"version":"4.2"}'], [culture, 'cultureInfo en-US'],
  ])
  for (const [table, endpoint] of [['Products','products'], ['Clients','users'], ['SalesLines','carts']]) {
    files.set(tables+table+'.tmdl', [
      'table ' + table, ...(table === 'Clients' ? ['\tcolumn ClientId','\tcolumn State','\tcolumn Department'] : []),
      `\tpartition ${table} = m\n\t\tsource = Web.Contents("https://dummyjson.com",[RelativePath="${endpoint}"])`,
    ].join('\n'))
  }
  return files
}
function inspect(files, extra = []) {
  const index = new Map([...files.keys()].map(n => [n,'100644']).concat(extra))
  return checkPublicBoundary(index, n => {
    assert.ok(files.has(n),'Do not read a rejected or unrelated file')
    return files.get(n)
  })
}

test('accepts local item pair and synthetic source projection without any data access', () => {
  assert.deepEqual(inspect(fixture()), {failures:[],tmdl:4,refreshCalls:3})
})
test('rejects switched local binding, alternate connection, and extra project artifact', () => {
  for (const ref of [{byPath:{path:'../Different.SemanticModel'}}, {byConnection:{}}, {byPath:{path:'../LuminaFlow.SemanticModel'},byConnection:{}}]) {
    const f=fixture(); f.set(binding,JSON.stringify({datasetReference:ref}))
    assert.ok(inspect(f).failures.some(x=>x.includes('PBIR')))
  }
  const f=fixture(); f.set(base+'.pbip','{"artifacts":[{"report":{"path":"LuminaFlow.Report"}},{"report":{"path":"Other.Report"}}]}')
  assert.ok(inspect(f).failures.some(x=>x.includes('PBIP')))
})
test('rejects a hidden identity field and stale semantic translation metadata', () => {
  const f=fixture(), c=tables+'Clients.tmdl'
  f.set(c, f.get(c)+'\n\tcolumn FullName\n\t\tisHidden')
  f.set(culture,'cultureInfo en-US\n\tannotation FormerColumn = Phone')
  const {failures}=inspect(f)
  assert.ok(failures.some(x=>x.includes('hidden columns count')))
  assert.ok(failures.some(x=>x.includes(culture)))
})
test('rejects new source origin/resource and duplicate item IDs', () => {
  const f=fixture(), p=tables+'Products.tmdl'
  f.set(p,f.get(p).replace('https://dummyjson.com','https://example.invalid'))
  f.set(tables+'SalesLines.tmdl',f.get(tables+'SalesLines.tmdl').replace('"carts"','"users"'))
  f.set(model+'/.platform',JSON.stringify({metadata:{type:'SemanticModel'},config:{logicalId:sampleId(1)}}))
  const {failures}=inspect(f)
  assert.ok(failures.some(x=>x.includes(p)))
  assert.ok(failures.some(x=>x.includes('SalesLines.tmdl')))
  assert.ok(failures.some(x=>x.includes('item metadata')))
})
test('rejects private binary/local files by Git path and links by mode, without opening them', () => {
  const extras=[['examples/snapshot.PBIX','100644'], ['power_bi/.pbi/localSettings.json','100644'], ['.env.local','100644'],
    ['exports/payload.jsonl','100644'], ['assets/outside','120000']]
  assert.equal(inspect(fixture(), extras).failures.length, extras.length)
})
