import { clamp, wrap } from '../core/engine'

// === 1. Difficulty Tiers (50cc / 100cc / 150cc) ===
export const DIFFICULTIES = [
  { id: 0, name: '休闲', code: '50CC', aiSpeed: 0.89, rubber: 0.65, aiSkill: 0.35, desc: '对手节奏平缓，适合熟悉双校区弯道与捷径。' },
  { id: 1, name: '校队', code: '100CC', aiSpeed: 1.00, rubber: 1.00, aiSkill: 0.70, desc: '标准竞速强度，攻防与尾流节奏均衡。' },
  { id: 2, name: '卷王', code: '150CC', aiSpeed: 1.10, rubber: 1.28, aiSkill: 1.00, desc: '高速对抗，AI 主动抢道具切弯，极度刺激。' }
]

// Distinct AI Racing Personalities for all 6 drivers (v1.5)
export const AI_PERSONAS = [
  { apexBias: 1.24, padHungry: 0.72, itemHungry: 0.68, aggr: 0.48, cutChance: 0.60, pace: 1.00 }, // 0 奶蛙
  { apexBias: 0.86, padHungry: 0.96, itemHungry: 0.52, aggr: 0.96, cutChance: 0.65, pace: 1.03 }, // 1 奶龙
  { apexBias: 1.02, padHungry: 0.80, itemHungry: 0.96, aggr: 0.55, cutChance: 0.52, pace: 1.00 }, // 2 奶豆
  { apexBias: 0.95, padHungry: 0.84, itemHungry: 0.90, aggr: 0.82, cutChance: 0.88, pace: 1.01 }, // 3 美团袋鼠
  { apexBias: 1.18, padHungry: 0.85, itemHungry: 0.72, aggr: 0.62, cutChance: 0.72, pace: 1.01 }, // 4 牛来
  { apexBias: 1.00, padHungry: 0.90, itemHungry: 0.62, aggr: 1.00, cutChance: 0.68, pace: 1.02 }  // 5 牢大
]

// === 2. Grand Prix 4-Race Cup Points & Session ===
export const CUP_POINTS = [10, 8, 6, 4, 2, 1]
export const CUP_TRACKS = [0, 1, 2, 3]

export function createCupSession(playerId, vehMode, difficulty) {
  const points = [0, 0, 0, 0, 0, 0]
  const history = []
  let stage = 0

  return {
    playerId, vehMode, difficulty,
    get stage() { return stage },
    get totalStages() { return CUP_TRACKS.length },
    get trackIndex() { return CUP_TRACKS[minIdx(stage)] },
    get finished() { return stage >= CUP_TRACKS.length },
    get points() { return points },
    get history() { return history },
    recordStage(trackIndex, standings) {
      const awarded = []
      for (const row of standings) {
        const pts = CUP_POINTS[row.rank - 1] ?? 1
        points[row.id] = (points[row.id] || 0) + pts
        awarded.push({ id: row.id, rank: row.rank, pts, time: row.time, me: row.me })
      }
      history.push({ stage, trackIndex, awarded })
      stage++
      return this.getCupStandings()
    },
    getCupStandings() {
      return [0, 1, 2, 3, 4, 5]
        .map(id => ({
          id,
          me: id === playerId,
          pts: points[id] || 0,
          wins: history.filter(h => h.awarded.some(a => a.id === id && a.rank === 1)).length
        }))
        .sort((a, b) => (b.pts - a.pts) || (b.wins - a.wins) || (a.me ? -1 : b.me ? 1 : a.id - b.id))
        .map((row, i) => ({ ...row, rank: i + 1 }))
    }
  }
}

function minIdx(s) {
  return Math.max(0, Math.min(CUP_TRACKS.length - 1, s))
}

// === 3. Per-Vehicle Records & Medal Targets (Gold / Silver / Bronze) ===
export function recordStorageKey(trackIndex, gameMode, vehMode) {
  return `bupt_kart_v3_${trackIndex}_m${gameMode}_v${vehMode}`
}

export function legacyRecordKey(trackIndex, gameMode) {
  return `bupt_kart_v2_${trackIndex}_m${gameMode}`
}

export function ghostStorageKey(trackIndex, vehMode) {
  return `bupt_kart_ghost_v2_${trackIndex}_v${vehMode}`
}

export function legacyGhostKey(trackIndex) {
  return `bupt_kart_ghost_v1_${trackIndex}`
}

// Calibrated average race speeds (m/s) per vehicle class for Gold / Silver / Bronze targets
const BENCH_SPEEDS = [
  { gold: 34.4, silver: 31.2, bronze: 27.6 }, // 0: Kart (1.12x)
  { gold: 28.4, silver: 25.8, bronze: 23.0 }, // 1: Campus Bike (0.90x)
  { gold: 30.8, silver: 28.0, bronze: 24.8 }  // 2: E-Scooter (0.97x)
]

export function getMedalTargets(courseData, vehMode = 0) {
  const totalDist = courseData.length * courseData.laps
  const nightBonus = courseData.night ? 1.03 : 1.0
  const spd = BENCH_SPEEDS[vehMode] || BENCH_SPEEDS[0]
  return {
    gold: Math.round((totalDist / (spd.gold * nightBonus)) * 10) / 10,
    silver: Math.round((totalDist / (spd.silver * nightBonus)) * 10) / 10,
    bronze: Math.round((totalDist / (spd.bronze * nightBonus)) * 10) / 10
  }
}

export function evaluateMedal(elapsed, targets) {
  if (!elapsed || !targets) return { tier: 'none', label: '未达标', nextLabel: '铜牌', nextGap: 0 }
  if (elapsed <= targets.gold) return { tier: 'gold', label: '金牌 / 北邮车神', nextLabel: '', nextGap: 0 }
  if (elapsed <= targets.silver) return { tier: 'silver', label: '银牌 / 校队精英', nextLabel: '金牌', nextGap: +(elapsed - targets.gold).toFixed(2) }
  if (elapsed <= targets.bronze) return { tier: 'bronze', label: '铜牌 / 校园老司机', nextLabel: '银牌', nextGap: +(elapsed - targets.silver).toFixed(2) }
  return { tier: 'none', label: '完赛', nextLabel: '铜牌', nextGap: +(elapsed - targets.bronze).toFixed(2) }
}

// === 4. Built-in Benchmark Ghost Generator (Gives solo players a real Silver-pace rival on Run #1!) ===
export function buildBenchmarkGhost(courseData, vehMode = 0, driverId = 0) {
  const targets = getMedalTargets(courseData, vehMode)
  const targetTime = targets.silver
  const totalDist = courseData.length * courseData.laps
  const avgSpeed = totalDist / targetTime
  const dt = 0.15
  const pts = []
  let s = -5, d = 0
  const maxSteps = Math.ceil((targetTime + 3) / dt)
  for (let i = 0; i < maxSteps && s < totalDist + 20; i++) {
    const t = i * dt
    const launchRamp = clamp(t / 1.4, 0.25, 1)
    const lookBend = courseData.bend(s + 12, 14)
    const apexD = clamp(-lookBend * 98, -courseData.width * 0.56, courseData.width * 0.56)
    d += (apexD - d) * Math.min(1, dt * 3.8)
    const cornerDrag = 1 - Math.min(0.14, Math.abs(lookBend) * 2.4)
    const v = avgSpeed * launchRamp * cornerDrag * 1.04
    const psi = clamp((apexD - d) * 0.14, -0.36, 0.36)
    s += v * dt
    pts.push([Math.round(s * 10) / 10, Math.round(d * 100) / 100, Math.round(psi * 100) / 100, 0])
  }
  return { id: driverId, mode: vehMode, benchmark: true, targetTime, pts }
}

// === 5. Weather Themes (0: Clear, 1: Autumn Rain, 2: First Snow, 3: 2027 NYE Fireworks) ===
export const WEATHERS = [
  { id: 0, name: '晴朗', code: 'CLEAR' },
  { id: 1, name: '秋雨', code: 'RAIN' },
  { id: 2, name: '初雪', code: 'SNOW' },
  { id: 3, name: '跨年烟花', code: '2027 NYE' }
]

// === 6. Zero-Backend Shareable Friend Ghost Challenge Links (#challenge=...) ===
// Quantizes ghost trajectory to 0.30s steps (3 bytes/sample) -> compact URL-safe Base64 (~1 KB)!
function bytesToB64Url(bytes) {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function b64UrlToBytes(str) {
  const norm = str.replace(/-/g, '+').replace(/_/g, '/')
  const pad = norm.length % 4 ? '='.repeat(4 - (norm.length % 4)) : ''
  const bin = atob(norm + pad)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export function encodeChallengeCode({ track = 0, mode = 0, driver = 0, time = 0, pts = [] }) {
  if (!Array.isArray(pts) || pts.length < 4) return ''
  // Downsample 0.15s recording to 0.30s (stride 2) keeping final point
  const sampled = []
  for (let i = 0; i < pts.length; i += 2) sampled.push(pts[i])
  if ((pts.length - 1) % 2 !== 0) sampled.push(pts[pts.length - 1])
  const maxN = Math.min(480, sampled.length)
  const buf = new Uint8Array(6 + maxN * 3)
  buf[0] = 1 // format v1
  buf[1] = (track & 3) | ((mode & 3) << 2) | ((driver & 7) << 4)
  const cs = clamp(Math.round(time * 100), 0, 65535)
  buf[2] = (cs >> 8) & 255; buf[3] = cs & 255
  buf[4] = (maxN >> 8) & 255; buf[5] = maxN & 255
  let prevS = -5
  for (let i = 0; i < maxN; i++) {
    const [s, d, psi] = sampled[i]
    const ds = clamp(Math.round((s - prevS) * 4), 0, 255)
    prevS += ds / 4
    buf[6 + i * 3] = ds
    buf[6 + i * 3 + 1] = clamp(Math.round(d * 10) + 128, 0, 255)
    buf[6 + i * 3 + 2] = clamp(Math.round(psi * 60) + 128, 0, 255)
  }
  return bytesToB64Url(buf)
}

export function decodeChallengeCode(code) {
  try {
    if (!code || typeof code !== 'string') return null
    const raw = code.replace(/^#?challenge=/i, '').trim()
    const buf = b64UrlToBytes(raw)
    if (buf.length < 18 || buf[0] !== 1) return null
    const meta = buf[1]
    const track = meta & 3, mode = (meta >> 2) & 3, driver = (meta >> 4) & 7
    if (track > 3 || mode > 2 || driver > 5) return null
    const time = ((buf[2] << 8) | buf[3]) / 100
    const count = (buf[4] << 8) | buf[5]
    if (count < 4 || buf.length < 6 + count * 3) return null
    const pts = []
    let s = -5
    for (let i = 0; i < count; i++) {
      s += buf[6 + i * 3] / 4
      const d = (buf[6 + i * 3 + 1] - 128) / 10
      const psi = (buf[6 + i * 3 + 2] - 128) / 60
      pts.push([Math.round(s * 10) / 10, Math.round(d * 100) / 100, Math.round(psi * 100) / 100, 0])
    }
    return { track, mode, driver, id: driver, time, challenge: true, stepSec: 0.30, pts }
  } catch { return null }
}

// Safe localStorage wrapper supporting v3 per-vehicle keys + legacy v2/v1 fallback
export function loadRecord(trackIndex, gameMode, vehMode) {
  try {
    const v3 = Number(localStorage.getItem(recordStorageKey(trackIndex, gameMode, vehMode))) || 0
    if (v3 > 0) return v3
    if (vehMode === 0) return Number(localStorage.getItem(legacyRecordKey(trackIndex, gameMode))) || 0
    return 0
  } catch { return 0 }
}

export function saveRecord(trackIndex, gameMode, vehMode, elapsed) {
  try { localStorage.setItem(recordStorageKey(trackIndex, gameMode, vehMode), String(elapsed)) } catch {}
}

export function loadSavedGhost(trackIndex, vehMode) {
  try {
    const raw = localStorage.getItem(ghostStorageKey(trackIndex, vehMode))
    if (raw) return JSON.parse(raw)
    if (vehMode === 0) {
      const leg = localStorage.getItem(legacyGhostKey(trackIndex))
      if (leg) return JSON.parse(leg)
    }
    return null
  } catch { return null }
}

export function saveGhostRun(trackIndex, vehMode, driverId, pts) {
  try {
    localStorage.setItem(ghostStorageKey(trackIndex, vehMode), JSON.stringify({ id: driverId, mode: vehMode, pts }))
  } catch {}
}
