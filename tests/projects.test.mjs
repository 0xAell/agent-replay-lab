import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { projectDiff, compareEvidence } from '../docs/projects.mjs'
import { pins } from '../src/runtime.mjs'
const entries = JSON.parse(readFileSync(new URL('../docs/data/projects.json', import.meta.url)))
const engineHash = pins['engine_bg.wasm'].sha256

test('public field examples report changes separately from the controlled gate', () => {
  const rows = entries.map(projectDiff)
  assert.equal(new Set(entries.map((x) => x.project)).size, 9)
  assert.equal(
    rows.reduce((n, a) => n + a.length, 0),
    82,
  )
  assert.equal(rows.flat().filter((x) => x.changed).length, 44)
  assert.deepEqual(rows[0][0], { index: 0, before: 'wells_kept', after: 'wells_turn', changed: true })
  assert.deepEqual(
    entries[0].focus.map((s) => s.coins),
    [168, 168],
  )
  assert.deepEqual(
    entries[0].focus.map((s) => s.standing),
    [
      [12, -4],
      [4, 4],
    ],
  )
  assert.deepEqual(entries[1].focus, [
    { stalledAt: null, elapsed: 216000 },
    { stalledAt: 3, elapsed: 43200 },
  ])
})
test('the field comparator checks reports for swaps, missing actions and changed outputs', () => {
  for (const record of entries) {
    const stub = (key, candidate) => ({
      policy: {
        ...structuredClone(record[key]),
        engineHash,
        candidate,
        changed: candidate ? projectDiff(record).filter((r) => r.changed).length : 0,
      },
    })
    const a = stub('baseline', false),
      b = stub('example', true)
    if (record.project === 'Tervain') {
      a.outcomes = [record.focus[0]]
      b.outcomes = [record.focus[1]]
    }
    if (record.project === 'Nullmere') {
      a.outcome = record.focus[0]
      b.outcome = record.focus[1]
    }
    compareEvidence(record, a, b, engineHash)
    assert.throws(() => compareEvidence(record, b, a, engineHash))
    assert.throws(() => compareEvidence(record, a, b, '0'.repeat(64)))
    assert.throws(() => compareEvidence(record, {}, b, engineHash), /baseline/)
    assert.throws(() => compareEvidence(record, a, null, engineHash), /example/)
    if (record.focus) assert.throws(() => compareEvidence(record, a, { policy: b.policy }, engineHash))
    b.policy.actions.pop()
    assert.throws(() => compareEvidence(record, a, b, engineHash))
  }
})
test('project reader rejects unpaired action lists and invalid public source references', () => {
  const bad = structuredClone(entries[0])
  bad.example.actions.pop()
  assert.throws(() => projectDiff(bad))
  assert.throws(() => projectDiff({ ...entries[0], ref: 'main' }))
  assert.throws(() => projectDiff({ ...entries[0], path: '../other' }))
  assert.throws(() => projectDiff(null), /adapter reference/)
  assert.throws(() => projectDiff({ ...entries[0], project: undefined }), /adapter reference/)
  assert.throws(() => projectDiff({ ...entries[0], project: null }), /adapter reference/)
  assert.throws(() => projectDiff({ ...entries[0], ref: [entries[0].ref] }), /adapter reference/)
  assert.throws(() => projectDiff({ ...entries[0], baseline: null }), /project decisions/)
})
