// The Add to Gemini landing page: where each kind of device is sent.   node --test test/*.test.mjs
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'node:test'
import vm from 'node:vm'
import { read, repo } from '../scripts/release.mjs'

const script = read(join(repo, 'scripts', 'gemini.html')).match(/<script>([\s\S]*)<\/script>/)[1]
function open (userAgent, mcp) {
  const elements = {}
  const went = []
  const document = { getElementById: id => (elements[id] ||= { hidden: id === 'found', addEventListener () {} }) }
  vm.runInNewContext(script, { document, navigator: { userAgent }, URL, URLSearchParams, encodeURIComponent,
    location: { search: mcp ? `?mcp=${encodeURIComponent(mcp)}` : '', replace: u => went.push(u) } })
  return { elements, went }
}
const mcp = 'https://tools.teranlong.com/mcp'
const target = `https://gemini.google.com/customize/connectors?mcp_url=${encodeURIComponent(mcp)}`

test('a computer or iPhone goes straight to the filled-in box', () => {
  for (const ua of ['Windows NT 10.0', 'iPhone']) assert.deepEqual(open(ua, mcp).went, [target])
})

test('Android gets a tap that names Chrome, so the Gemini app does not take it', () => {
  const { elements, went } = open('Linux; Android 15', mcp)
  assert.deepEqual(went, [])
  assert.ok(elements.go.href.startsWith('intent://gemini.google.com/customize/connectors?mcp_url='))
  assert.match(elements.go.href, /#Intent;scheme=https;package=com\.android\.chrome;/)
})

test('only our own connectors are offered', () => {
  for (const bad of ['', 'https://evil.example/mcp', 'https://teranlong.com.evil.example/mcp', 'http://tools.teranlong.com/mcp']) {
    const { elements, went } = open('Windows', bad)
    assert.deepEqual(went, [], bad)
    assert.equal(elements.found, undefined, bad)
  }
})
