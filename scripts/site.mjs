// site/index.html, rendered from the catalog alone.
import { join } from 'node:path'
import { read, repo } from './release.mjs'

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const row = (label, value) => value ? `<p><small>${esc(label)}</small> ${esc(value)}</p>` : ''
const card = (title, sub, body, id) => `<details${id ? ` id="${esc(id)}"` : ''}><summary><b>${title}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</summary>${body}</details>`

// What ships, drawn as nested boxes: each layer says how many there are and what adding one means for a family member.
function renderMap (catalog, connector) {
  const layer = Object.fromEntries(catalog.platforms.layers.map(l => [l.id, l]))
  const head = (id, name) => `<h3>${esc(layer[id].title)}${name ? ` <b>${esc(name)}</b>` : ''}<em>${esc(layer[id].count)}</em></h3><small>${esc(layer[id].new)}</small>`
  const chip = (card, label) => `<button class="chip" data-card="${esc(card)}">${label}</button>`
  const tools = c => {
    const n = a => c.tools.filter(t => t.access === a).length
    return c.tools.length ? `<div class="box">${head('tool')}<p>${n('read')} read · ${n('write')} change · ${n('delete')} delete</p></div>` : ''
  }
  const box = c => `<div class="box">${head('connector')}<p>${chip(`c-${c.id}`, `${esc(c.icon)} ${esc(c.title)}`)}</p>${tools(c)}</div>`
  const plugins = catalog.plugins.map(p => `<div class="box">${head('plugin', p.name)}
<div class="box">${head('skill')}<p>${p.skills.map(s => chip(`s-${s.id}`, `${esc(s.icon)} ${esc(s.title)}${s.optional ? ' <small>optional</small>' : ''}`)).join('')}</p></div>
${p.connectors.map(id => box(connector[id])).join('')}</div>`).join('')
  const outside = catalog.connectors.filter(c => !c.bundled)
  return `<div class="box">${head('marketplace', catalog.name)}${plugins}</div>
<h2>Not in the plugin: each person adds it, only if wanted</h2>
<div class="box dashed">${outside.map(c => `<p>${chip(`c-${c.id}`, `${esc(c.icon)} ${esc(c.title)}`)}<br><small>${esc(c.what)}</small></p>`).join('')}</div>`
}

// The setup steps: their one home. A link that opens Claude's "Add custom connector" filled in is built from the address.
const installLink = c => `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent(c.title)}&connectorUrl=${encodeURIComponent(c.url)}`
const copy = text => `<p class="copy"><code>${esc(text)}</code><button data-copy="${esc(text)}">Copy</button></p>`
const button = (url, text) => `<p><a class="go" href="${esc(url)}">${esc(text)}</a></p>`
function renderSetup (catalog, connector) {
  const s = catalog.platforms.setup
  const steps = s.steps.map((step, n) => {
    const lines = step.lines.map(l => `<p>${esc(l)}</p>`)
    if (step.copy) lines.splice(lines.length > 1 ? 2 : 1, 0, copy(step.copy))
    return `<div class="card"><h3><i>${n + 1}</i> ${esc(step.title)}</h3>${step.link ? button(step.link.url, step.link.text) : ''}${lines.join('')}</div>`
  }).join('')
  const shut = (title, body) => `<details class="card"><summary>${title}</summary>${body}</details>`
  const extras = s.extras.map(x => shut(esc(x.title), button(installLink(connector[x.connector]), 'Add to Claude') + x.lines.map(l => `<p>${esc(l)}</p>`).join(''))).join('')
  return `${geminiSetup(catalog, connector)}<p>${esc(s.intro)}</p>${steps}<button class="go wide" id="done">I have done this: show me what I have</button>
${shut('Skip this unless the plugin fails', `<p><a href="${esc(installLink(connector[s.connector]))}">${esc(s.fallback.text)}</a>, ${esc(s.fallback.after)}</p>`)}${extras}`
}

// The same steps for the Gemini app, folded away: most people use Claude.
function geminiSetup (catalog, connector) {
  const g = catalog.platforms.setup.gemini
  const skill = id => catalog.plugins.flatMap(p => p.skills).find(s => s.id === id)
  const steps = g.steps.map((step, n) => {
    const lines = step.lines.map(l => `<p>${esc(l)}</p>`)
    if (step.copy) lines.splice(Math.min(lines.length, 2), 0, copy(step.copy.replace('{{address}}', connector[g.connector].url)))
    const files = (step.skills ?? []).map(id => button(skill(id).url, `${skill(id).title} file`)).join('')
    return `<h3><i>${n + 1}</i> ${esc(step.title)}</h3>${step.link ? button(step.link.url, step.link.text) : ''}${lines.join('')}${files}`
  }).join('')
  return `<details id="gemini"><summary><b>${esc(g.title)}</b></summary><p>${esc(g.intro)}</p>${steps}</details>`
}

export function renderSite (catalog) {
  const connector = Object.fromEntries(catalog.connectors.map(c => [c.id, c]))
  const skills = catalog.plugins.flatMap(p => p.skills).map(s => card(
    `${esc(s.icon)} ${esc(s.title)}${s.optional ? ' <small>optional</small>' : ''}`, s.summary,
    row('Try', s.example) + row('Starts when', s.when) + row('Needs', s.needs.map(n => connector[n].title).join(', ')) +
    row('Uses', s.tools.join(', ')) + `<p><a href="${esc(s.url)}">Skill file</a></p>`, `s-${s.id}`))
  const connectors = catalog.connectors.map(c => card(`${esc(c.icon)} ${esc(c.title)}`, c.what,
    row('Sign in', c.signIn) + row('Address', c.url) +
    (c.tools.length ? card(`${c.tools.length} tools`, '', c.tools.map(t => `<p><code>${esc(t.name)}</code> <small>${esc(t.access)}</small><br>${esc(t.about)}</p>`).join('')) : ''), `c-${c.id}`))
  const get = catalog.platforms.get.map(p => card(esc(p.title), '', `<ol>${p.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>${row('Updates', p.updates)}`))
  return read(join(repo, 'scripts', 'site.template.html'))
    .replace('{{version}}', () => esc(catalog.plugins.map(p => `${p.name} ${p.version}`).join(', ')))
    .replace('{{about}}', () => esc(catalog.plugins.map(p => p.description).join(' ')))
    .replace('{{map}}', () => renderMap(catalog, connector))
    .replace('{{skills}}', () => skills.join('\n'))
    .replace('{{connectors}}', () => connectors.join('\n'))
    .replace('{{get}}', () => get.join('\n'))
    .replace('{{setup}}', () => renderSetup(catalog, connector))
}
