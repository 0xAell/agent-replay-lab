import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compareEvidence } from '../docs/projects.mjs'
import { pins } from '../src/runtime.mjs'
import { sha, root } from '../src/ports.mjs'
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const [name, checkout, reference, candidate, ...extra] = process.argv.slice(2)
try {
  const item = read(root + 'docs/data/projects.json').find((p) => p.project === name)
  if (!item || !checkout || !reference || !candidate || extra.length)
    throw Error('Usage: node bin/check-project.mjs PROJECT CHECKOUT BASELINE.json EXAMPLE.json')
  const rows = compareEvidence(item, read(reference), read(candidate), pins['engine_bg.wasm'].sha256)
  const folder = join(checkout, item.path)
  if (sha(readFileSync(join(folder, 'replay.mjs'))) !== item.adapterHash)
    throw Error('Different adapter')
  const guide = readFileSync(join(folder, 'README.md'), 'utf8')
  const source = guide.match(/```js\n([\s\S]*?)```/)?.[1]
  if (!source || sha(source) !== item.example.sourceHash) throw Error('Different example rule')
  console.log(
    name +
      ' matched. ' +
      rows.filter((row) => row.changed).length +
      ' of ' +
      rows.length +
      ' choices changed.',
  )
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
