#!/usr/bin/env node
// Fails if the sources are incomplete or inconsistent. Versions and built files are not checked: main releases them.
//   node scripts/check.mjs
import { buildCatalog } from './catalog.mjs'
import { repo } from './release.mjs'
import { renderSite } from './site.mjs'

const { catalog, errors } = buildCatalog(repo)
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
renderSite(catalog)
console.log(`PASS  ${catalog.plugins.flatMap(p => p.skills).length} skills, ${catalog.connectors.length} connectors`)
