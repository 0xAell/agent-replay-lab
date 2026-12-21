import test from 'node:test'
import assert from 'node:assert/strict'
import { readRule, runWorker } from '../src/runtime.mjs'
import { reference } from '../src/reference.mjs'
import { makeWorld } from '../docs/engine.mjs'
import { trustedDecisions } from '../src/dispatch.mjs'

test('Jillclimb agrees on every step and all reference routes', () => {
  const matrix = runWorker({ kind: 'matrix' })
  assert.deepEqual(matrix.rows, reference())
  const source = readRule('policies/reserve.js')
  const r = runWorker({ kind: 'policy', source })
  assert.deepEqual(
    r.actions,
    trustedDecisions(makeWorld(reference())).map((r) => r.actions),
  )
  assert.equal(r.stats.restores, 126)
  assert.ok(r.stats.checkpointBytes > 0)
})

test('a new checkpoint for each choice prevents state leaking to the next tide', () => {
  const source = "() => (globalThis.wasHere ? 'invalid' : (globalThis.wasHere = true, 'supply'))"
  const r = runWorker({ kind: 'policy', source })
  assert.ok(r.actions.every((seq) => seq.join(',') === Array(6).fill('supply').join(',')))
})

test('unsupported actions, guest errors and timeouts stop the run', () => {
  assert.throws(() => runWorker({ kind: 'policy', source: '()=>42' }), /action/)
  assert.throws(() => runWorker({ kind: 'policy', source: '()=>process.env' }), /Guest/)
  assert.throws(
    () => runWorker({ kind: 'policy', source: '()=>{while(true){}}' }, { timeout: 700 }),
    /timed out/i,
  )
})
