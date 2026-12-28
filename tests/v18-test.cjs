const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')
const esbuild = require('esbuild')
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('url')

const ROOT = path.resolve(__dirname, '..')

function findBrowser() {
  const list = [
    process.env.BROWSER_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean)
  return list.find(p => fs.existsSync(p))
}

function loadEsm(entryCode) {
  const built = esbuild.buildSync({
    stdin: { contents: entryCode, resolveDir: ROOT },
    bundle: true,
    write: false,
    format: 'esm',
    loader: { '.rgb': 'binary', '.jpg': 'dataurl' },
    target: 'es2020'
  })
  return import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].contents).toString('base64'))
}

function makeFakeAudioContext() {
  const createdOsc = []
  const createdGains = []
  class FakeParam {
    constructor(v = 0) { this.value = v; this.events = [] }
    setValueAtTime(v, t) { this.value = v; this.events.push(['set', v, t]) }
    linearRampToValueAtTime(v, t) { this.value = v; this.events.push(['lin', v, t]) }
    exponentialRampToValueAtTime(v, t) { this.events.push(['exp', v, t]) }
    setTargetAtTime(v, t) { this.value = v; this.events.push(['target', v, t]) }
    cancelScheduledValues(t) { this.events.push(['cancel', t]) }
  }
  class FakeNode { connect(dest) { return dest } }
  class FakeGain extends FakeNode {
    constructor() { super(); this.gain = new FakeParam(1); createdGains.push(this) }
  }
  class FakeOsc extends FakeNode {
    constructor() { super(); this.type = 'sine'; this.frequency = new FakeParam(440); this.started = false; createdOsc.push(this) }
    start() { this.started = true }
    stop() {}
  }
  class FakeFilter extends FakeNode {
    constructor() { super(); this.type = 'lowpass'; this.frequency = new FakeParam(2600); this.Q = new FakeParam(1) }
  }
  class FakeAudioContext {
    constructor() { this.currentTime = 1.0; this.state = 'running'; this.destination = new FakeNode() }
    createGain() { return new FakeGain() }
    createOscillator() { return new FakeOsc() }
    createBiquadFilter() { return new FakeFilter() }
    resume() {}
  }
  return { FakeAudioContext, createdOsc, createdGains }
}

function rectsOverlap(a, b, pad = -0.5) {
  return !(a.right + pad <= b.left || b.right + pad <= a.left || a.bottom + pad <= b.top || b.bottom + pad <= a.top)
}

// Lightweight PNG RGBA decoder for verifying real rendered top vs bottom half pixels in 2P split-screen!
function decodePngRgb(buf) {
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Invalid PNG signature')
  let width = 0, height = 0, bitDepth = 0, colorType = 0
  const idat = []
  let off = 8
  while (off < buf.length) {
    const len = buf.readUInt32BE(off)
    const type = buf.subarray(off + 4, off + 8).toString('ascii')
    const data = buf.subarray(off + 8, off + 8 + len)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
    } else if (type === 'IDAT') {
      idat.push(data)
    } else if (type === 'IEND') break
    off += 12 + len
  }
  assert.equal(bitDepth, 8)
  const bpp = colorType === 6 ? 4 : 3
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const stride = width * bpp
  const out = Buffer.alloc(height * stride)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    const rowStart = y * (stride + 1) + 1
    const dstStart = y * stride
    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + x]
      const a = x >= bpp ? out[dstStart + x - bpp] : 0
      const b = y > 0 ? out[dstStart - stride + x] : 0
      const c = (x >= bpp && y > 0) ? out[dstStart - stride + x - bpp] : 0
      let recon = val
      if (filter === 1) recon = (val + a) & 255
      else if (filter === 2) recon = (val + b) & 255
      else if (filter === 3) recon = (val + ((a + b) >> 1)) & 255
      else if (filter === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
        recon = (val + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255
      }
      out[dstStart + x] = recon
    }
  }
  return { width, height, bpp, pixels: out }
}

;(async () => {
  const shotDir = process.env.SHOT_DIR || ''
  if (shotDir) fs.mkdirSync(shotDir, { recursive: true })
  const snap = async (p, name) => { if (shotDir) await p.screenshot({ path: path.join(shotDir, name) }) }

  // === 1. Static Hygiene, Bundle Size & Zero Middle Dots Check ===
  const filesToCheckDots = [
    'DESIGN_v1.8.md', 'README.md', 'src/index.html', 'src/main.js',
    'src/core/race.js', 'src/ui/progression.js', 'src/ui/achievements.js',
    'src/world/campus-art.js', 'src/world/world.js', 'src/audio/audio.js'
  ]
  for (const rel of filesToCheckDots) {
    const full = path.join(ROOT, rel)
    assert.ok(fs.existsSync(full), 'Missing required file: ' + rel)
    const content = fs.readFileSync(full, 'utf8')
    assert.ok(!/[\u00B7\u2022\u30FB]/.test(content), 'Forbidden middle-dot character found in ' + rel)
  }

  const outHtmlPath = path.join(ROOT, '北邮飞车.html')
  const docsHtmlPath = path.join(ROOT, 'docs/index.html')
  assert.ok(fs.existsSync(outHtmlPath) && fs.existsSync(docsHtmlPath), 'Offline bundle outputs missing')
  const bundleMb = fs.statSync(outHtmlPath).size / (1024 * 1024)
  assert.ok(bundleMb <= 1.38, `Single-file bundle exceeded 1.38 MB limit: ${bundleMb.toFixed(3)} MB`)
  assert.equal(fs.statSync(outHtmlPath).size, fs.statSync(docsHtmlPath).size, 'docs/index.html must match 北邮飞车.html')

  const srcHtml = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8')
  const css = srcHtml.match(/<style>([\s\S]*?)<\/style>/i)[1]
  assert.ok(!/(?:#elimHud|#splitHud|\.sp-zone|\.sp-tl|\.sp-tr|\.sp-item|\.sp-ult|#splitKeysHint|#splitGrace)[^{]*\{[^}]*backdrop-filter/i.test(css), 'v1.8 HUD elements must NOT use backdrop-filter')
  console.log('V18-UNIT 1 PASSED | Bundle:', bundleMb.toFixed(3), 'MB | Zero middle dots & zero HUD backdrop-filter')

  // === 2. Progression WEATHERS (4), Achievements (12), Fireworks System & Firework SFX ===
  const progMod = await loadEsm("export * from './src/ui/progression.js'")
  assert.equal(progMod.WEATHERS.length, 4, 'WEATHERS must define 4 themes')
  assert.deepEqual(progMod.WEATHERS[3], { id: 3, name: '跨年烟花', code: '2027 NYE' })
  assert.equal(progMod.WEATHERS[0].code, 'CLEAR')
  assert.equal(progMod.WEATHERS[1].code, 'RAIN')
  assert.equal(progMod.WEATHERS[2].code, 'SNOW')

  const achMod = await loadEsm("export * from './src/ui/achievements.js'")
  assert.equal(achMod.ACHIEVEMENTS.length, 12, 'ACHIEVEMENTS must define 12 career achievements (10 legacy + 2 v1.8)')
  const achIds = achMod.ACHIEVEMENTS.map(a => a.id)
  for (const leg of ['first_finish', 'perfect_launch', 'zero_wall', 'gold_medal', 'cup_champ', 'shortcut_pro', 'bus_surfer', 'bike_hopper', 'cat_friend', 'coin_hoarder']) {
    assert.ok(achIds.includes(leg), 'Legacy achievement missing: ' + leg)
  }
  assert.ok(achIds.includes('elim_survivor') && achIds.includes('nye_firework'), 'Missing v1.8 achievements')

  // Test Fireworks pre-allocated particle pool lifecycle (init -> active -> update -> burst callback -> dispose)
  const artMod = await loadEsm("export { course, T } from './src/core/engine.js'; export { createFireworksSystem } from './src/world/campus-art.js'")
  for (const trackIdx of [0, 2]) {
    const c = artMod.course(trackIdx)
    const root = new artMod.T.Group()
    const cam = new artMod.T.PerspectiveCamera(60, 16 / 9, 0.1, 1200)
    cam.position.set(0, 3, 0)
    cam.lookAt(0, 3, -50)
    let bursts = 0
    const fw = artMod.createFireworksSystem(root, c, () => bursts++)
    assert.equal(fw.active, false)
    assert.equal(fw.points.visible, false)
    fw.setActive(true)
    assert.equal(fw.active, true)
    assert.equal(fw.points.visible, true)
    for (let step = 0; step < 90; step++) fw.update(step * 0.03, 0.03, cam)
    assert.ok(fw.activeShells >= 1, 'Fireworks must keep shells active on track ' + trackIdx)
    assert.ok(fw.activeParticles >= 120, 'Fireworks must emit visible particles on track ' + trackIdx + ', got ' + fw.activeParticles)
    assert.ok(bursts >= 1, 'Fireworks rocket ascent must trigger burst callback on track ' + trackIdx)
    fw.dispose()
    assert.equal(fw.disposed, true)
    assert.equal(fw.activeParticles, 0)
    assert.equal(fw.points.visible, false)
  }

  // Test Firework & Elimination Audio cues + mute compliance
  const { FakeAudioContext, createdOsc, createdGains } = makeFakeAudioContext()
  globalThis.AudioContext = FakeAudioContext
  const audioMod = await loadEsm("export * from './src/audio/audio.js'")
  audioMod.activate()
  const oscBeforeFw = createdOsc.length
  const gainsBeforeFw = createdGains.length
  audioMod.sound('firework')
  const fwOsc = createdOsc.slice(oscBeforeFw)
  const fwGains = createdGains.slice(gainsBeforeFw)
  assert.ok(fwOsc.length >= 4 && fwOsc.every(o => o.started), 'sound("firework") must synthesize whistle + burst + sparkles')
  const fwPeak = Math.max(...fwGains.map(g => g.gain.value))
  assert.ok(fwPeak <= 0.16, 'Firework SFX gain must stay restrained (<= 0.16), got ' + fwPeak)
  for (const k of ['elimTick', 'elimOut']) {
    const b = createdOsc.length
    audioMod.sound(k)
    assert.ok(createdOsc.length > b, 'sound("' + k + '") must synthesize oscillators')
  }
  audioMod.mute() // muted!
  const mutedCount = createdOsc.length
  audioMod.sound('firework')
  assert.equal(createdOsc.length, mutedCount, 'Muted state must silence firework SFX completely')
  audioMod.mute() // restore unmuted
  console.log('V18-UNIT 2 PASSED | WEATHERS=4, ACHIEVEMENTS=12, Fireworks pool & SFX verified')

  // === 3. Playwright Real Browser E2E Verification on Offline Bundle ===
  const exe = findBrowser()
  const browser = await chromium.launch(exe ? { executablePath: exe, args: ['--enable-unsafe-swiftshader'] } : { channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, offline: true })
    const errors = []
    p.on('pageerror', e => errors.push('PAGEERROR:' + e.message))
    p.on('console', msg => { if (msg.type() === 'error') errors.push('CONSOLE_ERR:' + msg.text()) })
    p.on('request', r => { if (/^https?:/.test(r.url())) errors.push('REMOTE_REQ:' + r.url()) })

    await p.goto(pathToFileURL(outHtmlPath) + '#qa')
    await p.waitForTimeout(260)

    // --- 3A. 2027 NYE Fireworks Weather + Night Race + 4th Postcard Filter ---
    await p.evaluate(() => { qa.home(); qa.load(2); qa.setStage('circuit', true) })
    await p.waitForTimeout(100)
    assert.equal(await p.locator('#weather button').count(), 4, '#weather must render 4 buttons')
    assert.equal(await p.locator('#modes button').count(), 5, '#modes must render 5 mode buttons')
    await p.locator('#weather button').nth(3).click()
    await p.waitForTimeout(100)

    const fwLive = await p.evaluate(() => {
      qa.setGameMode(0); qa.choose(0); qa.start()
      qa.sim(4.2, { KeyW: true }); qa.tele(165); qa.r.me.d = 0; qa.r.me.psi = 0
      qa.sim(0.15, { KeyW: true }); qa.syncHud()
      return {
        weather: qa.env.weather,
        fwActive: qa.env.fireworks.active,
        fwParticles: qa.env.fireworks.activeParticles,
        filters: qa.getPhotoFilters()
      }
    })
    assert.equal(fwLive.weather, 3)
    assert.equal(fwLive.fwActive, true)
    assert.ok(fwLive.fwParticles >= 150, 'Live NYE fireworks must render active sky particles, got ' + fwLive.fwParticles)
    assert.equal(fwLive.filters.length, 4, 'Photo mode must expose 4 filters')
    assert.equal(fwLive.filters[3].name, '2027 跨年明信片')
    await p.waitForTimeout(220)
    await snap(p, 'v18_nye_fireworks_night.png')

    // Test 2027 NYE Postcard export + all 4 photo filters
    const postcardCheck = await p.evaluate(() => {
      qa.enterPhotoMode()
      const res3 = qa.capturePostcard(3)
      const res0 = qa.capturePostcard(0)
      qa.exitPhotoMode(true)
      return {
        w3: res3?.width || 0,
        h3: res3?.height || 0,
        name3: res3?.filterName || '',
        png3: !!(res3?.dataUrl && res3.dataUrl.startsWith('data:image/png;base64,')),
        diffFromRaw: res3?.dataUrl !== res0?.dataUrl
      }
    })
    assert.ok(postcardCheck.w3 >= 600 && postcardCheck.h3 >= 300 && postcardCheck.png3 && postcardCheck.diffFromRaw, '2027 NYE postcard export failed: ' + JSON.stringify(postcardCheck))
    assert.equal(postcardCheck.name3, '2027 跨年明信片')
    console.log('V18-E2E 3A PASSED | 2027 NYE Fireworks + 4th Postcard verified:', JSON.stringify({ fwParticles: fwLive.fwParticles, postcardW: postcardCheck.w3 }))

    // --- 3B. Elimination Mode (gameMode = 3): HUD 72% Sightline + Danger Pulse + Player Out + Survivor Win ---
    await p.evaluate(() => { qa.home(); qa.load(0); qa.setWeather(0); qa.setStage('circuit', true) })
    await p.locator('#modes button').nth(3).click()
    await p.evaluate(() => {
      qa.choose(0); qa.start()
      qa.sim(4.2, { KeyW: true }); qa.syncHud()
    })
    await p.waitForTimeout(160)
    await snap(p, 'v18_elimination_hud.png')

    const elimHudCheck = await p.evaluate(() => {
      const rect = id => {
        const r = document.getElementById(id).getBoundingClientRect()
        return { id, left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      }
      return {
        elimOff: document.getElementById('elimHud').classList.contains('off'),
        aliveTxt: document.getElementById('elimAlive').textContent,
        timeTxt: document.getElementById('elimTime').textContent,
        elimBox: rect('elimHud'),
        boxes: ['elimHud', 'hud-tl', 'topBar', 'radarWrap', 'speed', 'tools'].map(rect)
      }
    })
    assert.equal(elimHudCheck.elimOff, false, '#elimHud must show in Elimination mode')
    assert.equal(elimHudCheck.aliveTxt, '存活 6/6')
    assert.ok(elimHudCheck.timeTxt.startsWith('淘汰 '), 'Unexpected elim timer text: ' + elimHudCheck.timeTxt)
    // Verify 72% central sightline clear!
    const safeBox = { left: 1280 * 0.15, right: 1280 * 0.85, top: 720 * 0.16, bottom: 720 * 0.86 }
    assert.ok(!rectsOverlap(elimHudCheck.elimBox, safeBox, 0), '#elimHud intruded into 72% central sightline: ' + JSON.stringify(elimHudCheck.elimBox))
    for (let i = 0; i < elimHudCheck.boxes.length; i++) {
      for (let j = i + 1; j < elimHudCheck.boxes.length; j++) {
        assert.ok(!rectsOverlap(elimHudCheck.boxes[i], elimHudCheck.boxes[j], -1), `Elimination HUD overlap: #${elimHudCheck.boxes[i].id} vs #${elimHudCheck.boxes[j].id}`)
      }
    }

    // Subcase 1: Player stalls in last place -> final 5s danger pulse -> eliminated at rank 6 immediately!
    const elimOutRes = await p.evaluate(() => {
      qa.home(); qa.load(0); qa.setGameMode(3); qa.choose(0); qa.start()
      qa.sim(3.1, {}) // finish 3s countdown
      qa.sim(16.2, {}) // 3.8s left in warmup, player stationary at rank 6!
      qa.syncHud()
      const dangerSnap = {
        rank: qa.r.me.rank,
        alive: qa.r.elimAlive,
        danger: qa.r.elimDanger,
        hudDanger: document.getElementById('elimHud').classList.contains('danger'),
        auraDanger: document.getElementById('ultAura').classList.contains('elim-danger')
      }
      qa.sim(4.5, {}) // crosses 20s -> player eliminated!
      return {
        dangerSnap,
        ended: qa.r.ended,
        eliminated: qa.r.me.eliminated,
        elimRank: qa.r.me.elimRank,
        elimResult: qa.r.elimResult
      }
    })
    assert.equal(elimOutRes.dangerSnap.rank, 6)
    assert.equal(elimOutRes.dangerSnap.danger, true)
    assert.equal(elimOutRes.dangerSnap.hudDanger, true)
    assert.equal(elimOutRes.dangerSnap.auraDanger, true)
    assert.equal(elimOutRes.ended, true)
    assert.equal(elimOutRes.eliminated, true)
    assert.equal(elimOutRes.elimRank, 6)
    assert.equal(elimOutRes.elimResult, 'eliminated')
    await p.locator('#dialog').getByText(/第 6 名淘汰出局/).waitFor()

    // Subcase 2: Player leads all 5 rounds -> survives as sole champion & unlocks elim_survivor!
    const elimWinRes = await p.evaluate(() => {
      qa.home(); qa.load(0); qa.setGameMode(3); qa.setWeather(3); qa.choose(0); qa.start()
      const aliveHistory = [6]
      qa.sim(3.1, { KeyW: true })
      for (let sec = 0; sec < 96 && !qa.r.ended; sec++) {
        // Keep player safely out front of AI to test full 5-round elimination sequence deterministically
        const maxAiS = Math.max(...qa.r.cars.filter(c => c.i > 0 && !c.eliminated).map(c => c.s))
        if (qa.r.me.s < maxAiS + 40) qa.r.me.s = maxAiS + 45
        qa.r.me.d = 0; qa.r.me.psi = 0
        qa.sim(1.0, { KeyW: true })
        const curAlive = qa.r.elimAlive
        if (curAlive !== aliveHistory[aliveHistory.length - 1]) aliveHistory.push(curAlive)
      }
      return {
        ended: qa.r.ended,
        elimResult: qa.r.elimResult,
        aliveHistory,
        rank: qa.r.me.rank,
        elapsed: qa.r.elapsed,
        logLen: qa.r.elimLog.length,
        achs: qa.getAchievements()
      }
    })
    assert.equal(elimWinRes.ended, true)
    assert.equal(elimWinRes.elimResult, 'winner')
    assert.deepEqual(elimWinRes.aliveHistory, [6, 5, 4, 3, 2, 1], 'Elimination rounds must drop 6->5->4->3->2->1')
    assert.ok(elimWinRes.elapsed >= 78 && elimWinRes.elapsed <= 92, 'Full elimination duration should sit in 80-95s range, got ' + elimWinRes.elapsed)
    assert.equal(elimWinRes.logLen, 5)
    await p.locator('#dialog').getByText(/淘汰赛幸存冠军/).waitFor()
    const achsAfterWin = await p.evaluate(() => qa.getAchievements())
    assert.ok(achsAfterWin.includes('elim_survivor'), 'Winning Elimination must unlock elim_survivor achievement')
    assert.ok(achsAfterWin.includes('nye_firework'), 'Finishing in NYE weather must unlock nye_firework achievement')
    console.log('V18-E2E 3B PASSED | Elimination rounds, danger pulse, early out & survivor victory verified:', JSON.stringify({ elapsed: +elimWinRes.elapsed.toFixed(1), aliveHistory: elimWinRes.aliveHistory }))

    // --- 3C. Local 2P Top/Bottom Split-Screen (gameMode = 4): UI, Input Isolation, Independent Vehicles, Items, Dual Pixel Check & Finish Grace ---
    await p.evaluate(() => { qa.home(); qa.load(0); qa.setWeather(0); qa.setStage('circuit', true) })
    await p.locator('#modes button').nth(4).click()
    await p.waitForTimeout(80)
    const p2Ui = await p.evaluate(() => ({
      setupVisible: !document.getElementById('p2Setup').classList.contains('off'),
      dockTxt: document.getElementById('dockTrack').textContent,
      p2Init: qa.getP2()
    }))
    assert.equal(p2Ui.setupVisible, true, '#p2Setup must appear when 2P Split-Screen selected')
    assert.ok(p2Ui.dockTxt.includes('2P SPLIT'), '#dockTrack must reflect 2P SPLIT, got ' + p2Ui.dockTxt)
    assert.notEqual(p2Ui.p2Init.who, 0, 'P2 must default to a different driver from P1')

    // Click P2 next driver & select E-Scooter (mode 2) while P1 stays on Kart (mode 0)
    await p.locator('#p2Next').click()
    await p.locator('#p2Vehicles button').nth(2).click()
    const p2AfterClick = await p.evaluate(() => qa.getP2())
    assert.equal(p2AfterClick.mode, 2)

    // Start 2P Split-Screen race and verify strict input isolation & independent vehicle params!
    const splitIso = await p.evaluate(() => {
      qa.start()
      const initCars = qa.r.cars.length
      const p1Veh = qa.r.me.vehMode, p2Veh = qa.r.p2.vehMode
      const p1HalfW = qa.r.me.veh.halfW, p2HalfW = qa.r.p2.veh.halfW
      qa.sim(3.1, {}) // finish countdown cleanly with zero keys
      // Place P1 & P2 on clear asphalt away from start-grid AI cars so throttle isolation is exact
      for (const c of qa.r.cars) if (!c.isHuman) c.s = 300
      qa.r.me.s = 50; qa.r.me.d = -2; qa.r.me.v = 0; qa.r.me.boost = 0; qa.r.me.draft = 0
      qa.r.p2.s = 50; qa.r.p2.d = 2; qa.r.p2.v = 0; qa.r.p2.boost = 0; qa.r.p2.draft = 0
      // Only KeyW -> ONLY P1 moves!
      qa.sim(0.8, { KeyW: true })
      const onlyW = { p1v: qa.r.me.v, p2v: qa.r.p2.v }
      // Reset speeds and hold ONLY ArrowUp -> ONLY P2 moves!
      qa.r.me.s = 50; qa.r.me.d = -2; qa.r.me.v = 0; qa.r.me.boost = 0; qa.r.me.draft = 0
      qa.r.p2.s = 50; qa.r.p2.d = 2; qa.r.p2.v = 0; qa.r.p2.boost = 0; qa.r.p2.draft = 0
      qa.sim(0.8, { ArrowUp: true })
      const onlyUp = { p1v: qa.r.me.v, p2v: qa.r.p2.v }
      // Steer isolation: KeyD turns P1 only; ArrowLeft turns P2 only!
      qa.r.me.v = 18; qa.r.p2.v = 18; qa.r.me.psi = 0; qa.r.p2.psi = 0; qa.r.me.s = 50; qa.r.p2.s = 50
      qa.sim(0.25, { KeyW: true, KeyD: true, ArrowUp: true })
      const steerP1Only = { p1psi: qa.r.me.psi, p2psi: qa.r.p2.psi }
      qa.r.me.psi = 0; qa.r.p2.psi = 0; qa.r.me.s = 50; qa.r.p2.s = 50
      qa.sim(0.25, { KeyW: true, ArrowUp: true, ArrowLeft: true })
      const steerP2Only = { p1psi: qa.r.me.psi, p2psi: qa.r.p2.psi }
      // Mutual item attack: P1 fires 404 tracking shot at P2 ahead -> hits P2 & triggers P2 shake!
      qa.r.me.s = 120; qa.r.me.d = 0; qa.r.p2.s = 132; qa.r.p2.d = 0
      qa.r.p2.shield = 0; qa.r.p2.inv = 0; qa.r.p2.bullet = 0; qa.r.p2.spin = 0
      // Move AI out of between P1 and P2
      for (const c of qa.r.cars) if (!c.isHuman) c.s = 60
      qa.r.me.rolling = 0; qa.r.me.item = 3
      qa.r.use(false, 0)
      qa.sim(0.6, { KeyW: true, ArrowUp: true })
      const p2HitByP1 = { p2Spin: qa.r.p2.spin, p2Imp: qa.r.getCameraImpulse(1) }
      // P2 triggers Lightning -> shrinks P1!
      qa.r.me.shield = 0; qa.r.me.inv = 0; qa.r.me.bullet = 0; qa.r.me.shrink = 0
      qa.r.p2.rolling = 0; qa.r.p2.item = 5; qa.r.p2.spin = 0
      qa.useP2()
      const p1ShrunkByP2 = qa.r.me.shrink > 0
      return { initCars, p1Veh, p2Veh, p1HalfW, p2HalfW, onlyW, onlyUp, steerP1Only, steerP2Only, p2HitByP1, p1ShrunkByP2 }
    })
    assert.equal(splitIso.initCars, 6)
    assert.equal(splitIso.p1Veh, 0); assert.equal(splitIso.p2Veh, 2)
    assert.notEqual(splitIso.p1HalfW, splitIso.p2HalfW, 'P1 Kart and P2 Scooter must have independent collision widths')
    assert.ok(splitIso.onlyW.p1v > 6 && splitIso.onlyW.p2v < 0.2, 'KeyW must move P1 ONLY: ' + JSON.stringify(splitIso.onlyW))
    assert.ok(splitIso.onlyUp.p2v > 6 && splitIso.onlyUp.p1v < 0.2, 'ArrowUp must move P2 ONLY: ' + JSON.stringify(splitIso.onlyUp))
    assert.ok(splitIso.steerP1Only.p1psi > splitIso.steerP1Only.p2psi + 0.15, 'KeyD must steer P1 independently of P2: ' + JSON.stringify(splitIso.steerP1Only))
    assert.ok(splitIso.steerP2Only.p2psi < splitIso.steerP2Only.p1psi - 0.15, 'ArrowLeft must steer P2 independently of P1: ' + JSON.stringify(splitIso.steerP2Only))
    assert.ok(splitIso.p2HitByP1.p2Spin > 0, 'P1 404 tracking shot must hit P2')
    assert.equal(splitIso.p1ShrunkByP2, true, 'P2 Lightning must shrink P1')

    // Place P1 and P2 at completely different scenic sections on Shahe (tests Reflector + Split-Screen together!) for live pixel & visual check!
    await p.evaluate(() => {
      qa.home(); qa.load(1); qa.setGameMode(4); qa.setWeather(0); qa.choose(0); qa.setP2(3, 2); qa.start()
      qa.sim(3.2, { KeyW: true, ArrowUp: true })
      qa.r.me.s = 1320; qa.r.me.d = 0; qa.r.me.psi = 0; qa.r.me.v = 26 // P1 crossing Shahe Twin Lakes Arch Bridge!
      qa.r.p2.s = 180; qa.r.p2.d = 0; qa.r.p2.psi = 0; qa.r.p2.v = 24  // P2 racing past Shahe South Axis!
      qa.sim(0.15, { KeyW: true, ArrowUp: true })
    })
    await p.waitForTimeout(260)

    const vpState = await p.evaluate(() => {
      const c1 = qa.getRaceCamState(), c2 = qa.getCam2State(), sp = qa.getSplitViewportState()
      const dist = Math.hypot(c1.pos[0] - c2.pos[0], c1.pos[1] - c2.pos[1], c1.pos[2] - c2.pos[2])
      const divR = document.getElementById('splitDivider').getBoundingClientRect()
      return { sp, camDist: dist, divTop: divR.top, splitOff: document.getElementById('splitHud').classList.contains('off') }
    })
    assert.equal(vpState.splitOff, false)
    assert.equal(vpState.sp.active, true)
    assert.equal(vpState.sp.scissorTest, true)
    assert.deepEqual(vpState.sp.p1, [0, 360, 1280, 360])
    assert.deepEqual(vpState.sp.p2, [0, 0, 1280, 360])
    assert.ok(vpState.camDist > 40, 'P1 and P2 cameras must be at distinct world positions, got dist=' + vpState.camDist)
    assert.ok(Math.abs(vpState.divTop - 360) <= 4, 'Split divider must sit at vertical midpoint, got ' + vpState.divTop)

    // Real rendered WebGL pixel verification: top half & bottom half BOTH have live non-black varied pixels AND differ significantly!
    const splitPng = await p.screenshot()
    if (shotDir) fs.writeFileSync(path.join(shotDir, 'v18_split_2p.png'), splitPng)
    const img = decodePngRgb(splitPng)
    let topLum = 0, botLum = 0, diffSum = 0, samples = 0
    const topCols = new Set(), botCols = new Set()
    for (let y = 70; y < 320; y += 6) {
      for (let x = 160; x < 1120; x += 8) {
        const iTop = (y * img.width + x) * img.bpp
        const iBot = ((y + 360) * img.width + x) * img.bpp
        const r1 = img.pixels[iTop], g1 = img.pixels[iTop + 1], b1 = img.pixels[iTop + 2]
        const r2 = img.pixels[iBot], g2 = img.pixels[iBot + 1], b2 = img.pixels[iBot + 2]
        topLum += (r1 + g1 + b1) / 3
        botLum += (r2 + g2 + b2) / 3
        diffSum += (Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2)) / 3
        topCols.add(((r1 >> 4) << 8) | ((g1 >> 4) << 4) | (b1 >> 4))
        botCols.add(((r2 >> 4) << 8) | ((g2 >> 4) << 4) | (b2 >> 4))
        samples++
      }
    }
    const meanTopLum = topLum / samples, meanBotLum = botLum / samples, meanDiff = diffSum / samples
    assert.ok(meanTopLum > 25 && topCols.size > 20, `Top half (P1) failed live 3D render check: lum=${meanTopLum.toFixed(1)}, colors=${topCols.size}`)
    assert.ok(meanBotLum > 25 && botCols.size > 20, `Bottom half (P2) failed live 3D render check: lum=${meanBotLum.toFixed(1)}, colors=${botCols.size}`)
    assert.ok(meanDiff > 16, `Top and bottom halves must render distinct viewpoints, mean pixel diff=${meanDiff.toFixed(1)}`)

    // Verify 10s finish grace countdown & 2P VS result dialog & scissor teardown!
    const splitFinish = await p.evaluate(() => {
      const totalDist = qa.c.length * qa.c.laps
      qa.r.me.s = totalDist - 6; qa.r.me.v = 30
      qa.r.p2.s = totalDist - 120; qa.r.p2.v = 24
      qa.sim(0.5, { KeyW: true, ArrowUp: true }); qa.syncHud()
      const graceSnap = {
        winnerFirst: qa.r.splitWinnerFirst,
        grace: qa.r.splitGrace,
        graceVisible: !document.getElementById('splitGrace').classList.contains('off'),
        endedYet: qa.r.ended
      }
      // P2 finishes within 10s -> race ends!
      qa.r.p2.s = totalDist - 4; qa.r.p2.v = 30
      qa.sim(0.5, { KeyW: true, ArrowUp: true })
      return { graceSnap, ended: qa.r.ended, p1Fin: qa.r.me.finish, p2Fin: qa.r.p2.finish }
    })
    assert.equal(splitFinish.graceSnap.winnerFirst, 0)
    assert.ok(splitFinish.graceSnap.grace > 8 && splitFinish.graceSnap.grace <= 10)
    assert.equal(splitFinish.graceSnap.graceVisible, true)
    assert.equal(splitFinish.graceSnap.endedYet, false)
    assert.equal(splitFinish.ended, true)
    assert.ok(splitFinish.p1Fin > 0 && splitFinish.p2Fin > splitFinish.p1Fin)

    await p.locator('#dialog .vs-grid').waitFor()
    const postSplitVp = await p.evaluate(() => ({
      sp: qa.getSplitViewportState(),
      vsCards: document.querySelectorAll('#dialog .vs-card').length,
      title: document.querySelector('#dialog h2').textContent
    }))
    assert.equal(postSplitVp.sp.scissorTest, false, 'Scissor test MUST be disabled after leaving split-screen')
    assert.equal(postSplitVp.vsCards, 2, '2P Result dialog must display P1 & P2 VS comparison cards')
    assert.ok(/P1 .*胜出/.test(postSplitVp.title), 'Unexpected 2P winner title: ' + postSplitVp.title)

    // Verify Single-Player Backward Compatibility: ArrowUp STILL accelerates P1 in GP mode!
    const spCompat = await p.evaluate(() => {
      qa.home(); qa.load(0); qa.setGameMode(0); qa.choose(0); qa.start()
      qa.sim(3.1, {})
      qa.sim(0.9, { ArrowUp: true })
      return { v: qa.r.me.v, spScissor: qa.getSplitViewportState().scissorTest }
    })
    assert.ok(spCompat.v > 8, 'Single-player ArrowUp backward compatibility broken: v=' + spCompat.v)
    assert.equal(spCompat.spScissor, false)

    assert.deepEqual(errors, [], 'Runtime errors or external requests detected: ' + JSON.stringify(errors))
    console.log('V18-E2E 3C PASSED | 2P Split-Screen input isolation, dual-viewport pixels (topLum=' + meanTopLum.toFixed(1) + ', botLum=' + meanBotLum.toFixed(1) + ', diff=' + meanDiff.toFixed(1) + '), 10s grace & scissor teardown verified!')
    console.log('V18-TEST ALL PASSED!')
  } finally {
    await browser.close()
  }
})().catch(e => { console.error(e); process.exit(1) })
