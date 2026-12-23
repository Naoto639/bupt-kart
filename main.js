import { T, course, courseDefs, PI, sin, cos, abs, clamp, min, mix, wrap, maps } from './engine'
import { scenery } from './world'
import { racetrack } from './track'
import { kart } from './kart'
import { vehicle } from './bike'
import { race, fmt, items, itemMeta, driverMeta, vehicleMeta, DRIFT_TIERS } from './race'
import { activate, mute, sound, motor, bgm, menuBgm } from './audio'
import { UI_ICONS, ITEM_ICON_KEYS, cleanLabel, stripNoticeEmoji, campusCode, formatRank, computeLiveDelta, formatLapDelta, buildBaseMap, drawMinimap } from './ui-assets'
import { MENU_STAGES, createMenuCamera, applyCountdownSweep, updatePodiumCam } from './menu-cam'
import { createMenuFx } from './menu-fx'

const $ = id => document.getElementById(id)
const show = (id, on) => $(id).classList.toggle('off', !on)
const cam = new T.PerspectiveCamera(49, 1, 0.13, 1400)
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
const WATERMARKS = {
  hub: ['BUPT KART', 'CAMPUS GRAND PRIX'],
  driver: ['DRIVER', 'SELECT YOUR RACER'],
  machine: ['MACHINE', 'CHASSIS & TELEMETRY'],
  circuit: ['CIRCUIT', 'CAMPUS TRACK & RULES'],
  archives: ['ARCHIVES', 'SKILLS & ITEMS DATA']
}

let mode = 0, gameMode = 0, hazardsOn = true, who = 0, index = 0
let state = 'menu', menuStage = 'hub', archiveOrigin = 'hub', archiveTab = 0, hubFocus = 0
let runs, world, c, courseArt, track, view = 0, now = 1, last = performance.now()
let keys = {}, messageTime = 0, best = 0, ratio = 1
let fx = $('fx').getContext('2d'), envs = [], titles = [], text = '', portrait = false
let avatarUrls = [], forceWave = null, finishTimer = 0, confetti = []
let autoGas = coarseQuery.matches
let selectedAt = 0, prevUltActive = false, ultRibbonTimer = 0
let userGestured = false, endElapsed = 0, deltaTimer = 0, prevLapCount = 0
let lastMenuCamState = { stage: 'hub', pos: [0, 0, 0], look: [0, 0, 0], fov: 49 }

const drivers = driverMeta.map(d => d.id)
const vehicleBtns = [...$('vehicles').children]
const modeBtns = [...$('modes').children]
const hazardBtns = [...$('hazardsToggle').children]
const hubBtns = [...document.querySelectorAll('#st-hub .hub-item')]
const arcTabBtns = [...$('arcTabs').children]
const dockSegBtns = [...document.querySelectorAll('#loadoutDock .dock-seg')]

// Populate static inline SVG icons & segmented bars
$('full').innerHTML = UI_ICONS.fullscreen
$('pause').innerHTML = UI_ICONS.pause
$('prev').innerHTML = UI_ICONS.prev
$('next').innerHTML = UI_ICONS.next
for (const btn of document.querySelectorAll('.backBtn')) btn.innerHTML = UI_ICONS.back + '<span>' + btn.textContent + '</span>'
for (let s = 0; s < 3; s++) $('vseg' + s).innerHTML = '<i></i>'.repeat(12)
$('rpmSegs').innerHTML = '<i></i>'.repeat(10)
const rpmNodes = [...$('rpmSegs').children]

const playUi = key => { activate(); sound(key) }
const recordKey = () => 'bupt_kart_v2_' + index + '_m' + gameMode
const ghostKey = () => 'bupt_kart_ghost_v1_' + index
const loadGhost = () => { try { return JSON.parse(localStorage.getItem(ghostKey()) || 'null') } catch { return null } }
const saveGhost = rec => { try { localStorage.setItem(ghostKey(), JSON.stringify({ id: who, mode, pts: rec })) } catch {} }

function resize() {
  const w = innerWidth, h = innerHeight
  portrait = w < h
  cam.aspect = w / h
  cam.updateProjectionMatrix()
  ratio = Math.min(window.devicePixelRatio, 1.65, Math.sqrt(2200000 / w / h))
  renderer.setPixelRatio(ratio)
  renderer.setSize(w, h, false)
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

function getRecord() {
  try { best = Number(localStorage.getItem(recordKey())) || 0 } catch { best = 0 }
  const hasGhost = gameMode && !!loadGhost()
  const modeTag = gameMode ? (hasGhost ? '单人计时赛（幽灵车就绪）' : '单人计时赛') : '6 车竞速赛'
  $('record').textContent = c.laps + ' 圈 / ' + (best ? '最佳 ' + fmt(best) + (hasGhost ? ' / 幽灵车就绪' : '') : modeTag)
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
  $('ultRibbon').classList.remove('show')
  $('ultAura').classList.remove('on')
  $('draftBar').classList.remove('on', 'bus')
  $('draftFill').style.width = '0%'
  $('itemFill').style.width = '0%'
  show('delta', false)
  show('launchCue', false)
  show('gridIntro', false)
}

function syncHubFocus() {
  hubBtns.forEach((btn, i) => btn.classList.toggle('focus', i === hubFocus))
}

function syncMenuSummary() {
  const d = driverMeta[who], v = vehicleMeta[mode]
  const cleanName = cleanLabel(c.name), cleanTitle = cleanLabel(c.title)
  $('hubDriverMeta').textContent = d.num + ' ' + d.name
  $('hubVehMeta').textContent = v.name
  $('hubTrackMeta').textContent = cleanName + ' / ' + (gameMode ? '计时赛' : '竞速赛')
  $('dockDriver').textContent = d.name + ' ' + d.num
  $('dockVeh').textContent = v.name
  $('dockTrack').textContent = cleanName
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
  } else {
    body.innerHTML =
      `<div class="arc-grid two">` +
      `<div class="card"><div class="ic" style="background:#0f4be6">${UI_ICONS.bus}</div><div><h3>校园机关与近道</h3><p><b>赛前可自由开关【机关开 / 机关关】</b>：开启后，快递无人车会变道巡航（可跳过、清除或开大撞飞）；紧跟蓝色北邮校车车尾可触发强力尾流加速。<br><b>隐藏近道</b>：每条赛道各藏 1 处草坪近道（加速或兔跳切入不减速）和 1 处内弯飞跃跳台。</p></div></div>` +
      `<div class="card"><div class="ic" style="background:#0a6ec2">${UI_ICONS.flag}</div><div><h3>漂移、起步与幽灵车</h3><p>过弯按住 <b>空格</b> 漂移可蓄出青、橙、紫三段涡轮加速；倒计时 <b>2 到 1</b> 踩油门触发<b>完美起步</b>。<br>吃到道具箱会自动摇奖（再按 <b>E</b> 提前停盘）；<b>单人计时赛</b>破纪录会自动保存幽灵车陪跑。</p></div></div>` +
      `</div>` +
      `<div class="arc-keys"><b>W / ↑</b> 加速 &nbsp; <b>S / ↓</b> 刹车 &nbsp; <b>A D / ← →</b> 转向 &nbsp; <b>空格</b> 漂移（单车直道轻点为兔跳） &nbsp; <b>E</b> 道具 &nbsp; <b>Q / F</b> 大招 &nbsp; <b>C</b> 视角 &nbsp; <b>M</b> 静音 &nbsp; <b>Esc</b> 暂停或返回</div>`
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
      art: scenery(scene, courseData),
      road: racetrack(scene, courseData),
      showcase: [],
      baseMap: buildBaseMap(courseData, maps)
    }
  }
  const e = envs[i]
  world = e.scene; c = e.courseData; track = e.road; courseArt = e.art; titles = e.showcase
  track.p.visible = true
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

function chase(dt) {
  const k = runs.me
  const behind = [5.7, 8.8, 3.15][view], height = [3.10, 5.42, 0.72][view]
  let a = c.at(k.s - behind, k.d * 0.88), target = c.at(k.s + 5 + k.v * 0.094, k.d * 0.77)
  for (const other of runs.cars) {
    if (other.i) {
      const gap = wrap(k.s - other.s, c.length)
      if (gap < behind + 1.45 && gap > 1.22 && abs(other.d - k.d) < (view === 2 ? 4.2 : 3.2)) other.model.root.visible = false
    }
  }
  if (view === 2) {
    a = c.at(k.s - behind, k.d - 1.7)
    target = c.at(k.s + 3.6, k.d - 0.88)
  }
  const f = portrait ? 76 : ([60, 55, 69][view] + k.v * 0.155 + (k.boost || k.ult > 0 ? 6.5 : 0))
  cam.fov = mix(cam.fov, f, min(1, dt * 6))
  cam.updateProjectionMatrix()
  const rise = mode && view !== 2 ? 0.47 : 0
  cam.position.set(a.x, height + rise + k.road.shake * (view === 2 ? 1 : 0.68) + Math.max(0, k.model.p.position.y) * 0.42, a.z)
  cam.lookAt(target.x, rise + (view === 2 ? 0.84 : 0.97) + Math.max(0, k.model.p.position.y) * 0.22, target.z)
  cam.rotateZ(-k.turn * 0.028 + k.model.p.rotation.z * 0.059 + k.road.roll * 0.14)
}

function updateHudTelemetry(k, dt) {
  const t = runs.elapsed
  const lap = clamp(Math.floor(k.s / c.length) + 1, 1, c.laps)
  const rk = formatRank(k.rank, runs.timeTrial)
  $('position').innerHTML = `<span class="rk-num">${rk.main}</span><span class="rk-ord">${rk.suffix}</span><span class="rk-sub">${rk.sub}</span>`
  $('lap').textContent = 'LAP ' + lap + '/' + c.laps
  $('time').textContent = fmt(t)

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
    if (prevLapCount >= 2 && !runs.ended) {
      const ld = formatLapDelta(runs.lapTimes)
      if (ld) notify((prevLapCount === c.laps - 1 ? '最后一圈' : ('第 ' + (prevLapCount + 1) + ' 圈')) + ' / 较上圈 ' + ld)
    }
  }

  const kmh = Math.round(k.v * 3.6)
  $('km').textContent = kmh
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
  $('ultFill').style.width = clamp(active ? (k.ult / (ULT_DURS[k.id] || 4.0)) * 100 : k.energy, 0, 100) + '%'
  $('ultBtn').classList.toggle('ready', ready)
  $('ultBtn').classList.toggle('active', active)
  $('tUlt').classList.toggle('ready', ready || active)
  $('ultTxt').textContent = active ? ('生效中 ' + k.ult.toFixed(1) + 's') : ready ? '大招就绪 [Q]' : ('大招 ' + Math.floor(k.energy) + '%')

  $('big').textContent = runs.count > 0 ? Math.ceil(runs.count) : t < 0.72 ? 'GO!' : ''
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
  if (showCorner) $('cornerWarn').textContent = ca < 0 ? (abs(ca) > 0.034 ? '❮❮ 急左弯' : '❮ 左弯') : (abs(ca) > 0.034 ? '急右弯 ❯❯' : '右弯 ❯')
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

function updateRaceFx(k) {
  const w = innerWidth, h = innerHeight
  fx.clearRect(0, 0, w, h)
  if (runs.lightningFlash > 0) {
    fx.fillStyle = `rgba(215,248,255,${(runs.lightningFlash / 0.72) * 0.68})`
    fx.fillRect(0, 0, w, h)
  }
  if (k.boost || k.ult > 0 || k.bullet > 0) {
    fx.lineWidth = k.ult > 0 ? 2.4 : 1.8
    fx.strokeStyle = k.ult > 0 ? 'rgba(0,229,255,0.68)' : 'rgba(190,248,255,0.58)'
    fx.beginPath()
    for (let j = 0; j < 52; j++) {
      const ang = j * 13.48, r = 0.39 + wrap(j * 23.28 + now * 2, 0.34), X = cos(ang) * w, Y = sin(ang) * h
      fx.moveTo(w * 0.5 + X * r, h * 0.44 + Y * r)
      fx.lineTo(w * 0.5 + X * (r + 0.15), h * 0.44 + Y * (r + 0.15))
    }
    fx.stroke()
  }
  if (view !== 2 && (k.drift > 0.12 || k.boost || k.ult > 0)) {
    fx.lineWidth = k.drift > DRIFT_TIERS[2] ? 4.2 : 3
    fx.strokeStyle = k.ult > 0 ? '#00e5ff' : k.boost ? '#7cf7ff' : k.drift > DRIFT_TIERS[2] ? '#c86bff' : k.drift > DRIFT_TIERS[1] ? '#ffba1a' : '#00e5ff'
    for (const side of [-1, 1]) {
      for (let j = 0; j < (k.drift > DRIFT_TIERS[2] ? 18 : 13); j++) {
        const r = wrap(now * 3.4 + j * 0.15, 1)
        const px = w / 2 + side * h * (0.102 + r * (0.085 + 0.04 * sin(j * 132)))
        const py = h * ((view === 1 ? 0.735 : 0.78) + r * 0.19 + 0.04 * sin(j * 26))
        fx.beginPath(); fx.moveTo(px, py); fx.lineTo(px + side * 10, py + 8); fx.stroke()
      }
    }
  }
}

function hud(dt = 0.016) {
  const k = runs.me
  updateHudTelemetry(k, dt)
  mini('map', true)
  motor(k.v, k.boost || k.ult > 0 || k.bullet > 0, mode)
  if (runs.count <= 0 && state === 'race') bgm(true, runs.finalLap, c.night)
  updateRaceFx(k)
}

function start() {
  activate()
  userGestured = true
  keys = {}
  clearTouchInput()
  closeDialog()
  resetRunUi()
  menuBgm(false)
  bgm(false)
  if (runs) world.remove(runs.p)
  titles.forEach(b => (b.root.visible = false))
  runs = race(world, c, track, who, raceNotify, sound, mode, gameMode, gameMode === 1 ? loadGhost() : null, hazardsOn)
  runs.place(now, 0.016)
  state = 'race'
  archiveOrigin = 'hub'
  messageTime = 0
  text = ''
  $('notice').textContent = ''
  $('gridIntro').innerHTML =
    `<div class="gi-kicker">${campusCode(c)} // ${gameMode ? 'TIME TRIAL' : '6-RACER GP'}</div>` +
    `<div class="gi-name">${cleanLabel(c.name)}</div>` +
    `<div class="gi-meta">${cleanLabel(c.title)} / ${c.laps} 圈</div>`
  cam.fov = 60
  show('menu', false); show('hud', true); show('radarWrap', true); show('pause', true); show('campusClock', false)
  $('tools').classList.add('in-race')
  show('cornerWarn', false); show('missileWarn', false)
  triggerWipe()
  sound('tick')
  last = performance.now()
}

function home() {
  bgm(false)
  resetRunUi()
  if (runs) { world.remove(runs.p); runs = null }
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

function pause() {
  if (state === 'pause') {
    closeDialog()
    state = 'race'
    last = performance.now()
    sound('uiConfirm')
    if (runs && runs.count <= 0) bgm(true, runs.finalLap, c.night)
  } else if (state === 'race') {
    bgm(false)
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
      buttons: [['继续比赛', pause], ['查看技能与道具图鉴', () => openGuide(0)], ['重新开始', start], ['返回主菜单', home]]
    })
  }
}

function beginCelebration() {
  bgm(false); motor(0)
  state = 'celebrate'
  finishTimer = location.hash === '#qa' ? 0.32 : 1.65
  show('cornerWarn', false); show('missileWarn', false)
  $('ultRibbon').classList.remove('show')
  $('ultAura').classList.remove('on')
  confetti = Array.from({ length: 95 }, () => ({
    x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.45,
    vx: (Math.random() - 0.5) * 140, vy: 120 + Math.random() * 220,
    rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, sz: 6 + Math.random() * 8,
    col: ['#00e5ff', '#7cf7ff', '#0f4be6', '#ffffff', '#ffba1a', '#38b6ff'][Math.floor(Math.random() * 6)]
  }))
}

function result() {
  state = 'end'
  endElapsed = 0
  show('hud', false); show('pause', false); show('gridIntro', false)
  const record = !best || runs.elapsed < best
  if (record) {
    try { localStorage.setItem(recordKey(), runs.elapsed) } catch {}
    if (gameMode === 1 && runs.ghostRec.length > 4) saveGhost(runs.ghostRec)
  }
  const modeLabel = gameMode ? '单人计时赛' : '6 车竞速赛'
  const won = gameMode ? record : runs.me.rank === 1
  const heading = gameMode ? (record ? '计时赛新纪录' : '计时完赛') : (runs.me.rank === 1 ? '全场冠军' : '第 ' + runs.me.rank + ' 名')
  const board = runs.standings(), t0 = board[0].time
  const rowsHtml = board.map((r, idx) => {
    const d = driverMeta[r.id], tm = r.rank === 1 ? fmt(r.time) : ('+' + (r.time - t0).toFixed(2) + 's')
    return `<div class="row${r.me ? ' meRow' : ''}" style="animation-delay:${location.hash === '#qa' ? 0 : idx * 24}ms"><span class="rk">#${r.rank}</span><img src="${avatarUrls[r.id]}" alt="${d.name}"><span class="nm">${d.name} <small style="opacity:.75">${d.num}</small></span><span class="tm">${tm}</span></div>`
  }).join('')
  const lapsHtml = '<div class="lapsLine">' + runs.lapTimes.map((t, i) => '<span>LAP ' + (i + 1) + ' ' + fmt(t) + '</span>').join('') + '</div>'
  const st = runs.stats || { maxKmh: 0, driftBoosts: 0, ultCount: 0 }
  const statsHtml =
    `<div class="telemetry-chips">` +
    `<div class="t-chip"><small>最高时速</small><b>${st.maxKmh} KM/H</b></div>` +
    `<div class="t-chip"><small>漂移涡轮</small><b>${st.driftBoosts} 次</b></div>` +
    `<div class="t-chip"><small>大招释放</small><b>${st.ultCount} 次</b></div></div>`
  $('modal').classList.add('result-split')
  dialog({
    title: heading,
    watermark: won ? 'VICTORY' : 'RESULT',
    icon: won ? UI_ICONS.trophy : UI_ICONS.flag,
    stamp: record ? 'NEW RECORD' : (won ? 'VICTORY' : 'FINISH'),
    body:
      `<p>${cleanLabel(c.name)} / ${cleanLabel(c.title)} (${modeLabel} / ${vehicleMeta[mode].name})</p>` +
      `<p>你的用时 <b>${fmt(runs.elapsed)}</b>${record ? (gameMode ? ' — 新纪录并已刷新幽灵车' : ' — 新纪录') : ''}</p>` +
      statsHtml + lapsHtml + `<div class="board">${rowsHtml}</div>`,
    buttons: [['再跑一场', start], ['返回主菜单', home]],
    wide: !gameMode
  })
}

function switchCourse(direction = 1) {
  if (state !== 'menu') return
  playUi('uiNav')
  menuFx.pulse(0.35, 0.5)
  load(wrap(index + direction, courseDefs.length))
}

function audioIcon(on) {
  const el = $('sound')
  el.innerHTML = on ? UI_ICONS.soundOn : UI_ICONS.soundOff
  el.setAttribute('aria-pressed', String(on))
  el.setAttribute('aria-label', on ? '静音' : '开启声音')
  el.title = on ? '声音：开 (M)' : '声音：关 (M)'
}

// Event bindings
vehicleBtns.forEach((btn, i) => (btn.onclick = () => { mode = i; choose(who) }))
modeBtns.forEach((btn, i) => (btn.onclick = () => { gameMode = i; choose(who); getRecord() }))
hazardBtns.forEach((btn, i) => (btn.onclick = () => { hazardsOn = i === 0; choose(who) }))
drivers.forEach((id, i) => ($(id).onclick = () => choose(i)))
$('sound').onclick = () => audioIcon(mute())
audioIcon(true)
$('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.())?.catch?.(() => {})
$('pause').onclick = pause
$('start').onclick = start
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
    if (target === 'start') start()
    else if (target === 'archives') openGuide(0)
    else setMenuStage(target)
  }
})
for (const btn of document.querySelectorAll('.backBtn')) btn.onclick = () => (menuStage === 'archives' ? closeArchives() : setMenuStage('hub'))
arcTabBtns.forEach(btn => (btn.onclick = () => { playUi('uiNav'); renderArchives(Number(btn.dataset.tab)) }))

window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  const a = e.code
  if (state === 'race' && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(a)) e.preventDefault()
  keys[a] = true
  if (a === 'KeyM') $('sound').click()

  if (a === 'Escape' || (a === 'KeyP' && (state === 'race' || state === 'pause'))) {
    e.preventDefault()
    if (state === 'guide') return closeArchives()
    if (state === 'menu') { if (menuStage !== 'hub') setMenuStage('hub'); return }
    return pause()
  }

  // Let native button clicks handle Enter/Space when keyboard focus sits on a button outside active racing
  if (state !== 'race' && document.activeElement?.tagName === 'BUTTON' && (a === 'Enter' || a === 'Space')) return

  if (state === 'guide' || (state === 'menu' && menuStage === 'archives')) {
    if (a === 'ArrowLeft' || a === 'ArrowRight') {
      e.preventDefault(); playUi('uiNav')
      renderArchives(wrap(archiveTab + (a === 'ArrowRight' ? 1 : -1), 3))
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
    if (state === 'end') { e.preventDefault(); return start() }
    if (state === 'pause') { e.preventDefault(); return pause() }
    return
  }

  if (state === 'race') {
    if (a === 'KeyE' || a === 'ShiftLeft') runs.use()
    if (a === 'KeyQ' || a === 'KeyF') runs.useUlt()
    if (a === 'KeyC') { view = (view + 1) % 3; notify(['追车视角', '高位视角', '后轮视角'][view]) }
  }
})
window.addEventListener('keyup', e => (keys[e.code] = false))

$('tAuto').classList.toggle('on', autoGas)
$('tAuto').onclick = () => { autoGas = !autoGas; $('tAuto').classList.toggle('on', autoGas); playUi('uiNav') }
const touchBtns = [...document.querySelectorAll('#touch button[data-key]')]
const touchPointers = new Map(touchBtns.map(b => [b, new Set()]))
function clearTouchInput() {
  for (const [btn, ids] of touchPointers) {
    ids.clear()
    btn.classList.remove('hit')
    keys[btn.dataset.key] = false
  }
  $('tItem').classList.remove('hit')
  $('tUlt').classList.remove('hit')
}
for (const btn of touchBtns) {
  const ids = touchPointers.get(btn), key = btn.dataset.key
  btn.addEventListener('pointerdown', e => {
    e.preventDefault()
    ids.add(e.pointerId)
    try { btn.setPointerCapture(e.pointerId) } catch {}
    btn.classList.add('hit')
    keys[key] = true
  })
  const release = e => {
    if (e && e.pointerId !== undefined) ids.delete(e.pointerId)
    else ids.clear()
    if (!ids.size) { keys[key] = false; btn.classList.remove('hit') }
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

function frame(ms) {
  const dt = clamp((ms - last) / 1000, 0.001, 0.1)
  last = ms
  if (state === 'menu' || state === 'race' || state === 'guide' || state === 'celebrate' || state === 'end') {
    now += dt
    if (state === 'menu' || (state === 'guide' && archiveOrigin === 'hub')) {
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
      cam.position.set(v.x + sin(ang) * 5.2, 2.45, v.z + cos(ang) * 5.2)
      cam.lookAt(v.x, 1.35, v.z)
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
      runs.me.model.animate(now, 0, false, false, 0, 1, 1, runs.me.s, runs.me.road, 0, 4)
      courseArt.setShowcase(runs.me.model.root.position, runs.me.model.root.rotation.y, true)
      updatePodiumCam(cam, runs.me, c, now, endElapsed, portrait, isReducedMotion())
      renderMenuFx(dt, 'archives')
    } else if (state === 'race') {
      courseArt.setShowcase(null, 0, false)
      messageTime -= dt
      const activeKeys = autoGas && !keys.KeyS && !keys.ArrowDown ? { ...keys, KeyW: true } : keys
      for (let t = dt; t > 0; t -= 1 / 120) runs.advance(min(t, 1 / 120), activeKeys)
      runs.place(now, min(dt, 0.035))
      if (!applyCountdownSweep(cam, runs, c, mode, portrait, isReducedMotion() || location.hash === '#qa').sweeping) chase(dt)
      hud(dt)
      if (runs.ended) beginCelebration()
    }
    courseArt.update(now, cam)
    track.update(now)
    renderer.render(world, cam)
  }
  requestAnimationFrame(frame)
}

drivers.forEach((_, i) => avatar(i))
resize()
load(0)
setMenuStage('hub', { silent: true, instant: true })
show('loading', false)
requestAnimationFrame(frame)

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
    setGameMode(m) { gameMode = m; choose(who, true); getRecord() },
    setHazards(v) { hazardsOn = !!v; choose(who, true) },
    giveItem(id) { if (runs) { runs.me.rolling = 0; runs.me.item = id } },
    setEnergy(v) { if (runs) runs.me.energy = v },
    setWave(v) { forceWave = v },
    setStage(st, instant = false) { setMenuStage(st, { silent: true, instant }) },
    getStage() { return menuStage },
    getMenuCamState() { return lastMenuCamState },
    getRaceCamState() { return { pos: cam.position.toArray(), fov: cam.fov } },
    getKeys() { return { ...keys } },
    syncHud() { if (runs) hud(0.016) },
    openGuide,
    useUlt() { runs?.useUlt() },
    start, home, load, choose
  }
}
