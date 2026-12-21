import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { createHash } from 'node:crypto'
import { makeWorld, START, ACTIONS, weather } from '../docs/engine.mjs'
import { advance } from './kernel.ts'
import { domain, reference } from './reference.mjs'
import { executePolicy } from './dispatch.mjs'
import { loadVM } from './runtime.mjs'
import { checkpoint } from './realm.mjs'

function matrix(Session) {
  const { stats, fork } = checkpoint(Session, 'const transition = (' + advance.toString() + ')')
  const data = domain()
  const rows = []
  for (let i = 0; i < data.length; i += 24) {
    rows.push(...fork(JSON.stringify(data.slice(i, i + 24)) + '.map(transition)'))
  }
  return { rows, stats }
}

function policy(Session, source) {
  const { stats, fork } = checkpoint(Session, 'const decide = (' + source + '\n)')
  const actions = executePolicy(makeWorld(reference()), (obs) =>
    fork('decide(' + JSON.stringify(obs) + ')'),
  ).map((r) => r.actions)
  return { actions, stats, sourceHash: createHash('sha256').update(source).digest('hex') }
}

// A separate, stateful example. The saved realm includes the private state
// of the closure after the prefix. Each suffix starts with that same state.
function forkStory(Session, job) {
  const { id, prefix, suffixes } = job
  const burns = weather(id)
  if (!Array.isArray(suffixes) || suffixes.length !== 2 || !Array.isArray(prefix))
    throw Error('Expected two branches')
  const encode = (xs) =>
    xs.map((x) => {
      const n = ACTIONS.indexOf(x)
      if (n < 0) throw Error('Unexpected choice')
      return n
    })
  const common = encode(prefix),
    paths = suffixes.map(encode)
  if (paths.some((p) => p.length + common.length > 6)) throw Error('Too many tides')
  const program = [
    'const advance = (' + advance.toString() + ')',
    'const sail = (() => {',
    ' let state = ' + JSON.stringify([START.fuel, START.charge, START.waiting, 0]),
    ' let tide = 0',
    ' const burns = ' + JSON.stringify(burns),
    ' return action => {',
    '  const [f,c,w,d] = state',
    '  const r=advance([f,c,w,burns[tide++],action])',
    '  if(r[4]) throw Error("Illegal move")',
    '  state = [r[0],r[1],r[2],d+r[3]]',
    '  return state',
    ' }',
    '})()',
    ';' + JSON.stringify(common) + '.map(sail)',
  ].join('\n')
  const { stats, fork } = checkpoint(Session, program)
  const outcomes = paths.map((p) => fork(JSON.stringify(p) + '.map(sail)'))
  return { outcomes, stats }
}

async function run() {
  const job = JSON.parse(readFileSync(0, 'utf8'))
  const start = performance.now()
  const Session = await loadVM(process.argv.slice(2))
  const startupMs = performance.now() - start
  switch (job.kind) {
    case 'matrix':
      return matrix(Session)
    case 'policy':
      return policy(Session, job.source)
    case 'fork':
      return forkStory(Session, job)
    case 'measure':
      return (await import('./measure.mjs')).measure(Session, startupMs)
    default:
      throw Error('Invalid job')
  }
}
try {
  process.stdout.write(JSON.stringify(await run()))
} catch (error) {
  const message =
    error?.code === 'ENOENT'
      ? 'Verified runtime missing. Run npm run setup:vm first.'
      : String(error.message).slice(0, 350)
  console.error(message)
  process.exitCode = 1
}
