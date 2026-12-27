#!/usr/bin/env node
// Adds an empty skill to the plugin.
//   node scripts/new-skill.mjs <name> "What it does." "Use when ..."
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [name, what, when, plugin = 'family-tools'] = process.argv.slice(2)
if (!/^[a-z0-9-]+$/.test(name ?? '') || !what || !when?.startsWith('Use when')) {
  console.error('usage: node scripts/new-skill.mjs <name-like-this> "What it does." "Use when ..." [plugin]')
  process.exit(1)
}
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'plugins', plugin, 'skills', name)
if (existsSync(dir)) { console.error(`${dir} already exists`); process.exit(1) }
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, 'SKILL.md'), `---\nname: ${name}\ndescription: ${JSON.stringify(`${what} ${when}`)}\nmetadata:\n  app: mealie\n  title: ${name}\n  icon: "🧩"\n  example: ""\n  needs: ""\n---\n\n# ${name}\n\n1. Write the steps here.\n`)
console.log(`Made ${dir}. Fill in metadata (app, an id from data/apps.json; title, icon, example, needs, tools) and the steps, then: node scripts/check.mjs`)
