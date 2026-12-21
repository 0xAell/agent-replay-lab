// One lookup table feeds both the web explorer and the acceptance gate.
// The generator compares each row against all four native implementations.
export const START = Object.freeze({ fuel: 5, charge: 2, waiting: 9, dark: 0 })
export const ACTIONS = Object.freeze(['rescue', 'light', 'supply'])
export const names = Object.freeze({ rescue: 'Rescue', light: 'Light', supply: 'Supply' })
export const RULES = Object.freeze(['reserve', 'last-drop', 'early-light', 'full-tank'])
export const labels = Object.freeze({
  reserve: 'Reserve',
  'last-drop': 'Last drop',
  'early-light': 'Early light',
  'full-tank': 'Full tank',
})
export const WEATHER_IDS = Object.freeze(Array.from({ length: 64 }, (_, i) => i))
export function weather(id) {
  if (!Number.isInteger(id) || id < 0 || id >= 64) throw RangeError('Unknown weather trace')
  return Array.from({ length: 6 }, (_, i) => 1 + ((id >> (5 - i)) & 1))
}
export function indexOf(fuel, charge, waiting, burn, action) {
  if (
    !Number.isInteger(fuel) ||
    fuel < 0 ||
    fuel > 8 ||
    !Number.isInteger(charge) ||
    charge < 0 ||
    charge > 6 ||
    ![0, 3, 6, 9].includes(waiting) ||
    ![1, 2].includes(burn) ||
    ![0, 1, 2].includes(action)
  )
    throw RangeError('Outside transition domain')
  return (((fuel * 7 + charge) * 4 + waiting / 3) * 2 + burn - 1) * 3 + action
}
export function makeWorld(matrix) {
  if (
    !Array.isArray(matrix) ||
    matrix.length !== 1512 ||
    matrix.some((r) => !Array.isArray(r) || r.length !== 5 || r.some((n) => !Number.isSafeInteger(n)))
  )
    throw Error('Invalid matrix')
  return function step(state, burn, choice) {
    const [fuel, charge, waiting, off, denied] =
      matrix[indexOf(state.fuel, state.charge, state.waiting, burn, ACTIONS.indexOf(choice))]
    if (denied) return { ...state, denied: denied === 2 ? 'Nobody waiting' : 'Not enough fuel' }
    return { fuel, charge, waiting, dark: state.dark + off }
  }
}
export function describeRoute(world, id, actions) {
  if (actions.length > 6) throw Error('Route too long')
  const burns = weather(id)
  const states = [START]
  let denied = null
  for (const [i, action] of actions.entries()) {
    const next = world(states.at(-1), burns[i], action)
    if (next.denied) {
      denied = next.denied
      break
    }
    states.push(next)
  }
  const last = states.at(-1)
  return {
    id,
    actions: actions.slice(0, states.length - 1 + Number(Boolean(denied))),
    states,
    denied,
    success: !denied && states.length === 7 && last.dark === 0 && last.waiting === 0,
  }
}

// Count every legal continuation. Do not prune after a blackout, because
// the denominator includes legal failures. Memoize suffix counts only.
export function solve(world, id, state = START, tide = 0) {
  const cost = weather(id)
  const memo = new Map()
  function visit(s, i) {
    if (i === 6) return { routes: 1, wins: Number(!s.dark && !s.waiting) }
    const key = [i, s.fuel, s.charge, s.waiting, Number(s.dark > 0)].join(',')
    if (memo.has(key)) return memo.get(key)
    const count = { routes: 0, wins: 0 }
    for (const choice of ACTIONS) {
      const next = world(s, cost[i], choice)
      if (next.denied) continue
      const tail = visit(next, i + 1)
      count.routes += tail.routes
      count.wins += tail.wins
    }
    memo.set(key, count)
    return count
  }
  return visit(state, tide)
}
export function compareRoutes(world, id, baseline, trial) {
  const i = trial.actions.findIndex((a, j) => a !== baseline.actions[j])
  let firstLoss = null
  if (!trial.success && solve(world, id).wins > 0) {
    for (let j = 1; j <= trial.actions.length; j++) {
      if (!trial.states[j] || solve(world, id, trial.states[j], j).wins === 0) {
        firstLoss = j
        break
      }
    }
  }
  const dark = trial.states.findIndex((s) => s.dark > 0)
  return {
    firstDifference: i === -1 ? null : i + 1,
    firstLoss,
    firstBlackout: dark === -1 ? null : dark,
  }
}
export function summary(routes) {
  const ids = (predicate) => routes.filter(predicate).map((r) => r.id)
  return {
    successes: ids((r) => r.success).length,
    won: ids((r) => r.success),
    blackouts: ids((r) => r.states.at(-1).dark > 0),
    denied: ids((r) => r.denied),
    unfinished: ids((r) => r.states.at(-1).waiting !== 0),
  }
}

export function assess(world, baseline, trials) {
  if (
    baseline.length !== 64 ||
    trials.length !== 64 ||
    trials.some((r, i) => r.id !== i || baseline[i].id !== i)
  )
    throw Error('Expected 64 ordered traces')
  const a = summary(baseline),
    b = summary(trials)
  const losses = a.won.filter((id) => !trials[id].success)
  const gains = b.won.filter((id) => !baseline[id].success)
  const newBlackouts = b.blackouts.filter((id) => !a.blackouts.includes(id))
  const witness = losses[0] ?? newBlackouts[0] ?? b.denied[0] ?? null
  return {
    ...b,
    losses,
    gains,
    newBlackouts,
    verdict: witness !== null ? 'reject' : gains.length ? 'improves' : 'tie',
    witness:
      witness === null
        ? null
        : { id: witness, ...compareRoutes(world, witness, baseline[witness], trials[witness]) },
  }
}
