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
  const appOf = c => `a-${catalog.apps.find(a => a.connector === c.id).id}`
  const tools = c => {
    const n = a => c.tools.filter(t => t.access === a).length
    return c.tools.length ? `<div class="box">${head('tool')}<p>${n('read')} read · ${n('write')} change · ${n('delete')} delete</p></div>` : ''
  }
  const box = c => `<div class="box">${head('connector')}<p>${chip(appOf(c), `${esc(c.icon)} ${esc(c.title)}`)}</p>${tools(c)}</div>`
  const plugins = catalog.plugins.map(p => `<div class="box">${head('plugin', p.name)}
<div class="box">${head('skill')}<p>${p.skills.map(s => chip(`s-${s.id}`, `${esc(s.icon)} ${esc(s.title)}${s.optional ? ' <small>optional</small>' : ''}`)).join('')}</p></div>
${p.connectors.map(id => box(connector[id])).join('')}</div>`).join('')
  const outside = catalog.connectors.filter(c => !c.bundled)
  return `<div class="box">${head('marketplace', catalog.name)}${plugins}</div>
<h2>Not in the plugin: each person adds it, only if wanted</h2>
<div class="box dashed">${outside.map(c => `<p>${chip(appOf(c), `${esc(c.icon)} ${esc(c.title)}`)}<br><small>${esc(c.what)}</small></p>`).join('')}</div>`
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
  const extras = s.extras.map(x => shut(esc(x.title), button(x.link.url, x.link.text) + x.lines.map(l => `<p>${esc(l.replaceAll('{{folder}}', s.gemini.folder))}</p>`).join(''))).join('')
  const claude = `<p>${esc(s.intro)}</p>${steps}${checkCard(catalog)}
${shut('Skip this unless the plugin fails', `<p><a href="${esc(installLink(connector[s.connector]))}">${esc(s.fallback.text)}</a>, ${esc(s.fallback.after)}</p><p>Box not filled in? Choose Add custom connector and paste this address.</p>${copy(connector[s.connector].url)}`)}${extras}
${catalog.platforms.get.map(p => shut(esc(p.title), `<ol>${p.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>${row('Updates', p.updates)}`)).join('')}`
  return `<p>Which assistant do you use?</p>${assistant('claude', 'Claude', claude)}${assistant('gemini', 'Gemini', geminiSetup(catalog, connector))}
<button class="go wide" id="done">I have done this: show me what I have</button>`
}

// A prompt that makes the assistant test its own setup and report a checklist.
function checkCard (catalog, ids, before = '') {
  const c = catalog.platforms.setup.check
  const names = catalog.plugins.flatMap(p => p.skills).filter(s => !ids || ids.includes(s.id)).map(s => s.title).join(', ')
  return `<div class="card check"><h3>\u2705 ${esc(c.title)}</h3><p>${esc(before + c.line)}</p>${copy(c.prompt.replace('{{skills}}', names))}</div>`
}

// One top-level drop-down per assistant, each in its own color.
const assistant = (id, name, body) => `<details class="assistant" id="${id}"><summary><b>${name}</b></summary>${body}</details>`

// The same steps for the Gemini app.
function geminiSetup (catalog, connector) {
  const g = catalog.platforms.setup.gemini
  const skill = id => catalog.plugins.flatMap(p => p.skills).find(s => s.id === id)
  const steps = g.steps.map((step, n) => {
    const lines = step.lines.map(l => `<p>${esc(l.replaceAll('{{folder}}', g.folder))}</p>`)
    if (step.copy) lines.splice(Math.min(lines.length, 2), 0, copy(step.copy.replace('{{address}}', connector[g.connector].url).replace('{{folder}}', g.folder)))
    const files = (step.skills ?? []).map(id => button(skill(id).url, `${skill(id).title} file`)).join('')
    return `<h3><i>${n + 1}</i> ${esc(step.title)}</h3>${step.link ? button(step.link.url.replace('{{address}}', encodeURIComponent(connector[g.connector].url)), step.link.text) : ''}${lines.join('')}${files}`
  }).join('')
  return `<p>${esc(g.intro.replace('{{folder}}', g.folder))}</p>${steps}${checkCard(catalog, g.steps.flatMap(x => x.skills ?? []), 'Type @ and pick the app first. ')}`
}

// Tool names and descriptions are written for the assistant; this is the same thing for a person.
const plain = name => (name.replace(/^kroger_/, '').replaceAll('_', ' ')).replace(/^./, c => c.toUpperCase())
const brief = about => about.replace(/ \((?:[^()]|\([^()]*\))*\)/g, '').split(/(?<=\.) [a-z_]+:/)[0]

// The logical view: one card per app, with its skills, its tools and what it builds on.
function renderApps (catalog, connector) {
  const skills = Object.fromEntries(catalog.plugins.flatMap(p => p.skills).map(s => [s.id, s]))
  const app = Object.fromEntries(catalog.apps.map(a => [a.id, a]))
  const group = (a, access, label) => {
    const list = a.tools.filter(t => t.access === access)
    return list.length ? `<h4>${label}</h4><ul>${list.map(t => `<li><b>${esc(plain(t.name))}</b><br><small>${esc(brief(t.about))}</small></li>`).join('')}</ul>` : ''
  }
  return catalog.apps.map(a => `<div class="card app" id="a-${esc(a.id)}"><h3>${esc(a.icon)} ${esc(a.title)}${a.optional ? '<em>optional</em>' : ''}</h3>
<p><small>${esc(a.name)} · ${esc(a.runs)}</small></p><p>${esc(a.what)}</p>
${a.builds_on ? `<p class="link">↳ Uses the shopping list from ${esc(app[a.builds_on].title)}</p>` : ''}
${a.skills.length ? `<p>${a.skills.map(id => `<button class="chip" data-card="s-${esc(id)}">${esc(skills[id].icon)} ${esc(skills[id].title)}</button>`).join('')}</p>` : ''}
${a.tools.length ? `<details><summary>${a.tools.length} things it can do</summary>${group(a, 'read', 'Look')}${group(a, 'write', 'Change')}${group(a, 'delete', 'Delete for good')}</details>` : ''}
<p><small>Sign in: ${esc(connector[a.connector].signIn)}</small></p></div>`).join('')
}

// The skills, readable: grouped by app, the sentence to say up front.
function renderSkills (catalog) {
  const all = catalog.plugins.flatMap(p => p.skills)
  return catalog.apps.filter(a => a.skills.length).map(a => `<h2>${esc(a.title)}</h2>${all.filter(s => s.app === a.id).map(s =>
    `<div class="card" id="s-${esc(s.id)}"><h3>${esc(s.icon)} ${esc(s.title)}${s.optional ? '<em>optional</em>' : ''}</h3><p>${esc(s.summary)}</p>
<p><small>Say</small></p>${copy(s.example)}<details><summary>When it starts</summary><p>${esc(s.when)}</p><p><a href="${esc(s.url)}">Read the whole skill</a></p></details></div>`).join('')}`).join('')
}

export function renderSite (catalog) {
  const connector = Object.fromEntries(catalog.connectors.map(c => [c.id, c]))
  return read(join(repo, 'scripts', 'site.template.html'))
    .replace('{{version}}', () => esc(catalog.plugins.map(p => `${p.name} ${p.version}`).join(', ')))
    .replace('{{apps}}', () => renderApps(catalog, connector))
    .replace('{{map}}', () => renderMap(catalog, connector))
    .replace('{{skills}}', () => renderSkills(catalog))
    .replace('{{setup}}', () => renderSetup(catalog, connector))
}
