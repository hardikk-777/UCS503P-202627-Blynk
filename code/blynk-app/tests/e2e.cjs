// End-to-end check in headless Chromium with a fake camera and a stub landmarker (no network needed).
const { chromium } = require('playwright')
const SHOTS = '/tmp/shots'
const URL = 'http://localhost:4173/'

// Synthetic face generator that runs inside the page, replacing MediaPipe for this test only.
const STUB = () => {
  window.__face = { span: 0.3, blink: true, follow: true }
  window.__blynkLandmarkerFactory = null
  window.__BLYNK_LANDMARKER_FACTORY__ = async () => ({
    detectForVideo() {
      const W = 640, H = 480, f = window.__face
      const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
      const t = performance.now()
      const closed = f.blink && (t % 3000) < 160
      const ear = closed ? 0.08 : 0.3
      const cx = 0.5, cy = 0.45, span = f.span, ew = span * 0.28
      const vN = (ear * ew * W) / H
      let irisH = 0.5, irisV = 0.5
      const tg = document.querySelector('.target')
      if (f.follow && tg && tg.style.transform) {
        const m = tg.style.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/)
        if (m) {
          const tx = (parseFloat(m[1]) - innerWidth / 2) / (innerWidth * 0.46)
          const ty = (parseFloat(m[2]) - innerHeight / 2) / (innerHeight * 0.55)
          irisH = 0.5 - tx / 5; irisV = 0.5 + ty / 6
        }
      }
      const set = (i, x, y) => (lm[i] = { x, y, z: 0 })
      const aO = cx - span / 2, aI = aO + ew, bO = cx + span / 2, bI = bO - ew
      set(33, aO, cy); set(133, aI, cy); set(160, aO + ew / 3, cy - vN / 2); set(158, aO + (2 * ew) / 3, cy - vN / 2)
      set(144, aO + ew / 3, cy + vN / 2); set(153, aO + (2 * ew) / 3, cy + vN / 2); set(159, aO + ew / 2, cy - vN / 2); set(145, aO + ew / 2, cy + vN / 2)
      set(362, bI, cy); set(263, bO, cy); set(385, bI + ew / 3, cy - vN / 2); set(387, bI + (2 * ew) / 3, cy - vN / 2)
      set(380, bI + ew / 3, cy + vN / 2); set(373, bI + (2 * ew) / 3, cy + vN / 2); set(386, bI + ew / 2, cy - vN / 2); set(374, bI + ew / 2, cy + vN / 2)
      set(468, aO + irisH * ew, cy - vN / 2 + irisV * vN); set(473, bI + irisH * ew, cy - vN / 2 + irisV * vN)
      return { faceLandmarks: [lm] }
    },
  })
}

async function launch() {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera'], deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  if (!process.env.NO_PICK) await ctx.addInitScript(() => { try { sessionStorage.setItem('blynk-active-profile', 'p1') } catch (e) {} })
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message))
  return { browser, ctx, page, errors }
}
async function launch2() {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message))
  await page.addInitScript(STUB)
  return { browser, ctx, page, errors }
}
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` })
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) process.exitCode = 1 }

;(async () => {
  // ---------- run 1: model load failure path (CDN blocked)
  {
    const { browser, ctx, page, errors } = await launch()
    await page.route(/jsdelivr|googleapis/, (r) => r.abort())
    await page.goto(URL)
    await page.waitForSelector('text=Tracking model could not be loaded', { timeout: 60000 })
    await shot(page, '01-model-failed')
    ok(await page.locator('button:has-text("Start"), button:has-text("Loading")').first().isDisabled(), 'Start is disabled while the model is unavailable')
    // other tabs still work
    await page.click('role=tab[name="History"]'); await page.waitForSelector('text=No history yet')
    ok(true, 'History still works when the model failed')
    await browser.close()
  }

  // ---------- run 2: full happy path with the stub
  const { browser, ctx, page, errors } = await launch()
  await page.addInitScript(STUB)
  await page.goto(URL)
  await page.waitForSelector('button:has-text("Start session"):not([disabled])', { timeout: 30000 })
  await page.waitForTimeout(1500)
  await shot(page, '02-idle')
  ok(true, 'model ready, Start enabled')

  await page.fill('input[aria-label="Session name"]', 'DSA practice')
  await page.click('button:has-text("Start session")')
  await page.waitForSelector('#cal-title', { timeout: 15000 })
  await page.waitForSelector('button:has-text("Start calibration"):not([disabled])', { timeout: 10000 })
  await page.waitForTimeout(600)
  await shot(page, '03-calibration-prompt')
  await page.click('button:has-text("Start calibration")')
  await page.waitForTimeout(1500)
  await shot(page, '04-calibrating')
  await page.waitForSelector('text=Baseline saved', { timeout: 20000 })
  await shot(page, '05-calibrated')
  await page.click('button:has-text("Done")')
  await page.waitForTimeout(13000)
  await shot(page, '06-running')
  {
    const popupP = ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null)
    await page.click('button:has-text("Pop out widget")')
    const pop = await popupP
    await page.waitForTimeout(1200)
    const txt = pop ? await pop.locator('body').innerText().catch(() => '') : await page.locator('text=Eye strain').count().then(() => '')
    ok(!!pop && /Eye strain/.test(txt) && /next break/.test(txt), 'mini widget window opens with strain and break timer: ' + JSON.stringify(txt.slice(0, 60)))
    if (pop) { await pop.screenshot({ path: `${SHOTS}/widget.png` }).catch(() => {}); }
    await page.click('button:has-text("Close widget")')
    await page.waitForTimeout(300)
  }
  const blinkTxt = await page.locator('.big-num').first().innerText()
  ok(/\d/.test(await page.locator('.metric-grid .big-num').first().innerText()), 'blink rate shows a number after 10+ s: ' + (await page.locator('.metric-grid .big-num').first().innerText()).replace(/\n/g, ' '))
  const dist = (await page.locator('.metric-grid .big-num').nth(1).innerText()).replace(/\n/g, ' ')
  ok(/^1\.0\d|^0\.9\d|^1\.00/.test(dist), 'distance ~1.00x at baseline: ' + dist)

  // user leans in 20 percent
  await page.evaluate(() => { window.__face.span = 0.36 })
  await page.waitForTimeout(2500)
  ok(await page.locator('text=Too close').count() > 0, 'too-close state shown when leaning in')
  await shot(page, '07-too-close')
  await page.evaluate(() => { window.__face.span = 0.3 })

  // break flow
  await page.click('button:has-text("Preview break")')
  await page.waitForSelector('.notice', { timeout: 5000 })
  await shot(page, '08-break-notice')
  await page.waitForSelector('button:has-text("Begin exercise")', { timeout: 15000 })
  await shot(page, '09-break-ready')
  await page.click('button:has-text("Begin exercise")')
  await page.waitForTimeout(5200)
  await shot(page, '10-break-exercise')
  await page.waitForSelector('text=Break complete', { timeout: 40000 })
  await shot(page, '11-break-complete')
  ok(true, 'moving-target break verified and unlocked')
  await page.waitForSelector('.break-overlay', { state: 'detached', timeout: 10000 })

  // second break where the user does not follow -> locked, retry, then skip after 3 fails
  await page.evaluate(() => { window.__face.follow = false })
  await page.click('button:has-text("Preview break")')
  await page.waitForSelector('button:has-text("Begin exercise")', { timeout: 20000 })
  await page.click('button:has-text("Begin exercise")')
  await page.waitForSelector("text=Let's try that again", { timeout: 40000 })
  await shot(page, '12-break-retry')
  ok(await page.locator('.break-overlay').count() === 1, 'screen stays locked after a failed attempt')
  await page.waitForSelector('button:has-text("Skip this break")', { timeout: 120000 })
  await shot(page, '13-break-skip-offered')
  await page.click('button:has-text("Skip this break")')
  await page.waitForSelector('.break-overlay', { state: 'detached', timeout: 5000 })
  ok(true, 'skip offered only after repeated failures and unlocks')

  // stop and history
  await page.evaluate(() => { window.__face.follow = true })
  await page.click('button:has-text("End session")')
  await page.waitForSelector('button:has-text("Start session")', { timeout: 10000 })
  await page.click('role=tab[name="History"]')
  await page.waitForTimeout(1800)
  await shot(page, '14-history')
  ok(await page.locator('text=No history yet').count() === 0, 'History has data after the session')
  const todayTxt = await page.locator('.today').innerText()
  ok(/Today/.test(todayTxt) && /1\s*session/.test(todayTxt) && /DSA practice/.test(todayTxt), 'Today panel shows the finished session: ' + JSON.stringify(todayTxt.replace(/\s+/g, ' ').slice(0, 90)))
  await page.click('button[aria-label="Rename DSA practice"]')
  await page.fill('.sess-edit input', 'Algorithms revision'); await page.keyboard.press('Enter'); await page.waitForTimeout(800)
  ok(/Algorithms revision/.test(await page.locator('.today').innerText()), 'session can be renamed from the Today list')
  const rows = await page.locator('.break-row').count()
  ok(rows >= 2, `break list shows ${rows} breaks`)
  await page.click('role=tab[name="Settings"]')
  await page.waitForTimeout(600)
  await shot(page, '15-settings')
  // invalid value rejected
  const num = page.locator('input.num').first()
  await num.fill('0.9'); await page.waitForTimeout(200)
  ok(await page.locator('.err').count() > 0, 'out-of-range setting is rejected with a message')
  await num.fill('0.19'); await page.waitForTimeout(300)
  await page.reload(); await page.click('role=tab[name="Settings"]'); await page.waitForTimeout(800)
  ok((await page.locator('input.num').first().inputValue()) === '0.19', 'setting persists after reload')

  // mobile layout
  await page.setViewportSize({ width: 390, height: 844 }); await page.click('role=tab[name="Monitor"]'); await page.waitForTimeout(800)
  await shot(page, '16-mobile')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2)
  ok(!overflow, 'no horizontal scroll on a phone-width screen')

  // ---------- profiles: separate data per person
  {
    const { browser: b2, ctx: c2, page: p2, errors: e2 } = await launch2()
    await p2.goto(URL)
    await p2.waitForSelector('text=Who\'s using Blynk?')
    await shot(p2, '17-profiles')
    await p2.fill('input[aria-label="New profile name"]', 'Guest'); await p2.click('button:has-text("Add")')
    ok(await p2.locator('button[aria-label="Continue as Guest"]').count() === 1, 'new profile is added')
    await p2.fill('input[aria-label="New profile name"]', 'guest'); await p2.click('button:has-text("Add")')
    ok(await p2.locator('[role=alert]').count() === 1, 'duplicate profile name is rejected')
    await p2.click('button[aria-label="Continue as Me"]')
    await p2.waitForSelector('button:has-text("Start session")', { timeout: 30000 })
    await p2.click('role=tab[name="Settings"]'); await p2.waitForTimeout(500)
    await p2.locator('input.num').first().fill('0.17'); await p2.waitForTimeout(400)
    await p2.click('button[aria-label^="Signed in as Me"]')
    await p2.click('button[aria-label="Continue as Guest"]')
    await p2.waitForSelector('button:has-text("Start session")', { timeout: 30000 })
    await p2.click('role=tab[name="Settings"]'); await p2.waitForTimeout(800)
    ok((await p2.locator('input.num').first().inputValue()) !== '0.17', 'Guest has separate settings from Me')
    await p2.click('button[aria-label^="Signed in as Guest"]')
    await p2.click('button[aria-label="Delete profile Guest"]'); await p2.click('button:has-text("Delete")')
    ok(await p2.locator('button[aria-label="Continue as Guest"]').count() === 0, 'profile can be deleted')
    await shot(p2, '18-profiles-after')
    const pe = e2.filter((e) => !/WebGL|GPU stall|swiftshader|GroupMarker/i.test(e))
    ok(pe.length === 0, 'no console errors on profile flow ' + JSON.stringify(pe.slice(0, 3)))
    await b2.close()
  }

  const realErrors = errors.filter((e) => !/WebGL|GPU stall|swiftshader|GroupMarker/i.test(e))
  ok(realErrors.length === 0, 'no console errors ' + JSON.stringify(realErrors.slice(0, 5)))
  await browser.close()
})().catch((e) => { console.error('E2E CRASH', e); process.exit(1) })
