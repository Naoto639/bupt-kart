const svg = body => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`

export const UI_ICONS = {
  soundOn: svg('<polygon points="4 9 8 9 13 4 13 20 8 15 4 15" fill="currentColor" stroke="none"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19.2 5.5a9 9 0 0 1 0 13"/>'),
  soundOff: svg('<polygon points="4 9 8 9 13 4 13 20 8 15 4 15" fill="currentColor" stroke="none"/><path d="M16 9l6 6M22 9l-6 6"/>'),
  musicOn: svg('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  musicOff: svg('<path d="M9 18V5l12-2v9M3 3l18 18"/><circle cx="6" cy="18" r="3"/>'),
  cup: svg('<path d="M8 21h8M12 17v4M6 4h12v5a6 6 0 0 1-12 0V4Z"/><path d="M6 6H3v2a3 3 0 0 0 3 3M18 6h3v2a3 3 0 0 1-3 3"/>'),
  medal: svg('<circle cx="12" cy="14" r="6"/><path d="M9 3l3 5 3-5M7 3h10"/>'),
  fullscreen: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  pause: svg('<rect x="6" y="4" width="4" height="16" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" fill="currentColor" stroke="none"/>'),
  help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .8c0 1.7-2.5 2-2.5 3.6"/><circle cx="12" cy="17.2" r="1" fill="currentColor" stroke="none"/>'),
  back: svg('<path d="M19 12H6M11 7l-5 5 5 5"/>'),
  prev: svg('<path d="M15 5l-7 7 7 7"/>'),
  next: svg('<path d="M9 5l7 7-7 7"/>'),
  day: svg('<circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>'),
  sunset: svg('<path d="M3 17h18M6 17a6 6 0 0 1 12 0"/><path d="M12 5v3M6.3 8.3l2 2M17.7 8.3l-2 2M7 20h10"/>'),
  night: svg('<path d="M20 14.5A8 8 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5Z" fill="currentColor" stroke="none"/>'),
  reverse: svg('<path d="M4 9h12a4 4 0 1 1 0 8H9"/><path d="M8 5L4 9l4 4"/>'),
  trophy: svg('<path d="M8 21h8M12 17v4M6 4h12v4a6 6 0 0 1-12 0V4Z"/><path d="M6 6H3v2a3 3 0 0 0 3 3M18 6h3v2a3 3 0 0 1-3 3"/>'),
  flag: svg('<path d="M5 3v18"/><path d="M5 4h13l-2.5 4.5L18 13H5" fill="currentColor" fill-opacity=".22"/>'),
  bolt: svg('<polygon points="13 2 4 14 11 14 10 22 20 10 13 10" fill="currentColor" stroke="none"/>'),
  shield: svg('<path d="M12 3l7 3v5c0 4.6-3 8.2-7 10-4-1.8-7-5.4-7-10V6l7-3Z" fill="currentColor" fill-opacity=".22"/>'),
  radar: svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12l5.6-5.6"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>'),
  leaf: svg('<path d="M19 5C12 5 6 9.5 6 17c4.5 0 13-1 13-12Z" fill="currentColor" fill-opacity=".22"/><path d="M6 19c2.5-3 5.5-5.8 9.5-8.5"/>'),
  storm: svg('<path d="M6 14a4 4 0 1 1 1.4-7.7A5 5 0 0 1 17.5 8a3.5 3.5 0 0 1 .5 6H6Z"/><polygon points="12.5 13 9 18 12 18 11 22 15.5 16.5 12.5 16.5" fill="currentColor" stroke="none"/>'),
  bus: svg('<rect x="4" y="5" width="16" height="12" rx="2"/><path d="M4 11h16M7 17v2M17 17v2"/><circle cx="8" cy="14" r="1" fill="currentColor" stroke="none"/><circle cx="16" cy="14" r="1" fill="currentColor" stroke="none"/>'),
  drone: svg('<circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/><path d="M5 6h5M14 6h5M5 18h5M14 18h5M7.5 6l2.5 4M16.5 6L14 10M7.5 18l2.5-4M16.5 18L14 14"/>'),
  box: svg('<polygon points="12 3 20 7.5 20 16.5 12 21 4 16.5 4 7.5" fill="currentColor" fill-opacity=".16"/><path d="M4 7.5L12 12l8-4.5M12 12v9"/>')
}

export const ITEM_ICON_KEYS = ['box', 'bolt', 'shield', 'radar', 'leaf', 'storm', 'bus', 'drone']

export const cleanLabel = str => String(str || '').replace(/[🌙↺]/g, '').replace(/\s{2,}/g, ' ').trim()

export const stripNoticeEmoji = str =>
  String(str || '').replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').replace(/\s{2,}/g, ' ').trim()

export function campusCode(courseData) {
  const campus = courseData.campus === 1 ? 'SHAHE' : 'XITUCHENG'
  const phase = courseData.night ? 'NIGHT' : (courseData.campus === 1 ? 'SUNSET' : 'DAY')
  return `${campus} // ${phase}`
}

export function formatRank(rank, timeTrial, total = 6) {
  if (timeTrial) return { main: 'TT', suffix: '', sub: 'SOLO' }
  const maxN = Math.max(1, Math.min(6, Math.round(total || 6)))
  const n = Math.max(1, Math.min(maxN, Math.round(rank || 1)))
  return { main: String(n), suffix: ['ST', 'ND', 'RD'][n - 1] || 'TH', sub: 'OF ' + maxN }
}

function fmtDelta(sec) {
  const d = Math.max(-99.9, Math.min(99.9, sec))
  if (d <= -0.05) return { text: d.toFixed(1) + 's', tone: 'ahead' }
  if (d >= 0.05) return { text: '+' + d.toFixed(1) + 's', tone: 'behind' }
  return { text: '±0.0s', tone: 'ahead' }
}

export function computeLiveDelta(runs) {
  if (!runs || runs.count > 0 || runs.elapsed < 1.5 || !runs.me) return { text: '', tone: '' }
  const refV = Math.max(20, runs.me.v || 24)
  if (runs.timeTrial) {
    return runs.ghostPos ? fmtDelta((runs.ghostPos.s - runs.me.s) / refV) : { text: '', tone: '' }
  }
  const cars = (runs.cars || []).filter(c => !c.eliminated)
  if (cars.length < 2) return { text: '', tone: '' }
  const sorted = [...cars].sort((a, b) => (a.finish && b.finish ? a.finish - b.finish : b.s - a.s))
  const idx = sorted.indexOf(runs.me)
  if (idx < 0) return { text: '', tone: '' }
  const refCar = idx === 0 ? sorted[1] : sorted[idx - 1]
  return fmtDelta((refCar.s - runs.me.s) / refV)
}

export function formatLapDelta(lapTimes) {
  if (!Array.isArray(lapTimes) || lapTimes.length < 2) return ''
  const diff = lapTimes[lapTimes.length - 1] - lapTimes[lapTimes.length - 2]
  if (diff <= -0.05) return '快 ' + Math.abs(diff).toFixed(2) + 's'
  if (diff >= 0.05) return '慢 ' + diff.toFixed(2) + 's'
  return '持平'
}

export function buildBaseMap(courseData, maps) {
  const w = 420, h = 360
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const g = cv.getContext('2d')
  const mp = maps[courseData.campus], nt = !!courseData.night, sh = courseData.campus === 1
  const far = courseData.pts
  const xs = far.map(p => p.x), zs = far.map(p => p.z)
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs)
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2
  const scale = Math.max(maxX - minX, (maxZ - minZ) * 1.18)
  Object.assign(courseData, { cx, cz, scale })
  const r = w * 0.78 / scale
  const x = u => w * 0.5 + (u - cx) * r
  const y = v => h * 0.5 + (v - cz) * r
  const trace = (pts, close = false) => {
    g.beginPath()
    pts.forEach(([px, pz], k) => (k ? g.lineTo(x(px), y(pz)) : g.moveTo(x(px), y(pz))))
    if (close) g.closePath()
  }

  // Deep-sea radar base & grid
  g.fillStyle = nt ? '#02091c' : '#030e29'
  g.fillRect(0, 0, w, h)
  g.strokeStyle = 'rgba(0,229,255,0.10)'
  g.lineWidth = 1
  for (let gx = 42; gx < w; gx += 42) { g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx, h); g.stroke() }
  for (let gy = 45; gy < h; gy += 45) { g.beginPath(); g.moveTo(0, gy); g.lineTo(w, gy); g.stroke() }
  g.strokeStyle = 'rgba(124,247,255,0.18)'
  g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke()

  g.lineCap = 'round'
  g.lineJoin = 'round'

  // Roads, buildings, stadium/courts, lakes
  g.strokeStyle = nt ? 'rgba(0,229,255,0.20)' : 'rgba(74,148,255,0.24)'
  for (const [rw, pts] of mp.roads) { g.lineWidth = Math.max(1.4, rw * r * 0.72); trace(pts); g.stroke() }

  g.fillStyle = nt ? 'rgba(20,46,120,0.58)' : 'rgba(18,56,142,0.52)'
  g.strokeStyle = nt ? 'rgba(0,229,255,0.34)' : 'rgba(0,229,255,0.24)'
  g.lineWidth = 1
  for (const [, , , pts] of mp.buildings) { trace(pts, true); g.fill(); g.stroke() }

  g.fillStyle = 'rgba(255,43,86,0.38)'
  g.beginPath()
  if (!sh) g.ellipse(x(174), y(107), 42 * r, 74 * r, 0, 0, Math.PI * 2)
  else g.ellipse(x(-311), y(-163), 52 * r, 90 * r, 0.34, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = 'rgba(0,229,255,0.22)'
  for (const [qx, qz, qw, qd] of (mp.courts || [])) g.fillRect(x(qx - qw / 2), y(qz - qd / 2), qw * r, qd * r)

  g.fillStyle = 'rgba(0,196,255,0.68)'
  for (const lake of mp.lake) { trace(lake, true); g.fill() }

  // Dual-layer luminous circuit ribbon & diamond start gate
  g.beginPath()
  far.forEach((p, k) => { if (k % 6 === 0) k ? g.lineTo(x(p.x), y(p.z)) : g.moveTo(x(p.x), y(p.z)) })
  g.closePath()
  g.strokeStyle = nt ? '#1b6cff' : '#0f4be6'; g.lineWidth = 16; g.stroke()
  g.strokeStyle = nt ? '#5ef6ff' : '#7cf7ff'; g.lineWidth = 7.5; g.stroke()

  const s0 = courseData.at(0)
  g.save()
  g.translate(x(s0.x), y(s0.z))
  g.rotate(Math.PI / 4)
  g.fillStyle = '#ffffff'; g.strokeStyle = '#0f4be6'; g.lineWidth = 2.5
  g.fillRect(-6, -6, 12, 12); g.strokeRect(-6, -6, 12, 12)
  g.restore()
  return cv
}

export function drawMinimap(canvas, baseMap, courseData, runs) {
  const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height
  g.clearRect(0, 0, w, h)
  g.drawImage(baseMap, 0, 0, w, h)
  const r = w * 0.78 / courseData.scale
  const x = u => w * 0.5 + (u - courseData.cx) * r
  const y = v => h * 0.5 + (v - courseData.cz) * r
  const dot = (v, rad, fill, stroke = '#020b1f', lw = 3) => {
    g.beginPath(); g.arc(x(v.x), y(v.z), rad, 0, Math.PI * 2)
    g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = lw; g.stroke()
  }
  const arrow = (v, rad, fill, stroke = '#ffffff') => {
    const px = x(v.x), py = y(v.z), ang = Math.atan2(v.dz, v.dx)
    g.save(); g.translate(px, py); g.rotate(ang)
    g.beginPath()
    g.moveTo(rad * 1.35, 0)
    g.lineTo(-rad * 0.95, -rad * 0.92)
    g.lineTo(-rad * 0.45, 0)
    g.lineTo(-rad * 0.95, rad * 0.92)
    g.closePath()
    g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = 2.6; g.stroke()
    g.restore()
  }

  // Shortcut hints on track
  if (runs?.shortcuts) {
    for (const sc of runs.shortcuts) {
      const sv = courseData.at(sc.type === 'grass' ? (sc.s0 + sc.s1) * 0.5 : sc.s)
      dot(sv, 6.5, sc.type === 'grass' ? '#36f59e' : '#ffdf28', '#020b1f', 2)
    }
  }
  if (!runs) return arrow(courseData.at(0), 12, '#00e5ff', '#ffffff')
  if (runs.hazards) {
    for (const hz of runs.hazards.list) dot(courseData.at(hz.s), hz.kind === 'bus' ? 10.5 : 7, hz.kind === 'bus' ? '#3b9cff' : '#ffba1a')
    if (runs.hazards.cat) dot(courseData.at(runs.hazards.cat.s), 7.5, '#ff9a3c', '#ffffff', 2.2)
  }
  if (runs.shots) for (const sh of runs.shots) if (sh.life > 0) dot(courseData.at(sh.s), 6.5, '#ff4870', '#ffffff', 2)
  if (runs.drones) for (const dr of runs.drones) if (dr.life > 0) dot(courseData.at(dr.s), 10.5, '#ff2b56', '#ffdf28', 3)
  if (runs.ghostPos) dot(courseData.at(runs.ghostPos.s), 10.5, runs.ghostIsChallenge ? '#ff64e0' : '#d4fbff', '#0f4be6', 2.5)
  for (const k of [...runs.cars].reverse()) {
    if (k.eliminated) continue
    if (k.playerIdx === 0 || (!runs.splitScreen && !k.i)) arrow(courseData.at(k.s), 13.5, '#00e5ff', '#ffffff')
    else if (k.playerIdx === 1) arrow(courseData.at(k.s), 13.0, '#ff4fd8', '#ffffff')
    else dot(courseData.at(k.s), 8.5, '#ff2b56', '#020b1f', 2.5)
  }
}
