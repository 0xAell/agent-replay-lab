import assert from 'node:assert/strict'
import test from 'node:test'
import { publicRecord } from '../src/record.mjs'
import { makeWorld } from '../docs/engine.mjs'
import { assessThresholds, validTrial } from '../docs/trial.mjs'
import { shareRoute, readRoute } from '../docs/replay.mjs'

const r = publicRecord()
const world = makeWorld(r.matrix.rows)
const testRule = (minimum, spare) => assessThresholds(world, r.rules.reserve.actions, minimum, spare)

test('the four published rules have matching threshold settings in the explorer', () => {
  for (const [min, light, name] of [
    [3, 0, 'reserve'],
    [2, 0, 'last-drop'],
    [3, 1, 'early-light'],
    [4, 0, 'full-tank'],
  ]) {
    const local = testRule(min, light)
    assert.deepEqual(local.actions, r.rules[name].actions)
    assert.deepEqual(local.result, r.rules[name].result)
  }
})

test('every threshold combination has 64 complete legal outcomes and round trips through a link', () => {
  for (let minimum = 2; minimum <= 6; ++minimum)
    for (let spare = 0; spare <= 2; ++spare) {
      const item = testRule(minimum, spare)
      assert.equal(item.actions.length, 64)
      assert.ok(item.actions.every((a) => a.length === 6))
      assert.equal(item.result.denied.length, 0)
      const id = item.result.witness?.id ?? 28
      const actions = item.actions[id].slice(0, 2)
      const trial = { minimum, spare }
      const url = shareRoute('https://example.org/path/', id, actions, 'trial', trial)
      assert.deepEqual(readRoute(url.search, world), { id, actions, rule: 'trial', trial })
    }
  assert.equal(testRule(5, 2).result.successes, 0)
  assert.equal(testRule(5, 2).result.witness.id, 0)
})
test('parameters cannot supply JavaScript to the code sample or switch to an invalid rule', () => {
  for (const args of [
    [1, 0],
    [7, 1],
    [2, -1],
    [3, 3],
    [3, 1.1],
    ['3', 0],
    [NaN, 1],
  ]) {
    assert.equal(validTrial(...args), false)
    assert.throws(() => testRule(...args), /threshold/i)
  }
  for (const query of ['', '&min=3&spare=', '&min=3&spare=-1', '&min=5%3Bx&spare=0']) {
    assert.equal(readRoute('?trace=1&rule=trial' + query, world).rule, 'last-drop')
  }
})
