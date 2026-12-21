import { readFileSync } from 'node:fs'
import { root, sha } from './ports.mjs'

// Use the checked-in manifest to catch edits to raw timing samples as well as
// summary changes. This detects drift within a checkout, not authorship.
export function verifyEvidence(read = readFileSync) {
  const files = ['experiment', 'timing', 'projects', 'timing-repeat'].map(
    (key) => 'docs/data/' + key + '.json',
  )
  const manifest = readFileSync(root + 'experiment/SHA256SUMS', 'utf8')
    .trimEnd()
    .split('\n')
  if (manifest.length !== files.length) throw Error('Incomplete evidence manifest')
  for (const [index, file] of files.entries()) {
    if (manifest[index] !== sha(read(root + file)) + '  ' + file)
      throw Error('Evidence mismatch in ' + file)
  }
  return files.length
}
