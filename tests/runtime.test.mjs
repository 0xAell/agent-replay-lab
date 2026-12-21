import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { validateBytes, readRule, runWorker } from '../src/runtime.mjs'

test('rejects wrong runtime bytes even when length matches', () => {
  assert.throws(() => validateBytes('engine.js', Buffer.alloc(12393)), /digest/)
  assert.throws(() => validateBytes('engine.js', Buffer.alloc(5)), /length/)
  assert.throws(() => validateBytes('../other', Buffer.alloc(0)), /artifact/)
})

test('rejects non-regular, empty, oversized and malformed candidate files', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'rule-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'rule.js')
  assert.throws(() => readRule(dir))
  for (const data of [Buffer.alloc(0), Buffer.alloc(16385), Buffer.from([255])]) {
    writeFileSync(file, data)
    assert.throws(() => readRule(file))
  }
  writeFileSync(file, '() => 4')
  assert.equal(readRule(file), '() => 4')
  assert.throws(() => runWorker({ kind: 'unknown' }), /job/)
})
