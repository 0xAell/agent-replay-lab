import test from 'node:test'
import assert from 'node:assert/strict'
import {
  makeWorld,
  WEATHER_IDS,
  describeRoute,
  solve,
  START,
  weather,
  assess,
} from '../docs/engine.mjs'
import { reference, referencePolicy } from '../src/reference.mjs'
import { executePolicy, trustedDecisions } from '../src/dispatch.mjs'
const world = makeWorld(reference())

test('all policies receive only the current observation, including on shared prefixes', () => {
  const seen = []
  const routes = executePolicy(world, (obs) => {
    assert.deepEqual(Object.keys(obs).sort(), ['burn', 'charge', 'fuel', 'tide', 'waiting'])
    seen.push(obs)
    return referencePolicy(obs)
  })
  assert.equal(routes.length, 64)
  assert.equal(seen.length, 126)
  assert.equal(assess(world, routes, routes).verdict, 'tie')
  const native = trustedDecisions(world)
  assert.deepEqual(routes, native)
  for (const r of routes) assert.equal(r.success, solve(world, r.id).wins > 0)
})

test('the gate rejects a lost success and a denied action even if the loss was inevitable', () => {
  const native = trustedDecisions(world)
  const trials = native.slice()
  trials[0] = describeRoute(world, 0, ['supply', 'supply', 'supply', 'light', 'light', 'supply'])
  const r = assess(world, native, trials)
  assert.deepEqual(r.losses, [0])
  assert.equal(r.verdict, 'reject')
  assert.equal(r.witness.id, 0)
  const illegal = native.slice()
  illegal[63] = describeRoute(world, 63, ['rescue', 'rescue', 'rescue'])
  assert.equal(assess(world, native, illegal).verdict, 'reject')
  assert.throws(() => executePolicy(world, () => 'sleep'), /action/)
  assert.throws(() => assess(world, native, trials.slice(1)), /64/)
})

test('the memoized solver agrees with an independent enumeration of every six-action string', () => {
  const choices = ['rescue', 'light', 'supply']
  for (const id of WEATHER_IDS) {
    let wins = 0,
      routes = 0
    const costs = weather(id)
    for (let n = 0; n < 729; n++) {
      let s = START
      for (let j = 0; j < 6; j++) {
        s = world(s, costs[j], choices[Math.floor(n / 3 ** j) % 3])
        if (s.denied) break
      }
      if (!s.denied) {
        routes++
        if (!s.dark && !s.waiting) wins++
      }
    }
    assert.deepEqual(solve(world, id), { wins, routes })
  }
})
