import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { publicRecord } from '../src/record.mjs'
import { makeWorld, RULES, describeRoute } from '../docs/engine.mjs'
import { readRoute, shareRoute, changes, checkpoints } from '../docs/replay.mjs'

const r = publicRecord()
const world = makeWorld(r.matrix.rows)
const root = 'https://example.org/study/'

test('share links preserve every legal policy prefix on a project subpath', () => {
  for (const rule of RULES) {
    for (const [id, route] of r.rules[rule].actions.entries()) {
      for (let i = 0; i <= route.length; ++i) {
        const actions = route.slice(0, i)
        const link = shareRoute(root + '?ignored=true#findings', id, actions, rule)
        assert.equal(link.pathname, '/study/')
        assert.equal(link.hash, '#experiment')
        assert.equal(link.searchParams.has('ignored'), false)
        assert.deepEqual(readRoute(link.search, world), { id, actions, rule })
      }
    }
  }
})

test('links fall back to a safe state on unknown rules, traces and invalid paths', () => {
  const start = { id: 28, actions: ['rescue', 'light'], rule: 'last-drop' }
  for (const str of ['', '?trace=64', '?trace=-1&rule=__proto__', '?trace=invalid&path=012'])
    assert.deepEqual(readRoute(str, world), start)
  for (const path of ['000', '22x', '0120120', 'NaN', '0 1'])
    assert.deepEqual(readRoute('?trace=15&rule=early-light&path=' + path, world), {
      id: 15,
      actions: [],
      rule: 'early-light',
    })
})

test('diagram identifies the dead end before the blackout, exactly once each', () => {
  const inspect = (id, name) => checkpoints(world, describeRoute(world, id, r.rules[name].actions[id]))
  const last = inspect(28, 'last-drop')
  assert.deepEqual(
    last.map((s) => s.caption),
    ['3 home', '3 home', 'No route', 'Blackout', '6 home', '9 home'],
  )
  assert.deepEqual(
    last.map((s) => s.lost),
    [false, false, true, true, true, true],
  )
  const early = inspect(15, 'early-light')
  assert.equal(early[5].caption, 'No route')
  assert.equal(early[4].lost, false)
  const endFive = (name) => describeRoute(world, 15, r.rules[name].actions[15]).states[5]
  assert.deepEqual(endFive('early-light'), endFive('reserve'))
  assert.deepEqual(endFive('early-light'), { fuel: 4, charge: 2, waiting: 3, dark: 0 })
  assert.ok(inspect(28, 'reserve').every((s) => !s.lost))
  const denied = checkpoints(world, describeRoute(world, 0, ['rescue', 'rescue', 'rescue']))
  assert.deepEqual(denied, [
    { action: 'rescue', lost: false, caption: '3 home' },
    { action: 'rescue', lost: false, caption: '6 home' },
    { action: 'rescue', lost: true, caption: 'Denied' },
  ])
})

test('the displayed edits match the frozen AI proposals exactly', () => {
  const source = (name) => readFileSync(new URL('../policies/' + name + '.js', import.meta.url), 'utf8')
  for (const rule of RULES.slice(1)) {
    const { before, after } = changes[rule]
    assert.equal(source('reserve').replace(before, after), source(rule))
  }
})
