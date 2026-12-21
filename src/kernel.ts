/** Every value is an integer. The host validates the finite input domain.
 * The same erasable TypeScript function is sent to Jillclimb as JavaScript. */
export type Input = [fuel: number, charge: number, waiting: number, burn: number, action: number]
export type Output = [fuel: number, charge: number, waiting: number, dark: number, denial: number]

export function advance(row: Input): Output {
  let [fuel, charge, waiting, burn, action] = row
  if (action === 0 && waiting === 0) return [fuel, charge, waiting, 0, 2]
  if (fuel < (action === 0 ? 2 : action === 1 ? 1 : 0)) return [fuel, charge, waiting, 0, 1]
  if (action === 0) {
    fuel -= 2
    waiting -= 3
  } else if (action === 1) {
    fuel--
    charge = Math.min(6, charge + 4)
  } else {
    fuel = Math.min(8, fuel + 5)
  }
  return [fuel, Math.max(0, charge - burn), waiting, charge < burn ? 1 : 0, 0]
}
