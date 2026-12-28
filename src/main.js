import { T, course, courseDefs, PI, sin, cos, abs, clamp, min, mix, wrap, maps } from './core/engine'
import { scenery } from './world/world'
import { racetrack } from './world/track'
import { kart } from './entities/kart'
import { vehicle } from './entities/bike'
import { race, fmt, items, itemMeta, driverMeta, vehicleMeta, DRIFT_TIERS } from './core/race'
import { activate, mute, toggleBgm, isBgmOn, sound, motor, driftAudio, surfaceAudio, revCountdown, bgm, menuBgm } from './audio/audio'
import { UI_ICONS, ITEM_ICON_KEYS, cleanLabel, stripNoticeEmoji, campusCode, formatRank, computeLiveDelta, formatLapDelta, buildBaseMap, drawMinimap } from './ui/ui-assets'
import { MENU_STAGES, createMenuCamera, applyCountdownSweep, updatePodiumCam } from './ui/menu-cam'
import { createMenuFx } from './ui/menu-fx'
import { DIFFICULTIES, WEATHERS, createCupSession, getMedalTargets, evaluateMedal, buildBenchmarkGhost, encodeChallengeCode, decodeChallengeCode, loadRecord, saveRecord, loadSavedGhost, saveGhostRun } from './ui/progression'
import { ACHIEVEMENTS, loadUnlocked, unlockAchievement, hasSeenTip, markTipSeen, renderShareCardCanvas } from './ui/achievements'

const $ = id => document.getElementById(id)
const show = (id, on) => $(id).classList.toggle('off', !on)
const cam = new T.PerspectiveCamera(49, 1, 0.13, 1400)
const cam2 = new T.PerspectiveCamera(49, 1, 0.13, 1400)
let renderer
try {
  renderer = new T.WebGLRenderer({ canvas: $('game'), antialias: true, alpha: false, powerPreference: 'high-performance' })
} catch (e) {
  $('loading').innerText = '需要开启浏览器硬件加速，请使用新版 Chrome 或 Edge 打开'
  throw e
}
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap

const menuCam = createMenuCamera()
const menuFx = createMenuFx()
const reducedMotionQuery = matchMedia('(prefers-reduced-motion: reduce)')
const coarseQuery = matchMedia('(pointer:coarse)')
const isReducedMotion = () => reducedMotionQuery.matches
const driverShouts = new Set(driverMeta.map(d => d.shout))
const ULT_DURS = [3.6, 3.8, 4.2, 4.4, 3.8, 4.0]
const VEH_CUTIN_NAMES = ['鸿雁方程式卡丁', '潮改校园单车', '潮改复古小电驴']
const CUTIN_LINES = [
  '弯道笑到起飞，银杏大道见真章',
  '直道极速天花板，谁才是真奶龙',
  '前方路障与对手，一键全部 P 掉',
  '黄袍加身拼好饭，准时极速必达',
  '小绳头追尾警告，僵硬飞跃过弯',
  '紫金 24 号爆发，曼巴时刻降临'
]
const WATERMARKS = {
  hub: ['BUPT KART', 'CAMPUS GRAND PRIX'],
  driver: ['DRIVER', 'SELECT YOUR RACER'],
  machine: ['MACHINE', 'CHASSIS & TELEMETRY'],
  circuit: ['CIRCUIT', 'CAMPUS TRACK & RULES'],
  archives: ['ARCHIVES', 'SKILLS & ITEMS DATA']
}

let mode = 0, gameMode = 0, hazardsOn = true, difficulty = 1, weather = 0, cup = null, friendChallenge = null, who = 0, p2Who = 1, p2Mode = 0, index = 0
let photoYaw = 0.6, photoPitch = 0.28, photoDist = 5.6, photoFilterIdx = 0, photoDrag = null
let state = 'menu', menuStage = 'hub', archiveOrigin = 'hub', archiveTab = 0, hubFocus = 0, wasSplitRender = false
let lastSplitViewport = { active: false, scissorTest: false, w: 0, h: 0, halfH: 0, p1: null, p2: null }
let runs, world, c, courseArt, track, view = 0, now = 1, last = performance.now()
let keys = {}, messageTime = 0, best = 0, ratio = 1
let fx = $('fx').getContext('2d'), envs = [], titles = [], text = '', portrait = false
let avatarUrls = [], cutInUrls = [], forceWave = null, finishTimer = 0, confetti = []
let autoGas = coarseQuery.matches, gpPrev = { item: false, ult: false, view: false, pause: false, horn: false }, gpRear = false
let selectedAt = 0, prevUltActive = false, ultRibbonTimer = 0, cutInState = 'off', switchingTrack = false
let userGestured = false, endElapsed = 0, deltaTimer = 0, prevLapCount = 0, lastSharePayload = null
let lastMenuCamState = { stage: 'hub', pos: [0, 0, 0], look: [0, 0, 0], fov: 49 }
const loadSegNodes = [...$('loadSegs').children]
const nextFrame = () => new Promise(r => requestAnimationFrame(r))
const waitMs = ms => new Promise(r => setTimeout(r, ms))

const drivers = driverMeta.map(d => d.id)
const vehicleBtns = [...$('vehicles').children]
const p2VehBtns = [...$('p2Vehicles').children]
const modeBtns = [...$('modes').children]
const hazardBtns = [...$('hazardsToggle').children]
const diffBtns = [...$('difficulty').children]
const weatherBtns = [...$('weather').children]
const hubBtns = [...document.querySelectorAll('#st-hub .hub-item')]
const arcTabBtns = [...$('arcTabs').children]
const dockSegBtns = [...document.querySelectorAll('#loadoutDock .dock-seg')]

// Populate static inline SVG icons & segmented bars
$('full').innerHTML = UI_ICONS.fullscreen
$('pause').innerHTML = UI_ICONS.pause
$('prev').innerHTML = UI_ICONS.prev
$('next').innerHTML = UI_ICONS.next
$('p2Prev').innerHTML = UI_ICONS.prev
$('p2Next').innerHTML = UI_ICONS.next
for (const btn of document.querySelectorAll('.backBtn')) btn.innerHTML = UI_ICONS.back + '<span>' + btn.textContent + '</span>'
for (let s = 0; s < 3; s++) $('vseg' + s).innerHTML = '<i></i>'.repeat(12)
$('rpmSegs').innerHTML = '<i></i>'.repeat(10)
const rpmNodes = [...$('rpmSegs').children]

const playUi = key => { activate(); sound(key) }
const loadGhost = () => loadSavedGhost(index, mode)
const saveGhost = rec => saveGhostRun(index, mode, who, rec)

function restoreFullViewport() {
  const w = innerWidth, h = innerHeight
  renderer.setScissorTest(false)
  renderer.setViewport(0, 0, w, h)
  cam.aspect = w / Math.max(1, h)
  cam.updateProjectionMatrix()
  wasSplitRender = false
  lastSplitViewport = { active: false, scissorTest: false, w, h, halfH: Math.floor(h / 2), p1: null, p2: null }
}

function resize() {
  const w = innerWidth, h = innerHeight
  portrait = w < h
  ratio = Math.min(window.devicePixelRatio, 1.65, Math.sqrt(2200000 / w / h))
  renderer.setPixelRatio(ratio)
  renderer.setSize(w, h, false)
  restoreFullViewport()
  $('fx').width = w
  $('fx').height = h
}

function avatar(id) {
  const a = new T.Scene()
  kart(a, id)
  a.add(new T.HemisphereLight(0xe8f7ff, 0x16387a, 2.35))
  const key = new T.DirectionalLight(0xffffff, 2.05)
  key.position.set(3, 5, 4)
  const rim = new T.DirectionalLight(0x38ecff, 1.65)
  rim.position.set(-3.2, 3.4, -2.5)
  a.add(key, rim)
  const cc = new T.PerspectiveCamera([22, 29, 28, 31, 29, 28][id], 1, 0.1, 10)
  cc.position.set(0.62, 2.06, 2.68)
  cc.lookAt(0, [1.96, 1.804, 2.085, 2.14, 2.00, 2.03][id], 0.1)
  a.background = new T.Color(0x0a255e)
  renderer.setSize(174, 174, false)
  renderer.render(a, cc)
  avatarUrls[id] = renderer.domElement.toDataURL()
  $(drivers[id]).querySelector('img').src = avatarUrls[id]
}

function ensureCutInPortrait(id) {
  if (cutInUrls[id]) return cutInUrls[id]
  const a = new T.Scene()
  kart(a, id, true)
  a.add(new T.HemisphereLight(0xdcf5ff, 0x0b265c, 2.2))
  const key = new T.DirectionalLight(0xffffff, 2.35)
  key.position.set(2.8, 4.4, 3.6)
  const rim = new T.DirectionalLight(0x00eeff, 3.1)
  rim.position.set(-3.2, 2.8, -1.8)
  a.add(key, rim)
  const cc = new T.PerspectiveCamera([23, 28, 27, 30, 28, 27][id], 320 / 180, 0.1, 12)
  cc.position.set(0.84, 1.98, 2.66)
  cc.lookAt(0.04, [1.88, 1.75, 2.00, 2.02, 1.92, 1.95][id], 0.10)
  a.background = new T.Color(0x06194a)
  renderer.setPixelRatio(1)
  renderer.setSize(320, 180, false)
  renderer.render(a, cc)
  cutInUrls[id] = renderer.domElement.toDataURL()
  renderer.setPixelRatio(ratio)
  renderer.setSize(innerWidth, innerHeight, false)
  return cutInUrls[id]
}

function setLoadingProgress(pct, phaseTxt) {
  const p = clamp(Math.round(pct), 0, 100)
  const lit = Math.round((p / 100) * loadSegNodes.length)
  loadSegNodes.forEach((n, idx) => n.classList.toggle('on', idx < lit))
  $('loadPct').textContent = String(p).padStart(2, '0') + '%'
  if (phaseTxt) $('loadPhase').textContent = phaseTxt
  const seam = $('loadSeamLit')
  if (seam) seam.style.strokeDashoffset = (106 * (1 - p / 100)).toFixed(1)
}

function prepareRaceCutIn(kickerMode) {
  const d = driverMeta[who]
  $('ciImg').src = ensureCutInPortrait(who) || avatarUrls[who] || ''
  $('ciNumBg').textContent = d.num
  $('ciKicker').textContent = d.num + ' // ' + (VEH_CUTIN_NAMES[mode] || vehicleMeta[mode].name)
  $('ciName').textContent = d.name
  $('ciLine').textContent = CUTIN_LINES[who] || d.skill
  $('ciTrack').textContent = campusCode(c)
  $('ciMode').textContent = kickerMode
}

function syncRaceCutIn(countVal) {
  const el = $('raceCutIn'), hudEl = $('hud')
  const next = countVal > 1.96 ? 'in' : countVal > 1.80 ? 'out' : 'off'
  if (next === cutInState) return
  cutInState = next
  if (next === 'off') {
    el.classList.add('off')
    el.classList.remove('in', 'out')
    hudEl.classList.remove('cutin-active')
  } else {
    el.classList.remove('off', next === 'in' ? 'out' : 'in')
    el.classList.add(next)
    hudEl.classList.toggle('cutin-active', next === 'in' || countVal > 1.90)
  }
}

function getRecord() {
  const recMode = gameMode === 2 ? 0 : gameMode
  best = gameMode >= 3 ? 0 : loadRecord(index, recMode, mode)
  const targets = getMedalTargets(c, mode)
  const med = best ? evaluateMedal(best, targets) : null
  const hasFriend = gameMode === 1 && friendChallenge && friendChallenge.track === index && friendChallenge.mode === mode
  const hasGhost = gameMode === 1 && !!loadGhost()
  const modeTag = gameMode === 4
    ? `2P SPLIT / P1 ${driverMeta[who].name} vs P2 ${driverMeta[p2Who].name}`
    : gameMode === 3
    ? '6 车末位淘汰赛 / 存活决胜'
    : gameMode === 2
    ? '4 站双校区杯赛'
    : gameMode === 1
    ? (hasFriend ? `好友幽灵挑战 (${fmt(friendChallenge.time)})` : hasGhost ? '单人计时赛（个人幽灵就绪）' : '单人计时赛（基准幽灵就绪）')
    : '6 车竞速赛'
  const medalTxt = med && med.tier !== 'none' ? ` [${med.label.split(' ')[0]}]` : ''
  $('record').textContent = gameMode === 3
    ? modeTag + ' / 20s 热身 + 每 15s 淘汰末位'
    : gameMode === 4
    ? c.laps + ' 圈 / ' + modeTag
    : c.laps + ' 圈 / ' + (best ? '最佳 ' + fmt(best) + medalTxt : modeTag) + ' / 金牌 ' + fmt(targets.gold)
  show('challengeBanner', !!friendChallenge)
  if (friendChallenge) {
    $('challengeTxt').textContent = `好友挑战：${cleanLabel(courseDefs[friendChallenge.track].name)} / ${vehicleMeta[friendChallenge.mode].name} / ${fmt(friendChallenge.time)}`
  }
}

function triggerWipe() {
  if (isReducedMotion()) return
  const w = $('waterWipe')
  w.classList.remove('go')
  void w.offsetWidth
  w.classList.add('go')
}

function updateMenuCam(dt) {
  if (!c || !titles[mode * drivers.length + who]) return
  lastMenuCamState = menuCam.update(cam, dt, now, {
    c, index, who, mode, vehicleObj: titles[mode * drivers.length + who],
    portrait, stage: menuStage, selectedAt, forceWave, reducedMotion: isReducedMotion()
  })
}

function renderMenuFx(dt, stage = menuStage) {
  menuFx.render(fx, innerWidth, innerHeight, dt, now, { stage, night: !!c?.night, reducedMotion: isReducedMotion() })
}

function resetRunUi() {
  finishTimer = 0
  endElapsed = 0
  deltaTimer = 0
  prevLapCount = 0
  confetti = []
  prevUltActive = false
  ultRibbonTimer = 0
  cutInState = 'off'
  $('raceCutIn').classList.add('off')
  $('raceCutIn').classList.remove('in', 'out')
  $('hud').classList.remove('cutin-active', 'split-mode')
  $('ultRibbon').classList.remove('show')
  $('ultAura').classList.remove('on', 'elim-danger')
  $('elimHud').classList.remove('danger')
  $('splitKeysHint').classList.remove('fade')
  show('elimHud', false)
  show('splitHud', false)
  show('splitGrace', false)
  $('draftBar').classList.remove('on', 'bus')
  $('draftFill').style.width = '0%'
  $('itemFill').style.width = '0%'
  show('delta', false)
  show('launchCue', false)
  show('gridIntro', false)
}

function syncP2Setup() {
  show('p2Setup', gameMode === 4)
  const d2 = driverMeta[p2Who]
  if ($('p2Avatar') && avatarUrls[p2Who]) $('p2Avatar').src = avatarUrls[p2Who]
  if ($('p2DriverName')) $('p2DriverName').textContent = d2.num + ' ' + d2.name
  p2VehBtns.forEach((btn, j) => btn.classList.toggle('sel', p2Mode === j))
}

function syncHubFocus() {
  hubBtns.forEach((btn, i) => btn.classList.toggle('focus', i === hubFocus))
}

function syncMenuSummary() {
  const d = driverMeta[who], v = vehicleMeta[mode]
  const cleanName = cleanLabel(c.name), cleanTitle = cleanLabel(c.title)
  const modeShort = gameMode === 4 ? '2P SPLIT' : gameMode === 3 ? '淘汰赛' : gameMode === 2 ? '4站杯赛' : gameMode === 1 ? '计时赛' : '竞速赛'
  const diffShort = DIFFICULTIES[difficulty]?.name || '校队'
  $('hubDriverMeta').textContent = d.num + ' ' + d.name
  $('hubVehMeta').textContent = v.name
  $('hubTrackMeta').textContent = gameMode === 4 ? `${cleanName} / 2P SPLIT` : `${cleanName} / ${modeShort} / ${diffShort}`
  $('dockDriver').textContent = d.name + ' ' + d.num
  $('dockVeh').textContent = v.name
  $('dockTrack').textContent = gameMode === 4 ? `${cleanName} / 2P SPLIT` : cleanName
  $('clockEn').textContent = campusCode(c)
  $('clockZh').textContent = cleanName + ' / ' + cleanTitle
}

function renderArchives(tab = 0) {
  archiveTab = tab
  arcTabBtns.forEach((b, i) => b.classList.toggle('sel', i === tab))
  const body = $('arcBody')
  if (tab === 0) {
    body.innerHTML = '<div class="arc-grid">' + driverMeta.map((d, i) =>
      `<div class="card"><img src="${avatarUrls[i]}" alt="${d.name}"><div><h3>${d.name} <span class="tag">${d.num} ${d.role}</span></h3><div class="skillTag">大招：${d.skill}</div><p class="pas">被动：${d.passive}</p><p>${d.desc}</p></div></div>`
    ).join('') + '</div>'
  } else if (tab === 1) {
    body.innerHTML = '<div class="arc-grid">' + itemMeta.map((it, i) =>
      `<div class="card"><div class="ic" style="background:${it.color}">${UI_ICONS[ITEM_ICON_KEYS[i + 1]]}</div><div><h3>${it.name} <span class="tag">${it.tag}</span></h3><p>${it.desc}</p></div></div>`
    ).join('') + '</div>'
  } else if (tab === 2) {
    body.innerHTML =
      `<div class="arc-grid two">` +
      `<div class="card"><div class="ic" style="background:#0f4be6">${UI_ICONS.bus}</div><div><h3>校园机关、邮猫与近道</h3><p><b>赛前可自由开关【机关开 / 机关关】</b>：快递无人车会变道巡航；紧跟蓝色北邮校车可触发 1.6x 巨型尾流；文明礼让过街<b>北邮邮猫</b>可获撸猫好运与大招充能。<br><b>隐藏近道与金银杏币</b>：每条赛道含 1 处草坪近道、1 处内弯跳台，沿弯心收集 8 枚金银杏币最高提升 +8% 极速。</p></div></div>` +
      `<div class="card"><div class="ic" style="background:#0a6ec2">${UI_ICONS.flag}</div><div><h3>漂移、尾挂防御与手柄</h3><p>过弯按住 <b>空格</b> 漂移蓄出青/橙/紫三段涡轮；倒计时 <b>2 到 1</b> 踩油门触发完美起步；持有银杏落叶堆时自动<b>车尾挂载抵挡一次 404 信号弹</b>。<br>按住 <b>B / R</b> 回头观察后方车流；支持桌面 <b>Gamepad 手柄</b> 与 4 站双校区积分杯。</p></div></div>` +
      `</div>` +
      `<div class="arc-keys"><b>单人：</b><b>W / ↑</b> 加速 &nbsp; <b>S / ↓</b> 刹车 &nbsp; <b>A D / ← →</b> 转向 &nbsp; <b>空格</b> 漂移（单车兔跳） &nbsp; <b>E</b> 道具 &nbsp; <b>Q / F</b> 大招 &nbsp; <b>B / R</b> 向后看 &nbsp; <b>H</b> 鸣笛/车铃 &nbsp; <b>C</b> 视角 &nbsp; <b>M/N</b> 静音/配乐 &nbsp; <b>Esc</b> 暂停<br><b>双人分屏：</b><b>P1</b> WASD + Space/LShift 漂移 + E 道具 + Q 大招 &nbsp;|&nbsp; <b>P2</b> 方向键 + RShift/小键盘0 漂移 + Enter/句号 道具 + 斜杠/RCtrl 大招</div>`
  } else {
    const unlocked = loadUnlocked()
    const pct = Math.round((unlocked.size / ACHIEVEMENTS.length) * 100)
    body.innerHTML =
      `<div class="ach-summary"><span>北邮车手生涯解锁：<b>${unlocked.size} / ${ACHIEVEMENTS.length}</b></span><div class="ach-bar"><i style="width:${pct}%"></i></div><span>${pct}%</span></div>` +
      '<div class="arc-grid">' + ACHIEVEMENTS.map(a => {
        const ok = unlocked.has(a.id)
        return `<div class="card ${ok ? 'ach-unlocked' : 'ach-locked'}"><div class="ic" style="background:${ok ? '#d99a08' : '#183468'}">${ok ? UI_ICONS.medal : UI_ICONS.flag}</div><div><h3>${a.name} <span class="tag">${ok ? '已解锁' : a.tag}</span></h3><p>${a.desc}</p></div></div>`
      }).join('') + '</div>'
  }
}

function setMenuStage(next, { silent = false, instant = false } = {}) {
  if (!MENU_STAGES.includes(next)) return
  const changed = menuStage !== next
  menuStage = next
  const menuEl = $('menu')
  MENU_STAGES.forEach(st => {
    menuEl.classList.toggle('stage-' + st, st === next)
    $('st-' + st).classList.toggle('active', st === next)
  })
  const [wmMain, wmSub] = WATERMARKS[next]
  $('menuWatermark').innerHTML = wmMain + '<small>' + wmSub + '</small>'

  const isArch = next === 'archives'
  show('loadoutDock', !isArch)
  show('footer', !isArch)
  dockSegBtns.forEach(btn => {
    const on = btn.dataset.jump === next
    btn.classList.toggle('active', on)
    btn.setAttribute('aria-current', on ? 'page' : 'false')
  })
  if (isArch) {
    $('arcBackBtn').querySelector('span').textContent = archiveOrigin === 'pause' ? '返回暂停菜单 [ESC]' : '返回主菜单 [ESC]'
    renderArchives(archiveTab)
  }
  if (next === 'driver') selectedAt = now
  if (next === 'circuit' && c) mini('courseMap', false)

  menuEl.scrollTop = 0
  menuEl.scrollLeft = 0
  if (instant || location.hash === '#qa') menuCam.snap()
  if (changed && !instant) { triggerWipe(); menuFx.pulse(0.32, 0.50) }
  if (changed && !silent) { playUi('uiWipe'); sound(next === 'hub' ? 'uiBack' : 'uiConfirm') }
  if (state === 'menu') updateMenuCam(0.016)
}

function load(i) {
  index = i
  if (!envs[i]) {
    const scene = new T.Scene(), courseData = course(i)
    envs[i] = {
      scene, courseData,
      art: scenery(scene, courseData, () => {
        if (state === 'race' || state === 'celebrate' || state === 'end' || state === 'photo' || (state === 'menu' && userGestured)) sound('firework')
      }),
      road: racetrack(scene, courseData),
      showcase: [],
      baseMap: buildBaseMap(courseData, maps)
    }
  }
  const e = envs[i]
  world = e.scene; c = e.courseData; track = e.road; courseArt = e.art; titles = e.showcase
  track.p.visible = true
  courseArt.setWeather?.(weather)
  choose(who, true)

  $('courseName').textContent = cleanLabel(c.name)
  const timeIcon = c.night ? UI_ICONS.night : (c.campus === 1 ? UI_ICONS.sunset : UI_ICONS.day)
  const timeTxt = c.night ? '夜赛' : (c.campus === 1 ? '晚霞' : '白昼')
  $('trackBadges').innerHTML =
    `<span class="t-badge">${timeIcon}${timeTxt}</span>` +
    (c.reverse ? `<span class="t-badge">${UI_ICONS.reverse}逆环</span>` : '')
  $('stats').textContent = cleanLabel(c.title) + ' / ' + (c.length / 1000).toFixed(2) + ' km'
  getRecord()
  mini('courseMap', false)
  syncMenuSummary()
  menuCam.snap()
  if (userGestured && state === 'menu') menuBgm(true, !!c.night)
}

function choose(i, silent = false) {
  selectedAt = now
  who = i
  drivers.forEach((id, j) => $(id).classList.toggle('sel', j === i))
  vehicleBtns.forEach((btn, j) => btn.classList.toggle('sel', mode === j))
  modeBtns.forEach((btn, j) => btn.classList.toggle('sel', gameMode === j))
  hazardBtns.forEach((btn, j) => btn.classList.toggle('sel', (j === 0) === hazardsOn))
  diffBtns.forEach((btn, j) => btn.classList.toggle('sel', difficulty === j))
  weatherBtns.forEach((btn, j) => btn.classList.toggle('sel', weather === j))
  courseArt?.setWeather?.(weather)

  const d = driverMeta[i], vm = vehicleMeta[mode]
  $('skillName').textContent = '《' + d.skill + '》'
  $('driverPassive').textContent = '被动：' + d.passive
  $('driverDesc').textContent = d.desc
  vm.bars.forEach((val, idx) => {
    const lit = Math.round((val / 100) * 12)
    ;[...$('vseg' + idx).children].forEach((seg, k) => seg.classList.toggle('lit', k < lit))
  })
  $('vehPerk').textContent = vm.short + ' / ' + vm.perk

  titles.forEach(b => (b.root.visible = false))
  const key = mode * drivers.length + i
  if (!titles[key]) titles[key] = vehicle(world, i, true, mode)
  titles[key].root.visible = true
  syncP2Setup()
  if (c) syncMenuSummary()
  if (!silent) { playUi('uiNav'); menuFx.pulse(0.28, 0.48) }
}

const mini = (id, live) => drawMinimap($(id), envs[index].baseMap, c, live ? runs : null)
const notify = str => { text = str; messageTime = 1.85 }
const raceNotify = str => {
  if (driverShouts.has(str)) return
  const clean = stripNoticeEmoji(str)
  if (clean) notify(clean)
}
const awardAch = id => {
  const got = unlockAchievement(id)
  if (got && location.hash !== '#qa') {
    notify('成就解锁：' + got.name)
    sound('medal')
  }
}
const maybeTip = (tipId, msg) => {
  if (location.hash === '#qa' || hasSeenTip(tipId) || messageTime > 0.2) return
  markTipSeen(tipId)
  notify(msg)
}

function chaseCar(camera, k, dt, playerIdx = 0) {
  const isSplit = !!runs.splitScreen
  const lookBack = !isSplit && !!(keys.KeyB || keys.KeyR || gpRear)
  const vIdx = isSplit ? 0 : view
  const behind = [5.7, 8.8, 3.15][vIdx], height = [3.10, 5.42, 0.72][vIdx]
  let a = lookBack ? c.at(k.s + 5.6, k.d * 0.88) : c.at(k.s - behind, k.d * 0.88)
  let target = lookBack ? c.at(k.s - 12, k.d * 0.74) : c.at(k.s + 5 + k.v * 0.094, k.d * 0.77)
  const hidden = []
  if (!lookBack) {
    for (const other of runs.cars) {
      if (other !== k && other.model.root.visible) {
        const gap = wrap(k.s - other.s, c.length)
        if (gap < behind + 1.45 && gap > 1.22 && abs(other.d - k.d) < (vIdx === 2 ? 4.2 : 3.2)) {
          other.model.root.visible = false
          hidden.push(other)
        }
      }
    }
    if (vIdx === 2) {
      a = c.at(k.s - behind, k.d - 1.7)
      target = c.at(k.s + 3.6, k.d - 0.88)
    }
  }
  const imp = runs.getCameraImpulse ? runs.getCameraImpulse(playerIdx) : { x: 0, y: 0, roll: 0, fov: 0 }
  const baseFov = isSplit ? 64 : (portrait ? 76 : [60, 55, 69][vIdx])
  const f = baseFov + k.v * 0.155 + (k.boost || k.ult > 0 ? 6.5 : 0) + imp.fov
  camera.fov = mix(camera.fov, f, min(1, dt * 6))
  camera.updateProjectionMatrix()
  const vehM = typeof k.vehMode === 'number' ? k.vehMode : mode
  const rise = vehM && vIdx !== 2 ? 0.47 : 0
  camera.position.set(a.x + imp.x, a.y + height + rise + k.road.shake * (vIdx === 2 ? 1 : 0.68) + Math.max(0, k.model.p.position.y) * 0.42 + imp.y, a.z)
  camera.lookAt(target.x, target.y + rise + (vIdx === 2 ? 0.84 : 0.97) + Math.max(0, k.model.p.position.y) * 0.22, target.z)
  camera.rotateZ(-k.turn * 0.028 + k.model.p.rotation.z * 0.059 + k.road.roll * 0.14 + imp.roll)
  return hidden
}

function chase(dt) {
  return chaseCar(cam, runs.me, dt, 0)
}

function updateHudTelemetry(k, dt) {
  const t = runs.elapsed
  const isElim = !!runs.elimination
  const lap = isElim ? (Math.floor(Math.max(0, k.s) / c.length) + 1) : clamp(Math.floor(k.s / c.length) + 1, 1, c.laps)
  const rk = formatRank(k.rank, runs.timeTrial, isElim ? runs.elimAlive : 6)
  $('position').innerHTML = `<span class="rk-num">${rk.main}</span><span class="rk-ord">${rk.suffix}</span><span class="rk-sub">${rk.sub}</span>`
  $('lap').textContent = isElim ? ('LAP ' + lap) : ('LAP ' + lap + '/' + c.laps)
  $('time').textContent = fmt(t)

  show('elimHud', isElim)
  if (isElim) {
    $('elimAlive').textContent = `存活 ${runs.elimAlive}/6`
    $('elimTime').textContent = `淘汰 ${Math.max(0, runs.elimTimer).toFixed(1)}s`
    $('elimHud').classList.toggle('danger', !!runs.elimDanger)
  } else {
    $('elimHud').classList.remove('danger')
  }

  deltaTimer -= dt
  if (deltaTimer <= 0) {
    deltaTimer = 0.12
    const dl = computeLiveDelta(runs), dEl = $('delta')
    show('delta', !!dl.text)
    if (dl.text) {
      dEl.textContent = dl.text
      dEl.classList.toggle('ahead', dl.tone === 'ahead')
      dEl.classList.toggle('behind', dl.tone === 'behind')
    }
  }

  if (runs.lapTimes.length > prevLapCount) {
    prevLapCount = runs.lapTimes.length
    if (prevLapCount === c.laps - 1 && c.campus === 1 && !runs.ended) {
      courseArt.ringJiaziBell?.()
      sound('jiaziBell')
      notify('甲子钟鸣响！最后一圈全力冲刺！')
    }
    if (prevLapCount >= 2 && !runs.ended) {
      const ld = formatLapDelta(runs.lapTimes)
      if (ld) notify((prevLapCount === c.laps - 1 ? '最后一圈' : ('第 ' + (prevLapCount + 1) + ' 圈')) + ' / 较上圈 ' + ld)
    }
  }

  const kmh = Math.round(k.v * 3.6)
  $('km').textContent = kmh
  $('coinHud').textContent = k.coins > 0 ? `+${k.coins}%` : ''
  const litRpm = clamp(Math.round(kmh / 14.5), 0, 10)
  for (let i = 0; i < 10; i++) {
    rpmNodes[i].classList.toggle('on', i < litRpm && i < 8)
    rpmNodes[i].classList.toggle('hi', i < litRpm && i >= 8)
  }

  const draftVal = Math.max(0, k.draft || 0, k.busDraft || 0)
  $('draftBar').classList.toggle('on', draftVal > 0.04)
  $('draftBar').classList.toggle('bus', (k.busDraft || 0) > (k.draft || 0) && (k.busDraft || 0) > 0.04)
  $('draftFill').style.width = clamp(draftVal * 100, 0, 100) + '%'

  $('charge').style.width = clamp(100 * k.drift / 2.0, 0, 100) + '%'
  $('charge').style.background = k.drift > DRIFT_TIERS[2] ? '#c86bff' : k.drift > DRIFT_TIERS[1] ? '#ffba1a' : k.drift >= DRIFT_TIERS[0] ? '#00e5ff' : '#ffffff'

  show('item', !runs.timeTrial)
  show('tItem', !runs.timeTrial)
  if (!runs.timeTrial) {
    const rolling = k.rolling > 0, spinIdx = 1 + (Math.floor(now * 16) % 7)
    const iconIdx = rolling ? spinIdx : k.bullet > 0 ? 6 : k.item ? k.item : k.shield ? 2 : 0
    $('itemIc').innerHTML = UI_ICONS[ITEM_ICON_KEYS[iconIdx]]
    $('itemTxt').innerHTML = rolling
      ? items[spinIdx]
      : k.bullet > 0 ? ('校车护航 ' + k.bullet.toFixed(1) + 's')
      : k.item ? (items[k.item] + '<span class="key-hint"> [E]</span>')
      : k.shield ? ('防火墙 ' + Math.ceil(k.shield) + 's')
      : '道具'
    const itemReady = !!k.item || rolling || k.bullet > 0
    $('item').classList.toggle('ready', itemReady)
    $('tItem').classList.toggle('ready', itemReady)
    $('itemFill').style.width = clamp(k.bullet > 0 ? (k.bullet / 4.0) * 100 : k.shield > 0 ? (k.shield / 6.5) * 100 : 0, 0, 100) + '%'
  }

  const ready = k.energy >= 100 && k.ult <= 0, active = k.ult > 0
  if (active && !prevUltActive) {
    const d = driverMeta[k.id]
    $('ultRibbonTxt').textContent = d.name + ' // ' + d.skill
    $('ultRibbon').classList.add('show')
    ultRibbonTimer = 0.95
    sound('ultChime')
  }
  prevUltActive = active
  if (ultRibbonTimer > 0 && (ultRibbonTimer -= dt) <= 0) $('ultRibbon').classList.remove('show')
  $('ultAura').classList.toggle('on', active)
  $('ultAura').classList.toggle('elim-danger', !!runs.elimDanger && !active)
  $('ultFill').style.width = clamp(active ? (k.ult / (ULT_DURS[k.id] || 4.0)) * 100 : k.energy, 0, 100) + '%'
  $('ultBtn').classList.toggle('ready', ready)
  $('ultBtn').classList.toggle('active', active)
  $('tUlt').classList.toggle('ready', ready || active)
  $('ultTxt').textContent = active ? ('生效中 ' + k.ult.toFixed(1) + 's') : ready ? '大招就绪 [Q]' : ('大招 ' + Math.floor(k.energy) + '%')

  $('big').textContent = runs.count > 0 ? Math.ceil(runs.count) : t < 0.72 ? 'GO!' : ''
  syncRaceCutIn(runs.count)
  if (cutInState === 'out' && runs.count <= 1.92) $('hud').classList.remove('cutin-active')
  const showLaunch = runs.count > 0
  show('launchCue', showLaunch)
  if (showLaunch) {
    const early = runs.launchEarly, inWin = !early && runs.count <= 1.75
    $('launchCue').classList.toggle('early', early)
    $('launchCue').classList.toggle('ready', inWin)
    $('launchTxt').textContent = early ? '油门过早' : inWin ? (coarseQuery.matches ? '按住油门 完美起步' : '按住 W 完美起步') : '等待起步窗口'
    $('launchFill').style.width = (early ? 100 : inWin ? clamp(runs.count / 1.75, 0, 1) * 100 : clamp((3 - runs.count) / 1.25, 0, 1) * 100) + '%'
  }
  $('notice').textContent = messageTime > 0 && t > 0.65 ? text : ''

  const ca = runs.cornerAhead, showCorner = runs.count <= 0 && k.v > 12 && abs(ca) > 0.021
  show('cornerWarn', showCorner)
  if (showCorner) {
    $('cornerWarn').textContent = ca < 0 ? (abs(ca) > 0.034 ? '❮❮ 急左弯' : '❮ 左弯') : (abs(ca) > 0.034 ? '急右弯 ❯❯' : '右弯 ❯')
    if (runs.elapsed > 4) maybeTip('drift', '小贴士：入弯长按空格漂移，松开触发三段涡轮加速')
  }
  if (runs.count <= 0 && runs.elapsed > 6) {
    if (runs.nearBus) maybeTip('bus', '小贴士：紧跟蓝色北邮校车车尾可蹭 1.6x 巨型尾流')
    else if (k.item === 4) maybeTip('tailLeaf', '小贴士：银杏叶挂在车尾能自动挡下一次 404 信号弹')
  }
  const warnBlue = runs.incomingBlue, warnRed = runs.incomingShot
  show('missileWarn', warnBlue || warnRed)
  if (warnBlue || warnRed) $('missileWarn').textContent = warnBlue ? '导员锁定 [E]/跳' : '404 来袭 [E]'

  const s = wrap(k.s, c.length)
  let secName = c.sections[0][1]
  for (const [pos, label] of c.sections) if (s >= pos) secName = label
  $('site').innerHTML = '<b>' + campusCode(c).split(' // ')[0] + ' //</b>' + secName

  const showGridIntro = runs.count > 1.0 && location.hash !== '#qa'
  show('gridIntro', showGridIntro)
  show('radarWrap', !showGridIntro)
}

function drawHalfFx(k, y0, h, drawView = 0) {
  const w = innerWidth
  fx.save()
  fx.beginPath(); fx.rect(0, y0, w, h); fx.clip()
  if (k.boost || k.ult > 0 || k.bullet > 0) {
    fx.lineWidth = k.ult > 0 ? 2.4 : 1.8
    fx.strokeStyle = k.ult > 0 ? 'rgba(0,229,255,0.68)' : 'rgba(190,248,255,0.58)'
    fx.beginPath()
    for (let j = 0; j < 44; j++) {
      const ang = j * 13.48, r = 0.39 + wrap(j * 23.28 + now * 2, 0.34), X = cos(ang) * w, Y = sin(ang) * h
      fx.moveTo(w * 0.5 + X * r, y0 + h * 0.44 + Y * r)
      fx.lineTo(w * 0.5 + X * (r + 0.15), y0 + h * 0.44 + Y * (r + 0.15))
    }
    fx.stroke()
  }
  if (drawView !== 2 && (k.drift > 0.12 || k.boost || k.ult > 0)) {
    fx.lineWidth = k.drift > DRIFT_TIERS[2] ? 4.2 : 3
    fx.strokeStyle = k.ult > 0 ? '#00e5ff' : k.boost ? '#7cf7ff' : k.drift > DRIFT_TIERS[2] ? '#c86bff' : k.drift > DRIFT_TIERS[1] ? '#ffba1a' : '#00e5ff'
    for (const side of [-1, 1]) {
      for (let j = 0; j < (k.drift > DRIFT_TIERS[2] ? 16 : 12); j++) {
        const r = wrap(now * 3.4 + j * 0.15, 1)
        const px = w / 2 + side * h * (0.102 + r * (0.085 + 0.04 * sin(j * 132)))
        const py = y0 + h * ((drawView === 1 ? 0.735 : 0.78) + r * 0.19 + 0.04 * sin(j * 26))
        fx.beginPath(); fx.moveTo(px, py); fx.lineTo(px + side * 10, py + 8); fx.stroke()
      }
    }
  }
  fx.restore()
}

function updateRaceFx(k) {
  const w = innerWidth, h = innerHeight
  fx.clearRect(0, 0, w, h)
  if (runs.lightningFlash > 0) {
    fx.fillStyle = `rgba(215,248,255,${(runs.lightningFlash / 0.72) * 0.68})`
    fx.fillRect(0, 0, w, h)
  }
  if (runs.splitScreen && runs.p2) {
    const halfH = Math.floor(h / 2)
    drawHalfFx(runs.me, 0, h - halfH, 0)
    drawHalfFx(runs.p2, h - halfH, halfH, 0)
    return
  }
  drawHalfFx(k, 0, h, view)
}

function updateSplitPlayerHud(prefix, k, idx) {
  if (!k) return
  const d = driverMeta[k.id]
  const lap = clamp(Math.floor(Math.max(0, k.s) / c.length) + 1, 1, c.laps)
  const rk = formatRank(k.rank, false, 6)
  $(prefix + 'Drv').textContent = d.name
  $(prefix + 'Rk').textContent = rk.main + rk.suffix + '/6'
  $(prefix + 'Lap').textContent = 'LAP ' + lap + '/' + c.laps
  $(prefix + 'Spd').textContent = Math.round(k.v * 3.6) + ' KM/H'

  const rolling = k.rolling > 0, spinIdx = 1 + (Math.floor(now * 16) % 7)
  const iconIdx = rolling ? spinIdx : k.bullet > 0 ? 6 : k.item ? k.item : k.shield ? 2 : 0
  $(prefix + 'ItemIc').innerHTML = UI_ICONS[ITEM_ICON_KEYS[iconIdx]]
  const keyTag = idx === 0 ? '[E]' : '[Enter]'
  $(prefix + 'ItemTxt').textContent = rolling
    ? items[spinIdx]
    : k.bullet > 0 ? ('校车 ' + k.bullet.toFixed(1) + 's')
    : k.item ? (items[k.item] + ' ' + keyTag)
    : k.shield ? ('护盾 ' + Math.ceil(k.shield) + 's')
    : '道具'
  $(prefix + 'Item').classList.toggle('ready', !!k.item || rolling || k.bullet > 0)

  const ready = k.energy >= 100 && k.ult <= 0, active = k.ult > 0
  const ultKey = idx === 0 ? '[Q]' : '[/]'
  $(prefix + 'UltFill').style.width = clamp(active ? (k.ult / (ULT_DURS[k.id] || 4.0)) * 100 : k.energy, 0, 100) + '%'
  $(prefix + 'Ult').classList.toggle('ready', ready || active)
  $(prefix + 'UltTxt').textContent = active ? ('大招 ' + k.ult.toFixed(1) + 's') : ready ? ('大招就绪 ' + ultKey) : ('大招 ' + Math.floor(k.energy) + '%')

  const drEl = $(prefix + 'Drift')
  drEl.style.width = clamp(100 * k.drift / 2.0, 0, 100) + '%'
  drEl.style.background = k.drift > DRIFT_TIERS[2] ? '#c86bff' : k.drift > DRIFT_TIERS[1] ? '#ffba1a' : k.drift >= DRIFT_TIERS[0] ? '#00e5ff' : '#ffffff'

  const rawMsg = runs.hasIncomingBlue?.(idx) ? '导员锁定！' : runs.hasIncomingShot?.(idx) ? '404 来袭！' : stripNoticeEmoji(runs.getPlayerNotice?.(idx) || '')
  $(prefix + 'Notice').textContent = runs.elapsed > 0.5 ? rawMsg : ''
}

function updateSplitHud() {
  updateSplitPlayerHud('p1', runs.me, 0)
  updateSplitPlayerHud('p2', runs.p2, 1)
  $('big').textContent = runs.count > 0 ? Math.ceil(runs.count) : runs.elapsed < 0.72 ? 'GO!' : ''
  $('splitKeysHint').classList.toggle('fade', runs.count <= 0 && runs.elapsed >= 4.0)
  const graceOn = runs.splitWinnerFirst >= 0 && !runs.ended
  show('splitGrace', graceOn)
  if (graceOn) {
    const first = runs.splitWinnerFirst === 0 ? 'P1' : 'P2'
    const second = runs.splitWinnerFirst === 0 ? 'P2' : 'P1'
    $('splitGrace').textContent = `${first} 已冲线！${second} 剩余冲线时间 ${Math.max(0, runs.splitGrace).toFixed(1)}s`
  }
}

function hud(dt = 0.016) {
  const k = runs.me
  if (runs.splitScreen) {
    updateSplitHud()
    if (runs.count > 0) {
      revCountdown(!!(keys.KeyW || keys.ArrowUp), runs.launchEarly, mode)
      driftAudio(0, 0)
      surfaceAudio('asphalt', 0, false, false)
    } else {
      const fastK = runs.p2 && runs.p2.v > k.v ? runs.p2 : k
      motor(fastK.v, fastK.boost || fastK.ult > 0 || fastK.bullet > 0, fastK.vehMode)
      const d1 = k.driftDir && !k.jump ? clamp(k.drift / 1.8, 0.25, 1) : 0
      const d2 = runs.p2 && runs.p2.driftDir && !runs.p2.jump ? clamp(runs.p2.drift / 1.8, 0.25, 1) : 0
      driftAudio(Math.max(d1, d2), d2 > d1 ? (runs.p2?.driftTier || 0) : k.driftTier)
      surfaceAudio('asphalt', fastK.v, false, weather === 1)
    }
    if (runs.count <= 0 && state === 'race') bgm(true, runs.finalLap, c.night, c.campus === 1 && !c.night)
    updateRaceFx(k)
    return
  }
  updateHudTelemetry(k, dt)
  mini('map', true)
  if (runs.count > 0) {
    revCountdown(!!(keys.KeyW || keys.ArrowUp), runs.launchEarly, mode)
    driftAudio(0, 0)
    surfaceAudio('asphalt', 0, false, false)
  } else {
    motor(k.v, k.boost || k.ult > 0 || k.bullet > 0, mode)
    driftAudio(k.driftDir && !k.jump ? clamp(k.drift / 1.8, 0.25, 1) : 0, k.driftTier)
    const surf = runs.surfaceState || { type: 'asphalt', off: false }
    surfaceAudio(surf.type, k.v, surf.off, weather === 1)
  }
  if (runs.count <= 0 && state === 'race') bgm(true, runs.finalLap, c.night, c.campus === 1 && !c.night)
  updateRaceFx(k)
}

function start(continueCup = false) {
  activate()
  userGestured = true
  keys = {}
  clearTouchInput()
  closeDialog()
  resetRunUi()
  restoreFullViewport()
  menuBgm(false)
  bgm(false)
  driftAudio(0, 0)
  surfaceAudio('asphalt', 0, false, false)
  if (runs) { runs.dispose?.(); world.remove(runs.p); runs = null }
  if (gameMode === 2) {
    if (!continueCup || !cup || cup.finished) cup = createCupSession(who, mode, difficulty)
    load(cup.trackIndex)
  } else {
    cup = null
  }
  courseArt.setWeather?.(weather)
  titles.forEach(b => (b.root.visible = false))
  const useFriend = gameMode === 1 && friendChallenge && friendChallenge.track === index && friendChallenge.mode === mode
  const ghostToUse = gameMode === 1 ? (useFriend ? friendChallenge : (loadGhost() || buildBenchmarkGhost(c, mode, who))) : null
  const p2Cfg = gameMode === 4 ? { who: p2Who, mode: p2Mode } : null
  runs = race(world, c, track, who, raceNotify, sound, mode, gameMode, ghostToUse, hazardsOn, difficulty, awardAch, weather, p2Cfg)
  runs.place(now, 0.016)
  state = 'race'
  archiveOrigin = 'hub'
  messageTime = 0
  text = ''
  $('notice').textContent = ''
  const diffCode = DIFFICULTIES[difficulty]?.code || '100CC'
  const kickerMode = gameMode === 4 ? `2P SPLIT // ${diffCode}` : gameMode === 3 ? `ELIMINATION // ${diffCode}` : gameMode === 2 && cup ? `CUP ${cup.stage + 1}/${cup.totalStages} // ${diffCode}` : gameMode === 1 ? 'TIME TRIAL' : `6-RACER GP // ${diffCode}`
  $('gridIntro').innerHTML =
    `<div class="gi-kicker">${campusCode(c)} // ${kickerMode}</div>` +
    `<div class="gi-name">${cleanLabel(c.name)}</div>` +
    `<div class="gi-meta">${cleanLabel(c.title)} / ${gameMode === 3 ? '6 车淘汰赛' : c.laps + ' 圈'}</div>`
  cam.fov = 60
  cam2.fov = 64
  show('menu', false); show('hud', true); show('radarWrap', true); show('pause', true); show('campusClock', false)
  $('tools').classList.add('in-race')
  show('cornerWarn', false); show('missileWarn', false)
  if (gameMode === 4) {
    $('hud').classList.add('split-mode')
    show('splitHud', true)
    $('splitKeysHint').classList.remove('fade')
    updateSplitHud()
  } else {
    prepareRaceCutIn(kickerMode)
    syncRaceCutIn(runs.count)
    sound('cutInSlash')
  }
  sound('tick')
  last = performance.now()
}

function home() {
  bgm(false)
  driftAudio(0, 0)
  surfaceAudio('asphalt', 0, false, false)
  exitPhotoMode(false)
  restoreFullViewport()
  cup = null
  resetRunUi()
  if (runs) { runs.dispose?.(); world.remove(runs.p); runs = null }
  closeDialog()
  keys = {}
  clearTouchInput()
  state = 'menu'
  archiveOrigin = 'hub'
  show('menu', true); show('hud', false); show('pause', false); show('campusClock', true)
  $('tools').classList.remove('in-race')
  choose(who, true)
  getRecord()
  hubFocus = 0
  syncHubFocus()
  setMenuStage('hub', { silent: true, instant: true })
  menuFx.reset()
  fx.clearRect(0, 0, innerWidth, innerHeight)
  motor(0)
  if (userGestured) menuBgm(true, !!c?.night)
}

function dialog({ title, watermark = 'BUPT', icon = '', stamp = '', body, buttons, wide = false }) {
  show('modal', true)
  $('dialog').classList.toggle('wide', wide)
  $('dialog').innerHTML =
    `<div class="dlg-wm" aria-hidden="true">${watermark}</div>` +
    `<div class="dlg-head">${icon ? `<span class="ic">${icon}</span>` : ''}<h2>${title}</h2>${stamp ? `<span class="dlg-stamp">${stamp}</span>` : ''}</div>` +
    body + `<div class="dlg-acts"></div>`
  const acts = $('dialog').querySelector('.dlg-acts')
  buttons.forEach(([txt, fn], idx) => {
    const b = document.createElement('button')
    b.className = 'act ' + (idx === 0 ? 'primary' : 'secondary')
    b.textContent = txt
    b.onclick = fn
    acts.appendChild(b)
  })
  motor(0)
}
function closeDialog() {
  show('modal', false)
  $('modal').classList.remove('result-split')
  $('dialog').classList.remove('wide')
}

function openGuide(tab = 0) {
  archiveTab = tab
  const fromRace = state === 'pause' || state === 'race'
  archiveOrigin = fromRace ? 'pause' : 'hub'
  state = fromRace ? 'guide' : 'menu'
  if (fromRace) { keys = {}; closeDialog(); show('hud', false); show('pause', false) }
  show('menu', true)
  setMenuStage('archives', { instant: false })
}

function closeArchives() {
  if (archiveOrigin !== 'pause') return setMenuStage('hub')
  archiveOrigin = 'hub'
  show('menu', false); show('hud', true); show('pause', true)
  state = 'race'
  pause()
}

const PHOTO_FILTERS = [
  { name: '原片', cls: '' },
  { name: '金秋胶片', cls: 'photo-film' },
  { name: '赛博夜色', cls: 'photo-cyber' },
  { name: '2027 跨年明信片', cls: 'photo-nye' }
]

function applyPhotoFilter(idx) {
  photoFilterIdx = wrap(idx, PHOTO_FILTERS.length)
  document.body.classList.remove('photo-film', 'photo-cyber', 'photo-nye')
  const f = PHOTO_FILTERS[photoFilterIdx]
  if (f.cls) document.body.classList.add(f.cls)
  $('photoFilter').textContent = '滤镜：' + f.name
}

function enterPhotoMode() {
  if (!runs) return
  restoreFullViewport()
  state = 'photo'
  closeDialog()
  show('hud', false); show('pause', false); show('photoBar', true)
  photoYaw = 0.55; photoPitch = 0.28; photoDist = 5.6
  applyPhotoFilter(photoFilterIdx)
  sound('uiConfirm')
}

function exitPhotoMode(returnToPause = true) {
  document.body.classList.remove('photo-film', 'photo-cyber', 'photo-nye')
  show('photoBar', false)
  photoDrag = null
  if (returnToPause && runs) {
    show('hud', true); show('pause', true)
    state = 'race'
    pause()
  }
}

function renderPhotoPostcardCanvas(filterIdx = photoFilterIdx) {
  if (!runs) return null
  restoreFullViewport()
  renderer.render(world, cam)
  const src = renderer.domElement
  const cv = document.createElement('canvas')
  cv.width = src.width; cv.height = src.height
  const g = cv.getContext('2d')
  if (filterIdx === 1) g.filter = 'contrast(1.08) saturate(1.24) sepia(0.18)'
  else if (filterIdx === 2) g.filter = 'contrast(1.16) saturate(1.38) hue-rotate(-14deg)'
  else if (filterIdx === 3) g.filter = 'contrast(1.10) saturate(1.28) brightness(1.04)'
  g.drawImage(src, 0, 0)
  g.filter = 'none'

  if (filterIdx === 3) {
    // Warm golden starlight vignette + festive 2027 NYE postcard frame!
    const vig = g.createRadialGradient(cv.width * 0.5, cv.height * 0.46, Math.min(cv.width, cv.height) * 0.28, cv.width * 0.5, cv.height * 0.5, Math.max(cv.width, cv.height) * 0.72)
    vig.addColorStop(0, 'rgba(255,216,96,0)')
    vig.addColorStop(0.72, 'rgba(255,184,48,0.10)')
    vig.addColorStop(1, 'rgba(8,16,44,0.62)')
    g.fillStyle = vig
    g.fillRect(0, 0, cv.width, cv.height)

    const pad = Math.max(14, Math.round(Math.min(cv.width, cv.height) * 0.022))
    const barH = Math.max(54, Math.round(cv.height * 0.088))
    // Outer warm gold frame & inner cyan accent corners
    g.strokeStyle = 'rgba(255, 223, 96, 0.88)'; g.lineWidth = Math.max(2, Math.round(pad * 0.16))
    g.strokeRect(pad, pad, cv.width - pad * 2, cv.height - pad * 2)
    g.strokeStyle = 'rgba(0, 229, 255, 0.65)'; g.lineWidth = 1.5
    g.strokeRect(pad + 6, pad + 6, cv.width - (pad + 6) * 2, cv.height - (pad + 6) * 2 - barH + pad)

    // Sparkling 4-point golden starlight glints in upper corners
    const drawStar = (sx, sy, sr, col) => {
      g.save(); g.translate(sx, sy); g.fillStyle = col
      g.beginPath()
      for (let k = 0; k < 8; k++) {
        const a = (k * PI) / 4, r = k % 2 ? sr * 0.24 : sr
        if (k === 0) g.moveTo(cos(a) * r, sin(a) * r)
        else g.lineTo(cos(a) * r, sin(a) * r)
      }
      g.closePath(); g.fill(); g.restore()
    }
    const starSpots = [
      [pad + 34, pad + 32, 12, '#ffe474'],
      [pad + 62, pad + 52, 7, '#7cf7ff'],
      [cv.width - pad - 36, pad + 82, 11, '#ffe474'],
      [cv.width - pad - 74, pad + 104, 6, '#ff68a8']
    ]
    for (const [sx, sy, sr, col] of starSpots) drawStar(sx, sy, sr, col)

    // Top-Right Festive 2027 Stamp Badge
    const stH = Math.max(32, Math.round(cv.height * 0.052))
    const stW = Math.round(stH * 9.2)
    const stX = cv.width - pad - stW - 10, stY = pad + 12
    g.fillStyle = 'rgba(6, 18, 52, 0.86)'
    g.beginPath()
    g.moveTo(stX + 12, stY); g.lineTo(stX + stW, stY); g.lineTo(stX + stW - 12, stY + stH); g.lineTo(stX, stY + stH); g.closePath(); g.fill()
    g.strokeStyle = '#ffdf60'; g.lineWidth = 2; g.stroke()
    g.fillStyle = '#ffdf60'; g.font = `italic 900 ${Math.round(stH * 0.48)}px "Arial Black", "Microsoft YaHei", sans-serif`
    g.textAlign = 'center'
    g.fillText('BUPT // 2027 HAPPY NEW YEAR', stX + stW * 0.5, stY + stH * 0.68)
    g.textAlign = 'left'

    // Festive Postcard Bottom Caption Strip
    g.fillStyle = 'rgba(5, 14, 42, 0.88)'
    g.fillRect(pad, cv.height - pad - barH, cv.width - pad * 2, barH)
    g.fillStyle = '#ffdf60'; g.fillRect(pad, cv.height - pad - barH, cv.width - pad * 2, 3)
    g.fillStyle = '#ffffff'; g.font = `italic 900 ${Math.round(barH * 0.40)}px "Microsoft YaHei", sans-serif`
    g.fillText(`2027 跨年明信片  //  北邮飞车  ${cleanLabel(c.name)}`, pad + 18, cv.height - pad - barH * 0.34)
    g.fillStyle = '#ffe478'; g.textAlign = 'right'; g.font = `700 ${Math.round(barH * 0.30)}px "Segoe UI", sans-serif`
    g.fillText(`${driverMeta[who].name} / ${vehicleMeta[mode].name} / ${cleanLabel(c.title)}`, cv.width - pad - 18, cv.height - pad - barH * 0.36)
    g.textAlign = 'left'
    return cv
  }

  const barH = Math.max(44, Math.round(cv.height * 0.075))
  g.fillStyle = 'rgba(2, 11, 31, 0.80)'
  g.fillRect(0, cv.height - barH, cv.width, barH)
  g.fillStyle = '#00e5ff'; g.fillRect(0, cv.height - barH, cv.width, 3)
  g.fillStyle = '#ffffff'; g.font = `italic 900 ${Math.round(barH * 0.44)}px "Microsoft YaHei", sans-serif`
  g.fillText(`北邮飞车  //  ${cleanLabel(c.name)}  ${cleanLabel(c.title)}`, 22, cv.height - barH * 0.34)
  g.fillStyle = '#7cf7ff'; g.textAlign = 'right'; g.font = `700 ${Math.round(barH * 0.32)}px "Segoe UI", sans-serif`
  g.fillText(`${driverMeta[who].name} / ${vehicleMeta[mode].name}`, cv.width - 22, cv.height - barH * 0.36)
  g.textAlign = 'left'
  return cv
}

function capturePhotoPostcard() {
  if (!runs) return
  sound('shutter')
  const cv = renderPhotoPostcardCanvas(photoFilterIdx)
  if (!cv) return
  const a = document.createElement('a')
  a.download = photoFilterIdx === 3
    ? `北邮飞车-2027跨年明信片-${cleanLabel(c.name)}.png`
    : `北邮飞车-校园纪念照-${cleanLabel(c.name)}.png`
  a.href = cv.toDataURL('image/png')
  a.click()
}

function pause() {
  if (state === 'pause') {
    closeDialog()
    state = 'race'
    last = performance.now()
    sound('uiConfirm')
    if (runs && runs.count <= 0) bgm(true, runs.finalLap, c.night, c.campus === 1 && !c.night)
  } else if (state === 'race') {
    bgm(false)
    driftAudio(0, 0)
    surfaceAudio('asphalt', 0, false, false)
    state = 'pause'
    keys = {}
    clearTouchInput()
    sound('uiBack')
    dialog({
      title: '比赛暂停',
      watermark: 'PAUSED',
      icon: UI_ICONS.pause,
      stamp: campusCode(c),
      body: `<p>${cleanLabel(c.name)} / ${cleanLabel(c.title)} / 用时 <b>${fmt(runs.elapsed)}</b></p>`,
      buttons: [['继续比赛', pause], ['查看技能与道具图鉴', () => openGuide(0)], ['校园自由拍照模式', enterPhotoMode], ['重新开始', () => start(false)], ['返回主菜单', home]]
    })
  }
}

function beginCelebration() {
  bgm(false); motor(0); driftAudio(0, 0); surfaceAudio('asphalt', 0, false, false)
  restoreFullViewport()
  state = 'celebrate'
  const elimOut = runs.elimination && runs.me.eliminated
  finishTimer = location.hash === '#qa' ? 0.32 : (elimOut ? 0.65 : 1.65)
  show('cornerWarn', false); show('missileWarn', false); show('elimHud', false); show('splitHud', false)
  $('hud').classList.remove('split-mode')
  $('ultRibbon').classList.remove('show')
  $('ultAura').classList.remove('on', 'elim-danger')
  confetti = elimOut ? [] : Array.from({ length: 95 }, () => ({
    x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.45,
    vx: (Math.random() - 0.5) * 140, vy: 120 + Math.random() * 220,
    rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, sz: 6 + Math.random() * 8,
    col: ['#00e5ff', '#7cf7ff', '#0f4be6', '#ffffff', '#ffba1a', '#38b6ff'][Math.floor(Math.random() * 6)]
  }))
}

function result() {
  restoreFullViewport()
  state = 'end'
  endElapsed = 0
  show('hud', false); show('pause', false); show('gridIntro', false); show('elimHud', false); show('splitHud', false)
  $('hud').classList.remove('split-mode')
  const recMode = gameMode === 2 ? 0 : gameMode
  const saveEligible = gameMode <= 2
  const record = saveEligible && (!best || runs.elapsed < best)
  if (record) {
    saveRecord(index, recMode, mode, runs.elapsed)
    best = runs.elapsed
    if (gameMode === 1 && runs.ghostRec.length > 4) saveGhost(runs.ghostRec)
  }
  const targets = getMedalTargets(c, mode)
  const med = saveEligible ? evaluateMedal(runs.elapsed, targets) : { tier: 'none', label: '', nextLabel: '', nextGap: 0 }
  if (med.tier === 'gold' || med.tier === 'silver') sound('medal')
  awardAch('first_finish')
  if (weather === 3 || gameMode === 4) awardAch('nye_firework')
  if (runs.me.wallHits === 0 && !runs.me.eliminated) awardAch('zero_wall')
  if (med.tier === 'gold') awardAch('gold_medal')
  const medalBadge = med.tier !== 'none' ? `<span class="medal-pill ${med.tier}">${med.label}</span>` : ''
  const nextGoalTxt = med.nextGap > 0 ? `（距${med.nextLabel}差 ${med.nextGap.toFixed(2)}s）` : ''
  const diffLabel = DIFFICULTIES[difficulty]?.name || '校队'
  const board = runs.standings(), t0 = board[0].time
  if (!runs.timeTrial && runs.arrangePodium) runs.arrangePodium(board)
  const lapsHtml = '<div class="lapsLine">' + runs.lapTimes.map((t, i) => '<span>LAP ' + (i + 1) + ' ' + fmt(t) + '</span>').join('') + '</div>'
  const st = runs.stats || { maxKmh: 0, driftBoosts: 0, ultCount: 0 }
  const statsHtml =
    `<div class="telemetry-chips">` +
    `<div class="t-chip"><small>最高时速</small><b>${st.maxKmh} KM/H</b></div>` +
    `<div class="t-chip"><small>漂移涡轮</small><b>${st.driftBoosts} 次</b></div>` +
    `<div class="t-chip"><small>大招释放</small><b>${st.ultCount} 次</b></div></div>`
  $('modal').classList.add('result-split')

  const downloadShareCard = () => {
    if (!lastSharePayload) return
    const img = $(drivers[who])?.querySelector('img')
    const cv = renderShareCardCanvas({ ...lastSharePayload, avatarImg: img })
    const a = document.createElement('a')
    a.download = `北邮飞车-${cleanLabel(c.name)}-战绩卡.png`
    a.href = cv.toDataURL('image/png')
    a.click()
    sound('uiConfirm')
  }

  if (gameMode === 3) {
    const survived = !runs.me.eliminated && runs.me.rank === 1
    if (survived) { sound('medal'); awardAch('elim_survivor') }
    const heading = survived ? '淘汰赛幸存冠军' : `第 ${runs.me.rank} 名淘汰出局`
    const rowsHtml = board.map((r, idx) => {
      const d = driverMeta[r.id]
      const rightTxt = r.eliminated ? ('淘汰 ' + fmt(r.elimTime)) : (r.rank === 1 ? '幸存冠军' : '存活中')
      return `<div class="row${r.me ? ' meRow' : ''}" style="animation-delay:${location.hash === '#qa' ? 0 : idx * 24}ms"><span class="rk">#${r.rank}</span><img src="${avatarUrls[r.id]}" alt="${d.name}"><span class="nm">${d.name} <small style="opacity:.75">${d.num}</small></span><span class="tm">${rightTxt}</span></div>`
    }).join('')
    lastSharePayload = {
      trackName: cleanLabel(c.name), trackTitle: cleanLabel(c.title), modeLabel: '6 车淘汰赛',
      vehName: vehicleMeta[mode].name, diffLabel, driverName: driverMeta[who].name, driverNum: driverMeta[who].num,
      heading, timeText: fmt(runs.elapsed), medalLabel: survived ? '大逃杀幸存者' : '',
      maxKmh: st.maxKmh, driftBoosts: st.driftBoosts, ultCount: st.ultCount, coins: runs.me.coins || 0,
      lapTexts: runs.lapTimes.map((t, i) => `L${i + 1} ${fmt(t)}`),
      boardRows: board.map(r => ({ rank: r.rank, name: driverMeta[r.id].name, right: r.eliminated ? '淘汰 ' + fmt(r.elimTime) : '幸存冠军', me: r.me }))
    }
    dialog({
      title: heading,
      watermark: survived ? 'SURVIVOR' : 'ELIMINATED',
      icon: survived ? UI_ICONS.trophy : UI_ICONS.flag,
      stamp: survived ? 'LAST SURVIVOR' : `OUT #${runs.me.rank}`,
      body:
        `<p>${cleanLabel(c.name)} / 6 车淘汰赛 (${vehicleMeta[mode].name} / ${diffLabel})</p>` +
        `<p>存活时长 <b>${fmt(runs.elapsed)}</b> / 最终排名 <b>第 ${runs.me.rank} 名</b></p>` +
        statsHtml + `<div class="board">${rowsHtml}</div>`,
      buttons: [['再战淘汰赛', () => start(false)], ['保存战绩分享卡', downloadShareCard], ['返回主菜单', home]],
      wide: true
    })
    return
  }

  if (gameMode === 4 && runs.p2) {
    const p1 = runs.me, p2 = runs.p2, st2 = runs.stats2 || { maxKmh: 0, driftBoosts: 0, ultCount: 0 }
    const p1Won = p1.rank < p2.rank
    const winTag = p1Won ? `P1 ${driverMeta[p1.id].name} 胜出` : `P2 ${driverMeta[p2.id].name} 胜出`
    const p1Time = p1.finish ? fmt(p1.finish) : '未完赛'
    const p2Time = p2.finish ? fmt(p2.finish) : '未完赛'
    const vsHtml =
      `<div class="vs-grid">` +
      `<div class="vs-card vs-p1${p1Won ? ' vs-win' : ''}"><div class="vs-head"><span>P1 ${driverMeta[p1.id].name}</span><span>#${p1.rank}</span></div>` +
      `<div class="vs-meta">${vehicleMeta[p1.vehMode].name} / 用时 <b>${p1Time}</b><br>极速 ${st.maxKmh} KM/H / 漂移 ${st.driftBoosts} 次 / 大招 ${st.ultCount} 次</div></div>` +
      `<div class="vs-card vs-p2${!p1Won ? ' vs-win' : ''}"><div class="vs-head"><span>P2 ${driverMeta[p2.id].name}</span><span>#${p2.rank}</span></div>` +
      `<div class="vs-meta">${vehicleMeta[p2.vehMode].name} / 用时 <b>${p2Time}</b><br>极速 ${st2.maxKmh} KM/H / 漂移 ${st2.driftBoosts} 次 / 大招 ${st2.ultCount} 次</div></div>` +
      `</div>`
    const rowsHtml = board.map((r, idx) => {
      const d = driverMeta[r.id]
      const tag = r.me ? ' [P1]' : r.p2 ? ' [P2]' : ''
      const rowCls = r.me ? ' meRow' : r.p2 ? ' p2Row' : ''
      const tm = r.finished ? (r.rank === 1 ? fmt(r.time) : '+' + (r.time - t0).toFixed(2) + 's') : '未完赛'
      return `<div class="row${rowCls}" style="animation-delay:${location.hash === '#qa' ? 0 : idx * 24}ms"><span class="rk">#${r.rank}</span><img src="${avatarUrls[r.id]}" alt="${d.name}"><span class="nm">${d.name}${tag} <small style="opacity:.75">${d.num}</small></span><span class="tm">${tm}</span></div>`
    }).join('')
    lastSharePayload = {
      trackName: cleanLabel(c.name), trackTitle: cleanLabel(c.title), modeLabel: '2P 本地分屏对战',
      vehName: `${vehicleMeta[p1.vehMode].name} vs ${vehicleMeta[p2.vehMode].name}`, diffLabel,
      driverName: p1Won ? driverMeta[p1.id].name : driverMeta[p2.id].name,
      driverNum: p1Won ? driverMeta[p1.id].num : driverMeta[p2.id].num,
      heading: winTag, timeText: p1Won ? p1Time : p2Time, medalLabel: '2P SPLIT',
      maxKmh: Math.max(st.maxKmh, st2.maxKmh), driftBoosts: st.driftBoosts + st2.driftBoosts, ultCount: st.ultCount + st2.ultCount, coins: p1.coins || 0,
      lapTexts: [`P1 #${p1.rank} ${p1Time}`, `P2 #${p2.rank} ${p2Time}`],
      boardRows: board.map(r => ({ rank: r.rank, name: driverMeta[r.id].name + (r.me ? ' [P1]' : r.p2 ? ' [P2]' : ''), right: r.finished ? fmt(r.time) : '未完赛', me: r.me || r.p2 }))
    }
    dialog({
      title: winTag,
      watermark: p1Won ? 'P1 WINS' : 'P2 WINS',
      icon: UI_ICONS.trophy,
      stamp: p1Won ? 'P1 VICTORY' : 'P2 VICTORY',
      body:
        `<p>${cleanLabel(c.name)} / 本地 2P 上下分屏对战 (${diffLabel})</p>` +
        vsHtml + `<div class="board">${rowsHtml}</div>`,
      buttons: [['再来一局 2P 对战', () => start(false)], ['保存战绩分享卡', downloadShareCard], ['返回主菜单', home]],
      wide: true
    })
    return
  }

  if (gameMode === 2 && cup) {
    const cupBoard = cup.recordStage(index, board)
    const finishedCup = cup.finished
    const meCup = cupBoard.find(r => r.me)
    const stageNum = cup.stage
    if (finishedCup && meCup?.rank === 1) { sound('medal'); awardAch('cup_champ') }
    const rowsHtml = cupBoard.map((r, idx) => {
      const d = driverMeta[r.id]
      const stRow = board.find(b => b.id === r.id)
      const stDelta = stRow ? (stRow.rank === 1 ? fmt(stRow.time) : '+' + (stRow.time - t0).toFixed(2) + 's') : ''
      return `<div class="row${r.me ? ' meRow' : ''}" style="animation-delay:${location.hash === '#qa' ? 0 : idx * 24}ms"><span class="rk">#${r.rank}</span><img src="${avatarUrls[r.id]}" alt="${d.name}"><span class="nm">${d.name} <small style="opacity:.75">${d.num}</small></span><span class="tm">${stDelta}<span class="cup-pts">${r.pts} 分</span></span></div>`
    }).join('')
    const heading = finishedCup
      ? (meCup?.rank === 1 ? '北邮双校区杯总冠军' : `杯赛总榜第 ${meCup?.rank || 1} 名`)
      : `杯赛第 ${stageNum}/${cup.totalStages} 站：第 ${runs.me.rank} 名`
    const nextTrackName = !finishedCup ? cleanLabel(courseDefs[cup.trackIndex].name) : ''
    lastSharePayload = {
      trackName: cleanLabel(c.name), trackTitle: cleanLabel(c.title), modeLabel: '4 站双校区杯',
      vehName: vehicleMeta[mode].name, diffLabel, driverName: driverMeta[who].name, driverNum: driverMeta[who].num,
      heading, timeText: fmt(runs.elapsed), medalLabel: med.tier !== 'none' ? med.label : '',
      maxKmh: st.maxKmh, driftBoosts: st.driftBoosts, ultCount: st.ultCount, coins: runs.me.coins || 0,
      lapTexts: runs.lapTimes.map((t, i) => `L${i + 1} ${fmt(t)}`),
      boardRows: cupBoard.map(r => ({ rank: r.rank, name: driverMeta[r.id].name, right: `${r.pts} 分`, me: r.me }))
    }
    dialog({
      title: heading,
      watermark: finishedCup ? 'CHAMPION' : `STAGE ${stageNum}`,
      icon: (finishedCup ? meCup?.rank === 1 : runs.me.rank === 1) ? UI_ICONS.cup : UI_ICONS.flag,
      stamp: finishedCup ? `TOTAL ${meCup?.pts || 0} PTS` : `STAGE ${stageNum}/${cup.totalStages}`,
      body:
        `<p>${cleanLabel(c.name)} (${vehicleMeta[mode].name} / ${diffLabel}) / 本站用时 <b>${fmt(runs.elapsed)}</b>${medalBadge}</p>` +
        `<p>当前总积分 <b>${meCup?.pts || 0} 分</b>（总榜第 ${meCup?.rank || 1} 名）${nextGoalTxt}</p>` +
        statsHtml + lapsHtml + `<div class="board">${rowsHtml}</div>`,
      buttons: finishedCup
        ? [['再战双校区杯', () => start(false)], ['保存战绩分享卡', downloadShareCard], ['返回主菜单', home]]
        : [[`下一站：${nextTrackName}`, () => start(true)], ['保存战绩分享卡', downloadShareCard], ['退出杯赛', home]],
      wide: true
    })
    return
  }

  const modeLabel = gameMode === 1 ? '单人计时赛' : '6 车竞速赛'
  const won = gameMode === 1 ? (record || med.tier === 'gold') : runs.me.rank === 1
  const heading = gameMode === 1 ? (record ? '计时赛新纪录' : '计时完赛') : (runs.me.rank === 1 ? '全场冠军' : '第 ' + runs.me.rank + ' 名')
  const rowsHtml = board.map((r, idx) => {
    const d = driverMeta[r.id], tm = r.rank === 1 ? fmt(r.time) : ('+' + (r.time - t0).toFixed(2) + 's')
    return `<div class="row${r.me ? ' meRow' : ''}" style="animation-delay:${location.hash === '#qa' ? 0 : idx * 24}ms"><span class="rk">#${r.rank}</span><img src="${avatarUrls[r.id]}" alt="${d.name}"><span class="nm">${d.name} <small style="opacity:.75">${d.num}</small></span><span class="tm">${tm}</span></div>`
  }).join('')
  lastSharePayload = {
    trackName: cleanLabel(c.name), trackTitle: cleanLabel(c.title), modeLabel,
    vehName: vehicleMeta[mode].name, diffLabel: gameMode === 0 ? diffLabel : '',
    driverName: driverMeta[who].name, driverNum: driverMeta[who].num,
    heading, timeText: fmt(runs.elapsed), medalLabel: med.tier !== 'none' ? med.label : '',
    maxKmh: st.maxKmh, driftBoosts: st.driftBoosts, ultCount: st.ultCount, coins: runs.me.coins || 0,
    lapTexts: runs.lapTimes.map((t, i) => `L${i + 1} ${fmt(t)}`),
    boardRows: board.map(r => ({ rank: r.rank, name: driverMeta[r.id].name, right: r.rank === 1 ? fmt(r.time) : '+' + (r.time - t0).toFixed(2) + 's', me: r.me }))
  }
  const copyChallengeLink = () => {
    const recPts = runs.ghostRec?.length > 4 ? runs.ghostRec : (loadGhost()?.pts || [])
    const code = encodeChallengeCode({ track: index, mode, driver: who, time: runs.elapsed, pts: recPts })
    if (!code) return
    const base = location.href.split('#')[0]
    const url = `${base}#challenge=${code}`
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).catch(() => {})
    sound('uiConfirm')
    const btn = [...document.querySelectorAll('#dialog button.act')].find(b => b.textContent.includes('挑战链接'))
    if (btn) btn.textContent = '已复制好友幽灵挑战链接！'
  }

  const ttButtons = gameMode === 1
    ? [['再跑一场', () => start(false)], ['复制好友幽灵挑战链接', copyChallengeLink], ['保存战绩分享卡', downloadShareCard], ['返回主菜单', home]]
    : [['再跑一场', () => start(false)], ['保存战绩分享卡', downloadShareCard], ['返回主菜单', home]]

  dialog({
    title: heading,
    watermark: won ? 'VICTORY' : 'RESULT',
    icon: won ? UI_ICONS.trophy : UI_ICONS.flag,
    stamp: record ? 'NEW RECORD' : (med.tier !== 'none' ? med.tier.toUpperCase() : (won ? 'VICTORY' : 'FINISH')),
    body:
      `<p>${cleanLabel(c.name)} / ${cleanLabel(c.title)} (${modeLabel} / ${vehicleMeta[mode].name}${gameMode === 0 ? ' / ' + diffLabel : ''})</p>` +
      `<p>你的用时 <b>${fmt(runs.elapsed)}</b>${medalBadge}${record ? (gameMode === 1 ? ' — 新纪录并已刷新幽灵车' : ' — 新纪录') : ''}${nextGoalTxt}</p>` +
      statsHtml + lapsHtml + `<div class="board">${rowsHtml}</div>`,
    buttons: ttButtons,
    wide: gameMode !== 1
  })
}

async function switchCourse(direction = 1) {
  if (state !== 'menu' || switchingTrack) return
  const nextIdx = wrap(index + direction, courseDefs.length)
  playUi('uiNav')
  menuFx.pulse(0.35, 0.5)
  if (envs[nextIdx] || location.hash === '#qa' || isReducedMotion()) {
    load(nextIdx)
    return
  }
  switchingTrack = true
  const ld = $('loading'), targetName = cleanLabel(courseDefs[nextIdx].name)
  ld.classList.remove('cutin', 'reveal', 'off')
  ld.classList.add('compact')
  setLoadingProgress(36, 'LOADING // ' + targetName)
  await nextFrame()
  await nextFrame()
  load(nextIdx)
  setLoadingProgress(100, 'READY // ' + targetName)
  renderer.render(world, cam)
  await nextFrame()
  ld.classList.add('reveal')
  menuCam.kickFov(6)
  sound('shutterReveal')
  await waitMs(460)
  ld.classList.remove('compact', 'reveal')
  show('loading', false)
  switchingTrack = false
}

function audioIcon(on) {
  const el = $('sound')
  el.innerHTML = on ? UI_ICONS.soundOn : UI_ICONS.soundOff
  el.setAttribute('aria-pressed', String(on))
  el.setAttribute('aria-label', on ? '静音' : '开启声音')
  el.title = on ? '声音：开 (M)' : '声音：关 (M)'
}

function bgmIcon(on) {
  const el = $('bgmToggle')
  el.innerHTML = on ? UI_ICONS.musicOn : UI_ICONS.musicOff
  el.setAttribute('aria-pressed', String(on))
  el.setAttribute('aria-label', on ? '关闭配乐' : '开启配乐')
  el.title = on ? '配乐：开 (N)' : '配乐：关 (N)'
}

// Event bindings
vehicleBtns.forEach((btn, i) => (btn.onclick = () => { mode = i; choose(who); getRecord() }))
modeBtns.forEach((btn, i) => (btn.onclick = () => {
  gameMode = i
  if (gameMode === 4 && p2Who === who) p2Who = (who + 1) % drivers.length
  choose(who); getRecord()
}))
p2VehBtns.forEach((btn, i) => (btn.onclick = () => { p2Mode = i; syncP2Setup(); playUi('uiNav') }))
$('p2Prev').onclick = () => { p2Who = wrap(p2Who - 1, drivers.length); syncP2Setup(); getRecord(); playUi('uiNav') }
$('p2Next').onclick = () => { p2Who = wrap(p2Who + 1, drivers.length); syncP2Setup(); getRecord(); playUi('uiNav') }
hazardBtns.forEach((btn, i) => (btn.onclick = () => { hazardsOn = i === 0; choose(who) }))
diffBtns.forEach((btn, i) => (btn.onclick = () => { difficulty = i; choose(who) }))
weatherBtns.forEach((btn, i) => (btn.onclick = () => { weather = i; choose(who) }))
$('clearChallenge').onclick = () => { friendChallenge = null; if (location.hash.startsWith('#challenge=')) history.replaceState(null, '', location.pathname + location.search); getRecord(); playUi('uiBack') }
$('photoFilter').onclick = () => { applyPhotoFilter(photoFilterIdx + 1); playUi('uiNav') }
$('photoSnap').onclick = capturePhotoPostcard
$('photoExit').onclick = () => exitPhotoMode(true)
$('game').addEventListener('pointerdown', e => { if (state === 'photo') photoDrag = { x: e.clientX, y: e.clientY } })
window.addEventListener('pointermove', e => {
  if (state === 'photo' && photoDrag) {
    photoYaw -= (e.clientX - photoDrag.x) * 0.007
    photoPitch = clamp(photoPitch + (e.clientY - photoDrag.y) * 0.005, 0.06, 1.15)
    photoDrag = { x: e.clientX, y: e.clientY }
  }
}, { passive: true })
window.addEventListener('pointerup', () => { photoDrag = null })
window.addEventListener('wheel', e => { if (state === 'photo') photoDist = clamp(photoDist + e.deltaY * 0.005, 2.8, 18) }, { passive: true })
drivers.forEach((id, i) => ($(id).onclick = () => choose(i)))
$('sound').onclick = () => audioIcon(mute())
audioIcon(true)
$('bgmToggle').onclick = () => bgmIcon(toggleBgm())
bgmIcon(isBgmOn())
$('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.())?.catch?.(() => {})
$('pause').onclick = pause
$('start').onclick = () => start(false)
$('item').onclick = () => { if (state === 'race') runs?.use() }
$('ultBtn').onclick = () => { if (state === 'race') runs?.useUlt() }
$('prev').onclick = () => switchCourse(-1)
$('next').onclick = $('courseInfo').onclick = () => switchCourse(1)

dockSegBtns.forEach(btn => (btn.onclick = () => {
  const target = btn.dataset.jump
  if (state === 'menu' && target && menuStage !== target) setMenuStage(target)
}))
hubBtns.forEach((btn, idx) => {
  btn.onmouseenter = () => { hubFocus = idx; syncHubFocus() }
  btn.onclick = () => {
    hubFocus = idx; syncHubFocus()
    const target = btn.dataset.go
    if (target === 'start') start(false)
    else if (target === 'archives') openGuide(0)
    else setMenuStage(target)
  }
})
for (const btn of document.querySelectorAll('.backBtn')) btn.onclick = () => (menuStage === 'archives' ? closeArchives() : setMenuStage('hub'))
arcTabBtns.forEach(btn => (btn.onclick = () => { playUi('uiNav'); renderArchives(Number(btn.dataset.tab)) }))

window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  const a = e.code
  if (state === 'race' && (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Period', 'Slash', 'Numpad0'].includes(a) || (runs?.splitScreen && a === 'Enter'))) e.preventDefault()
  keys[a] = true
  if (a === 'KeyM') $('sound').click()
  if (a === 'KeyN') $('bgmToggle').click()

  if (a === 'Escape' || (a === 'KeyP' && (state === 'race' || state === 'pause'))) {
    e.preventDefault()
    if (state === 'photo') return exitPhotoMode(true)
    if (state === 'guide') return closeArchives()
    if (state === 'menu') { if (menuStage !== 'hub') setMenuStage('hub'); return }
    return pause()
  }

  // Let native button clicks handle Enter/Space when keyboard focus sits on a button outside active racing
  if (state !== 'race' && document.activeElement?.tagName === 'BUTTON' && (a === 'Enter' || a === 'Space')) return

  if (state === 'guide' || (state === 'menu' && menuStage === 'archives')) {
    if (a === 'ArrowLeft' || a === 'ArrowRight') {
      e.preventDefault(); playUi('uiNav')
      renderArchives(wrap(archiveTab + (a === 'ArrowRight' ? 1 : -1), 4))
    }
    return
  }

  if (state === 'menu') {
    const dir = (a === 'ArrowRight' || a === 'ArrowDown') ? 1 : (a === 'ArrowLeft' || a === 'ArrowUp') ? -1 : 0
    if (menuStage === 'hub') {
      if (a === 'ArrowDown' || a === 'ArrowUp') { e.preventDefault(); hubFocus = wrap(hubFocus + dir, hubBtns.length); syncHubFocus(); playUi('uiNav') }
      else if (a === 'ArrowLeft' || a === 'ArrowRight') { e.preventDefault(); switchCourse(dir) }
      else if (a === 'Enter') { e.preventDefault(); hubBtns[hubFocus].click() }
      return
    }
    if (a === 'Enter') { e.preventDefault(); return start() }
    if (dir) {
      e.preventDefault()
      if (menuStage === 'driver') choose(wrap(who + dir, drivers.length))
      else if (menuStage === 'machine') { mode = wrap(mode + dir, 3); choose(who) }
      else if (menuStage === 'circuit' && (a === 'ArrowLeft' || a === 'ArrowRight')) switchCourse(dir)
    }
    return
  }

  if (a === 'Enter') {
    if (state === 'end') { e.preventDefault(); return start(gameMode === 2 && cup && !cup.finished) }
    if (state === 'pause') { e.preventDefault(); return pause() }
    if (state === 'race' && runs?.splitScreen) { runs.use(!!keys.ArrowDown, 1); return }
    return
  }

  if (state === 'race') {
    if (runs?.splitScreen) {
      if (a === 'KeyE') runs.use(!!keys.KeyS, 0)
      if (a === 'KeyQ') runs.useUlt(0)
      if (a === 'Period') runs.use(!!keys.ArrowDown, 1)
      if (a === 'Slash' || a === 'ControlRight') runs.useUlt(1)
      if (a === 'KeyH') sound(mode === 1 ? 'bell' : 'horn')
    } else {
      if (a === 'KeyE' || a === 'ShiftLeft') runs.use(!!(keys.KeyS || keys.ArrowDown))
      if (a === 'KeyQ' || a === 'KeyF') runs.useUlt()
      if (a === 'KeyH') sound(mode === 1 ? 'bell' : 'horn')
      if (a === 'KeyC') { view = (view + 1) % 3; notify(['追车视角', '高位视角', '后轮视角'][view]) }
    }
  }
})
window.addEventListener('keyup', e => (keys[e.code] = false))

function syncPedalBtn() {
  const pedal = $('tPedal')
  if (!pedal) return
  keys.KeyW = false; keys.KeyS = false
  pedal.dataset.key = autoGas ? 'KeyS' : 'KeyW'
  pedal.textContent = autoGas ? '刹车' : '油门'
}
$('tAuto').classList.toggle('on', autoGas)
syncPedalBtn()
$('tAuto').onclick = () => { autoGas = !autoGas; $('tAuto').classList.toggle('on', autoGas); syncPedalBtn(); playUi('uiNav') }
const touchBtns = [...document.querySelectorAll('#touch button[data-key]')]
const touchPointers = new Map(touchBtns.map(b => [b, new Set()]))
function clearTouchInput() {
  for (const [btn, ids] of touchPointers) {
    ids.clear()
    btn.classList.remove('hit')
    keys[btn.dataset.key] = false
  }
  keys.KeyW = false; keys.KeyS = false
  $('tItem').classList.remove('hit')
  $('tUlt').classList.remove('hit')
}
for (const btn of touchBtns) {
  const ids = touchPointers.get(btn)
  btn.addEventListener('pointerdown', e => {
    e.preventDefault()
    ids.add(e.pointerId)
    try { btn.setPointerCapture(e.pointerId) } catch {}
    btn.classList.add('hit')
    keys[btn.dataset.key] = true
  })
  const release = e => {
    if (e && e.pointerId !== undefined) ids.delete(e.pointerId)
    else ids.clear()
    if (!ids.size) { keys[btn.dataset.key] = false; btn.classList.remove('hit') }
  }
  btn.addEventListener('pointerup', release)
  btn.addEventListener('pointercancel', release)
  btn.addEventListener('lostpointercapture', release)
}
function bindTouchTap(el, action) {
  let touchedAt = 0, hitTimer = 0
  el.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return
    e.preventDefault()
    touchedAt = performance.now()
    el.classList.add('hit')
    clearTimeout(hitTimer)
    hitTimer = setTimeout(() => el.classList.remove('hit'), 110)
    if (state === 'race') action()
  })
  el.onclick = () => {
    if (performance.now() - touchedAt < 380) return
    if (state === 'race') action()
  }
}
bindTouchTap($('tItem'), () => runs?.use())
bindTouchTap($('tUlt'), () => runs?.useUlt())
function unlockMenuAudio() {
  if (userGestured) return
  userGestured = true
  activate()
  if (state === 'menu') menuBgm(true, !!c?.night)
}
window.addEventListener('pointerdown', unlockMenuAudio, { capture: true, passive: true })
window.addEventListener('keydown', unlockMenuAudio, { capture: true })
window.addEventListener('pointermove', e => {
  if (state === 'menu') menuFx.setPointer(e.clientX / Math.max(1, innerWidth), e.clientY / Math.max(1, innerHeight))
}, { passive: true })
window.addEventListener('blur', () => { keys = {}; clearTouchInput(); if (state === 'race') pause() })
document.addEventListener('visibilitychange', () => { if (document.hidden) { keys = {}; clearTouchInput(); if (state === 'race') pause() } })
window.addEventListener('resize', resize)

function pollGamepad(baseKeys) {
  gpRear = false
  const pads = navigator.getGamepads?.()
  if (!pads) return baseKeys
  let gp = null
  for (const p of pads) if (p && p.connected) { gp = p; break }
  if (!gp) return baseKeys
  const b = i => !!(gp.buttons[i]?.pressed || (gp.buttons[i]?.value > 0.35))
  const ax = gp.axes[0] || 0
  const out = { ...baseKeys }
  if (ax < -0.24 || b(14)) out.KeyA = true
  if (ax > 0.24 || b(15)) out.KeyD = true
  if (b(7) || b(0)) out.KeyW = true
  if (b(6) || b(1)) out.KeyS = true
  if (b(5) || b(4) || b(2)) out.Space = true
  gpRear = b(8) || b(11)
  const itemNow = b(3), ultNow = b(10) || (b(4) && b(5)), viewNow = b(12), pauseNow = b(9)
  if (itemNow && !gpPrev.item) runs?.use()
  if (ultNow && !gpPrev.ult) runs?.useUlt()
  if (viewNow && !gpPrev.view) { view = (view + 1) % 3; notify(['追车视角', '高位视角', '后轮视角'][view]) }
  if (pauseNow && !gpPrev.pause) pause()
  gpPrev = { item: itemNow, ult: ultNow, view: viewNow, pause: pauseNow, horn: false }
  return out
}

function frame(ms) {
  const dt = clamp((ms - last) / 1000, 0.001, 0.1)
  last = ms
  if (state === 'menu' || state === 'race' || state === 'guide' || state === 'celebrate' || state === 'end' || state === 'photo') {
    now += dt
    if (state === 'photo' && runs) {
      const target = runs.me.model.root.position
      const cx = target.x + sin(photoYaw) * cos(photoPitch) * photoDist
      const cy = target.y + 1.0 + sin(photoPitch) * photoDist
      const cz = target.z + cos(photoYaw) * cos(photoPitch) * photoDist
      cam.fov = 48; cam.updateProjectionMatrix()
      cam.position.set(cx, cy, cz)
      cam.lookAt(target.x, target.y + 1.05, target.z)
      fx.clearRect(0, 0, innerWidth, innerHeight)
    } else if (state === 'menu' || (state === 'guide' && archiveOrigin === 'hub')) {
      updateMenuCam(dt)
      const vObj = titles[mode * drivers.length + who]
      courseArt.setShowcase(vObj?.root.position, vObj?.root.rotation.y || 0, !!vObj)
      renderMenuFx(dt)
    } else if (state === 'celebrate') {
      courseArt.setShowcase(null, 0, false)
      finishTimer -= dt
      const k = runs.me, v = c.at(k.s, k.d), ang = v.angle + PI + (1.65 - finishTimer) * 1.55
      k.model.animate(now, 0, false, false, 0, 1, 1, k.s, k.road, 0, 4)
      cam.fov = 52; cam.updateProjectionMatrix()
      cam.position.set(v.x + sin(ang) * 5.2, v.y + 2.45, v.z + cos(ang) * 5.2)
      cam.lookAt(v.x, v.y + 1.35, v.z)
      const w = innerWidth, h = innerHeight
      fx.clearRect(0, 0, w, h)
      for (const cf of confetti) {
        cf.x += cf.vx * dt; cf.y += cf.vy * dt; cf.rot += cf.vr * dt
        fx.save(); fx.translate(cf.x, cf.y); fx.rotate(cf.rot); fx.fillStyle = cf.col
        fx.beginPath()
        fx.moveTo(-cf.sz * 0.6, -cf.sz * 0.25); fx.lineTo(cf.sz * 0.6, -cf.sz * 0.25)
        fx.lineTo(cf.sz * 0.35, cf.sz * 0.25); fx.lineTo(-cf.sz * 0.85, cf.sz * 0.25)
        fx.closePath(); fx.fill(); fx.restore()
      }
      if (finishTimer <= 0) { fx.clearRect(0, 0, w, h); result() }
    } else if (state === 'end' && runs) {
      endElapsed += dt
      const multi = !runs.timeTrial && !!runs.podiumAnchor
      if (multi) {
        runs.animatePodium(now)
        courseArt.setShowcase(runs.podiumAnchor, runs.podiumAnchor.angle, true)
        updatePodiumCam(cam, runs.me, c, now, endElapsed, portrait, isReducedMotion(), true, runs.podiumAnchor)
      } else {
        runs.me.model.animate(now, 0, false, false, 0, 1, 1, runs.me.s, runs.me.road, 0, 4)
        courseArt.setShowcase(runs.me.model.root.position, runs.me.model.root.rotation.y, true)
        updatePodiumCam(cam, runs.me, c, now, endElapsed, portrait, isReducedMotion(), false)
      }
      renderMenuFx(dt, 'archives')
    } else if (state === 'race') {
      courseArt.setShowcase(null, 0, false)
      messageTime -= dt
      const baseKeys = !runs.splitScreen && autoGas && !keys.KeyS && !keys.ArrowDown ? { ...keys, KeyW: true } : keys
      const activeKeys = runs.splitScreen ? baseKeys : pollGamepad(baseKeys)
      for (let t = dt; t > 0; t -= 1 / 120) runs.advance(min(t, 1 / 120), activeKeys)
      runs.place(now, min(dt, 0.035))
      if (runs.splitScreen && runs.p2) {
        const w = innerWidth, h = innerHeight, halfH = Math.floor(h / 2), topH = h - halfH
        renderer.setScissorTest(true)
        wasSplitRender = true
        lastSplitViewport = { active: true, scissorTest: true, w, h, halfH, p1: [0, halfH, w, topH], p2: [0, 0, w, halfH] }

        // Top Half: P1
        cam.aspect = w / Math.max(1, topH)
        const hid1 = chaseCar(cam, runs.me, dt, 0)
        courseArt.update(now, cam)
        track.update(now)
        renderer.setViewport(0, halfH, w, topH)
        renderer.setScissor(0, halfH, w, topH)
        renderer.render(world, cam)
        for (const hc of hid1) hc.model.root.visible = true

        // Bottom Half: P2
        cam2.aspect = w / Math.max(1, halfH)
        const hid2 = chaseCar(cam2, runs.p2, dt, 1)
        courseArt.dome.position.copy(cam2.position)
        renderer.setViewport(0, 0, w, halfH)
        renderer.setScissor(0, 0, w, halfH)
        renderer.render(world, cam2)
        for (const hc of hid2) hc.model.root.visible = true

        hud(dt)
        if (runs.ended) beginCelebration()
        requestAnimationFrame(frame)
        return
      }
      if (wasSplitRender) restoreFullViewport()
      const hid = !applyCountdownSweep(cam, runs, c, mode, portrait, isReducedMotion() || location.hash === '#qa').sweeping ? chase(dt) : []
      hud(dt)
      courseArt.update(now, cam)
      track.update(now)
      renderer.render(world, cam)
      for (const hc of hid) hc.model.root.visible = true
      if (runs.ended) beginCelebration()
      requestAnimationFrame(frame)
      return
    }
    if (wasSplitRender) restoreFullViewport()
    courseArt.update(now, cam)
    track.update(now)
    renderer.render(world, cam)
  }
  requestAnimationFrame(frame)
}

function initChallengeOrDefault() {
  if (location.hash.startsWith('#challenge=')) {
    const ch = decodeChallengeCode(location.hash)
    if (ch) { friendChallenge = ch; mode = ch.mode; gameMode = 1; load(ch.track); return }
  }
  load(0)
}

async function boot() {
  if (location.hash === '#qa') {
    drivers.forEach((_, i) => avatar(i))
    resize()
    ensureCutInPortrait(0)
    initChallengeOrDefault()
    setMenuStage('hub', { silent: true, instant: true })
    setLoadingProgress(100, 'READY // 系统就绪')
    show('loading', false)
    requestAnimationFrame(frame)
    return
  }

  const bootStart = performance.now()
  setLoadingProgress(8, '01 // 启动北邮双校区引擎')
  await nextFrame()

  for (let i = 0; i < drivers.length; i += 2) {
    avatar(i)
    if (i + 1 < drivers.length) avatar(i + 1)
    setLoadingProgress(18 + ((i + 2) / drivers.length) * 30, '01 // 装填车手 3D 档案')
    await nextFrame()
  }

  resize()
  setLoadingProgress(56, '02 // 整备北邮潮改三载具与特写镜头')
  ensureCutInPortrait(0)
  await nextFrame()

  setLoadingProgress(74, '03 // 构建西土城与沙河实景赛道')
  await nextFrame()
  initChallengeOrDefault()
  setMenuStage('hub', { silent: true, instant: true })

  setLoadingProgress(94, '04 // 校准地标光照与车载遥测')
  updateMenuCam(0.016)
  renderer.render(world, cam)
  await nextFrame()

  const minMs = isReducedMotion() ? 0 : 400
  const remain = minMs - (performance.now() - bootStart)
  if (remain > 16) await waitMs(remain)

  setLoadingProgress(100, 'READY // 全员就位')
  requestAnimationFrame(frame)

  const ld = $('loading')
  if (isReducedMotion()) {
    show('loading', false)
    return
  }
  ld.classList.add('cutin')
  await waitMs(220)
  ld.classList.add('reveal')
  menuCam.kickFov(9)
  if (userGestured) sound('shutterReveal')
  await waitMs(520)
  ld.classList.remove('cutin', 'reveal', 'compact')
  show('loading', false)
}

boot()

if (location.hash === '#qa') {
  window.qa = {
    T,
    get env() { return courseArt },
    get c() { return c },
    get r() { return runs },
    get state() { return state },
    sim(t, k) { for (let i = 0; i < t * 120; i++) runs.advance(1 / 120, k) },
    get info() { return renderer.info.render },
    tele(s) { runs.me.s = s },
    setGameMode(m) {
      gameMode = m
      if (gameMode === 4 && p2Who === who) p2Who = (who + 1) % drivers.length
      choose(who, true); getRecord()
    },
    setP2(w, m = p2Mode) { p2Who = clamp(Math.floor(w), 0, drivers.length - 1); p2Mode = clamp(Math.floor(m), 0, 2); syncP2Setup(); getRecord() },
    getP2() { return { who: p2Who, mode: p2Mode } },
    getPhotoFilters() { return PHOTO_FILTERS.map(f => ({ ...f })) },
    capturePostcard(filterIdx = photoFilterIdx) {
      const cv = renderPhotoPostcardCanvas(filterIdx)
      return cv ? { width: cv.width, height: cv.height, filterName: PHOTO_FILTERS[filterIdx]?.name || '', dataUrl: cv.toDataURL('image/png') } : null
    },
    getCam2State() { return { pos: cam2.position.toArray(), fov: cam2.fov, aspect: cam2.aspect } },
    getSplitViewportState() { return { ...lastSplitViewport, camAspect: cam.aspect, cam2Aspect: cam2.aspect } },
    useP2(holdBack = false) { runs?.use(holdBack, 1) },
    useUltP2() { runs?.useUlt(1) },
    setDifficulty(d) { difficulty = d; choose(who, true) },
    setWeather(w) { weather = w; choose(who, true) },
    setHazards(v) { hazardsOn = !!v; choose(who, true) },
    enterPhotoMode, exitPhotoMode,
    getCupState() { return cup ? { stage: cup.stage, total: cup.totalStages, finished: cup.finished, standings: cup.getCupStandings() } : null },
    getMedalInfo(t) { return evaluateMedal(t, getMedalTargets(c, mode)) },
    getAchievements() { return [...loadUnlocked()] },
    renderShareCard() { return lastSharePayload ? renderShareCardCanvas(lastSharePayload).width : 0 },
    encodeChallenge: () => runs ? encodeChallengeCode({ track: index, mode, driver: who, time: runs.elapsed || 90, pts: runs.ghostRec }) : '',
    decodeChallenge: decodeChallengeCode,
    giveItem(id) { if (runs) { runs.me.rolling = 0; runs.me.item = id } },
    setEnergy(v) { if (runs) runs.me.energy = v },
    setWave(v) { forceWave = v },
    setStage(st, instant = false) { setMenuStage(st, { silent: true, instant }) },
    getStage() { return menuStage },
    getMenuCamState() { return lastMenuCamState },
    getRaceCamState() { return { pos: cam.position.toArray(), fov: cam.fov } },
    getKeys() { return { ...keys } },
    getCutInState() {
      return {
        state: cutInState,
        off: $('raceCutIn').classList.contains('off'),
        hudActive: $('hud').classList.contains('cutin-active'),
        imgReady: !!$('ciImg').src,
        kicker: $('ciKicker').textContent,
        name: $('ciName').textContent
      }
    },
    previewLoading(pct = 65, phaseTxt = '03 // 构建西土城与沙河实景赛道', modeFlag = '') {
      const ld = $('loading')
      ld.classList.remove('off', 'cutin', 'reveal', 'compact')
      setLoadingProgress(pct, phaseTxt)
      if (modeFlag === 'cutin') ld.classList.add('cutin')
      else if (modeFlag === 'reveal') ld.classList.add('cutin', 'reveal')
      else if (modeFlag === 'hide') ld.classList.add('off')
    },
    getLoadingState() {
      const ld = $('loading')
      return { off: ld.classList.contains('off'), cutin: ld.classList.contains('cutin'), reveal: ld.classList.contains('reveal'), pct: $('loadPct').textContent, phase: $('loadPhase').textContent }
    },
    syncHud() { if (runs) hud(0.016) },
    openGuide,
    useUlt() { runs?.useUlt() },
    start, home, load, choose
  }
}
