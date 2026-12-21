import { limits } from './runtime.mjs'

// Stats are explicit about sampling points and exclude duplicated setup fuel.
export function checkpoint(Session, setup) {
  const stats = {
    restores: 0,
    setupFuel: 0,
    totalFuel: 0,
    maxForkFuel: 0,
    maxReservedBytes: 0,
    checkpointBytes: 0,
  }
  function evaluate(vm, expression) {
    const before = vm.fuel()
    const result = vm.run(expression)
    const used = vm.fuel()
    stats.totalFuel += used - before
    stats.maxForkFuel = Math.max(stats.maxForkFuel, used)
    stats.maxReservedBytes = Math.max(stats.maxReservedBytes, vm.memory())
    if (used > limits.branchFuel || stats.totalFuel > limits.totalFuel)
      throw Error('Guest fuel exceeded after return')
    if (Buffer.byteLength(result) > limits.guestBytes) throw Error('Guest output exceeded')
    const packet = JSON.parse(result)
    if (packet.diagnostic || packet.unhandled) throw Error('Guest execution failed')
    return packet.completion
  }
  const initial = new Session()
  let image
  try {
    stats.totalFuel = initial.fuel()
    evaluate(initial, '"use strict";\n' + setup)
    stats.setupFuel = initial.fuel()
    image = initial.save()
    stats.checkpointBytes = image.byteLength
    if (image.byteLength > limits.checkpointBytes) throw Error('Checkpoint too large')
  } finally {
    initial.free()
  }
  function branch(expr) {
    const machine = Session.restore(image)
    stats.restores++
    try {
      if (machine.fuel() !== stats.setupFuel) throw Error('Restored fuel mismatch')
      return evaluate(machine, 'JSON.stringify((' + expr + '\n))')
    } finally {
      machine.free()
    }
  }
  function fork(expr) {
    const result = branch(expr)
    if (typeof result !== 'string') throw Error('Guest must return a JSON value')
    return JSON.parse(result)
  }
  return { stats, fork, branch }
}
