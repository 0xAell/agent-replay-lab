import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluate, publicRecord } from '../src/record.mjs'
import { makeWorld } from '../docs/engine.mjs'
import { assessThresholds, minima, margins } from '../docs/trial.mjs'

const r = publicRecord()
const world = makeWorld(r.matrix.rows)
for (const minimum of minima)
  for (const spare of margins) {
    test('sandbox agrees with the explorer at fuel ' + minimum + ' and light margin ' + spare, () => {
      const local = assessThresholds(world, r.rules.reserve.actions, minimum, spare)
      const live = evaluate(local.source)
      assert.deepEqual(live.actions, local.actions)
      assert.deepEqual(live.result, local.result)
      assert.equal(live.stats.restores, 126)
    })
  }
