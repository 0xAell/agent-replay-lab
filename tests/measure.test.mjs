import test from 'node:test'
import assert from 'node:assert/strict'
import { describeSamples, workload, validateBench } from '../src/measure.mjs'
import { readFileSync } from 'node:fs'

test('fixed sample represents 60 distinct domain rows, with and without denials', () => {
  const data = workload()
  assert.equal(data.length, 60)
  assert.equal(new Set(data.map(String)).size, 60)
  assert.deepEqual(describeSamples([0.4, 0.2, 0.1, 1, 0.001]), { min: 0.001, median: 0.2, max: 1 })
  assert.throws(() => describeSamples([]))
  assert.throws(() => describeSamples([-1, 0, 2]))
})
test('benchmark evidence includes raw samples with verified work and reports incompatible runs', () => {
  const data = JSON.parse(readFileSync(new URL('../docs/data/timing.json', import.meta.url)))
  validateBench(data)
  const stale = structuredClone(data)
  stale.transition.modes.fork1.samples[4] = null
  assert.throws(() => validateBench(stale))
  const changed = structuredClone(data)
  changed.ports.Swift.digest = 'not the expected rows'
  assert.throws(() => validateBench(changed))
})
