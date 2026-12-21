// Swift standard library only. Read the integer domain from standard input.
func step(_ row: [Int]) -> [Int] {
    precondition(row.count == 5)
    var fuel = row[0]
    var light = row[1]
    var waiting = row[2]
    let burn = row[3]
    let action = row[4]
    if action == 0 && waiting == 0 { return [fuel, light, waiting, 0, 2] }
    let cost = [2, 1, 0][action]
    guard fuel >= cost else { return [fuel, light, waiting, 0, 1] }
    fuel -= cost
    switch action {
    case 0: waiting -= 3
    case 1: light = min(6, light + 4)
    case 2: fuel = min(8, fuel + 5)
    default: preconditionFailure("unknown dispatch")
    }
    return [fuel, max(0, light - burn), waiting, light >= burn ? 0 : 1, 0]
}

while let line = readLine() {
    let values = line.split(separator: ",").compactMap { Int($0) }
    print(step(values).map(String.init).joined(separator: ","))
}
