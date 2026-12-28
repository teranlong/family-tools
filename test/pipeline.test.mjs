import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildCatalog } from '../scripts/catalog.mjs'
import { repo, state } from '../scripts/release.mjs'
import { toolsIn } from '../scripts/sync-tools.mjs'
import { familyFolder } from '../scripts/family-folder.mjs'
import { frontmatter } from '../scripts/catalog.mjs'

const SKILL = 'plugins/family-tools/skills/meal-planner/SKILL.md'

function copy (change, check) {
  const root = mkdtempSync(join(tmpdir(), 'plugin-'))
  try {
    for (const p of ['plugins', 'data', '.claude-plugin']) cpSync(join(repo, p), join(root, p), { recursive: true })
    const file = join(root, SKILL)
    writeFileSync(file, change(readFileSync(file, 'utf8').replace(/\r\n/g, '\n')))
    check(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

test('the sources are complete', () => assert.deepEqual(buildCatalog(repo).errors, []))

test('a skill without its metadata is refused', () => copy(t => t.replace(/  icon:.*\n/, ''), root =>
  assert.match(buildCatalog(root).errors.join(), /missing icon/)))

test('a tool that is no longer on the connector is refused', () => copy(t => t.replace('tools: get_workflow', 'tools: get_routine'), root =>
  assert.match(buildCatalog(root).errors.join(), /get_routine is not on a connector/)))

test('a changed skill file is seen as unreleased', () => copy(t => t + 'changed\n', root =>
  assert.notEqual(state(root, 'family-tools').hash, state(repo, 'family-tools').hash)))

test('tools are read from server source', () => assert.deepEqual(
  toolsIn('@tool(annotations=READ)\nasync def get_x(a: int = 1) -> dict:\n    """Read x. More detail."""\n'),
  [{ name: 'get_x', access: 'read', about: 'Read x.' }]))

test('a value that real YAML would misread is refused unless quoted', () => {
  assert.throws(() => frontmatter('---\ndescription: Optional: only some people\n---\n'), /double quotes/)
  assert.equal(frontmatter('---\ndescription: "Optional: only some people"\n---\n').description, 'Optional: only some people')
})

// The vault wizard: the skill is what an assistant follows, the page is what the person sees. They must say the same.
const vault = f => readFileSync(join(repo, 'plugins/family-tools/skills/setup-vault', f), 'utf8').replace(/\r\n/g, '\n')
const block = (html, id) => JSON.parse(html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`))[1])

test('the vault plan page and its skill have the same ladder and rules', () => {
  const skill = vault('SKILL.md')
  const model = block(vault('context-plan.html'), 'model')
  const section = title => skill.split(`## ${title}\n`)[1].split('\n## ')[0].split('\n')
  const asked = section('Where it goes').filter(l => l.startsWith('| ')).slice(1)
    .map(l => l.split('|')[1].trim().replace(' (only with a partner)', ''))
  assert.deepEqual(asked, model.ladder.map(r => r.q))
  assert.deepEqual(section('Rules').filter(l => l.startsWith('- ')).map(l => l.slice(2)), model.rules)
})

test('the vault plan page parses and every example lands on a real step', () => {
  const html = vault('context-plan.html')
  const model = block(html, 'model')
  assert.equal(block(html, 'choices').status, 'draft')
  new Function(html.split('<script>\n')[1].split('</script>')[0])
  const ids = model.ladder.map(r => r.id)
  for (const [label, ...to] of model.examples) for (const id of to) assert.ok(ids.includes(id), `${label}: ${id}`)
})

test('the family folder is rewritten without touching what the family wrote', () => {
  const dir = mkdtempSync(join(tmpdir(), 'family-'))
  try {
    familyFolder(dir)
    writeFileSync(join(dir, '01-Family', 'how-we-like-help.md'), 'ours')
    writeFileSync(join(dir, '02-Household', 'packing.md'), '# Packing for a trip\n')
    mkdirSync(join(dir, '05-Trips'))
    writeFileSync(join(dir, '05-Trips', 'beach.md'), '# Beach trip\n')
    writeFileSync(join(dir, '03-Skills', 'meal-planner', 'SKILL.md'), 'old')
    familyFolder(dir)
    assert.equal(readFileSync(join(dir, '01-Family', 'how-we-like-help.md'), 'utf8'), 'ours')
    assert.match(readFileSync(join(dir, '03-Skills', 'meal-planner', 'SKILL.md'), 'utf8'), /name: meal-planner/)
    const start = readFileSync(join(dir, '00-Start-here.md'), 'utf8')
    assert.match(start, /Packing for a trip \| `02-Household\/packing.md`/)
    assert.match(start, /Beach trip \| `05-Trips\/beach.md`/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('every tool and skill shows up under an app', () => {
  const { apps, connectors, plugins } = buildCatalog(repo).catalog
  assert.equal(apps.flatMap(a => a.tools).length, connectors.flatMap(c => c.tools).length)
  assert.equal(apps.flatMap(a => a.skills).length, plugins.flatMap(p => p.skills).length)
})

test('a connector address or tool that people use cannot quietly change', () => {
  const held = JSON.parse(readFileSync(join(repo, 'data', 'contract.json'), 'utf8'))
  const { connectors, name } = buildCatalog(repo).catalog
  assert.equal(name, held.marketplace)
  for (const [id, url] of Object.entries(held.connectors)) assert.equal(connectors.find(c => c.id === id).url, url)
  assert.ok(held.tools['family-tools'].length >= 34)
})
