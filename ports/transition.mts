import { advance } from '../src/kernel.ts'
import { readFileSync } from 'node:fs'
import type { Input } from '../src/kernel.ts'

const lines = readFileSync(0, 'utf8').trimEnd().split(/\r?\n/)
for (const line of lines) {
  const input = line.split(',').map(Number) as Input
  process.stdout.write(advance(input).join(',') + '\n')
}
