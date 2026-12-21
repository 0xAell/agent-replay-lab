import { readRoute, shareRoute, changes, checkpoints } from './replay.mjs'
import { mountProjects } from './projects.mjs'
import { mountSweep, trialNote } from './builder.mjs'
import {
  RULES,
  WEATHER_IDS,
  labels as titles,
  names,
  makeWorld,
  describeRoute,
  solve,
  weather,
} from './engine.mjs'
import { drawHarbor, syncHarbor } from './harbor.mjs'

const $ = (s) => document.querySelector(s)
const $$ = (s) => Array.from(document.querySelectorAll(s))
const num = (n) => n.toLocaleString('en-US')
const two = (n) => String(n).padStart(2, '0')
const git = 'https://github.com/0xAell/agent-replay-lab/blob/main/'
const miB = (b) => (b / 1048576).toFixed(2) + ' MiB'
const time = (ms) =>
  ms >= 1000
    ? (ms / 1000).toFixed(2) + ' s'
    : ms >= 1
      ? Number(ms.toPrecision(3)) + ' ms'
      : Number((ms * 1000).toPrecision(3)) + ' µs'
function jump(target) {
  $(target).scrollIntoView({
    block: 'start',
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  })
}
async function get(name) {
  const r = await fetch(new URL('./data/' + name + '.json', import.meta.url))
  if (!r.ok) throw Error('Could not load ' + name)
  return r.json()
}

function report(r, t) {
  if (r.schema !== 1 || t.schema !== 1 || r.matrix.rows.length !== 1512)
    throw Error('Unexpected report format')
  const world = makeWorld(r.matrix.rows)
  const route = (id, actions) => describeRoute(world, id, actions)
  const results = { ...r.rules }
  const labels = { ...titles, trial: 'Your rule' }
  let { id, actions, rule: policy, trial } = readRoute(location.search, world)
  const current = () => route(id, actions)
  const choiceAt = (key, trace) => results[key].actions[trace]
  const firstDiff = (key, trace) =>
    choiceAt(key, trace).findIndex((a, i) => a !== choiceAt('reserve', trace)[i])
  function example(key) {
    if (key === 'reserve') return 28
    return results[key].result.witness?.id ?? WEATHER_IDS.find((i) => firstDiff(key, i) >= 0) ?? 28
  }
  const initial = (key, trace) => Math.max(0, firstDiff(key, trace))
  drawHarbor($('#seascape'))
  for (const n of WEATHER_IDS) $('#trace').add(new Option('Trace ' + two(n), String(n)))

  let timer = null
  let running = null
  function cancelPlayback() {
    clearTimeout(timer)
    timer = null
    running = null
  }
  function run(key) {
    if (running === key) {
      cancelPlayback()
      update()
      return
    }
    cancelPlayback()
    const route = choiceAt(key, id)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      actions = route.slice()
      update()
      return
    }
    running = key
    actions = []
    const step = () => {
      const move = route[actions.length]
      actions.push(move)
      if (actions.length === route.length) cancelPlayback()
      else timer = setTimeout(step, 1420)
      update(move)
    }
    step()
  }
  function paintPlayback() {
    for (const [button, key] of [
      [$('#auto'), 'reserve'],
      [$('#propose'), policy],
    ]) {
      button.hidden = button.id === 'propose' && key === 'reserve'
      const active = running === key
      button.dataset.playing = String(active)
      button.disabled = !running && actions.join() === choiceAt(key, id).join()
      button.title = (active ? 'Stop replaying ' : 'Replay from tide one with ') + labels[key]
      button.textContent = (active ? 'Stop ' : 'Run ') + (key === 'trial' ? 'yours' : labels[key])
    }
  }
  function update(move) {
    const story = current()
    const state = story.states.at(-1),
      i = actions.length
    const air = weather(id)
    const count = solve(world, id, state, i)
    const completed = i === 6
    const forecast = completed ? 0 : air[i]
    $('#trace').value = String(id)
    $('#saved').textContent = 9 - state.waiting
    $('#fuel').textContent = state.fuel
    $('#charge').textContent = state.charge
    $('#wins').textContent = count.wins
    $('#wins').classList.toggle('none', !count.wins)
    $('#tide').textContent = completed ? 'Six tides complete' : 'Tide ' + (i + 1) + ' of 6'
    $('#weather-now').textContent = completed
      ? 'End of run'
      : forecast === 1
        ? 'Clear · −1 light'
        : 'Fog · −2 light'
    $('#tide-line').replaceChildren()
    air.forEach((a, j) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = j < i ? 'past' : ''
      btn.disabled = j >= i
      if (j === i) btn.setAttribute('aria-current', 'step')
      const label =
        'Tide ' +
        (j + 1) +
        ' · ' +
        (a === 1 ? 'clear' : 'fog') +
        (j < i ? ' · ' + names[actions[j]] + ' · Rewind to start of this tide' : '')
      btn.setAttribute('aria-label', label)
      btn.title = label
      btn.textContent = j < i ? names[actions[j]][0] : a === 1 ? '☼' : '≋'
      btn.onclick = () => {
        cancelPlayback()
        actions = actions.slice(0, j)
        update()
      }
      $('#tide-line').append(btn)
    })
    for (const btn of $$('[data-move]')) {
      const action = btn.dataset.move
      const denial = completed ? 'All six trips used' : world(state, forecast, action).denied
      btn.disabled = !!denial
      btn.title = denial || names[action]
      btn.onclick = () => {
        cancelPlayback()
        actions.push(action)
        update(action)
      }
    }
    $('#undo').disabled = !actions.length
    $('#reset').disabled = !actions.length
    paintPlayback()
    const msg = $('#brief')
    msg.dataset.kind = count.wins ? 'normal' : 'loss'
    const last = actions.at(-1)
    const prefix = last ? names[last] + ' on tide ' + i + '. ' : ''
    if (completed) {
      if (story.success) {
        msg.dataset.kind = 'win'
        msg.textContent = 'All nine are home. The beacon stayed lit for six tides.'
      } else
        msg.textContent =
          9 -
          state.waiting +
          ' of 9 home. ' +
          state.dark +
          ' blackout' +
          (state.dark === 1 ? '' : 's') +
          '. ' +
          (r.feasibility[id].wins
            ? 'Undo a move or restart the trace.'
            : 'No route can win this trace.')
    } else if (!r.feasibility[id].wins) {
      msg.textContent =
        'Impossible forecast. These six tides require more light than any winning trip schedule can provide.'
    } else if (state.dark) {
      msg.textContent =
        prefix +
        'The beacon went dark. A blackout breaks the safety rule. Rewind to try a different crossing.'
    } else if (!count.wins) {
      msg.textContent =
        prefix +
        (id === 28 && actions.join() === 'rescue,light,rescue'
          ? 'The beacon is still lit, but next tide you must refuel. The fog will use two light and only one remains.'
          : 'No winning continuation remains. Undo a move to recover.')
    } else if (id === 28 && actions.join() === 'rescue,light') {
      msg.textContent =
        'Two foggy tides ahead. Can you bring everyone home and keep the beacon lit? Try a trip, then rewind.'
    } else if (i === 0) {
      msg.textContent =
        'Bring nine people home without a blackout. The beacon spends light after every trip.'
    } else {
      msg.textContent =
        prefix +
        (state.waiting === 0
          ? 'Everyone is home. Protect the light through the last tide.'
          : state.waiting +
            ' still waiting. ' +
            (6 - i) +
            ' trip' +
            (i === 5 ? '' : 's') +
            ' left. The beacon must stay lit.')
    }
    syncHarbor($('#seascape'), state, forecast, move, state.dark > (story.states.at(-2)?.dark ?? 0))
    for (const b of $$('#weather-grid button'))
      b.setAttribute('aria-pressed', String(Number(b.dataset.trace) === id))
  }
  function openTrace(trace, tide, key = 'reserve') {
    cancelPlayback()
    id = trace
    actions = choiceAt(key, id).slice(0, tide)
    update()
    $('#experiment').focus({ preventScroll: true })
    jump('#experiment')
  }
  $('#trace').onchange = (e) => {
    cancelPlayback()
    id = Number(e.target.value)
    actions = []
    update()
  }
  $('#reset').onclick = () => {
    cancelPlayback()
    actions = []
    update()
  }
  $('#undo').onclick = () => {
    cancelPlayback()
    actions.pop()
    update()
  }
  $('#auto').onclick = () => run('reserve')
  $('#propose').onclick = () => run(policy)
  $('#example28').onclick = () => {
    choose('last-drop')
    openTrace(28, 2)
  }
  $('#share').onclick = () => {
    copy($('#share'), shareRoute(location.href, id, actions, policy, results.trial).href)
  }

  function lane(row, key, trace) {
    const story = route(trace, choiceAt(key, trace))
    const header = '<strong>' + labels[key] + '</strong>'
    const cells = checkpoints(world, story).map(({ action: a, lost, caption }, i) => {
      const dif = a !== choiceAt('reserve', trace)[i]
      const style = lost
        ? 'unsafe'
        : dif || (row === 0 && choiceAt(policy, trace)[i] !== a)
          ? 'safe'
          : ''
      const before = story.states[i]
      const text =
        labels[key] +
        ' · Play from tide ' +
        (i + 1) +
        ' before ' +
        names[a] +
        ' · ' +
        before.fuel +
        ' fuel, ' +
        before.charge +
        ' light, ' +
        before.waiting +
        ' waiting. Recorded result was ' +
        caption
      return (
        '<button type="button" class="' +
        style +
        '" data-rule="' +
        key +
        '" data-step="' +
        i +
        '" title="' +
        text +
        '" aria-label="' +
        text +
        '"><span>' +
        names[a] +
        '</span><small>' +
        caption +
        '</small></button>'
      )
    })
    return '<div class="lane">' + header + cells.join('') + '</div>'
  }

  function choose(k) {
    cancelPlayback()
    policy = k
    paintPlayback()
    if (k === 'trial') $('[data-policy="trial"]').hidden = false
    const edit = changes[k]
    $('#rule-diff').hidden = !edit
    if (edit) {
      $('#rule-diff span').textContent = edit.decision
      $('#rule-diff .from').textContent = edit.before
      $('#rule-diff .to').textContent = edit.after
    }
    const trace = example(k),
      res = results[k].result,
      ref = results.reserve.result
    const different = WEATHER_IDS.filter((i) => firstDiff(k, i) !== -1).length
    for (const btn of $$('[data-policy]'))
      btn.setAttribute('aria-pressed', String(btn.dataset.policy === k))
    const notes = {
      'last-drop':
        'Supply and Light each leave one winning route. Rescue eliminates both. Three more people get home immediately, but the beacon fails on tide four.',
      'early-light':
        'The first change is on tide two, but both boats reach tide six with four fuel, two light and three people waiting. Early light recharges the beacon instead of making the final rescue.',
      'full-tank':
        'This rule restocks with three fuel left. Its actions differ on ' +
        different +
        ' forecasts, but it wins the same ' +
        ref.successes +
        ' traces. A tie gives us no reason to replace Reserve.',
      trial:
        'Fuel ' +
        results.trial.minimum +
        ', light margin ' +
        results.trial.spare +
        '. ' +
        trialNote(results.trial),
      reserve:
        'The reference preserves enough fuel to reach the beacon after a rescue. It wins every feasible trace in this small world.',
    }
    $('#finding').innerHTML =
      '<strong>Trace ' + two(trace) + ' · ' + labels[k] + '</strong> &nbsp;' + notes[k]
    const head = weather(trace)
      .map((n, i) => '<div>' + (i + 1) + ' ' + (n === 1 ? '☼' : '≋') + '</div>')
      .join('')
    $('#branches').innerHTML =
      '<div class="lane top"><strong>Tide</strong>' +
      head +
      '</div>' +
      lane(0, 'reserve', trace) +
      (k === 'reserve' ? '' : lane(1, k, trace))
    for (const b of $$('#branches button')) {
      b.onclick = () => openTrace(trace, Number(b.dataset.step), b.dataset.rule)
    }
    $('#policy-link').href = k === 'trial' ? '#workbench' : git + 'policies/' + k + '.js'
    $('#policy-link').textContent = k === 'trial' ? 'Adjust your rule ↓' : 'Read the rule ↗'
    $('#inspect').textContent = !different ? 'Play trace 28 ↑' : 'Take over at the fork ↑'
    $('#inspect').onclick = () => openTrace(trace, k === 'reserve' ? 0 : initial(k, trace))
    $('#matrix-title').textContent = labels[k]
    $('#matrix-count').textContent = res.successes + ' / 64 won'
    $('#weather-grid').replaceChildren()
    for (const n of WEATHER_IDS) {
      const b = document.createElement('button')
      const status = !r.feasibility[n].wins ? 'never' : res.won.includes(n) ? 'win' : 'lost'
      const title =
        'Trace ' +
        two(n) +
        ' · ' +
        { never: 'Impossible', win: 'Won', lost: 'Previously won, now lost' }[status]
      b.className = status
      b.type = 'button'
      b.textContent = two(n)
      b.title = title
      b.dataset.trace = String(n)
      b.setAttribute('aria-pressed', String(n === id))
      b.setAttribute('aria-label', title)
      b.onclick = () => openTrace(n, initial(k, n))
      $('#weather-grid').append(b)
    }
    for (const b of $$('#outcomes button'))
      b.setAttribute('aria-pressed', String(b.dataset.result === policy))
  }
  for (const key of RULES) {
    const b = document.createElement('button')
    const res = results[key].result
    b.type = 'button'
    b.className = 'outrow'
    b.dataset.result = key
    b.dataset.verdict = res.verdict
    const detail =
      key === 'reserve'
        ? 'Reference rule'
        : res.verdict === 'reject'
          ? 'Rejected · ' + res.losses.length + ' lost wins'
          : 'Tie · Same winning traces'
    b.innerHTML =
      '<span><b>' +
      labels[key] +
      '</b><small>' +
      detail +
      '</small></span><strong>' +
      res.successes +
      '<span>/64</span></strong>'
    b.onclick = () => choose(key)
    $('#outcomes').append(b)
  }
  for (const b of $$('[data-policy]')) b.onclick = () => choose(b.dataset.policy)
  const useTrial = (item) => {
    results.trial = item
    choose('trial')
  }
  results.trial = mountSweep(world, results.reserve.actions, trial, useTrial, (item) => {
    useTrial(item)
    const trace = example('trial')
    openTrace(trace, initial('trial', trace))
  })
  choose(policy)
  update()
  const ports = [
    ['TypeScript', 'Reference in Node', 'src/kernel.ts'],
    ['Rust', 'Independent port', 'ports/transition.rs'],
    ['Python', 'Independent port', 'ports/transition.py'],
    ['Swift', 'Independent port', 'ports/transition.swift'],
    ['Jillclimb', 'JavaScript in Wasm', 'src/worker.mjs'],
  ]
  $('#ports').innerHTML = ports
    .map(
      ([name, fn, file]) =>
        '<div class="port"><a href="' +
        git +
        file +
        '">' +
        name +
        ' ↗</a><span>' +
        fn +
        '</span><b>' +
        num(r.ports.rows) +
        ' rows</b></div>',
    )
    .join('')
  $('#digest').textContent = r.ports.outputs.TypeScript
  timings(t)
  get('timing-repeat')
    .then((repeat) => {
      $('[data-sample="repeat"]').disabled = false
      for (const b of $$('[data-sample]'))
        b.onclick = () => {
          for (const other of $$('[data-sample]'))
            other.setAttribute('aria-pressed', String(other === b))
          timings(b.dataset.sample === 'first' ? t : repeat)
        }
    })
    .catch(() => {
      $('[data-sample="repeat"]').textContent = 'Repeat unavailable'
    })
  $('#experiment').setAttribute('aria-busy', 'false')
  document.body.dataset.ready = 'true'
}

function timings(t) {
  const tr = t.transition
  const modes = tr.modes
  const axis = (value) => ((Math.log10(value) + 4) / 8) * 100
  const names = {
    direct: 'V8 · direct',
    json: 'V8 · JSON',
    fork60: 'Guest · 1 restore',
    fork10: 'Guest · 6 restores',
    fork1: 'Guest · 60 restores',
  }
  function display(n) {
    const mode = modes['fork' + n]
    $('#measure-value').textContent = time(mode.median)
    $('#measure-detail').textContent =
      mode.restores +
      ' restore' +
      (mode.restores === 1 ? '' : 's') +
      ' · ' +
      num(mode.fuel) +
      ' fuel beyond setup'
    for (const b of $$('[data-batch]'))
      b.setAttribute('aria-pressed', String(b.dataset.batch === String(n)))
    $('#timing-chart').innerHTML =
      Object.entries(modes)
        .map(([key, row]) => {
          const active = key === 'fork' + n
          return (
            '<div class="timing-row' +
            (active ? ' active' : '') +
            '"><span>' +
            names[key] +
            '</span><div class="axis" aria-hidden="true"><div class="range" style="left:' +
            axis(row.min) +
            '%;width:' +
            (axis(row.max) - axis(row.min)) +
            '%"></div><div class="point" style="left:' +
            axis(row.median) +
            '%"></div></div><b>' +
            time(row.median) +
            '</b><span class="sr">Range ' +
            time(row.min) +
            ' to ' +
            time(row.max) +
            '</span></div>'
          )
        })
        .join('') +
      '<div class="timing-row axis-labels" aria-hidden="true"><div></div><div class="axis">' +
      [0.001, 1, 1000]
        .map((ms) => '<span style="left:' + axis(ms) + '%">' + time(ms) + '</span>')
        .join('') +
      '</div></div>'
  }
  for (const b of $$('[data-batch]')) b.onclick = () => display(Number(b.dataset.batch))
  const selected = $('[data-batch][aria-pressed="true"]')
  display(selected ? Number(selected.dataset.batch) : 60)
  const ratio = (modes.fork1.median / modes.fork60.median).toFixed(1)
  $('#measure-finding').textContent =
    'Restoring per input took ' +
    ratio +
    '× as long as sharing one restore (' +
    time(modes.fork1.median) +
    ' versus ' +
    time(modes.fork60.median) +
    ').'
  const metrics = [
    [miB(tr.stats.checkpointBytes), 'Guest checkpoint'],
    [miB(tr.stats.maxReservedBytes), 'Max sampled guest reserve'],
    [miB(tr.peakRssKiB * 1024), 'Worker peak RSS'],
  ]
  $('#resources').innerHTML = metrics
    .map(([value, name]) => '<div><b>' + value + '</b><span>' + name + '</span></div>')
    .join('')
  $('#limits').innerHTML =
    '<p>The measured worker spent ' +
    time(tr.startupMs) +
    ' loading and verifying the runtime, then ' +
    time(tr.checkpointMs) +
    ' creating the checkpoint. These are single startup observations. Native direct and JSON modes average 1,000 and 200 loops per sample respectively. Each guest mode runs once per sample.</p><p>The guest runs under Node with a 128 MiB Wasm memory ceiling and a separate 128 MiB V8 old-space setting. Neither bounds the entire process. The parent ends simulation jobs after 60 seconds and benchmark jobs after 240. The post-return checks allow 10 million cumulative fuel per branch and 80 million per job. A non-returning guest needs the process timeout.</p>'
  $('#process-timings').innerHTML =
    '<p>Each native program starts fresh, reads all 1,512 inputs as CSV and prints its rows. Compilation is excluded. These figures include runtime startup and text processing, so they measure a different workload from the chart.</p>' +
    Object.entries(t.ports)
      .map(
        ([name, v]) =>
          '<div class="port"><strong>' +
          name +
          '</strong><span>' +
          time(v.min) +
          ' – ' +
          time(v.max) +
          '</span><b>' +
          time(v.median) +
          '</b></div>',
      )
      .join('')
}
async function copy(button, text) {
  const old = button.textContent
  try {
    await navigator.clipboard.writeText(text)
    button.textContent = 'Copied'
    setTimeout(() => {
      button.textContent = old
    }, 1700)
  } catch {
    const field = document.createElement('textarea')
    field.readOnly = true
    field.value = text
    field.setAttribute('aria-label', 'Text to copy')
    field.style.cssText =
      'display:block;width:100%;min-height:84px;padding:8px;background:#fff;color:#102936'
    button.parentElement.after(field)
    field.focus()
    field.select()
    field.addEventListener('blur', () => field.remove(), { once: true })
  }
}
for (const b of $$('[data-copy]'))
  b.onclick = () => copy(b, document.getElementById(b.dataset.copy).textContent)
const entry = location.hash.slice(1)
const section = [
  'workbench',
  'projects',
  'performance',
  'methods',
  'decisions',
  'reproduce',
  'results',
  'experiment',
].includes(entry)
  ? document.getElementById(entry)
  : null
const guard = new AbortController()
let interacted = false
if (section)
  for (const event of ['wheel', 'pointerdown', 'keydown', 'touchstart']) {
    window.addEventListener(
      event,
      () => {
        interacted = true
      },
      { once: true, passive: true, signal: guard.signal },
    )
  }
const fields = get('projects')
  .then(mountProjects)
  .catch((error) => {
    $('#project-summary').textContent =
      'The project data could not load. The project notes include all nine comparisons.'
    console.error(error)
  })
const main = Promise.all([get('experiment'), get('timing')])
  .then(([r, t]) => report(r, t))
  .catch((e) => {
    $('#brief').textContent =
      'The saved results could not load. Open this page over HTTP, or run npm run verify in the repository.'
    $('#brief').setAttribute('role', 'alert')
    $('#experiment').setAttribute('aria-busy', 'false')
    console.error(e)
  })

// Initial fragment navigation can run before the asynchronous grids expand.
// Respect readers who already moved, and preserve back/forward restoration.
Promise.allSettled([fields, main, document.fonts.ready]).then(() =>
  requestAnimationFrame(() => {
    guard.abort()
    if (
      section &&
      !interacted &&
      location.hash.slice(1) === entry &&
      performance.getEntriesByType('navigation')[0]?.type !== 'back_forward'
    ) {
      section.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
    document.body.dataset.positioned = 'true'
  }),
)
