import { clamp, wrap } from './engine'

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
