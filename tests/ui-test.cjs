const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
const ROOT = path.resolve(__dirname, '..')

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
  class FakeNode {
    connect(dest) { return dest }
  }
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

;(async () => {
  // === Task 1: ui-assets.js & audio.js ===
  const uiAssets = await loadEsm("export * from './src/ui/ui-assets.js'")
  const requiredIcons = [
    'soundOn', 'soundOff', 'fullscreen', 'pause', 'help', 'back', 'prev', 'next',
    'day', 'sunset', 'night', 'reverse', 'trophy', 'flag',
    'bolt', 'shield', 'radar', 'leaf', 'storm', 'bus', 'drone', 'box'
  ]
  for (const key of requiredIcons) {
    assert.equal(typeof uiAssets.UI_ICONS[key], 'string', 'Missing UI_ICONS.' + key)
    assert.ok(uiAssets.UI_ICONS[key].trim().startsWith('<svg'), 'UI_ICONS.' + key + ' must be inline SVG')
    assert.ok(!/https?:\/\//i.test(uiAssets.UI_ICONS[key]), 'UI_ICONS.' + key + ' must not contain external URL')
    assert.ok(!/[\u{1F300}-\u{1FAFF}\u26A0\u26A1]/u.test(uiAssets.UI_ICONS[key]), 'UI_ICONS.' + key + ' must not contain emoji')
  }
  assert.equal(uiAssets.ITEM_ICON_KEYS.length, 8)
  for (const k of uiAssets.ITEM_ICON_KEYS) {
    assert.ok(uiAssets.UI_ICONS[k], 'ITEM_ICON_KEYS entry missing in UI_ICONS: ' + k)
  }

  assert.equal(uiAssets.cleanLabel('西土城夜赛 🌙'), '西土城夜赛')
  assert.equal(uiAssets.cleanLabel('熬夜赶 DDL 霓虹逆环 ↺'), '熬夜赶 DDL 霓虹逆环')
  assert.equal(uiAssets.cleanLabel('西土城校区'), '西土城校区')

  assert.equal(uiAssets.campusCode({ campus: 0, night: false }), 'XITUCHENG // DAY')
  assert.equal(uiAssets.campusCode({ campus: 1, night: false }), 'SHAHE // SUNSET')
  assert.equal(uiAssets.campusCode({ campus: 0, night: true }), 'XITUCHENG // NIGHT')
  assert.equal(uiAssets.campusCode({ campus: 1, night: true }), 'SHAHE // NIGHT')

  assert.deepEqual(uiAssets.formatRank(1, false), { main: '1', suffix: 'ST', sub: 'OF 6' })
  assert.deepEqual(uiAssets.formatRank(2, false), { main: '2', suffix: 'ND', sub: 'OF 6' })
  assert.deepEqual(uiAssets.formatRank(3, false), { main: '3', suffix: 'RD', sub: 'OF 6' })
  assert.deepEqual(uiAssets.formatRank(4, false), { main: '4', suffix: 'TH', sub: 'OF 6' })
  assert.deepEqual(uiAssets.formatRank(1, true), { main: 'TT', suffix: '', sub: 'SOLO' })

  assert.equal(typeof uiAssets.buildBaseMap, 'function')
  assert.equal(typeof uiAssets.drawMinimap, 'function')

  // Audio UI sound keys
  const { FakeAudioContext, createdOsc, createdGains } = makeFakeAudioContext()
  globalThis.AudioContext = FakeAudioContext
  const audioMod = await loadEsm("export * from './src/audio/audio.js'")
  audioMod.activate()
  for (const key of ['uiNav', 'uiConfirm', 'uiBack', 'uiWipe', 'ultChime', 'ult0']) {
    const beforeOsc = createdOsc.length
    const beforeGains = createdGains.length
    audioMod.sound(key)
    const addedOsc = createdOsc.slice(beforeOsc)
    const addedGains = createdGains.slice(beforeGains)
    assert.ok(addedOsc.length >= 1 && addedOsc.every(o => o.started), 'audio.sound(' + key + ') must start oscillator(s)')
    if (key === 'ultChime') {
      const peakGain = Math.max(...addedGains.map(g => g.gain.value))
      assert.ok(peakGain <= 0.18, 'ultChime shimmer peak gain must stay <= 0.18, got ' + peakGain)
    }
  }
  console.log('UI-TEST Task 1 PASSED')

  // === Task 2: menu-cam.js ===
  const camMod = await loadEsm("export { course, T } from './src/core/engine.js'; export * from './src/ui/menu-cam.js'")
  assert.deepEqual(camMod.MENU_STAGES, ['hub', 'driver', 'machine', 'circuit', 'archives'])
  assert.equal(camMod.SHOWCASE_S.length, 4)

  const makeMockVehicle = () => ({
    root: { position: new camMod.T.Vector3(), rotation: { y: 0 } },
    animateCalls: 0,
    animate() { this.animateCalls++ }
  })
  const makeCam = () => new camMod.T.PerspectiveCamera(49, 16 / 9, 0.13, 1400)

  const mc = camMod.createMenuCamera()
  for (let idx = 0; idx < 4; idx++) {
    const c = camMod.course(idx)
    const veh = makeMockVehicle()
    const cam = makeCam()
    const snaps = {}
    for (const st of camMod.MENU_STAGES) {
      mc.snap()
      const res = mc.update(cam, 0.016, 2.0, {
        c, index: idx, who: 1, mode: 0, vehicleObj: veh,
        portrait: false, stage: st, selectedAt: 1.5, forceWave: null, reducedMotion: false
      })
      assert.equal(res.stage, st)
      for (const n of [...res.pos, ...res.look, res.fov]) {
        assert.ok(Number.isFinite(n), `Non-finite camera value on track ${idx} stage ${st}`)
      }
      const rootPos = veh.root.position
      const dist = Math.hypot(res.pos[0] - rootPos.x, res.pos[1] - rootPos.y, res.pos[2] - rootPos.z)
      snaps[st] = { ...res, dist }
    }
    assert.ok(snaps.driver.dist < snaps.hub.dist * 0.75, `driver rig must zoom closer than hub on track ${idx}`)
    assert.ok(snaps.driver.fov < snaps.hub.fov, `driver rig FOV must be tighter than hub on track ${idx}`)
    assert.ok(snaps.machine.pos[1] < snaps.hub.pos[1] - 0.5, `machine rig must sit noticeably lower than hub on track ${idx}`)
    assert.ok(snaps.circuit.pos[1] >= 11, `circuit rig must be high aerial vantage on track ${idx}, got y=${snaps.circuit.pos[1]}`)
    assert.ok(snaps.circuit.fov >= 52, `circuit rig FOV must be wide on track ${idx}`)
    assert.ok(snaps.archives.dist > snaps.hub.dist || snaps.archives.pos[1] > snaps.hub.pos[1] + 0.8, `archives rig must pull back/up on track ${idx}`)
  }

  // Rapid switching damping & reducedMotion instant convergence
  const c0 = camMod.course(0), veh0 = makeMockVehicle(), cam0 = makeCam()
  mc.snap()
  mc.update(cam0, 0.016, 1.0, { c: c0, index: 0, who: 0, mode: 0, vehicleObj: veh0, portrait: false, stage: 'hub', selectedAt: 0, forceWave: null, reducedMotion: false })
  for (const [k, st] of ['driver', 'machine', 'circuit', 'archives', 'hub', 'driver'].entries()) {
    const r = mc.update(cam0, 0.016, 1.0 + (k + 1) * 0.016, { c: c0, index: 0, who: 0, mode: 0, vehicleObj: veh0, portrait: false, stage: st, selectedAt: 1.0, forceWave: null, reducedMotion: false })
    assert.ok(r.pos.every(Number.isFinite) && r.look.every(Number.isFinite) && Number.isFinite(r.fov))
  }
  const rmRes = mc.update(cam0, 0.016, 3.0, { c: c0, index: 0, who: 0, mode: 0, vehicleObj: veh0, portrait: false, stage: 'circuit', selectedAt: 1.0, forceWave: null, reducedMotion: true })
  assert.ok(rmRes.pos[1] >= 11, 'reducedMotion must jump directly to target stage without lag')
  console.log('UI-TEST Task 2 PASSED')

  // === Task 3: index.html static P3R contract & offline/perf invariants ===
  const html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8')
  assert.ok(!/(?:href|src)\s*=\s*["']https?:\/\//i.test(html), 'index.html must not reference remote http(s) URLs')
  assert.ok(!/@import\s+url\s*\(\s*['"]?https?:\/\//i.test(html), 'index.html CSS must not @import external URLs')
  assert.ok(!/[📖🎲🚌⚡🚨⚠🏆🏁]/.test(html), 'index.html must use inline SVG icons, not emoji')

  const requiredIds = [
    'game', 'fx', 'menu', 'hud', 'modal', 'dialog', 'loading', 'credit',
    'p3Backdrop', 'waterWipe', 'menuWatermark', 'brand', 'tools', 'campusClock', 'clockEn', 'clockZh',
    'st-hub', 'st-driver', 'st-machine', 'st-circuit', 'st-archives',
    'hubDriverMeta', 'hubVehMeta', 'hubTrackMeta',
    'choose', 'frog', 'dragon', 'doubao', 'meituan', 'niulai', 'kobe', 'driverDetail', 'skillName', 'driverPassive', 'driverDesc',
    'vehicles', 'vehSpec', 'vseg0', 'vseg1', 'vseg2', 'vehPerk',
    'circuit', 'prev', 'next', 'courseInfo', 'courseMap', 'courseName', 'trackBadges', 'stats', 'record', 'modes', 'hazardsToggle',
    'arcTabs', 'arcBody', 'loadoutDock', 'dockSummary', 'start', 'footer',
    'ultAura', 'ultRibbon', 'ultRibbonTag', 'ultRibbonTxt', 'warnStack', 'cornerWarn', 'missileWarn',
    'hud-tl', 'position', 'timing', 'lap', 'time', 'site',
    'topBar', 'item', 'itemIc', 'itemTxt', 'ultBtn', 'ultFill', 'ultTxt',
    'big', 'notice', 'radarWrap', 'map', 'speed', 'km', 'rpmSegs', 'drift', 'charge', 'touch', 'tAuto', 'tUlt',
    'sound', 'full', 'pause'
  ]
  for (const id of requiredIds) {
    assert.ok(new RegExp(`id=["']${id}["']`).test(html), 'Missing required DOM id in index.html: #' + id)
  }

  assert.ok(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i.test(html), 'index.html must support prefers-reduced-motion')
  assert.ok(/:focus-visible/.test(html), 'index.html must define :focus-visible outline')

  const styleMatch = html.match(/<style>([\s\S]*?)<\/style>/i)
  assert.ok(styleMatch, 'index.html must contain inline <style>')
  const css = styleMatch[1]
  // Ensure no backdrop-filter on ANY HUD selector block
  const hudBlurRule = /(?:#hud|#topBar|#radarWrap|#speed|#warnStack|#ultRibbon|#timing|#item|#ultBtn|#cornerWarn|#missileWarn|#notice|#big|#position|#site|#touch)[^{]*\{[^}]*backdrop-filter/i
  assert.ok(!hudBlurRule.test(css), 'In-race HUD must NOT use backdrop-filter for 60fps performance')
  // Prevent programmatic hidden scroll offset on #menu / #p3Backdrop
  assert.ok(/#menu\s*\{[^}]*overflow:\s*clip/i.test(css), '#menu must set overflow: clip to prevent focus scrollIntoView drift')
  assert.ok(/#p3Backdrop\s*\{[^}]*overflow:\s*clip/i.test(css), '#p3Backdrop must set overflow: clip to contain oblique shards')
  console.log('UI-TEST Task 3 PASSED')

  // === Phase 2: Dual-Track P3R Menu BGM, Mute Recovery, Menu FX, Strip Emoji, Intro/Podium Cam & Split Result ===
  assert.equal(uiAssets.stripNoticeEmoji('🔥 完美弹射起步！'), '完美弹射起步！')
  assert.equal(uiAssets.stripNoticeEmoji('🛡 防火墙挡下攻击！'), '防火墙挡下攻击！')
  assert.equal(uiAssets.stripNoticeEmoji('🚨 导员查寝无人机精准爆破第 1 名！'), '导员查寝无人机精准爆破第 1 名！')
  assert.equal(uiAssets.stripNoticeEmoji('❮❮ 急左弯'), '❮❮ 急左弯')

  // Dual-track menu BGM & mute/unmute recovery
  assert.equal(typeof audioMod.menuBgm, 'function', 'audio.js must export menuBgm(active, night)')
  const beforeMenuOsc = createdOsc.length
  audioMod.menuBgm(true, false)
  assert.ok(createdOsc.length > beforeMenuOsc, 'menuBgm(true, false) day jazz must emit oscillators')
  const beforeNightOsc = createdOsc.length
  audioMod.menuBgm(true, true)
  audioMod.menuBgm(false)
  // Verify mute() off -> start bgm -> mute() on resumes active race BGM!
  audioMod.mute() // now muted (off)
  audioMod.bgm(true, false, false)
  const mutedOscCount = createdOsc.length
  audioMod.mute() // unmute (on) -> must resume BGM immediately!
  assert.ok(createdOsc.length > mutedOscCount, 'Unmuting after pre-race mute must resume active race BGM')
  audioMod.bgm(false)

  // Menu deep-sea FX canvas module
  const fxMod = await loadEsm("export * from './src/ui/menu-fx.js'")
  const mfx = fxMod.createMenuFx()
  const drawOps = []
  const fakeCtx = {
    clearRect() { drawOps.push('clear') },
    save() {}, restore() {}, translate() {}, rotate() {}, beginPath() {}, closePath() {},
    arc() { drawOps.push('arc') }, fillRect() { drawOps.push('rect') }, stroke() { drawOps.push('stroke') }, fill() { drawOps.push('fill') },
    moveTo() {}, lineTo() {},
    createRadialGradient() { return { addColorStop() {} } },
    createLinearGradient() { return { addColorStop() {} } },
    globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1
  }
  mfx.setPointer(0.6, 0.4)
  mfx.pulse(0.5, 0.5)
  mfx.render(fakeCtx, 1280, 720, 0.016, 2.0, { stage: 'hub', night: false, reducedMotion: false })
  assert.ok(drawOps.includes('arc') && drawOps.includes('rect'), 'menu-fx must draw bubbles and oblique light shards')
  mfx.render(fakeCtx, 1280, 720, 0.016, 2.1, { stage: 'circuit', night: true, reducedMotion: true })

  // Zero-wait countdown sweep & live 3D podium camera
  assert.equal(typeof camMod.applyCountdownSweep, 'function', 'menu-cam.js must export applyCountdownSweep')
  assert.equal(typeof camMod.updatePodiumCam, 'function', 'menu-cam.js must export updatePodiumCam')
  const sweepCam = makeCam()
  const cSweep = camMod.course(0)
  const fakeMe = { s: -6, d: -2, v: 0, road: { shake: 0, roll: 0 }, model: { p: { position: { y: 0 }, rotation: { z: 0 } } } }
  const sEarly = camMod.applyCountdownSweep(sweepCam, { count: 2.6, me: fakeMe }, cSweep, 0, false, false)
  assert.equal(sEarly.sweeping, true)
  assert.ok(sweepCam.position.toArray().every(Number.isFinite))
  const sSettled = camMod.applyCountdownSweep(sweepCam, { count: 1.0, me: fakeMe }, cSweep, 0, false, false)
  assert.equal(sSettled.sweeping, false, 'Countdown sweep must finish cleanly before count <= 1.25')
  const sRM = camMod.applyCountdownSweep(sweepCam, { count: 2.6, me: fakeMe }, cSweep, 0, false, true)
  assert.equal(sRM.sweeping, false, 'reducedMotion must disable countdown sweep')
  camMod.updatePodiumCam(sweepCam, fakeMe, cSweep, 3.0, 1.0, false, false)
  assert.ok(sweepCam.position.toArray().every(Number.isFinite))
  const pv = cSweep.at(fakeMe.s, fakeMe.d)
  const frontDot = (sweepCam.position.x - pv.x) * Math.sin(pv.angle) + (sweepCam.position.z - pv.z) * Math.cos(pv.angle)
  assert.ok(frontDot > 0, 'Podium camera must sit in FRONT of the cheering driver (not behind the exhaust), got dot=' + frontDot)

  // index.html Phase 2 static checks
  assert.ok(/id=["']courseMap["'][^>]*width=["']224["'][^>]*height=["']192["']/.test(html), '#courseMap must be exact 224x192 (7:6 aspect ratio)')
  assert.ok(/id=["']gridIntro["']/.test(html), 'index.html must include #gridIntro countdown ribbon')
  assert.ok(/\.result-split/.test(css), 'index.html CSS must include .result-split P3R live-3D split result styles')
  assert.ok(/\.key-hint/.test(css), 'index.html CSS must include .key-hint touch hiding rule')

  // Brand/IP copy hygiene check: ensure zero inappropriate third-party IP words leak into UI HTML/JS
  const mainSrc = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8')
  const raceSrc = fs.readFileSync(path.join(ROOT, 'src/core/race.js'), 'utf8')
  const forbiddenUiTerms = /\b(persona|theurgy|reload|p3r)\b|马车|炮弹比尔|蓝龟|红龟|蘑菇加速/i
  assert.ok(!forbiddenUiTerms.test(html), 'index.html must not contain third-party IP wording')
  assert.ok(!forbiddenUiTerms.test(mainSrc.replace(/\/\/[^\n]*/g, '')), 'main.js UI strings must not contain third-party IP wording')
  assert.ok(!forbiddenUiTerms.test(raceSrc.replace(/\/\/[^\n]*/g, '')), 'race.js UI copy must not contain third-party IP wording')
  console.log('UI-TEST Phase 2 PASSED')

  // === Phase 3: Live Delta, Lap Delta, Launch Cue, Draft/Shield Micro-Bars & 6-Key Mobile Touch ===
  assert.equal(typeof uiAssets.computeLiveDelta, 'function', 'ui-assets.js must export computeLiveDelta')
  assert.equal(typeof uiAssets.formatLapDelta, 'function', 'ui-assets.js must export formatLapDelta')

  // Standstill / countdown returns empty delta
  assert.deepEqual(uiAssets.computeLiveDelta({ count: 1.2, elapsed: 0, timeTrial: false, me: { s: 0, v: 0 }, cars: [] }), { text: '', tone: '' })
  // GP 1st place -> negative cyan lead
  const me1 = { s: 250, v: 25 }, rival2 = { s: 230, v: 25 }
  assert.deepEqual(uiAssets.computeLiveDelta({ count: 0, elapsed: 10, timeTrial: false, me: me1, cars: [me1, rival2] }), { text: '-0.8s', tone: 'ahead' })
  // GP 2nd place -> positive crimson chase gap
  assert.deepEqual(uiAssets.computeLiveDelta({ count: 0, elapsed: 10, timeTrial: false, me: rival2, cars: [me1, rival2] }), { text: '+0.8s', tone: 'behind' })
  // Time Trial Ghost ahead & behind
  assert.deepEqual(uiAssets.computeLiveDelta({ count: 0, elapsed: 10, timeTrial: true, me: { s: 310, v: 25 }, ghostPos: { s: 300 }, cars: [] }), { text: '-0.4s', tone: 'ahead' })
  assert.deepEqual(uiAssets.computeLiveDelta({ count: 0, elapsed: 10, timeTrial: true, me: { s: 290, v: 25 }, ghostPos: { s: 300 }, cars: [] }), { text: '+0.4s', tone: 'behind' })
  // Lap delta formatter
  assert.equal(uiAssets.formatLapDelta([35.0, 34.42]), '快 0.58s')
  assert.equal(uiAssets.formatLapDelta([34.0, 34.65]), '慢 0.65s')
  assert.equal(uiAssets.formatLapDelta([34.0, 34.01]), '持平')

  // index.html Phase 3 required DOM IDs & zero backdrop-filter on new HUD bars
  for (const id of ['delta', 'launchCue', 'launchTxt', 'launchFill', 'itemFill', 'draftBar', 'draftFill', 'tItem']) {
    assert.ok(new RegExp(`id=["']${id}["']`).test(html), 'Missing Phase 3 DOM id in index.html: #' + id)
  }
  assert.ok(!/(?:#delta|#launchCue|#itemFill|#draftBar|#tItem|#tAuto)[^{]*\{[^}]*backdrop-filter/i.test(css), 'Phase 3 HUD elements must not use backdrop-filter')
  console.log('UI-TEST Phase 3 PASSED')

  // === Phase 4: Loadout Dock Quick Jump, 64-Step Race BGM Final-Lap Cue & Safe-Area Landscape Touch ===
  for (const [id, target] of [['dockDriver', 'driver'], ['dockVeh', 'machine'], ['dockTrack', 'circuit']]) {
    assert.ok(new RegExp(`id=["']${id}["'][^>]*data-jump=["']${target}["']`).test(html), `Missing loadout jump button #${id} -> ${target}`)
  }
  for (const token of ['safe-area-inset-top', 'safe-area-inset-right', 'safe-area-inset-bottom', 'safe-area-inset-left', 'max-height:500px', 'touch-action:none']) {
    assert.ok(css.includes(token), 'index.html CSS missing mobile safe-area/landscape/touch rule: ' + token)
  }
  // Race BGM 64-step groove + Final Lap rising-edge fanfare + filter boost + no repeated fanfare on 60fps ticks
  assert.equal(typeof audioMod.getBgmState, 'function', 'audio.js must export getBgmState')
  audioMod.bgm(false)
  audioMod.bgm(true, false, false)
  const stNorm = audioMod.getBgmState()
  assert.equal(stNorm.running, true)
  assert.equal(stNorm.fast, false)
  assert.equal(stNorm.filterHz, 2600, 'Day race BGM filter must start at 2600Hz')
  const oscBeforeFinal = createdOsc.length
  audioMod.bgm(true, true, false) // rising edge into Final Lap!
  const stFast = audioMod.getBgmState()
  assert.equal(stFast.fast, true)
  assert.equal(stFast.filterHz, 4000, 'Final Lap must open BGM filter to 4000Hz')
  assert.ok(createdOsc.length >= oscBeforeFinal + 5, 'Final Lap rising edge must fire 5-note transition fanfare')
  const oscAfterFinal = createdOsc.length
  audioMod.bgm(true, true, false) // steady-state 60fps call must NOT re-trigger fanfare
  assert.equal(createdOsc.length, oscAfterFinal, 'Steady-state Final Lap call must not re-fire transition fanfare')
  audioMod.bgm(false)
  assert.equal(audioMod.getBgmState().running, false)
  assert.equal(audioMod.getBgmState().fast, false)
  console.log('UI-TEST Phase 4 PASSED')

  // === Phase 5: Procedural Sky (no sky.hdr bloat!), Baked Campus AO & Leaf-Spray Foliage ===
  const artMod = await loadEsm("export * from './src/world/campus-art.js'")
  for (const fn of ['createSkyMaterial', 'bakeCampusShade', 'applyShadeToMaterial', 'createFoliageBaker']) {
    assert.equal(typeof artMod[fn], 'function', 'campus-art.js must export ' + fn)
  }
  const daySky = artMod.createSkyMaterial(false, false)
  assert.ok(daySky.uniforms.time && daySky.fragmentShader.includes('fbm'), 'Procedural sky must include animated FBM clouds')
  assert.ok(/<title>北邮飞车 \| BUPT KART<\/title>/.test(html), 'index.html title must be 北邮飞车 | BUPT KART')
  assert.ok(!html.includes('奶蛙飞车'), 'index.html must not contain old game title 奶蛙飞车')
  const builtSizeMb = fs.statSync(path.join(ROOT, '北邮飞车.html')).size / (1024 * 1024)
  assert.ok(builtSizeMb < 4.5, 'Replacing 5.2MB sky.hdr must shrink single-file HTML below 4.5 MB, got ' + builtSizeMb.toFixed(2) + ' MB')
  console.log('UI-TEST Phase 5 PASSED | Bundle size:', builtSizeMb.toFixed(2), 'MB')

  // === Phase 6: World-Scale Masonry UV & 4 Handcrafted Hero Landmarks ===
  const lmMod = await loadEsm("export { T } from './src/core/engine.js'; export * from './src/world/landmarks.js'")
  for (const fn of ['createFacadeMaterials', 'masonryBox', 'buildWestGate', 'buildJiaoYi', 'buildShaheLibrary', 'buildJiaziBell']) {
    assert.equal(typeof lmMod[fn], 'function', 'landmarks.js must export ' + fn)
  }
  const tmpGrp = new lmMod.T.Group()
  const dummySide = new lmMod.T.MeshBasicMaterial(), dummyRoof = new lmMod.T.MeshBasicMaterial()
  // Wide front (100m) vs narrow side (20m) must receive proportional U spans (5:1 ratio, zero brick stretching!)
  const mb = lmMod.masonryBox(tmpGrp, dummySide, dummyRoof, 0, 10, 0, 100, 20, 20, 5, 4)
  const uv = mb.geometry.attributes.uv
  const sideU = Math.max(...[0, 1, 2, 3].map(i => uv.getX(i))) // +X face width = d = 20 -> 20/5 = 4
  const frontU = Math.max(...[16, 17, 18, 19].map(i => uv.getX(i))) // +Z face width = w = 100 -> 100/5 = 20
  assert.ok(Math.abs(sideU - 4) < 0.01 && Math.abs(frontU - 20) < 0.01, `masonryBox world UV ratio wrong: sideU=${sideU}, frontU=${frontU}`)
  assert.equal(mb.material[2], dummyRoof, 'Roof face (+Y) must use dedicated roofMat instead of stretched window facade')
  console.log('UI-TEST Phase 6 PASSED')

  // === Phase 7 (v1.3): Cup Progression, Difficulty Tiers, Medals, Benchmark Ghost, VFX & BGM Toggle ===
  const progMod = await loadEsm("export { course } from './src/core/engine.js'; export * from './src/ui/progression.js'")
  assert.equal(progMod.DIFFICULTIES.length, 3, 'Must define 3 difficulty tiers')
  const cup = progMod.createCupSession(0, 0, 1)
  assert.equal(cup.trackIndex, 0)
  cup.recordStage(0, [{ id: 0, rank: 1, me: true, time: 110 }, { id: 1, rank: 2, me: false, time: 112 }])
  assert.equal(cup.stage, 1)
  assert.equal(cup.trackIndex, 1)
  assert.equal(cup.getCupStandings()[0].pts, 10)
  const c0p = progMod.course(0)
  const mKart = progMod.getMedalTargets(c0p, 0), mBike = progMod.getMedalTargets(c0p, 1)
  assert.ok(mKart.gold < mKart.silver && mKart.silver < mKart.bronze, 'Medal target ordering invalid')
  assert.ok(mBike.gold > mKart.gold, 'Bike medal targets must calibrate independently from Kart')
  assert.equal(progMod.evaluateMedal(mKart.gold - 1, mKart).tier, 'gold')
  const bGhost = progMod.buildBenchmarkGhost(c0p, 1, 0)
  assert.ok(bGhost.benchmark && bGhost.pts.length > 100, 'Benchmark ghost must generate smooth multi-lap points')
  // Separate BGM toggle must silence BGM without killing master SFX
  assert.equal(typeof audioMod.toggleBgm, 'function')
  assert.equal(audioMod.toggleBgm(), false)
  assert.equal(audioMod.getBgmState().bgmOn, false)
  assert.equal(audioMod.toggleBgm(), true)
  assert.ok(/id=["']bgmToggle["']/.test(html) && /id=["']difficulty["']/.test(html), 'index.html missing #bgmToggle or #difficulty')
  const vfxMod = await loadEsm("export { T } from './src/core/engine.js'; export * from './src/core/vfx.js'")
  const vGrp = new vfxMod.T.Group()
  const vfx = vfxMod.createRaceVfx(vGrp)
  vfx.emitDrift(0, 0, 0, 0, 1, 1, 0, 2, 2)
  vfx.emitBurst(0, 0, 0)
  vfx.triggerShake(0.3, 3.0)
  vfx.update(0.016)
  assert.ok(vfx.activeCount > 0 && vfx.getCameraImpulse().fov > 0, '3D VFX pool & camera impulse must activate')
  console.log('UI-TEST Phase 7 (v1.3) PASSED')

  // === Phase 8 (v1.4): Scannable QR Code, Shahe Bridge Elevation, 6 Handcrafted Landmarks & Campus Life ===
  const qrMod = await loadEsm("export * from './src/ui/qr.js'")
  const qrRes = qrMod.encodeQr('https://naoto639.github.io/bupt-kart/')
  assert.equal(qrRes.size, 29, 'Version 3-L QR must be 29x29 modules')
  // Check top-left, top-right, bottom-left 7x7 finder corners & fixed dark module (21, 8)
  for (const [r0, c0] of [[0, 0], [0, 22], [22, 0]]) {
    assert.equal(qrRes.modules[r0][c0], 1, 'Finder outer border must be dark')
    assert.equal(qrRes.modules[r0 + 3][c0 + 3], 1, 'Finder center must be dark')
    assert.equal(qrRes.modules[r0 + 1][c0 + 1], 0, 'Finder inner ring must be light')
  }
  assert.equal(qrRes.modules[21][8], 1, 'QR fixed dark module (size-8, 8) must be 1')
  assert.equal(qrRes.modules[22][22], 1, 'Version 3 alignment center (22, 22) must be 1')
  assert.equal(typeof lmMod.buildMaoPlaza, 'function', 'landmarks.js must export buildMaoPlaza')
  assert.equal(typeof lmMod.buildShaheSouthGate, 'function', 'landmarks.js must export buildShaheSouthGate')
  const lifeMod = await loadEsm("export * from './src/world/campus-life.js'")
  assert.equal(typeof lifeMod.buildCampusLife, 'function', 'campus-life.js must export buildCampusLife')
  const shC = progMod.course(1), shRev = progMod.course(3)
  assert.ok(shC.elevation(1345) > 1.8 && shRev.elevation(shRev.length - 1345) > 1.8, 'Both forward & reverse Shahe tracks must elevate Twin Lakes Bridge')
  audioMod.sound('jiaziBell')
  console.log('UI-TEST Phase 8 (v1.4) PASSED')

  // === Phase 9 (v1.5): AI Personas, Sunset BGM Track, Achievements & Share Card, Dynamic Mobile Pedal ===
  const achMod = await loadEsm("export * from './src/ui/achievements.js'")
  assert.ok(achMod.ACHIEVEMENTS.length >= 10, 'Must define at least 10 BUPT career achievements')
  assert.equal(typeof achMod.renderShareCardCanvas, 'function', 'achievements.js must export renderShareCardCanvas')
  // Shahe Sunset independent 3rd race BGM track (sunset=true, night=false -> 2900Hz warm filter!)
  audioMod.bgm(false)
  audioMod.bgm(true, false, false, true)
  const stSun = audioMod.getBgmState()
  assert.equal(stSun.sunset, true, 'Shahe Sunset track must activate sunset BGM mode')
  assert.equal(stSun.filterHz, 2900, 'Shahe Sunset BGM filter must sit at 2900Hz')
  audioMod.bgm(false)
  audioMod.sound('coin'); audioMod.sound('meow')
  assert.equal(progMod.AI_PERSONAS.length, 6, 'Must define 6 distinct AI driver personas')
  assert.ok(/id=["']tPedal["']/.test(html) && /id=["']coinHud["']/.test(html), 'index.html missing #tPedal or #coinHud')
  assert.ok(/data-tab=["']3["']/.test(html), 'index.html #arcTabs missing 4th achievements tab')
  console.log('UI-TEST Phase 9 (v1.5) PASSED')

  // === Phase 10 (v1.6): Friend Ghost Challenge Codec, Weather, Photo Mode, Skid Marks, 9 Landmarks & 1.25MB Slim Bundle ===
  assert.ok(progMod.WEATHERS.length >= 3, 'Must define at least 3 campus weather themes')
  const samplePts = Array.from({ length: 40 }, (_, i) => [i * 4.2, Math.sin(i * 0.3) * 2.1, Math.cos(i * 0.2) * 0.22, 0])
  const cCode = progMod.encodeChallengeCode({ track: 1, mode: 2, driver: 3, time: 92.45, pts: samplePts })
  assert.ok(cCode.length > 20 && cCode.length < 2200, 'Challenge code must be compact URL-safe string')
  const decoded = progMod.decodeChallengeCode('#challenge=' + cCode)
  assert.equal(decoded.track, 1)
  assert.equal(decoded.mode, 2)
  assert.equal(decoded.driver, 3)
  assert.ok(Math.abs(decoded.time - 92.45) < 0.02, 'Decoded challenge time mismatch: ' + decoded.time)
  assert.equal(decoded.challenge, true)
  assert.ok(decoded.pts.length >= 20, 'Decoded challenge points missing')
  // Skid mark & slipstream VFX + dispose
  vfx.addSkid(0, 0, 0, 0, 1, 1, 0, 0, 0.64)
  vfx.emitSlipstream(0, 0, 0, 0, 1, 1, 0, true)
  assert.ok(vfx.skidCount >= 2, '3D ground skid marks must populate ring buffer')
  vfx.dispose()
  // New v1.6 handcrafted landmarks & audio cues
  for (const fn of ['buildJiaoSan', 'buildFutureLibrary', 'buildBuptGym']) {
    assert.equal(typeof lmMod[fn], 'function', 'landmarks.js must export ' + fn)
  }
  for (const fn of ['surfaceAudio', 'revCountdown', 'haptic']) {
    assert.equal(typeof audioMod[fn], 'function', 'audio.js must export ' + fn)
  }
  for (const k of ['whoosh', 'throwLeaf', 'shutter']) audioMod.sound(k)
  for (const id of ['weather', 'challengeBanner', 'photoBar', 'photoFilter', 'photoSnap', 'photoExit']) {
    assert.ok(new RegExp(`id=["']${id}["']`).test(html), 'Missing v1.6 DOM id in index.html: #' + id)
  }
  assert.ok(builtSizeMb < 2.0, 'Compressed road textures must slim single-file bundle under 2.0 MB, got ' + builtSizeMb.toFixed(2) + ' MB')
  console.log('UI-TEST Phase 10 (v1.6) PASSED | Slim bundle:', builtSizeMb.toFixed(2), 'MB')

  // === Phase 11 (v1.7): BUPT Remodeled Vehicles, Startup Loading Shutter Cut-In & Zero-Wait Race Cut-In ===
  for (const id of [
    'loadTop', 'loadBot', 'loadSeam', 'loadSeamLit', 'loadCutBanner', 'loadPanel', 'loadSegs', 'loadPct', 'loadPhase',
    'raceCutIn', 'ciNumBg', 'ciImg', 'ciKicker', 'ciName', 'ciLine', 'ciTrack', 'ciMode'
  ]) {
    assert.ok(new RegExp(`id=["']${id}["']`).test(html), 'Missing v1.7 DOM id in index.html: #' + id)
  }
  assert.ok(!/#raceCutIn[^{]*\{[^}]*backdrop-filter/i.test(css), '#raceCutIn must NOT use backdrop-filter')
  // Verify 3-beat countdown camera sweep progression + reducedMotion instant exit
  const beatCam = makeCam()
  const b1 = camMod.applyCountdownSweep(beatCam, { count: 2.7, me: fakeMe }, cSweep, 0, false, false)
  const p1 = beatCam.position.toArray()
  const b2 = camMod.applyCountdownSweep(beatCam, { count: 1.95, me: fakeMe }, cSweep, 0, false, false)
  const b3 = camMod.applyCountdownSweep(beatCam, { count: 1.35, me: fakeMe }, cSweep, 0, false, false)
  const p3 = beatCam.position.toArray()
  const bEnd = camMod.applyCountdownSweep(beatCam, { count: 0.9, me: fakeMe }, cSweep, 0, false, false)
  const bRm = camMod.applyCountdownSweep(beatCam, { count: 2.7, me: fakeMe }, cSweep, 0, false, true)
  assert.equal(b1.beat, 1); assert.equal(b2.beat, 2); assert.equal(b3.beat, 3)
  assert.equal(bEnd.sweeping, false); assert.equal(bRm.sweeping, false)
  const camTravel = Math.hypot(p3[0] - p1[0], p3[1] - p1[1], p3[2] - p1[2])
  assert.ok(camTravel > 2.5, 'Multi-beat countdown sweep must travel cleanly across hero angles, got ' + camTravel.toFixed(2))
  // Verify menuCam.kickFov & new Cut-in SFX cues
  mc.kickFov(9)
  const afterKick = mc.update(cam0, 0.016, 4.0, { c: c0, index: 0, who: 0, mode: 0, vehicleObj: veh0, portrait: false, stage: 'hub', selectedAt: 1.0, forceWave: null, reducedMotion: false })
  assert.ok(Number.isFinite(afterKick.fov))
  const preCutOsc = createdOsc.length
  audioMod.sound('shutterReveal')
  audioMod.sound('cutInSlash')
  assert.ok(createdOsc.length > preCutOsc + 4, 'shutterReveal and cutInSlash SFX must synthesize oscillators')
  console.log('UI-TEST Phase 11 (v1.7) PASSED | Multi-beat travel:', camTravel.toFixed(2), 'm')
})().catch(e => { console.error(e); process.exit(1) })
