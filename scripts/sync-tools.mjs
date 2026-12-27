#!/usr/bin/env node
// Copies each connector's tool list (name, one line, read/write/delete) from its server's source into data/tools.json, so a
// renamed tool is caught here.   node scripts/sync-tools.mjs [path to the infrastructure checkout]
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { read, repo } from './release.mjs'

export function toolsIn (source) {
  const found = []
  for (const chunk of source.split(/^(?=@(?:\w*_)?tool\()/m).filter(c => /^@(?:\w*_)?tool\(/.test(c))) {
    const kind = chunk.match(/^@(?:\w*_)?tool\((?:annotations=)?(\w+)/)?.[1]
    const name = chunk.match(/^async def (\w+)\(/m)?.[1]
    const doc = chunk.match(/"""([\s\S]*?)"""/)?.[1]
    if (!kind || !name || !doc) throw new Error(`cannot read the tool starting: ${chunk.slice(0, 80)}`)
    const about = doc.trim().split(/\n\s*\n/)[0].replace(/\s+/g, ' ').split(/(?<=\.) (?=[A-Z])/)[0]
    found.push({ name, access: kind.startsWith('READ') ? 'read' : kind === 'DESTRUCTIVE' ? 'delete' : 'write', about })
  }
  return found
}

// Tools the server forwards from another app (openGym): their list is a file beside the code, not decorated functions.
export function proxied (dir) {
  const file = join(dir, 'gym', 'tools.json')
  if (!existsSync(file)) return []
  return JSON.parse(read(file)).map(t => ({
    name: `gym_${t.name}`,
    access: t.annotations?.readOnlyHint ? 'read' : t.annotations?.destructiveHint ? 'delete' : 'write',
    about: t.description.trim().replace(/\s+/g, ' ').split(/(?<=\.) (?=[A-Z])/)[0]
  }))
}

if (process.argv[1] === join(repo, 'scripts', 'sync-tools.mjs')) {
  const infra = resolve(process.argv[2] ?? join(repo, '..', 'infrastructure'))
  if (!existsSync(infra)) { console.error(`no infrastructure checkout at ${infra}`); process.exit(1) }
  const out = {}
  for (const [id, c] of Object.entries(JSON.parse(read(join(repo, 'data', 'connectors.json'))))) {
    if (!c.tools_from) continue
    const dir = join(infra, c.tools_from)
    out[id] = readdirSync(dir).filter(f => f.endsWith('.py')).flatMap(f => toolsIn(read(join(dir, f))))
      .concat(proxied(dir)).sort((a, b) => a.name.localeCompare(b.name))
    console.log(`${id}: ${out[id].length} tools`)
  }
  writeFileSync(join(repo, 'data', 'tools.json'), JSON.stringify(out, null, 2) + '\n')
  // new tools join the contract by themselves; a missing one is left there, so the check stops the release
  const file = join(repo, 'data', 'contract.json')
  const contract = JSON.parse(read(file))
  for (const [id, list] of Object.entries(out)) contract.tools[id] = [...new Set([...(contract.tools[id] ?? []), ...list.map(t => t.name)])].sort()
  writeFileSync(file, JSON.stringify(contract, null, 2) + '\n')
}
