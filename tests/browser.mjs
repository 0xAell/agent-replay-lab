// Optional end-to-end tests. Only this file needs Playwright and a running site.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { publicRecord } from '../src/record.mjs'
import { describeRoute, makeWorld, RULES } from '../docs/engine.mjs'
import { shareRoute } from '../docs/replay.mjs'

const require = createRequire(import.meta.url)
const { chromium, webkit, firefox } = require('playwright')
const engine = process.argv[2] || 'chromium'
const target = new URL(process.argv[3] || 'http://127.0.0.1:8040/')
const r = publicRecord()
const t = JSON.parse(readFileSync(new URL('../docs/data/timing.json', import.meta.url)))
const world = makeWorld(r.matrix.rows)
const launcher = new Map(Object.entries({ chromium, webkit, firefox })).get(engine)
assert.ok(launcher, 'Specify chromium, webkit or firefox')
const browser = await launcher.launch({ headless: true })
try {
  const errors = []
  const page = await browser.newPage({
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 950 },
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.setDefaultTimeout(8000)
  const visit = async (url) => {
    const response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 45000 })
    assert.equal(response.status(), 200)
    await page.locator('body[data-ready=true]').waitFor()
  }
  const read = async (selector) => (await page.locator(selector).textContent()).trim()
  await visit(target)
  for (const input of ['experiment', 'timing']) {
    const response = await page.request.get(new URL('data/' + input + '.json', target).href)
    assert.equal(response.status(), 200)
    assert.deepEqual(await response.json(), input === 'experiment' ? r : t)
  }
  assert.equal(await page.locator('#trace option').count(), 64)
  assert.equal(await read('#wins'), '2')
  for (const width of [320, 390, 620, 768, 881, 1024, 1440]) {
    await page.setViewportSize({ width, height: 950 })
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'page overflow at ' + width,
    )
  }
  const play = async (action) => page.locator('[data-move="' + action + '"]').click()
  await play('rescue')
  assert.equal(await read('#wins'), '0')
  assert.ok(await page.locator('[data-move="light"]').isDisabled())
  await play('supply')
  assert.match(await read('#brief'), /dark/)
  for (const tail of [
    ['light', 'supply'],
    ['supply', 'light'],
  ]) {
    await page.click('#example28')
    for (const move of [...tail, 'rescue', 'rescue']) await play(move)
    assert.equal(await read('#wins'), '1')
    assert.match(await read('#brief'), /All nine/)
  }
  await page.click('#tide-line button:nth-child(3)')
  assert.equal(await read('#wins'), '2')
  await page.click('#undo')
  assert.equal(await read('#tide'), 'Tide 2 of 6')
  await page.click('#reset')
  assert.equal(await read('#tide'), 'Tide 1 of 6')
  await page.selectOption('#trace', '63')
  assert.match(await read('#brief'), /Impossible/)
  for (const name of RULES) {
    await page.click('[data-result="' + name + '"]')
    const outcome = r.rules[name].result
    assert.equal(await page.locator('#weather-grid button.win').count(), outcome.successes)
    assert.equal(await page.locator('#weather-grid button.lost').count(), outcome.losses.length)
    assert.equal(await page.locator('#weather-grid button.never').count(), 7)
    if (name === 'reserve') continue
    await page.click('#inspect')
    const trace = Number(await page.locator('#trace').inputValue())
    if (outcome.witness) {
      assert.equal(trace, outcome.witness.id)
      assert.equal(await read('#tide'), 'Tide ' + outcome.witness.firstDifference + ' of 6')
    }
    const story = describeRoute(world, trace, r.rules[name].actions[trace])
    await page.click('#propose')
    assert.equal(await read('#tide'), 'Six tides complete')
    assert.equal(await read('#saved'), String(9 - story.states.at(-1).waiting))
    assert.equal(await read('#wins'), story.success ? '1' : '0')
    if (story.states.at(-1).dark) assert.match(await read('#brief'), /blackout/)
    await page.click('#auto')
    assert.equal(await read('#wins'), '1')
  }
  assert.equal(await page.locator('#sweep button').count(), 15)
  await page.click('#sweep button[data-minimum="5"][data-margin="2"]')
  assert.match(await read('#assessment'), /Reject · 0 \/ 64/)
  assert.match(await read('#trial-code'), /burn \+ 2/)
  await page.click('#trial-open')
  assert.equal(await page.locator('#trace').inputValue(), '0')
  await page.click('#propose')
  assert.equal(await read('#wins'), '0')
  await page.click('#sweep button[data-minimum="3"][data-margin="0"]')
  assert.match(await read('#assessment'), /Tie · 57 \/ 64/)
  await page.click('[data-policy="early-light"]')
  await page.click('#weather-grid button[data-trace="15"]')
  assert.equal(await read('#tide'), 'Tide 2 of 6')
  for (const batch of [1, 10, 60]) {
    await page.click('[data-batch="' + batch + '"]')
    const mode = t.transition.modes['fork' + batch]
    const label = await read('#measure-value')
    const factor = label.endsWith(' s') ? 1000 : 1
    assert.ok(Math.abs((Number.parseFloat(label) * factor) / mode.median - 1) < 0.01)
    assert.match(await read('#measure-detail'), new RegExp('^' + mode.restores + ' restore'))
  }
  await page.click('[data-sample="repeat"]')
  assert.equal(await read('#measure-value'), '34.3 ms')
  assert.match(await read('#resources'), /265\.75/)
  assert.match(await read('#measure-finding'), /56\.0/)
  await page.click('[data-batch="1"]')
  assert.equal(await read('#measure-value'), '1.92 s')
  await page.click('[data-sample="first"]')
  assert.equal(await read('#measure-value'), '1.59 s')
  assert.match(await read('#resources'), /273\.33/)
  await visit(shareRoute(target, 28, ['rescue', 'light'], 'trial', { minimum: 2, spare: 1 }))
  assert.equal(await read('#propose'), 'Run yours')
  assert.match(await read('#assessment'), /39 \/ 64/)
  await visit(shareRoute(target, 15, ['rescue'], 'early-light'))
  assert.equal(await page.locator('#trace').inputValue(), '15')
  assert.equal(await read('#propose'), 'Run Early light')
  await page.click('#branches button[data-rule="early-light"][data-step="5"]')
  assert.equal(await read('#tide'), 'Tide 6 of 6')
  assert.equal(await read('#charge'), '2')
  assert.equal(await read('#fuel'), '4')
  await play('rescue')
  assert.equal(await read('#wins'), '1')
  await page.setViewportSize({ width: 390, height: 821 })
  await page.click('#propose')
  assert.equal(await read('#saved'), '6')
  assert.equal(await page.locator('#project option').count(), 9)
  assert.match(await read('#project-summary'), /168 coins/)
  await page.selectOption('#project', 'Nullmere')
  assert.equal(await page.locator('#action-pairs tr.changed').count(), 3)
  assert.match(await read('#project-summary'), /216,000/)
  await page.selectOption('#project', 'Clawgwarts')
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'table overflows mobile viewport',
  )
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.click('#example28')
  await page.click('#propose')
  await page.getByRole('button', { name: 'Stop Last drop' }).click()
  assert.equal(await read('#propose'), 'Run Last drop')
  await page.click('#auto')
  await page.getByText('Six tides complete', { exact: true }).waitFor({ timeout: 15000 })
  assert.equal(await read('#wins'), '1')
  for (const section of ['workbench', 'projects', 'performance', 'reproduce']) {
    const direct = new URL(target)
    direct.searchParams.set('entry', section)
    direct.hash = section
    await visit(direct)
    await page.locator('body[data-positioned=true]').waitFor()
    const bounds = await page.locator('#' + section).boundingBox()
    assert.ok(bounds.y >= -2 && bounds.y <= 24, section + ' heading starts at ' + bounds.y)
  }
  assert.deepEqual(errors, [])
  console.log(
    engine + ' passed desktop, mobile, replay, branching, detector and timing checks at ' + target.href,
  )
} finally {
  await browser.close()
}
