import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildCatalog } from '../scripts/catalog.mjs'
import { repo, state } from '../scripts/release.mjs'
import { toolsIn } from '../scripts/sync-tools.mjs'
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
