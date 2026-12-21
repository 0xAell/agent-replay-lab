import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { cpus, platform, arch } from 'node:os'
import { readFileSync } from 'node:fs'
import { advance } from './kernel.ts'
import { csv, domain, reference, parseRows } from './reference.mjs'
import { root, sha, runPort, implementations, compilePorts, versions } from './ports.mjs'
import { checkpoint } from './realm.mjs'
import { runWorker, pins } from './runtime.mjs'

const warmups = 2
const measured = 11
const reps = { direct: 1000, json: 200, fork60: 1, fork10: 1, fork1: 1 }
const batchSizes = { fork60: 60, fork10: 10, fork1: 1 }
export function describeSamples(samples) {
  assert.ok(samples.length > 0 && samples.every((n) => Number.isFinite(n) && n >= 0))
  const xs = samples.slice().sort((a, b) => a - b)
  const i = Math.floor(xs.length / 2)
  return { min: xs[0], median: xs.length % 2 ? xs[i] : (xs[i - 1] + xs[i]) / 2, max: xs.at(-1) }
}
export function workload() {
  const rows = domain()
  return Array.from({ length: 60 }, (_, i) => rows[(41 + i * 137) % rows.length])
}
function schedule(names, run) {
  const all = Object.fromEntries(names.map((k) => [k, []]))
  for (let i = 0; i < warmups + measured; i++) {
    for (let offset = 0; offset < names.length; offset++) {
      const k = names[(offset + i) % names.length]
      const cost = run(k)
      if (i >= warmups) all[k].push(cost)
    }
  }
  return all
}

// This function is only used inside the permission-limited measurement process.
// Each guest sample starts from the same in-memory checkpoint. Batch sizes
// apply to the deterministic transition, never to a proposed policy.
export function measure(Session, startupMs) {
  const input = workload()
  const expected = input.map(advance)
  const digest = sha(csv(expected))
  const setupStart = performance.now()
  const { stats, fork } = checkpoint(Session, 'const transition=(' + advance.toString() + ')')
  const checkpointMs = performance.now() - setupStart
  const uses = {}
  let observed = 0
  const samples = schedule(Object.keys(reps), (name) => {
    const count = reps[name]
    const size = batchSizes[name]
    let output
    const beforeFuel = stats.totalFuel
    const start = performance.now()
    for (let i = 0; i < count; i++) {
      if (name === 'direct') output = input.map(advance)
      else if (name === 'json')
        output = JSON.parse(JSON.stringify(JSON.parse(JSON.stringify(input)).map(advance)))
      else {
        output = []
        for (let j = 0; j < 60; j += size) {
          const rows = JSON.stringify(input.slice(j, j + size))
          output.push(...fork(rows + '.map(transition)'))
        }
      }
      // Make every loop's result observable. The final iteration of each
      // sample is checked row by row outside the timer.
      observed += output[i % 60][0]
    }
    const elapsed = (performance.now() - start) / count
    assert.deepEqual(output, expected)
    if (size) {
      const fuel = stats.totalFuel - beforeFuel
      if (uses[name] !== undefined) assert.equal(uses[name], fuel)
      uses[name] = fuel
    }
    return elapsed
  })
  const modes = Object.fromEntries(
    Object.keys(reps).map((name) => [
      name,
      {
        iterations: reps[name],
        restores: batchSizes[name] ? 60 / batchSizes[name] : 0,
        digest,
        samples: samples[name],
        ...describeSamples(samples[name]),
        fuel: uses[name] ?? null,
      },
    ]),
  )
  return {
    rows: 60,
    input: sha(csv(input)),
    observed,
    modes,
    startupMs,
    checkpointMs,
    stats,
    peakRssKiB: process.resourceUsage().maxRSS,
  }
}

const sourceHash = () => sha(readFileSync(root + 'src/measure.mjs'))
export function benchmark() {
  compilePorts()
  const environment = {
    system: platform(),
    arch: arch(),
    cpu: cpus()[0]?.model || 'unknown',
    ...versions(),
  }
  const input = csv(domain())
  const expected = csv(reference())
  const samples = schedule(Object.keys(implementations), (name) => {
    const start = performance.now()
    const result = runPort(name, input)
    const time = performance.now() - start
    assert.equal(csv(parseRows(result)), expected)
    return time
  })
  const ports = Object.fromEntries(
    Object.entries(samples).map(([key, times]) => [
      key,
      { samples: times, digest: sha(expected), ...describeSamples(times) },
    ]),
  )
  const transition = runWorker({ kind: 'measure' }, { timeout: 240000 })
  const r = {
    schema: 1,
    harness: sourceHash(),
    runtime: pins,
    environment,
    warmups,
    measured,
    unit: 'milliseconds',
    transition,
    ports,
  }
  validateBench(r)
  return r
}
export function validateBench(r) {
  assert.equal(r.schema, 1)
  assert.equal(r.harness, sourceHash())
  assert.deepEqual(r.runtime, pins)
  assert.equal(r.measured, measured)
  assert.equal(r.warmups, warmups)
  assert.equal(r.unit, 'milliseconds')
  const transition = r.transition
  assert.equal(transition.input, sha(csv(workload())))
  assert.equal(transition.rows, 60)
  assert.ok(transition.peakRssKiB > 0 && transition.startupMs > 0 && transition.checkpointMs > 0)
  const digest = sha(csv(workload().map(advance)))
  const verify = (sample, expected) => {
    assert.equal(sample.samples.length, measured)
    assert.equal(sample.digest, expected)
    const { min, median, max } = sample
    assert.deepEqual({ min, median, max }, describeSamples(sample.samples))
  }
  let restores = 0
  for (const [name, count] of Object.entries(reps)) {
    const s = transition.modes[name]
    verify(s, digest)
    assert.equal(s.iterations, count)
    assert.equal(s.restores, batchSizes[name] ? 60 / batchSizes[name] : 0)
    if (s.restores) assert.ok(s.fuel > 0)
    restores += s.restores
  }
  assert.equal(transition.stats.restores, (warmups + measured) * restores)
  for (const name of Object.keys(implementations)) verify(r.ports[name], sha(csv(reference())))
  return true
}
