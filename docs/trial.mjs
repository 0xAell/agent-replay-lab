import { START, WEATHER_IDS, assess, describeRoute, weather } from './engine.mjs'

export const minima = [2, 3, 4, 5, 6]
export const margins = [0, 1, 2]
export const validTrial = (minimum, spare) => minima.includes(minimum) && margins.includes(spare)

// The UI is a closed family of 15 integer choices. It never evaluates source.
// The CLI integration test executes each exported expression in the guest.
export function assessThresholds(world, reference, minimum, spare) {
  if (!validTrial(minimum, spare)) throw RangeError('Invalid threshold')
  const baseline = WEATHER_IDS.map((id) => describeRoute(world, id, reference[id]))
  const trials = WEATHER_IDS.map((id) => {
    let state = START
    const actions = []
    for (const burn of weather(id)) {
      const { charge, fuel, waiting } = state
      const action =
        charge < burn + spare
          ? fuel >= 1
            ? 'light'
            : 'supply'
          : fuel >= minimum && waiting
            ? 'rescue'
            : 'supply'
      actions.push(action)
      state = world(state, burn, action)
      if (state.denied) break
    }
    return describeRoute(world, id, actions)
  })
  const source = [
    '({ fuel, charge, waiting, burn }) => {',
    '  if (charge < burn + ' + spare + ") return fuel >= 1 ? 'light' : 'supply'",
    '  if (fuel < ' + minimum + ") return 'supply'",
    "  return waiting ? 'rescue' : 'supply'",
    '}',
  ].join('\n')
  return {
    minimum,
    spare,
    source,
    actions: trials.map((s) => s.actions),
    result: assess(world, baseline, trials),
  }
}
