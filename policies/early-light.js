({fuel, charge, waiting, burn}) => {
  if (charge <= burn) return fuel >= 1 ? 'light' : 'supply'
  if (fuel < 3) return 'supply'
  return waiting ? 'rescue' : 'supply'
}
