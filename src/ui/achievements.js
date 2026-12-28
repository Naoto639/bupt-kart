import { encodeQr } from './qr'

const ACH_KEY = 'bupt_kart_ach_v1'
const TIP_KEY = 'bupt_kart_tips_v1'

export const ACHIEVEMENTS = [
  { id: 'first_finish', name: '初入北邮赛场', tag: '入门', desc: '完成任意一场双校区完整比赛。' },
  { id: 'perfect_launch', name: '弹射起步大师', tag: '操作', desc: '在倒计时 2 到 1 窗口踩油门触发完美弹射起步。' },
  { id: 'zero_wall', name: '无伤走线车神', tag: '走线', desc: '全程 0 次撞墙完成一场比赛。' },
  { id: 'gold_medal', name: '北邮车神金牌', tag: '竞速', desc: '在任意赛道与载具组合下跑出金牌用时。' },
  { id: 'cup_champ', name: '双校区杯总冠军', tag: '杯赛', desc: '赢下 4 站北邮双校区杯总积分第 1 名。' },
  { id: 'shortcut_pro', name: '校园近道老手', tag: '探索', desc: '成功切入一次草坪近道或内弯飞跃跳台。' },
  { id: 'bus_surfer', name: '校车尾流冲浪手', tag: '尾流', desc: '紧跟蓝色北邮校车车尾触发 1.6x 巨型尾流。' },
  { id: 'bike_hopper', name: '单车兔跳达人', tag: '载具', desc: '骑校园单车兔跳越过减速带、陷阱或快递无人车。' },
  { id: 'cat_friend', name: '北邮爱猫骑士', tag: '温情', desc: '文明礼让横穿马路的校园邮猫并收获撸猫好运。' },
  { id: 'coin_hoarder', name: '金银杏满仓', tag: '收集', desc: '单局攒满 8 枚赛道金银杏币拉满极速加成。' },
  { id: 'elim_survivor', name: '大逃杀幸存者', tag: '淘汰', desc: '在 6 车淘汰赛中存活到最后，夺得唯一幸存冠军。' },
  { id: 'nye_firework', name: '2027 跨年见证者', tag: '跨年', desc: '在 2027 跨年烟花天气下完成比赛，或在双人分屏对战中与好友同屏完赛。' }
]

export function loadUnlocked() {
  try {
    const arr = JSON.parse(localStorage.getItem(ACH_KEY) || '[]')
    return new Set(Array.isArray(arr) ? arr : [])
  } catch { return new Set() }
}

export function unlockAchievement(id) {
  if (!ACHIEVEMENTS.some(a => a.id === id)) return null
  const set = loadUnlocked()
  if (set.has(id)) return null
  set.add(id)
  try { localStorage.setItem(ACH_KEY, JSON.stringify([...set])) } catch {}
  return ACHIEVEMENTS.find(a => a.id === id)
}

export function hasSeenTip(key) {
  try {
    const arr = JSON.parse(localStorage.getItem(TIP_KEY) || '[]')
    return Array.isArray(arr) && arr.includes(key)
  } catch { return false }
}

export function markTipSeen(key) {
  try {
    const arr = JSON.parse(localStorage.getItem(TIP_KEY) || '[]')
    const list = Array.isArray(arr) ? arr : []
    if (!list.includes(key)) {
      list.push(key)
      localStorage.setItem(TIP_KEY, JSON.stringify(list))
    }
  } catch {}
}

// Pure Offline HTML5 Canvas Shareable Result Poster (720 x 960 PNG) with Real Scannable QR Code!
export function renderShareCardCanvas({
  trackName, trackTitle, modeLabel, vehName, diffLabel, driverName, driverNum,
  avatarImg, heading, timeText, medalLabel, maxKmh, driftBoosts, ultCount, coins,
  lapTexts = [], boardRows = []
}) {
  const w = 720, h = 960
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  const g = cv.getContext('2d')

  // Deep-sea gradient background + diagonal geometric shards
  const bg = g.createLinearGradient(0, 0, w, h)
  bg.addColorStop(0, '#020b1f')
  bg.addColorStop(0.55, '#07225a')
  bg.addColorStop(1, '#031230')
  g.fillStyle = bg; g.fillRect(0, 0, w, h)

  g.fillStyle = 'rgba(0, 229, 255, 0.08)'
  g.beginPath(); g.moveTo(0, 0); g.lineTo(420, 0); g.lineTo(260, h); g.lineTo(0, h); g.closePath(); g.fill()
  g.strokeStyle = 'rgba(0, 229, 255, 0.55)'; g.lineWidth = 4
  g.beginPath(); g.moveTo(420, 0); g.lineTo(260, h); g.stroke()

  // Top Header Bar
  g.fillStyle = '#00e5ff'; g.fillRect(40, 38, 12, 54)
  g.fillStyle = '#7cf7ff'; g.font = 'italic 900 18px "Arial Black", "Microsoft YaHei", sans-serif'
  g.fillText('BUPT KART // GRAND PRIX DOSSIER', 66, 56)
  g.fillStyle = '#ffffff'; g.font = 'italic 900 36px "Microsoft YaHei", sans-serif'
  g.fillText('北邮飞车  赛果战绩卡', 64, 92)

  // Driver Hero Card
  g.fillStyle = 'rgba(3, 14, 40, 0.88)'
  g.fillRect(40, 122, w - 80, 184)
  g.fillStyle = '#00e5ff'; g.fillRect(40, 122, 6, 184)

  if (avatarImg && avatarImg.complete && avatarImg.naturalWidth > 0) {
    g.drawImage(avatarImg, 64, 142, 144, 144)
    g.strokeStyle = '#00e5ff'; g.lineWidth = 3; g.strokeRect(64, 142, 144, 144)
  } else {
    g.fillStyle = '#0f4be6'; g.fillRect(64, 142, 144, 144)
  }

  g.fillStyle = '#7cf7ff'; g.font = '800 20px "Microsoft YaHei", sans-serif'
  g.fillText(`${driverNum}  ${driverName}  /  ${vehName}`, 232, 168)
  g.fillStyle = '#ffffff'; g.font = 'italic 900 40px "Microsoft YaHei", sans-serif'
  g.fillText(heading, 230, 218)
  g.fillStyle = '#00e5ff'; g.font = 'italic 900 34px "Arial Black", sans-serif'
  g.fillText(timeText, 232, 268)

  if (medalLabel) {
    g.fillStyle = '#ffdf28'
    g.fillRect(442, 236, 214, 38)
    g.fillStyle = '#08142e'; g.font = '900 19px "Microsoft YaHei", sans-serif'
    g.textAlign = 'center'
    g.fillText(medalLabel, 549, 262)
    g.textAlign = 'left'
  }

  // Track & Mode Line
  g.fillStyle = '#cde8ff'; g.font = '700 21px "Microsoft YaHei", sans-serif'
  g.fillText(`${trackName}  /  ${trackTitle}`, 44, 344)
  g.fillStyle = '#7cf7ff'; g.font = '700 18px "Microsoft YaHei", sans-serif'
  g.fillText(`${modeLabel}${diffLabel ? '  /  ' + diffLabel : ''}`, 44, 374)

  // 4 Telemetry Chips
  const chips = [
    ['最高时速', `${maxKmh} KM/H`],
    ['漂移涡轮', `${driftBoosts} 次`],
    ['大招释放', `${ultCount} 次`],
    ['金银杏币', `${coins} / 8`]
  ]
  chips.forEach(([lbl, val], i) => {
    const cx = 40 + i * 164
    g.fillStyle = 'rgba(10, 36, 96, 0.85)'; g.fillRect(cx, 398, 152, 76)
    g.fillStyle = '#00e5ff'; g.fillRect(cx, 398, 4, 76)
    g.fillStyle = '#7cf7ff'; g.font = '700 15px "Microsoft YaHei", sans-serif'; g.fillText(lbl, cx + 14, 424)
    g.fillStyle = '#ffffff'; g.font = 'italic 900 24px "Arial Black", "Microsoft YaHei", sans-serif'; g.fillText(val, cx + 14, 458)
  })

  // Lap Splits
  if (lapTexts.length) {
    g.fillStyle = '#7cf7ff'; g.font = '700 17px "Microsoft YaHei", sans-serif'
    g.fillText('圈速分段：' + lapTexts.join('   |   '), 44, 508)
  }

  // Top Standings Board
  g.fillStyle = 'rgba(3, 14, 40, 0.85)'; g.fillRect(40, 528, w - 80, 240)
  g.fillStyle = '#00e5ff'; g.font = 'italic 900 17px "Arial Black", sans-serif'
  g.fillText('RACE STANDINGS', 58, 556)
  boardRows.slice(0, 6).forEach((row, i) => {
    const ry = 570 + i * 32
    g.fillStyle = row.me ? 'rgba(0, 229, 255, 0.24)' : 'rgba(15, 75, 230, 0.22)'
    g.fillRect(56, ry, w - 112, 27)
    g.fillStyle = '#00e5ff'; g.font = 'italic 900 17px "Arial Black", sans-serif'
    g.fillText(`#${row.rank}`, 68, ry + 20)
    g.fillStyle = '#ffffff'; g.font = '800 17px "Microsoft YaHei", sans-serif'
    g.fillText(row.name, 128, ry + 20)
    g.fillStyle = '#7cf7ff'; g.textAlign = 'right'
    g.fillText(row.right, w - 70, ry + 20)
    g.textAlign = 'left'
  })

  // Footer + Real Scannable QR Code
  g.fillStyle = 'rgba(2, 11, 31, 0.92)'; g.fillRect(40, 790, w - 80, 134)
  g.fillStyle = '#ffffff'; g.font = '900 24px "Microsoft YaHei", sans-serif'
  g.fillText('扫码直接在线开跑北邮飞车', 64, 844)
  g.fillStyle = '#7cf7ff'; g.font = '700 16px "Segoe UI", sans-serif'
  g.fillText('https://naoto639.github.io/bupt-kart/', 64, 878)
  g.fillStyle = '#8cc8ff'; g.font = '600 14px "Microsoft YaHei", sans-serif'
  g.fillText('北京邮电大学 双校区 3D 竞速游戏', 64, 904)

  const qr = encodeQr('https://naoto639.github.io/bupt-kart/')
  const qrSize = 114, qx = w - 40 - qrSize - 14, qy = 800
  const pad = 2, tot = qr.size + pad * 2, cell = qrSize / tot
  g.fillStyle = '#ffffff'; g.fillRect(qx, qy, qrSize, qrSize)
  g.fillStyle = '#020b1f'
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (qr.modules[r][c]) g.fillRect(qx + (c + pad) * cell, qy + (r + pad) * cell, Math.ceil(cell), Math.ceil(cell))
    }
  }

  return cv
}
