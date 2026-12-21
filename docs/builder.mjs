import { minima, margins, assessThresholds } from './trial.mjs'

export function trialNote(trial) {
  const w = trial.result.witness
  if (!w)
    return trial.minimum === 3
      ? 'This is Reserve. Every decision matches.'
      : 'Same wins as Reserve. The routes can still differ.'
  return (
    'The first change is on tide ' +
    w.firstDifference +
    '. No winning route remains after tide ' +
    w.firstLoss +
    '. ' +
    (w.firstBlackout
      ? 'The beacon fails on tide ' + w.firstBlackout + '.'
      : 'Some people never reach home.')
  )
}

export function mountSweep(world, reference, initial, onSelect, onOpen) {
  const grid = document.querySelector('#sweep')
  const assessment = document.querySelector('#assessment')
  const open = document.querySelector('#trial-open')
  const digits = (n) => String(n).padStart(2, '0')
  const group = []
  const heading = (text) => {
    const span = document.createElement('span')
    span.textContent = text
    grid.append(span)
  }
  function activate(choice) {
    const { item } = choice
    const { successes, losses, newBlackouts, witness } = item.result
    for (const cell of group) cell.btn.setAttribute('aria-pressed', String(cell === choice))
    const heading = document.createElement('strong')
    heading.textContent = (witness ? 'Reject' : 'Tie') + ' · ' + successes + ' / 64 won'
    const settings = document.createElement('div')
    settings.textContent = 'Fuel ' + item.minimum + ' · Light margin ' + item.spare
    const failures = document.createElement('p')
    failures.textContent =
      losses.length +
      ' lost wins and ' +
      newBlackouts.length +
      ' new blackouts. ' +
      (witness ? 'First loss on trace ' + digits(witness.id) + '. ' : '') +
      trialNote(item)
    assessment.dataset.verdict = item.result.verdict
    assessment.replaceChildren(settings, heading, failures)
    document.querySelector('#trial-code code').textContent = item.source
    open.textContent = witness ? 'Try trace ' + digits(witness.id) + ' ↑' : 'Replay a winning trace ↑'
    open.onclick = () => onOpen(item)
  }
  heading('Light')
  minima.forEach(heading)
  for (const spare of margins) {
    heading('+' + spare)
    for (const minimum of minima) {
      const item = assessThresholds(world, reference, minimum, spare)
      const btn = document.createElement('button')
      const cell = { item, btn }
      group.push(cell)
      btn.type = 'button'
      btn.textContent = item.result.successes
      btn.dataset.minimum = minimum
      btn.dataset.margin = spare
      btn.dataset.verdict = item.result.verdict
      btn.setAttribute(
        'aria-label',
        'Fuel ' + minimum + ', light margin ' + spare + ', ' + item.result.successes + ' wins',
      )
      btn.onclick = () => {
        activate(cell)
        onSelect(item)
      }
      grid.append(btn)
    }
  }
  const from = initial ?? { minimum: 2, spare: 1 }
  const first = group.find(({ item }) => item.minimum === from.minimum && item.spare === from.spare)
  activate(first)
  return first.item
}
