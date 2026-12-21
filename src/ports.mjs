import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { csv, domain, firstMismatch, parseRows, reference } from './reference.mjs'
export const root = fileURLToPath(new URL('../', import.meta.url))
export const sha = (data) => createHash('sha256').update(data).digest('hex')
const exec = (cmd, args, extra = {}) =>
  execFileSync(cmd, args, {
    cwd: root,
    encoding: 'utf8',
    timeout: 120000,
    maxBuffer: 2 ** 20,
    ...extra,
  })
export const implementations = Object.freeze({
  TypeScript: [process.execPath, 'ports/transition.mts'],
  Rust: ['.lab/rust-port'],
  Python: ['python3', '-I', 'ports/transition.py'],
  Swift: ['.lab/swift-port'],
})
export function compilePorts() {
  mkdirSync(root + '.lab/swift-cache', { recursive: true })
  exec('rustc', ['--edition=2021', '-O', 'ports/transition.rs', '-o', '.lab/rust-port'])
  exec('swiftc', [
    '-O',
    '-module-cache-path',
    '.lab/swift-cache',
    'ports/transition.swift',
    '-o',
    '.lab/swift-port',
  ])
}
export function runPort(name, input) {
  if (!Object.hasOwn(implementations, name)) throw Error('Unknown native port')
  const [cmd, ...args] = implementations[name]
  return exec(cmd, args, { input, timeout: 10000 })
}
export function comparePorts() {
  const input = csv(domain())
  const expected = reference()
  const receipts = {}
  for (const name of Object.keys(implementations)) {
    const result = parseRows(runPort(name, input))
    const mismatch = firstMismatch(expected, result)
    if (mismatch) throw Error(name + ' mismatch ' + JSON.stringify(mismatch))
    receipts[name] = sha(csv(result))
  }
  return { inputs: sha(input), rows: expected.length, outputs: receipts }
}
export function versions() {
  const line = (cmd, args) => exec(cmd, args).split('\n')[0]
  return {
    Node: process.versions.node,
    Rust: line('rustc', ['--version']),
    Swift: line('swiftc', ['--version']),
    Python: line('python3', ['--version']),
  }
}
