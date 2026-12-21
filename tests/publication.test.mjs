import { readFileSync, existsSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { root, sha } from '../src/ports.mjs'
import { publicRecord } from '../src/record.mjs'
import { validateBench } from '../src/measure.mjs'
import { verifyEvidence } from '../src/evidence.mjs'
const read = (path) => readFileSync(join(root, path), 'utf8')
const html = read('docs/index.html')
const data = publicRecord()
const facts = JSON.parse(read('docs/data/timing.json'))

test('the case study has local assets, valid in-page destinations and distinct anchors', () => {
  const anchors = [...html.matchAll(/\bid="([^"]+)"/g)].map((x) => x[1])
  assert.equal(new Set(anchors).size, anchors.length)
  for (const [, target] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (target.startsWith('#')) assert.ok(anchors.includes(target.slice(1)), target + ' is missing')
    else if (!target.startsWith('https://'))
      assert.ok(existsSync(join(root, 'docs', target)), target + ' is missing')
  }
  assert.ok(!html.match(/<(?:script|img|iframe)[^>]*src="https?:/i))
  const img = readFileSync(root + 'docs/assets/cover.png')
  assert.deepEqual([img.readUInt32BE(16), img.readUInt32BE(20)], [1280, 672])
  for (const md of ['README.md', 'METHODS.md', 'PROJECTS.md']) {
    for (const [, target] of read(md).matchAll(/\]\(([^)]+)\)/g)) {
      if (
        target.startsWith('https://') ||
        target.startsWith('http://127.0.0.1:') ||
        target.startsWith('#')
      )
        continue
      assert.ok(existsSync(join(root, target.split('#')[0])), md + ' refers to missing ' + target)
    }
  }
})
test('published totals and rounded timing claims agree with the data', () => {
  const text = read('README.md')
  const routes = data.feasibility.reduce((n, x) => n + x.routes, 0)
  const wins = data.feasibility.reduce((n, x) => n + x.wins, 0)
  for (const value of [
    routes.toLocaleString('en-US'),
    String(wins),
    data.ports.rows.toLocaleString('en-US'),
    facts.environment.cpu,
    facts.environment.Node,
  ]) {
    assert.ok(text.includes(value) && html.includes(value), 'Missing fact ' + value)
  }
  const second = JSON.parse(read('docs/data/timing-repeat.json'))
  validateBench(second)
  assert.deepEqual(second.environment, facts.environment)
  assert.deepEqual(second.transition.stats, facts.transition.stats)
  for (const k in facts.transition.modes)
    assert.equal(second.transition.modes[k].fuel, facts.transition.modes[k].fuel)
  for (const mode of [
    ...Object.values(facts.transition.modes),
    ...Object.values(second.transition.modes),
  ]) {
    const ms = mode.median
    const formatted =
      ms >= 1000
        ? (ms / 1000).toFixed(2) + ' s'
        : ms < 1
          ? Number((ms * 1000).toPrecision(3)) + ' µs'
          : Number(ms.toPrecision(3)) + ' ms'
    assert.ok(text.includes(formatted), 'Missing median ' + formatted)
  }
  assert.ok(read('METHODS.md').includes(sha(JSON.stringify(data))))
})
test('published raw evidence has a stable byte digest including resource statistics', () => {
  assert.equal(verifyEvidence(), 4)
  assert.throws(() => verifyEvidence(() => Buffer.from('modified')), /mismatch/i)
})
