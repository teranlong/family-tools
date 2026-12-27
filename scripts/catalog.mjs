// The catalog: one data file describing everything the plugins ship, built only from the plugin files and data/.
// Every view (site/, any later visual) reads catalog.json and nothing else. Problems are collected, never skipped.
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pluginNames, read, state } from './release.mjs'

const REPO_URL = 'https://github.com/teranlong/family-tools'
const METADATA = ['app', 'title', 'icon', 'example', 'needs']          // required on every skill
const OPTIONAL = ['optional', 'tools']

// The subset of YAML that SKILL.md uses: "key: value" lines, and one indented "metadata:" block. Values may be "quoted".
export function frontmatter (text) {
  const block = text.match(/^---\n([\s\S]*?)\n---\n/)?.[1]
  if (block === undefined) throw new Error('no --- front matter')
  const out = {}
  let into = out
  for (const line of block.split('\n')) {
    if (line === 'metadata:') { into = out.metadata = {}; continue }
    const m = line.match(/^( {2})?([a-z_-]+):\s*(.*?)\s*$/)
    if (!m || (!!m[1] !== (into !== out))) throw new Error(`front matter line not understood: ${line}`)
    // Claude reads this as real YAML: unquoted, these end or change the value and the skill loads with no metadata at all.
    if (!m[3].startsWith('"') && /: | #|:$|^[[\]{}&*!|>'%@`,?-]/.test(m[3])) throw new Error(`front matter ${m[2]}: put the value in "double quotes"`)
    into[m[2]] = m[3].startsWith('"') ? JSON.parse(m[3]) : m[3]
  }
  return out
}

const words = s => (s ?? '').split(/\s+/).filter(Boolean)

export function buildCatalog (root) {
  const errors = []
  const json = p => JSON.parse(read(join(root, p)))
  const about = json('data/connectors.json')
  const tools = json('data/tools.json')
  const platforms = json('data/platforms.json')
  const appList = json('data/apps.json')
  const market = json('.claude-plugin/marketplace.json')
  const connectors = new Map()
  for (const [id, c] of Object.entries(about)) {
    for (const k of ['title', 'icon', 'what', 'sign_in', 'apps']) if (!c[k]) errors.push(`data/connectors.json ${id}: missing ${k}`)
    connectors.set(id, { id, title: c.title, icon: c.icon, what: c.what, signIn: c.sign_in, apps: c.apps, url: c.url ?? null, bundled: false, tools: tools[id] ?? [] })
    if (c.tools_from && !tools[id]?.length) errors.push(`data/tools.json: no tools for ${id} (run node scripts/sync-tools.mjs)`)
  }

  const plugins = pluginNames(root).map(name => {
    const dir = join(root, 'plugins', name)
    const meta = json(`plugins/${name}/.claude-plugin/plugin.json`)
    if (!market.plugins.some(p => p.name === name)) errors.push(`${name}: not listed in .claude-plugin/marketplace.json`)
    const servers = existsSync(join(dir, '.mcp.json')) ? json(`plugins/${name}/.mcp.json`).mcpServers : {}
    for (const [id, s] of Object.entries(servers)) {
      if (connectors.has(id)) Object.assign(connectors.get(id), { url: s.url, bundled: true })
      else errors.push(`${name}: connector ${id} is not described in data/connectors.json`)
    }
    const ids = existsSync(join(dir, 'skills')) ? readdirSync(join(dir, 'skills')).sort() : []
    const skills = ids.map(id => {
      const path = `plugins/${name}/skills/${id}/SKILL.md`
      const fail = m => errors.push(`${path}: ${m}`)
      const text = read(join(root, path))
      let front
      try { front = frontmatter(text) } catch (e) { fail(e.message); return null }
      const m = front.metadata ?? {}
      const at = (front.description ?? '').indexOf('Use when')
      if (front.name !== id) fail(`name must be ${id}`)
      if (at < 1) fail('description must be "What it does. Use when ..."')
      for (const k of METADATA) if (!m[k]) fail(`metadata is missing ${k}`)
      for (const k of Object.keys(m)) if (!METADATA.includes(k) && !OPTIONAL.includes(k)) fail(`unknown metadata ${k}`)
      for (const n of words(m.needs)) if (!connectors.has(n)) fail(`needs ${n}, which data/connectors.json does not describe`)
      const known = words(m.needs).flatMap(n => connectors.get(n)?.tools.map(t => t.name) ?? [])
      const declared = words(m.tools)
      for (const t of declared) if (!known.includes(t)) fail(`tool ${t} is not on a connector it needs (renamed?)`)
      const ticked = [...text.matchAll(/`([a-z0-9_-]+)`/g)].map(x => x[1])
      for (const t of new Set(ticked)) if (known.includes(t) && !declared.includes(t)) fail(`mentions ${t}: add it to metadata tools`)
      return {
        id, app: m.app, title: m.title, icon: m.icon, summary: front.description.slice(0, at).trim(), when: front.description.slice(at + 9).trim(),
        example: m.example, needs: words(m.needs), optional: m.optional === 'yes', tools: declared,
        uses: ids.filter(other => other !== id && ticked.includes(other)), path, url: `${REPO_URL}/blob/main/${path}`,
      }
    }).filter(Boolean)
    return { name, version: meta.version, released: state(root, name).released?.released ?? null, description: meta.description, connectors: Object.keys(servers), skills }
  })

  // Every skill and every tool belongs to exactly one app, so the app view can never silently leave one out.
  const apps = appList.map(a => ({ ...a, tools: [], skills: plugins.flatMap(p => p.skills).filter(s => s.app === a.id).map(s => s.id) }))
  for (const s of plugins.flatMap(p => p.skills)) if (!apps.some(a => a.id === s.app)) errors.push(`${s.path}: app ${s.app} is not in data/apps.json`)
  for (const c of connectors.values()) {
    for (const t of c.tools) {
      const mine = apps.filter(a => a.connector === c.id)
      const rule = a => appList.find(x => x.id === a.id).tools
      const app = mine.find(a => rule(a) && rule(a) !== 'rest' && new RegExp(rule(a)).test(t.name)) ?? mine.find(a => rule(a) === 'rest')
      if (app) app.tools.push(t)
      else errors.push(`data/apps.json: no app takes the tool ${t.name}`)
    }
  }

  const catalog = { schema: 1, name: market.name, repo: REPO_URL, plugins, connectors: [...connectors.values()], apps, platforms }
  return { catalog, errors }
}
