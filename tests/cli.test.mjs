import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
const lab = (...args) =>
  spawnSync(process.execPath, ['bin/lab.mjs', ...args], {
    cwd: new URL('../', import.meta.url),
    encoding: 'utf8',
  })
test('the report identifies both the irreversible decision and the later symptom', () => {
  const r = lab('trace', '28', 'last-drop')
  assert.equal(r.status, 0, r.stderr)
  const d = JSON.parse(r.stdout)
  assert.equal(d.wins, 8)
  assert.equal(d.comparison.firstDifference, 3)
  assert.equal(d.comparison.firstLoss, 3)
  assert.equal(d.comparison.firstBlackout, 4)
  assert.equal(lab('trace', '-1', 'last-drop').status, 1)
  assert.equal(lab('trace', '22', 'bogus').status, 1)
  for (const invalidId of ['', '   ', '-0', '0x1c', '28.0', '00']) {
    const bad = lab('trace', invalidId, 'last-drop')
    assert.equal(bad.status, 1, 'expected rejection for trace ID ' + JSON.stringify(invalidId))
    assert.match(bad.stderr, /trace ID/)
  }
})
