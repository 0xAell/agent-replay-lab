import { advance } from './kernel.ts'

export function domain() {
  const rows = []
  for (let f = 0; f <= 8; f++)
    for (let l = 0; l <= 6; l++)
      for (let w = 0; w <= 9; w += 3)
        for (let cost = 1; cost <= 2; cost++) for (let a = 0; a < 3; a++) rows.push([f, l, w, cost, a])
  return rows
}
export const reference = () => domain().map(advance)
export const csv = (rows) => rows.map((r) => r.join(',')).join('\n') + '\n'
export function parseRows(body) {
  const rows = body
    .trimEnd()
    .split(/\r?\n/)
    .map((line) => {
      if (!/^\d,\d,\d,[01],[012]$/.test(line)) throw Error('Malformed transition row')
      return line.split(',').map(Number)
    })
  return rows
}
export function firstMismatch(expected, actual) {
  if (expected.length !== actual.length) throw Error('Unexpected output length')
  for (const [i, want] of expected.entries()) {
    if (JSON.stringify(want) !== JSON.stringify(actual[i]))
      return { index: i, input: domain()[i], expected: want, actual: actual[i] }
  }
  return null
}
export function referencePolicy({ fuel, charge, waiting, burn }) {
  if (charge < burn) return fuel > 0 ? 'light' : 'supply'
  return fuel >= 3 && waiting > 0 ? 'rescue' : 'supply'
}
