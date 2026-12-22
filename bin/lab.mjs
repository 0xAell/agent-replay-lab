import assert from 'node:assert/strict'
import { verifyEvidence } from '../src/evidence.mjs'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { makeWorld, RULES, weather, describeRoute, compareRoutes } from '../docs/engine.mjs'
import { root, compilePorts, comparePorts, sha } from '../src/ports.mjs'
import { readRule, setup } from '../src/runtime.mjs'
import { publicRecord, verifyRecord, record, evaluate } from '../src/record.mjs'
import { benchmark, validateBench } from '../src/measure.mjs'
import { trustedDecisions } from '../src/dispatch.mjs'

const print = (obj) => console.log(JSON.stringify(obj, null, 2))
const write = (name, data) => {
  mkdirSync(root + '.lab', { recursive: true })
  writeFileSync(root + '.lab/' + name, JSON.stringify(data, null, 2) + '\n')
}
function verify() {
  verifyEvidence()
  const r = publicRecord()
  verifyRecord(r)
  for (const file of ['timing', 'timing-repeat'])
    validateBench(JSON.parse(readFileSync(root + 'docs/data/' + file + '.json')))
  console.log(
    'Verified the four data files, source hashes, native TypeScript outcomes, ' +
      r.matrix.rows.length +
      ' transitions, 64 weather traces, both fork records, the arithmetic control and benchmark summaries.',
  )
  console.log(
    'Recorded evidence only. Run npm run reproduce to execute all four native ports and Jillclimb.',
  )
  return r
}
function trace(id, rule) {
  if (!Number.isInteger(id) || id < 0 || id >= 64 || !RULES.includes(rule))
    throw Error('Use trace ID (0–63) and an exact policy name')
  const r = publicRecord()
  verifyRecord(r)
  const world = makeWorld(r.matrix.rows)
  const a = describeRoute(world, id, r.rules.reserve.actions[id])
  const b = describeRoute(world, id, r.rules[rule].actions[id])
  print({
    id,
    weather: weather(id),
    ...r.feasibility[id],
    reference: a,
    proposal: b,
    comparison: compareRoutes(world, id, a, b),
  })
}
async function main() {
  const [command, ...args] = process.argv.slice(2)
  const exact = (n) => assert.equal(args.length, n, 'Unexpected command arguments')
  switch (command) {
    case 'setup':
      exact(0)
      print(await setup())
      break
    case 'native':
      exact(0)
      compilePorts()
      print(comparePorts())
      break
    case 'verify':
      exact(0)
      verify()
      break
    case 'reproduce': {
      exact(0)
      verifyEvidence()
      const live = record()
      write('reproduction.json', live)
      const saved = publicRecord()
      // Compare behavior before machine-specific accounting. A difference in
      // setup cost is reported separately from a divergent policy.
      assert.deepEqual(live.ports, saved.ports)
      assert.deepEqual(live.matrix.rows, saved.matrix.rows)
      assert.deepEqual(live.feasibility, saved.feasibility)
      assert.deepEqual(live.control, saved.control)
      for (const name of RULES) {
        assert.deepEqual(live.rules[name].actions, saved.rules[name].actions)
        assert.deepEqual(live.rules[name].result, saved.rules[name].result)
        if (live.forks[name]) assert.deepEqual(live.forks[name].outcomes, saved.forks[name].outcomes)
      }
      verifyRecord(saved)
      console.log('Matched four ports, Jillclimb, all branches and the acceptance decisions.')
      if (sha(JSON.stringify(live)) !== sha(JSON.stringify(saved)))
        console.log(
          'Resource accounting differs. Compare .lab/reproduction.json with docs/data/experiment.json.',
        )
      else console.log('Exact experiment record SHA-256 ' + sha(JSON.stringify(live)))
      break
    }
    case 'benchmark': {
      exact(0)
      const report = benchmark()
      write('benchmark.json', report)
      for (const [mode, row] of Object.entries(report.transition.modes))
        console.log(mode, row.median.toFixed(6), 'ms per 60 transitions')
      console.log('All samples and native launch timings written to .lab/benchmark.json')
      break
    }
    case 'trace':
      exact(2)
      if (!/^([0-9]|[1-5][0-9]|6[0-3])$/.test(args[0]))
        throw Error('Use trace ID (0–63) and an exact policy name')
      trace(Number(args[0]), args[1])
      break
    case 'evaluate': {
      exact(1)
      const proposal = evaluate(readRule(resolve(args[0])))
      const saved = publicRecord()
      verifyRecord(saved)
      const id = proposal.result.witness?.id
      if (id !== undefined) {
        const world = makeWorld(saved.matrix.rows)
        proposal.witness = {
          weather: weather(id),
          reference: trustedDecisions(world)[id],
          candidate: describeRoute(world, id, proposal.actions[id]),
        }
      }
      write('proposal.json', proposal)
      print({ sourceHash: proposal.sourceHash, ...proposal.result, report: '.lab/proposal.json' })
      if (proposal.result.verdict === 'reject') process.exitCode = 2
      break
    }
    default:
      throw Error('Use setup, native, verify, reproduce, benchmark, trace ID RULE, or evaluate FILE')
  }
}
try {
  await main()
} catch (err) {
  console.error(err.message?.slice(0, 1200) || 'Lab failed')
  process.exitCode = 1
}
