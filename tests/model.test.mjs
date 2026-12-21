import test from 'node:test'
import assert from 'node:assert/strict'
import { advance } from '../src/kernel.ts'
import { domain, reference, referencePolicy, firstMismatch } from '../src/reference.mjs'
import {
  indexOf,
  makeWorld,
  START,
  weather,
  describeRoute,
  compareRoutes,
  solve,
  summary,
} from '../docs/engine.mjs'

test('all 1,512 inputs have a unique index and obey the step contract', () => {
  const rows = domain()
  assert.equal(rows.length, 1512)
  for (const [i, tuple] of rows.entries()) {
    assert.equal(indexOf(...tuple), i)
    const [f, l, w, d, a] = tuple
    const [fuel, charge, waiting, dark, code] = advance(tuple)
    if (code) {
      assert.deepEqual([fuel, charge, waiting, dark], [f, l, w, 0])
      assert.ok((a === 0 && (w === 0 || f < 2)) || (a === 1 && f === 0))
    } else {
      assert.ok(fuel >= 0 && fuel <= 8 && charge >= 0 && charge <= 6 && waiting >= 0)
      assert.equal(waiting, w - (a === 0 ? 3 : 0))
      assert.equal(fuel, Math.min(8, f + [-2, -1, 5][a]))
      assert.equal(dark, Number(Math.min(6, l + (a === 1 ? 4 : 0)) < d))
    }
  }
})

test('pay exactly, deny impossible dispatches, preserve caps and flag empty rescues first', () => {
  assert.deepEqual(advance([2, 2, 3, 2, 0]), [0, 0, 0, 0, 0])
  assert.deepEqual(advance([0, 0, 0, 1, 0]), [0, 0, 0, 0, 2])
  assert.deepEqual(advance([0, 2, 9, 2, 1]), [0, 2, 9, 0, 1])
  assert.deepEqual(advance([6, 1, 9, 2, 2]), [8, 0, 9, 1, 0])
  assert.deepEqual(advance([1, 5, 6, 1, 1]), [0, 5, 6, 0, 0])
})

test('a seeded arithmetic change reports the first mismatching input', () => {
  const rows = reference()
  assert.equal(firstMismatch(rows, rows), null)
  const copy = structuredClone(rows)
  for (const row of copy) row[0] = Math.min(row[0], 7)
  const mismatch = firstMismatch(rows, copy)
  assert.equal(mismatch.expected[0], 8)
  assert.equal(mismatch.actual[0], 7)
  assert.equal(mismatch.input[4], 2)
  assert.throws(() => firstMismatch(rows, copy.slice(1)), /length/)
})

test('a fork does not edit its ancestor, weather runs most significant bit first', () => {
  assert.deepEqual(weather(32), [2, 1, 1, 1, 1, 1])
  assert.throws(() => weather(-1))
  assert.throws(() => weather(64))
  const world = makeWorld(reference())
  const root = { ...START }
  const a = world(root, 2, 'rescue'),
    b = world(root, 2, 'light')
  assert.deepEqual(root, START)
  assert.deepEqual(a, { fuel: 3, charge: 0, waiting: 6, dark: 0 })
  assert.deepEqual(b, { fuel: 4, charge: 4, waiting: 9, dark: 0 })
  assert.throws(() => world(root, 1, 'cheat'))
  assert.throws(() => world(root, 0, 'light'))
  assert.throws(() => makeWorld([]))
})

test('the solver distinguishes inevitable loss from a missed rescue and branch divergence', () => {
  const world = makeWorld(reference())
  assert.equal(solve(world, 63).wins, 0)
  const good = describeRoute(world, 0, ['rescue', 'rescue', 'light', 'supply', 'rescue', 'supply'])
  assert.equal(good.success, true)
  const bad = describeRoute(world, 0, ['rescue', 'rescue', 'supply', 'light', 'rescue', 'supply'])
  assert.equal(bad.success, false)
  assert.equal(compareRoutes(world, 0, good, bad).firstDifference, 3)
  assert.equal(compareRoutes(world, 0, good, bad).firstLoss, 3)
  assert.equal(compareRoutes(world, 0, good, bad).firstBlackout, 3)
  assert.equal(summary([good, bad]).successes, 1)
  assert.equal(referencePolicy({ burn: 2, charge: 2, fuel: 2, waiting: 3 }), 'supply')
})
