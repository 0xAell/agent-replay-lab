import { START, WEATHER_IDS, ACTIONS, weather, describeRoute } from '../docs/engine.mjs'
import { referencePolicy } from './reference.mjs'

// There are 2 + 4 + 8 + 16 + 32 + 64 possible observed weather prefixes.
// Each unique prefix is evaluated once, from a clean policy checkpoint.
// The result belongs to every descendant with that prefix.
export function executePolicy(world, decide) {
  const memo = new Map()
  return WEATHER_IDS.map((id) => {
    const actions = []
    const burns = weather(id)
    let current = START
    for (const [i, burn] of burns.entries()) {
      const prefix = burns.slice(0, i + 1).join('')
      if (!memo.has(prefix)) {
        const { fuel, charge, waiting } = current
        const proposal = decide({ fuel, charge, waiting, tide: i + 1, burn })
        if (!ACTIONS.includes(proposal)) throw Error('Unsupported action at tide ' + (i + 1))
        memo.set(prefix, proposal)
      }
      const action = memo.get(prefix)
      actions.push(action)
      current = world(current, burn, action)
      if (current.denied) break
    }
    return describeRoute(world, id, actions)
  })
}
export const trustedDecisions = (world) => executePolicy(world, referencePolicy)
