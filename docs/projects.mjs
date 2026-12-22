// These examples compare public project decisions. Each project defines its
// own game or ranking rules. The rescue acceptance gate does not apply.
export function projectDiff(entry) {
  if (!entry || typeof entry !== 'object') throw Error('Invalid public adapter reference')
  const { ref, project, path, adapterHash, baseline, example } = entry
  const str = (value, pattern) => typeof value === 'string' && pattern.test(value)
  const hash = (value) => str(value, /^[0-9a-f]{64}$/)
  if (
    !str(project, /^[A-Za-z0-9-]+$/) ||
    !str(ref, /^[0-9a-f]{40}$/) ||
    !hash(adapterHash) ||
    !str(path, /^(?:v0\.0\.1198\/)?(?:tools|agents)\/jillclimb$/)
  )
    throw Error('Invalid public adapter reference')
  for (const side of [baseline, example]) {
    if (
      !side ||
      typeof side !== 'object' ||
      !hash(side.sourceHash) ||
      !hash(side.planHash) ||
      !Array.isArray(side.actions) ||
      !side.actions.length ||
      side.actions.some((x) => !str(x, /^[a-z_0-9-]{1,48}$/i))
    )
      throw Error('Invalid project decisions')
  }
  if (baseline.actions.length !== example.actions.length) throw Error('Unpaired decisions')
  return baseline.actions.map((before, index) => {
    const after = example.actions[index]
    return { index, before, after, changed: before !== after }
  })
}

export function compareEvidence(record, baseline, example, engineHash) {
  const rows = projectDiff(record)
  for (const [i, report] of [baseline, example].entries()) {
    const policy = report?.policy
    const side = i ? record.example : record.baseline
    const changed = i ? rows.filter((r) => r.changed).length : 0
    if (
      !policy ||
      typeof policy !== 'object' ||
      policy.engineHash !== engineHash ||
      policy.sourceHash !== side.sourceHash ||
      policy.planHash !== side.planHash ||
      policy.candidate !== Boolean(i) ||
      policy.changed !== changed ||
      !Array.isArray(policy.actions) ||
      JSON.stringify(policy.actions) !== JSON.stringify(side.actions)
    )
      throw Error('Different source, plan or actions in ' + (i ? 'the example' : 'the baseline'))
    if (record.focus) {
      const state = record.project === 'Tervain' ? report.outcomes?.[0] : report.outcome
      for (const [key, value] of Object.entries(record.focus[i]))
        if (JSON.stringify(state?.[key]) !== JSON.stringify(value))
          throw Error('Different outcome for ' + key)
    }
  }
  return rows
}

export function mountProjects(entries) {
  const descriptions = {
    Tervain:
      'A morning shift still pays 168 coins. Warden and Freehold standing change from +12 and −4 to +4 and +4.',
    Nullmere:
      'Giving one unit too little stalls Moonspire at stage three. The baseline completes five stages in 216,000 realm seconds.',
    Overlap:
      'The ranker uses synthetic profiles. The rule chooses whether to show, compare or defer the leading match.',
    'Ashen-Hallow':
      'Choose an opening move for each race, difficulty and seed. A changed opening can alter both gold and the combat result.',
    Pilar: 'A visitor approaches three plots. The rule chooses when to keep moving, build or return.',
    Clawgwarts:
      'Workshop eligibility changes across houses and semester phases. Multiple stations can be eligible at once.',
    'Ante-Motum':
      'The player recovers from a stagger. Replays at four frame rates separate elapsed time from the action selected.',
    Silver:
      'The example chooses a chart mode after 50 synthetic candles. Each history has five possible continuations.',
    'Mechabellum-prototype':
      'The first-round formation selects a knight or a goblin squad at each of six starting positions.',
  }
  const select = document.querySelector('#project')
  const body = document.querySelector('#action-pairs')
  const summary = document.querySelector('#project-summary')
  for (const item of entries) {
    projectDiff(item)
    select.add(new Option(item.project, item.project))
  }
  function show() {
    const item = entries[select.selectedIndex]
    const rows = projectDiff(item)
    const count = rows.filter((r) => r.changed).length
    document.querySelector('#project-count').textContent =
      count + ' of ' + rows.length + ' choices changed'
    summary.textContent = descriptions[item.project]
    const link = document.querySelector('#project-link')
    link.href = 'https://github.com/0xAell/' + item.project + '/tree/' + item.ref + '/' + item.path
    link.textContent = 'Inspect ' + item.project + ' at ' + item.ref.slice(0, 8) + ' ↗'
    body.replaceChildren()
    for (const { index, before, after, changed } of rows) {
      const tr = document.createElement('tr')
      if (changed) tr.className = 'changed'
      for (const cell of [index + 1, before, after, changed ? 'Changed' : 'Same']) {
        const td = document.createElement('td')
        td.textContent = cell
        tr.append(td)
      }
      body.append(tr)
    }
  }
  select.onchange = show
  show()
}
