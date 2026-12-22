import { ACTIONS, RULES, describeRoute, solve } from './engine.mjs'

import { validTrial } from './trial.mjs'

// Tests compare these snippets against the four versioned rules.
export const changes = {
  'last-drop': { before: 'fuel < 3', after: 'fuel < 2', decision: 'Collect fuel when' },
  'early-light': {
    before: 'charge < burn',
    after: 'charge <= burn',
    decision: 'Prioritize light when',
  },
  'full-tank': { before: 'fuel < 3', after: 'fuel <= 3', decision: 'Collect fuel when' },
}

export function readRoute(query, world) {
  const params = new URLSearchParams(query)
  const rule = RULES.includes(params.get('rule')) ? params.get('rule') : 'last-drop'
  if (!/^([0-9]|[1-5][0-9]|6[0-3])$/.test(params.get('trace') ?? ''))
    return { id: 28, actions: ['rescue', 'light'], rule }
  const id = Number(params.get('trace'))
  const path = params.get('path') || ''
  const actions = /^[012]{0,6}$/.test(path) ? [...path].map((n) => ACTIONS[Number(n)]) : []
  const state = { id, rule, actions: describeRoute(world, id, actions).denied ? [] : actions }
  if (
    params.get('rule') === 'trial' &&
    /^[2-6]$/.test(params.get('min') || '') &&
    /^[012]$/.test(params.get('spare') || '')
  ) {
    const minimum = Number(params.get('min')),
      spare = Number(params.get('spare'))
    if (validTrial(minimum, spare)) return { ...state, rule: 'trial', trial: { minimum, spare } }
  }
  return state
}

export function shareRoute(base, id, actions, rule, trial) {
  const url = new URL(base)
  url.search = new URLSearchParams({
    trace: String(id),
    path: actions.map((a) => ACTIONS.indexOf(a)).join(''),
    rule,
  })
  if (rule === 'trial' && validTrial(trial?.minimum, trial?.spare)) {
    url.searchParams.set('min', String(trial.minimum))
    url.searchParams.set('spare', String(trial.spare))
  }
  url.hash = 'experiment'
  return url
}

export function checkpoints(world, story) {
  let possible = solve(world, story.id).wins > 0
  return story.actions.map((action, i) => {
    const state = story.states[i + 1]
    if (!state) {
      possible = false
      return { action, lost: true, caption: 'Denied' }
    }
    const blackout = state.dark > story.states[i].dark
    const lost = solve(world, story.id, state, i + 1).wins === 0
    const caption = blackout ? 'Blackout' : lost && possible ? 'No route' : 9 - state.waiting + ' home'
    possible = !lost
    return { action, lost, caption }
  })
}
