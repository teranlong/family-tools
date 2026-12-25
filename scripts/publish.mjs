#!/usr/bin/env node
// Releases: bumps the patch version of any plugin whose files changed, records it, rebuilds catalog.json and the site,
// and checks that each connector address still answers. The release workflow runs this on main.   node scripts/publish.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from './build.mjs'
import { buildCatalog } from './catalog.mjs'
import { pluginNames, read, repo, state } from './release.mjs'

const { errors } = buildCatalog(repo)
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }   // release nothing that is incomplete

for (const name of pluginNames(repo)) {
  let s = state(repo, name)
  if (s.released?.hash !== s.hash || s.released.version !== s.version) {
    // Bump unless the version was already raised by hand since the last release.
    if (s.released && s.released.version === s.version) {
      const file = join(repo, 'plugins', name, '.claude-plugin', 'plugin.json')
      const next = s.version.replace(/\d+$/, n => Number(n) + 1)
      writeFileSync(file, readFileSync(file, 'utf8').replace(`"version": "${s.version}"`, `"version": "${next}"`))
      s = state(repo, name)
    }
    writeFileSync(join(repo, 'plugins', `${name}.release.json`), JSON.stringify({ version: s.version, released: new Date().toISOString().slice(0, 10), hash: s.hash }, null, 2) + '\n')
    console.log(`${name} ${s.version}: released`)
  } else console.log(`${name} ${s.version}: unchanged`)

  // Without a sign-in a healthy connector refuses with 401. A warning only: home being off must not block a release.
  for (const [server, { url }] of Object.entries(JSON.parse(read(join(repo, 'plugins', name, '.mcp.json'))).mcpServers)) {
    if (!url) continue
    const status = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(15000) }).then(r => r.status, () => 'no answer')
    console.log(status === 401 ? `connector ${server}: answers` : `WARNING connector ${server}: ${url} gave ${status}, expected 401`)
  }
}
build()
