({fuel, charge, waiting, burn}) => {
  if (charge < burn) return fuel >= 1 ? 'light' : 'supply'
  if (fuel < 2) return 'supply'
  return waiting ? 'rescue' : 'supply'
}
