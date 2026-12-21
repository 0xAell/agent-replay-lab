// The demo artifacts are external. A setup command verifies and caches them.
// Only this module's parent-side launcher reads environment configuration.
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import {
  closeSync,
  constants,
  existsSync,
  fstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const pins = Object.freeze({
  'engine.js': {
    bytes: 12393,
    sha256: 'a5dcf4d6d536a63211d9a967ed1d65905cb12336df0c2f61322e12d22c5fb555',
  },
  'engine_bg.wasm': {
    bytes: 15765436,
    sha256: 'ef0dad15fecfea83e2705c4b386774db8ad90fc8037660dbab40f63ae5edd3df',
  },
})
export const limits = Object.freeze({
  sourceBytes: 16384,
  planBytes: 262144,
  replyBytes: 1048576,
  guestBytes: 16384,
  checkpointBytes: 16777216,
  heapMiB: 128,
  wasmPages: 2048,
  branchFuel: 10000000,
  totalFuel: 80000000,
  timeout: 60000,
})
const base = fileURLToPath(new URL('../', import.meta.url))
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const runtimeDir = () =>
  resolve(
    process.env.JILLCLIMB_DIR || join(homedir(), '.cache', 'jillclimb', pins['engine_bg.wasm'].sha256),
  )
export function validateBytes(name, bytes) {
  if (!Object.hasOwn(pins, name)) throw Error('Unknown artifact')
  const expected = pins[name]
  if (bytes.byteLength !== expected.bytes) throw Error('Unexpected length for ' + name)
  if (hash(bytes) !== expected.sha256) throw Error('Unexpected digest for ' + name)
  return bytes
}
function readBounded(file, maximum) {
  const fd = openSync(file, constants.O_RDONLY | constants.O_NONBLOCK)
  try {
    const info = fstatSync(fd)
    if (!info.isFile() || info.size < 1 || info.size > maximum)
      throw Error('Expected a bounded regular file')
    const bytes = Buffer.alloc(info.size)
    if (readSync(fd, bytes, 0, info.size, 0) !== info.size) throw Error('Incomplete file read')
    return bytes
  } finally {
    closeSync(fd)
  }
}
export function readRule(file) {
  return new TextDecoder('utf-8', { fatal: true }).decode(readBounded(file, limits.sourceBytes))
}

export async function setup() {
  const dir = runtimeDir()
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  for (const [name, { bytes }] of Object.entries(pins)) {
    const target = join(dir, name)
    if (existsSync(target)) {
      validateBytes(name, readBounded(target, bytes))
      continue
    }
    const res = await fetch('https://jillclimb.openai.chatgpt.site/' + name, {
      redirect: 'error',
      signal: AbortSignal.timeout(60000),
    })
    if (!res.ok) throw Error('Runtime download failed for ' + name + ' (' + res.status + ')')
    const data = Buffer.alloc(bytes)
    let i = 0
    for await (const part of res.body) {
      if (i + part.length > data.length) throw Error('Unexpected length for ' + name)
      data.set(part, i)
      i += part.length
    }
    validateBytes(name, data.subarray(0, i))
    const tmp = target + '.' + process.pid + '.part'
    writeFileSync(tmp, data, { flag: 'wx', mode: 0o600 })
    renameSync(tmp, target)
  }
  return pins
}

export async function loadVM(files) {
  const [js, wasm] = Object.keys(pins).map((name, i) =>
    validateBytes(name, readBounded(files[i], pins[name].bytes)),
  )
  const { initSync, Session } = await import('data:text/javascript;base64,' + js.toString('base64'))
  initSync({ module: new WebAssembly.Module(wasm) })
  return Session
}

// No imports of candidate files, inherited service configuration, or command
// interpolation. The interpreter decides how to evaluate the guest text.
export function runWorker(job, { timeout = limits.timeout } = {}) {
  const kinds = ['matrix', 'policy', 'fork', 'measure']
  if (!kinds.includes(job.kind)) throw Error('Unknown worker job')
  const ceiling = job.kind === 'measure' ? 240000 : limits.timeout
  if (!Number.isInteger(timeout) || timeout < 1 || timeout > ceiling) throw Error('Invalid timeout')
  const input = JSON.stringify(job)
  if (Buffer.byteLength(input) > limits.planBytes) throw Error('Worker input is too large')
  if (
    job.kind === 'policy' &&
    (typeof job.source !== 'string' || Buffer.byteLength(job.source) > limits.sourceBytes)
  )
    throw Error('Invalid policy')
  const files = Object.keys(pins).map((name) => join(runtimeDir(), name))
  const args = [
    '--permission',
    '--allow-fs-read=' + join(base, 'src'),
    '--allow-fs-read=' + join(base, 'docs', 'engine.mjs'),
    ...files.map((f) => '--allow-fs-read=' + f),
    '--wasm-max-mem-pages=' + limits.wasmPages,
    '--max-old-space-size=' + limits.heapMiB,
    join(base, 'src', 'worker.mjs'),
    ...files,
  ]
  const child = spawnSync(process.execPath, args, {
    input,
    env: {},
    cwd: base,
    encoding: 'utf8',
    timeout,
    killSignal: 'SIGKILL',
    maxBuffer: limits.replyBytes,
  })
  if (child.error?.code === 'ETIMEDOUT') throw Error('Worker timed out')
  if (child.error) throw child.error
  if (child.status !== 0) throw Error(child.stderr.slice(0, 450) || 'Worker stopped')
  return JSON.parse(child.stdout)
}
