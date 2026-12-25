// The released state of each plugin: plugins/<name>.release.json holds its version and a hash of its files, so a change
// that was not released (no version bump, so nobody would get it) is caught from the files alone.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const repo = fileURLToPath(new URL('..', import.meta.url))
export const read = p => readFileSync(p, 'utf8').replace(/\r\n/g, '\n')
const files = (dir, under = '') => readdirSync(join(dir, under), { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? files(dir, join(under, e.name)) : [join(under, e.name).replaceAll('\\', '/')])

export const pluginNames = root => readdirSync(join(root, 'plugins'), { withFileTypes: true })
  .filter(d => d.isDirectory() && existsSync(join(root, 'plugins', d.name, '.claude-plugin', 'plugin.json'))).map(d => d.name)

export function state (root, name) {
  const dir = join(root, 'plugins', name)
  const hash = createHash('sha256')
  let version = ''
  for (const f of files(dir).sort()) {
    let text = read(join(dir, f))
    if (f === '.claude-plugin/plugin.json') {
      const { version: v, ...rest } = JSON.parse(text)
      version = v; text = JSON.stringify(rest)
    }
    hash.update(`${f}\0${text}\0`)
  }
  const lock = join(root, 'plugins', `${name}.release.json`)
  return { version, hash: hash.digest('hex'), released: existsSync(lock) ? JSON.parse(read(lock)) : null }
}

export const unreleased = root => pluginNames(root).filter(n => {
  const s = state(root, n)
  return !s.released || s.released.hash !== s.hash || s.released.version !== s.version
})
