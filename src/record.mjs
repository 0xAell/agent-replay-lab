import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  makeWorld,
  weather,
  describeRoute,
  solve,
  assess,
  RULES,
  WEATHER_IDS,
  ACTIONS,
} from '../docs/engine.mjs'
import { reference, firstMismatch, domain, csv } from './reference.mjs'
import { trustedDecisions } from './dispatch.mjs'
import { root, sha, compilePorts, comparePorts, implementations } from './ports.mjs'
import { readRule, runWorker, pins } from './runtime.mjs'

const ruleText = (name) => readRule(root + 'policies/' + name + '.js')
export const publicRecord = () => JSON.parse(readFileSync(root + 'docs/data/experiment.json'))
export function control() {
  const rows = reference()
  // Deliberately cap the fuel output at seven. This is a negative control,
  // independent of the four dispatch policies in the original plan.
  const altered = rows.map(([fuel, ...rest]) => [Math.min(fuel, 7), ...rest])
  const issue = firstMismatch(rows, altered)
  assert.ok(issue, 'The arithmetic control escaped detection')
  return issue
}
export function validateActions(world, actions) {
  assert.equal(actions.length, 64, 'Expected one route per weather trace')
  const known = new Map()
  return actions.map((route, id) => {
    assert.ok(
      Array.isArray(route) && route.length <= 6 && route.every((a) => ACTIONS.includes(a)),
      'Invalid action',
    )
    const story = describeRoute(world, id, route)
    assert.ok(route.length === 6 || story.denied, 'Incomplete route')
    assert.deepEqual(story.actions, route, 'Actions after a denial')
    for (const [i, action] of route.entries()) {
      const prefix = weather(id)
        .slice(0, i + 1)
        .join('')
      if (known.has(prefix))
        assert.equal(known.get(prefix), action, 'Inconsistent policy on a shared prefix')
      known.set(prefix, action)
    }
    return story
  })
}

export function evaluate(source) {
  const world = makeWorld(reference())
  const output = runWorker({ kind: 'policy', source })
  assert.equal(output.sourceHash, sha(source))
  const routes = validateActions(world, output.actions)
  return { ...output, result: assess(world, trustedDecisions(world), routes) }
}

function runExample(world, rules, name, execute) {
  const id = rules[name].result.witness.id
  const i = rules[name].result.witness.firstDifference - 1
  const routes = [rules.reserve.actions[id], rules[name].actions[id]]
  assert.deepEqual(routes[0].slice(0, i), routes[1].slice(0, i))
  const job = {
    kind: 'fork',
    id,
    prefix: routes[0].slice(0, i),
    suffixes: routes.map((seq) => seq.slice(i)),
  }
  const expected = routes.map((seq) =>
    describeRoute(world, id, seq)
      .states.slice(i + 1)
      .map((s) => [s.fuel, s.charge, s.waiting, s.dark]),
  )
  const result = execute(job)
  assert.deepEqual(result.outcomes, expected)
  return {
    id,
    prefix: job.prefix,
    suffixes: job.suffixes,
    outcomes: result.outcomes,
    stats: result.stats,
  }
}

const shape = (rows) => ({
  inputs: sha(csv(domain())),
  rows: rows.length,
  outputs: Object.fromEntries(Object.keys(implementations).map((k) => [k, sha(csv(rows))])),
})
const sourceFiles = [
  'src/kernel.ts',
  'src/worker.mjs',
  'src/runtime.mjs',
  'src/realm.mjs',
  'src/reference.mjs',
  'src/dispatch.mjs',
  'src/ports.mjs',
  'src/record.mjs',
  'ports/transition.mts',
  'ports/transition.py',
  'ports/transition.rs',
  'ports/transition.swift',
  'docs/engine.mjs',
  'experiment/plan.md',
]
const receipts = () => Object.fromEntries(sourceFiles.map((f) => [f, sha(readFileSync(root + f))]))

export function record() {
  compilePorts()
  const ports = comparePorts()
  const matrix = runWorker({ kind: 'matrix' })
  const error = firstMismatch(reference(), matrix.rows)
  assert.equal(error, null, 'Jillclimb diverged ' + JSON.stringify(error))
  const world = makeWorld(matrix.rows)
  const feasibility = WEATHER_IDS.map((id) => solve(world, id))
  const rules = Object.fromEntries(RULES.map((name) => [name, evaluate(ruleText(name))]))
  const forks = Object.fromEntries(
    RULES.filter((name) => rules[name].result.losses.length).map((name) => [
      name,
      runExample(world, rules, name, runWorker),
    ]),
  )
  const output = {
    schema: 1,
    inputs: receipts(),
    pins,
    ports,
    matrix,
    control: control(),
    feasibility,
    rules,
    forks,
  }
  verifyRecord(output)
  return output
}

export function verifyRecord(r) {
  assert.equal(r.schema, 1)
  assert.deepEqual(r.pins, pins)
  assert.deepEqual(r.inputs, receipts(), 'Source revision mismatch')
  const rows = reference()
  assert.deepEqual(r.ports, shape(rows))
  assert.deepEqual(r.matrix.rows, rows)
  assert.equal(r.matrix.stats.restores, 63)
  assert.deepEqual(r.control, control())
  const world = makeWorld(rows)
  const native = trustedDecisions(world)
  assert.deepEqual(
    r.feasibility,
    WEATHER_IDS.map((id) => solve(world, id)),
  )
  assert.deepEqual(Object.keys(r.rules), RULES)
  const rejected = []
  for (const name of RULES) {
    const item = r.rules[name]
    assert.equal(item.sourceHash, sha(ruleText(name)), name + ' rule changed')
    const routes = validateActions(world, item.actions)
    assert.equal(item.stats.restores, 126)
    if (name === 'reserve') assert.deepEqual(routes, native)
    assert.deepEqual(item.result, assess(world, native, routes))
    if (item.result.losses.length) {
      rejected.push(name)
      const fork = runExample(world, r.rules, name, () => r.forks[name])
      assert.equal(fork.stats.restores, 2)
      assert.deepEqual(fork, r.forks[name])
    }
  }
  assert.deepEqual(Object.keys(r.forks), rejected)
  return true
}
