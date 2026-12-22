// Offline release boundary for this specific public PBIP. No data refresh or network.
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const project = 'power_bi/LuminaFlow'
const report = project + '.Report', model = project + '.SemanticModel'
const tableDir = model + '/definition/tables/'
const clientsSchema = ['ClientId', 'Department', 'State']
const sources = new Map([['Clients', 'users'], ['Products', 'products'], ['SalesLines', 'carts']])

const privateFile = /(?:^|\/)(?:\.pbi|\.powerbi-workflow|_brief|\.wrangler|\.ssh|data\/raw)(?:\/|$)|(?:^|\/)(?:cache\.abf|localsettings\.json|credentials?\.json|\.env(?:\..*)?)$|\.(?:abf|pbix|pbit|pfx|p12|pem|key|xlsx?|csv|jsonl|parquet|sqlite|duckdb|zip)$/i

function shape(object, ...keys) {
  return object && typeof object === 'object' && !Array.isArray(object) &&
    Object.keys(object).sort().join('|') === keys.sort().join('|')
}

export function checkPublicBoundary(files, read) {
  const failures = []
  for (const [name, mode] of files) {
    if (mode !== '100644' && mode !== '100755') failures.push('Unsupported Git entry: ' + name)
    if (privateFile.test(name)) failures.push('Private state/export cannot be tracked: ' + name)
  }
  function content(name) {
    if (!files.has(name)) { failures.push('Missing release input: ' + name); return '' }
    if (!['100644', '100755'].includes(files.get(name))) return ''
    return read(name)
  }
  function json(name) {
    try { return JSON.parse(content(name)) } catch { failures.push('Invalid definition JSON: ' + name); return {} }
  }
  const pbip = json(project + '.pbip')
  if (!Array.isArray(pbip.artifacts) || pbip.artifacts.length !== 1 ||
      !shape(pbip.artifacts[0], 'report') || !shape(pbip.artifacts[0].report, 'path') ||
      pbip.artifacts[0].report.path !== 'LuminaFlow.Report') failures.push('PBIP must target exactly the local LuminaFlow.Report')
  const ref = json(report + '/definition.pbir').datasetReference
  if (!shape(ref, 'byPath') || !shape(ref.byPath, 'path') ||
      ref.byPath.path !== '../LuminaFlow.SemanticModel') failures.push('PBIR must target only the sibling LuminaFlow.SemanticModel')
  const ids = new Set()
  for (const [folder, type] of [[report, 'Report'], [model, 'SemanticModel']]) {
    const platform = json(folder + '/.platform')
    const id = platform.config?.logicalId
    if (platform.metadata?.type !== type || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(String(id)) || ids.has(id)) {
      failures.push('Invalid local item metadata or duplicate ID: ' + type)
    }
    ids.add(id)
  }
  const pbism = json(model + '/definition.pbism')
  if (typeof pbism.version !== 'string') failures.push('Missing semantic model definition version')
  const tmdl = [...files.keys()].filter(f => f.startsWith(model + '/definition/') && f.endsWith('.tmdl'))
  const observedSources = new Set()
  let refreshCalls = 0
  for (const name of tmdl) {
    const text = content(name)
    const table = name.startsWith(tableDir) ? name.slice(tableDir.length, -'.tmdl'.length) : ''
    if (table === 'Clients') {
      const columns = [...text.matchAll(/^\s*column\s+([^\r\n=]+?)(?:\s*=.*)?\s*$/gm)]
        .map(m => m[1].trim().replace(/^'|'$/g, '')).sort()
      if (columns.join('|') !== clientsSchema.join('|')) failures.push('Clients projection must be exactly ClientId, Department, State (hidden columns count)')
    }
    // Look for contact field names, not values. Scan translations and aliases as well as partitions.
    if (/\b(?:FirstName|LastName|FullName|Email|Phone|Password|BirthDate|SSN)\b/i.test(text)) {
      failures.push('Disallowed identity/contact field in semantic metadata: ' + name)
    }
    if (/\b(?:ApiKeyName|Authorization|Client_Secret|Access_Token|File\.Contents|Folder\.Files|Sql\.Database|OData\.Feed|SharePoint\.Contents|Expression\.Evaluate)\b/i.test(text)) {
      failures.push('Unreviewed credential or source boundary in semantic metadata: ' + name)
    }
    const calls = [...text.matchAll(/\bWeb\.Contents\s*\(/gi)]
    const origin = [...text.matchAll(/\bWeb\.Contents\s*\(\s*"https:\/\/dummyjson\.com\/?"/gi)]
    if (calls.length) {
      observedSources.add(table)
      refreshCalls += calls.length
      const resource = sources.get(table)
      if (!resource || calls.length !== 1 || origin.length !== 1 ||
          !new RegExp('\\bRelativePath\\s*=\\s*"'+resource+'"','i').test(text)) {
        failures.push('Refresh must use the reviewed literal host and resource: ' + name)
      }
    }
  }
  for (const table of sources.keys()) if (!observedSources.has(table)) failures.push('Missing reviewed refresh source: ' + table)
  return { failures, tmdl: tmdl.length, refreshCalls }
}

export function checkIndex(root) {
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding:'utf8' })
  const items = new Map(), objects = new Map()
  for (const line of git('ls-files', '--stage', '-z').split('\0').filter(Boolean)) {
    const sep = line.indexOf('\t'), [mode, oid, stage] = line.slice(0, sep).split(' '), name=line.slice(sep+1)
    if (stage !== '0') throw Error('Resolve index conflicts before a release check')
    items.set(name, mode); objects.set(name, oid)
  }
  // Only requested PBIP definitions are opened; no traversal of ignored folders or raw payloads.
  return checkPublicBoundary(items, name => git('cat-file', 'blob', objects.get(name)))
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const result = checkIndex(fileURLToPath(new URL('../', import.meta.url)))
  if (result.failures.length) { console.error(result.failures.join('\n')); process.exitCode=1 }
  else console.log(`Public Git boundary: local report/model binding; ${result.tmdl} model definitions; ${result.refreshCalls} reviewed synthetic API calls. No refresh or publication performed.`)
}
