#!/usr/bin/env node
// Writes the family folder, for a synced drive, for assistants that cannot install the plugin.
//   node scripts/family-folder.mjs "<folder>"
// START-HERE.md and skills/ are rewritten every run. context/ is the family's own: made once, never touched again.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildCatalog } from './catalog.mjs'
import { repo } from './release.mjs'

const CONTEXT = {
  'about-us.md': '# About us\n\n- Who is in the family, by first name:\n- Where we live (city is enough):\n- Who to ask about what:\n',
  'how-to-help.md': '# How we like to be helped\n\n- Short answers or detail:\n- Things to always ask before doing:\n',
  'routines.md': '# Routines\n\n- Weekly (meals, shopping, chores):\n- Yearly (renewals, visits):\n'
}

export function familyFolder (target) {
  const { catalog, errors } = buildCatalog(repo)
  if (errors.length) throw new Error(errors.join('\n'))
  const skills = catalog.plugins.flatMap(p => p.skills.map(s => ({ ...s, plugin: p.name })))
  const gemini = catalog.platforms.setup.gemini.steps.flatMap(x => x.skills ?? [])
  rmSync(join(target, 'skills'), { recursive: true, force: true })
  for (const s of skills) cpSync(join(repo, dirname(s.path)), join(target, 'skills', s.id), { recursive: true })
  mkdirSync(join(target, 'context'), { recursive: true })
  for (const [name, text] of Object.entries(CONTEXT)) {
    if (!existsSync(join(target, 'context', name))) writeFileSync(join(target, 'context', name), text)
  }
  writeFileSync(join(target, 'START-HERE.md'), `# Family assistant

Setup steps: https://teranlong.github.io/family-tools/

## context/
Our own notes, yours to edit. Give them to an assistant when they help.
- Recipes, shopping, what is at home and food allergies or tastes live in Mealie, not here.
- Never put passwords, money or health details here: everyone who shares this folder can read it.

## skills/
Made from the plugin, rewritten on every update: do not edit. Claude gets these with the plugin, so only other assistants need them.

${skills.map(s => `- \`skills/${s.id}/SKILL.md\`: ${s.summary}${gemini.includes(s.id) ? ' **Upload this one to Gemini.**' : ''}`).join('\n')}
`)
  return skills.length
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) { console.error('usage: node scripts/family-folder.mjs "<folder>"'); process.exit(1) }
  const target = resolve(process.argv[2])
  console.log(`${familyFolder(target)} skills written to ${target}`)
}
