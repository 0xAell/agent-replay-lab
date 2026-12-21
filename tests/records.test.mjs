import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { verifyRecord, control, validateActions } from '../src/record.mjs'
import { makeWorld } from '../docs/engine.mjs'
import { reference } from '../src/reference.mjs'
import { trustedDecisions } from '../src/dispatch.mjs'

test('the seeded control must expose an arithmetic mistake', () => {
  const r = control()
  assert.deepEqual(r.input, [3, 0, 0, 1, 2])
  assert.deepEqual(r.expected, [8, 0, 0, 1, 0])
  assert.deepEqual(r.actual, [7, 0, 0, 1, 0])
})

test('reject incomplete replays, invalid actions and hindsight on identical prefixes', () => {
  const world = makeWorld(reference())
  const actions = trustedDecisions(world).map((r) => r.actions)
  validateActions(world, actions)
  const broken = structuredClone(actions)
  broken[0] = broken[0].slice(0, 2)
  assert.throws(() => validateActions(world, broken), /Incomplete/)
  const hindsight = structuredClone(actions)
  hindsight[1][0] = 'supply'
  assert.throws(() => validateActions(world, hindsight), /prefix/i)
  const injection = structuredClone(actions)
  injection[0][0] = 'move outside domain'
  assert.throws(() => validateActions(world, injection), /action/i)
})

test('published receipts reproduce exact totals and catch output or policy drift', () => {
  const r = JSON.parse(readFileSync(new URL('../docs/data/experiment.json', import.meta.url)))
  verifyRecord(r)
  assert.equal(r.feasibility.filter((s) => s.wins).length, 57)
  assert.deepEqual(
    Object.values(r.rules).map((rule) => rule.result.successes),
    [57, 44, 42, 57],
  )
  assert.equal(r.rules['last-drop'].result.witness.firstLoss, 3)
  assert.equal(r.rules['early-light'].result.witness.firstLoss, 6)
  const bad = structuredClone(r)
  bad.rules['last-drop'].result.successes = 64
  assert.throws(() => verifyRecord(bad))
  const edited = structuredClone(r)
  edited.rules.reserve.sourceHash = '0'.repeat(64)
  assert.throws(() => verifyRecord(edited))
  const forged = structuredClone(r)
  forged.forks['last-drop'].prefix[0] = 'supply'
  assert.throws(() => verifyRecord(forged))
})
