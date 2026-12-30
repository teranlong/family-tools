#!/usr/bin/env node
// Writes catalog.json and site/ (index.html, gemini.html) from the sources. No version change: a preview.   node scripts/build.mjs
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildCatalog } from './catalog.mjs'
import { repo } from './release.mjs'
import { renderSite } from './site.mjs'

export function build () {
  const { catalog, errors } = buildCatalog(repo)
  if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
  writeFileSync(join(repo, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n')
  mkdirSync(join(repo, 'site'), { recursive: true })
  writeFileSync(join(repo, 'site', 'index.html'), renderSite(catalog))
  copyFileSync(join(repo, 'scripts', 'gemini.html'), join(repo, 'site', 'gemini.html'))   // the Add to Gemini landing page
}
if (process.argv[1] === fileURLToPath(import.meta.url)) build()
