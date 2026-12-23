// Living deep-sea water bubbles, oblique glass light shards & stage-switch ripples for #fx in menu
export function createMenuFx() {
  const bubbles = Array.from({ length: 26 }, (_, i) => ({
    x: (i * 0.6180339887) % 1,
    y: (i * 1.3247179) % 1,
    r: 3.5 + ((i * 7) % 13),
    z: 0.35 + ((i * 5) % 10) * 0.065,
    vy: 0.016 + ((i * 3) % 9) * 0.0032,
    wobble: i * 1.17
  }))

  const shards = Array.from({ length: 8 }, (_, i) => ({
    x: (i + 0.35) / 8,
    y: (i * 0.37) % 1,
    w: 22 + (i % 4) * 14,
    h: 110 + (i % 3) * 65,
    vy: 0.012 + (i % 4) * 0.004,
    alpha: 0.05 + (i % 3) * 0.024
  }))

  const ripples = []
  let ptrX = 0.5, ptrY = 0.5, curX = 0.5, curY = 0.5, stageAlpha = 1
  const gradCache = {}

  function shardGrad(ctx, h, night) {
    const key = h + (night ? 'n' : 'd')
    if (!gradCache[key]) {
      const g = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5)
      g.addColorStop(0, 'rgba(0,229,255,0)')
      g.addColorStop(0.5, night ? 'rgba(0,229,255,0.22)' : 'rgba(124,247,255,0.18)')
      g.addColorStop(1, 'rgba(15,75,230,0)')
      gradCache[key] = g
    }
    return gradCache[key]
  }

  return {
    setPointer(nx, ny) { ptrX = Math.max(0, Math.min(1, nx)); ptrY = Math.max(0, Math.min(1, ny)) },
    pulse(xFrac = 0.32, yFrac = 0.52) {
      if (ripples.length >= 4) ripples.shift()
      ripples.push({ x: xFrac, y: yFrac, t: 0, dur: 0.78 })
    },
    reset() { ripples.length = 0 },

    render(ctx, w, h, dt, now, { stage = 'hub', night = false, reducedMotion = false } = {}) {
      ctx.clearRect(0, 0, w, h)
      const targetAlpha = stage === 'circuit' ? 0.24 : stage === 'archives' ? 0.42 : 1.0
      stageAlpha += (targetAlpha - stageAlpha) * (reducedMotion ? 1 : Math.min(1, dt * 6))
      if (stageAlpha < 0.02) return

      const step = reducedMotion ? 0 : Math.min(0.05, Math.max(0.001, dt))
      const k = reducedMotion ? 1 : Math.min(1, step * 4.5)
      curX += (ptrX - curX) * k
      curY += (ptrY - curY) * k
      const parX = (curX - 0.5) * -28, parY = (curY - 0.5) * -18, bright = night ? 1.18 : 1.0

      // 1. Oblique translucent light shards
      for (const sh of shards) {
        if (step > 0) { sh.y -= sh.vy * step; if (sh.y < -0.25) sh.y = 1.2 }
        ctx.save()
        ctx.translate(sh.x * w + parX * 0.45, sh.y * h + parY * 0.45)
        ctx.rotate(-0.34)
        ctx.globalAlpha = sh.alpha * stageAlpha * bright
        ctx.fillStyle = shardGrad(ctx, sh.h, night)
        ctx.fillRect(-sh.w * 0.5, -sh.h * 0.5, sh.w, sh.h)
        ctx.restore()
      }

      // 2. Rising translucent bubbles with subtle parallax
      ctx.save()
      ctx.lineWidth = 1.2
      ctx.strokeStyle = night ? 'rgba(0,229,255,0.68)' : 'rgba(190,250,255,0.62)'
      for (const b of bubbles) {
        if (step > 0) {
          b.y -= b.vy * b.z * step
          if (b.y < -0.06) { b.y = 1.06; b.x = (b.x + 0.173) % 1 }
        }
        const bx = b.x * w + (reducedMotion ? 0 : Math.sin(now * 0.85 + b.wobble) * 10 * b.z) + parX * b.z
        const by = b.y * h + parY * b.z
        const rad = b.r * (0.65 + b.z * 0.55)
        ctx.globalAlpha = (0.14 + b.z * 0.16) * stageAlpha * bright
        ctx.beginPath(); ctx.arc(bx, by, rad, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(124,247,255,0.14)'; ctx.fill(); ctx.stroke()
        ctx.beginPath(); ctx.arc(bx - rad * 0.3, by - rad * 0.3, Math.max(1, rad * 0.22), 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.fill()
      }

      // 3. Stage-transition concentric cyan water ripples
      if (!reducedMotion && ripples.length) {
        ctx.strokeStyle = '#7cf7ff'
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i]
          rp.t += step
          const p = rp.t / rp.dur
          if (p >= 1) { ripples.splice(i, 1); continue }
          const ease = 1 - (1 - p) * (1 - p)
          ctx.globalAlpha = (1 - p) * 0.48 * stageAlpha
          ctx.lineWidth = 2.2 * (1 - p * 0.5)
          ctx.beginPath(); ctx.arc(rp.x * w, rp.y * h, 18 + ease * Math.min(w, h) * 0.42, 0, Math.PI * 2); ctx.stroke()
        }
      }
      ctx.restore()
    }
  }
}
