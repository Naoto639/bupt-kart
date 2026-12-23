import { V, PI, sin, cos, abs, clamp, mix } from '../core/engine'

export const MENU_STAGES = ['hub', 'driver', 'machine', 'circuit', 'archives']
export const SHOWCASE_S = [1265, 1355, 165, 485]

const smoothstep = t => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x) }

// Data-driven camera rigs for non-aerial stages: [desktop, portrait]
const RIGS = {
  driver: { dist: [3.88, 5.0], distM: [0.42, 0.42], y: [1.78, 2.04], yM: [0.28, 0.28], lookY: [1.62, 1.05], lookYM: [0.28, 0.28], bias: 0.16, fov: [44, 45], yaw: (now, m) => -0.14 + sin(now * 0.35) * 0.06 * m },
  machine: { dist: [5.0, 6.4], distM: [0.90, 0.90], y: [1.10, 1.24], yM: [0.20, 0.20], lookY: [1.04, 0.55], lookYM: [0.36, 0.36], bias: 0.165, fov: [46, 50], yaw: (now, m) => sin(now * 0.42) * 0.28 * m },
  archives: { dist: [7.4, 9.2], distM: [0.45, 0.45], y: [3.25, 3.5], yM: [0.20, 0.20], lookY: [1.45, 1.45], lookYM: [0, 0], bias: 0, fov: [50, 54], yaw: (now, m) => sin(now * 0.22) * 0.20 * m },
  hub: { dist: [5.35, 8.6], distM: [0.56, 0.65], y: [1.84, 2.35], yM: [0.25, 0.25], lookY: [1.34, -0.38], lookYM: [0.28, 0.18], bias: 0.19, fov: [49, 54], yaw: (now, m) => sin(now * 0.30) * 0.08 * m }
}

export function createMenuCamera() {
  const curPos = new V(), curLook = new V(), tgtPos = new V(), tgtLook = new V()
  let curFov = 49, needsSnap = true

  return {
    snap() { needsSnap = true },

    update(cam, dt, now, ctx) {
      const {
        c, index = 0, who = 0, mode = 0, vehicleObj, portrait = false,
        stage = 'hub', selectedAt = 0, forceWave = null, reducedMotion = false
      } = ctx

      const sPos = SHOWCASE_S[index] ?? SHOWCASE_S[0]
      const v = c.at(sPos, index % 2 === 0 ? 1.1 : -1.1)
      const baseAngle = v.angle + PI * 0.16
      const phase = (now - selectedAt) % 8
      const motion = reducedMotion ? 0 : 1

      let wave = 0, pose = 0
      if (forceWave !== null) {
        wave = forceWave
      } else if (stage === 'driver') {
        wave = clamp((1.35 - abs(phase - 0.9)) / 0.42, 0, 1)
        pose = clamp((1.15 - abs(phase - 4.4)) / 0.45, 0, 1)
      } else {
        pose = clamp((1.21 - abs(phase - 5.62)) / 0.46, 0, 1)
        wave = who ? clamp((0.85 - abs(phase - 1.30)) / 0.42, 0, 1) : 0
      }

      if (vehicleObj) {
        vehicleObj.root.position.set(v.x, v.y + 0.11, v.z)
        const stageYaw =
          stage === 'machine' ? 0.34 * sin(now * 0.55) * motion :
          stage === 'driver' ? -0.18 + 0.10 * sin(phase * 0.9) * motion :
          0.18 * sin(phase * 1.05) * motion
        vehicleObj.root.rotation.y = baseAngle + PI - 0.78 + stageYaw + 0.22 * pose + 0.14 * wave
        vehicleObj.animate(now, 0.03, false, false, 0, smoothstep(pose), smoothstep(wave), 0, null, 0)
      }

      const rootPos = vehicleObj ? vehicleObj.root.position : new V(v.x, v.y + 0.11, v.z)
      const aspect = cam.aspect || 16 / 9
      let tgtFov = 49

      if (stage === 'circuit') {
        const ahead = c.at(sPos + 28, 0), behind = c.at(sPos - 18, 0)
        const f = new V(sin(v.angle), 0, cos(v.angle)), right = new V(-f.z, 0, f.x)
        const sway = sin(now * 0.28) * 3.2 * motion
        tgtPos.set(behind.x, behind.y + (portrait ? 15.2 : 13.8), behind.z).addScaledVector(right, sway + (portrait ? 0 : -2.6))
        tgtLook.set(ahead.x, ahead.y + 1.1, ahead.z).addScaledVector(right, portrait ? 0 : -4.2)
        tgtFov = portrait ? 56 : 54
      } else {
        const rig = RIGS[stage] || RIGS.hub
        const pi = portrait ? 1 : 0, m = mode ? 1 : 0
        const a = baseAngle + rig.yaw(now, motion)
        const f = new V(sin(a), 0, cos(a)), right = new V(-f.z, 0, f.x)
        let dist = rig.dist[pi] + m * rig.distM[pi]
        if (stage === 'hub' && !portrait && aspect < 1.45) dist += 0.65
        const rightBias = portrait ? 0 : -dist * aspect * rig.bias
        tgtFov = rig.fov[pi]
        tgtLook.copy(rootPos).addScaledVector(right, rightBias)
        tgtPos.copy(tgtLook).addScaledVector(f, -dist)
        tgtPos.y = v.y + rig.y[pi] + m * rig.yM[pi]
        tgtLook.y = v.y + rig.lookY[pi] + m * rig.lookYM[pi]
      }

      const alpha = needsSnap || reducedMotion ? 1 : 1 - Math.exp(-Math.max(0.001, dt) * 6.5)
      if (alpha >= 0.999) {
        curPos.copy(tgtPos); curLook.copy(tgtLook); curFov = tgtFov; needsSnap = false
      } else {
        curPos.lerp(tgtPos, alpha); curLook.lerp(tgtLook, alpha); curFov = mix(curFov, tgtFov, alpha)
      }

      cam.fov = curFov
      cam.updateProjectionMatrix()
      cam.position.copy(curPos)
      cam.lookAt(curLook)
      return { stage, pos: curPos.toArray(), look: curLook.toArray(), fov: curFov }
    }
  }
}

export function applyCountdownSweep(cam, runs, c, mode = 0, portrait = false, reducedMotion = false) {
  if (reducedMotion || !runs || runs.count <= 1.25) return { sweeping: false, progress: 1 }
  const k = runs.me
  const p = clamp((3.0 - runs.count) / 1.75, 0, 1)
  const t = 1 - Math.pow(1 - p, 3)
  const rise = mode ? 0.47 : 0
  const sp = c.at(k.s + 4.4, k.d - 2.8), ep = c.at(k.s - 5.7, k.d * 0.88)
  const sl = c.at(k.s + 0.4, k.d), el = c.at(k.s + 5.0, k.d * 0.77)

  cam.fov = mix(portrait ? 66 : 52, portrait ? 76 : 60, t)
  cam.updateProjectionMatrix()
  cam.position.set(mix(sp.x, ep.x, t), mix(sp.y + 1.68 + rise * 0.6, ep.y + 3.10 + rise, t), mix(sp.z, ep.z, t))
  cam.lookAt(mix(sl.x, el.x, t), mix(sl.y + 1.15 + rise * 0.5, el.y + 0.97 + rise, t), mix(sl.z, el.z, t))
  return { sweeping: true, progress: t }
}

export function updatePodiumCam(cam, k, c, _now, elapsedEnd = 0, portrait = false, reducedMotion = false, multiPodium = false, anchor = null) {
  const v = anchor || c.at(k.s, k.d)
  const a = v.angle + PI - (multiPodium ? 0.24 : 0.42) + (reducedMotion ? 0 : sin(elapsedEnd * 0.55) * 0.16)
  const f = new V(sin(a), 0, cos(a)), right = new V(-f.z, 0, f.x)
  const dist = multiPodium ? (portrait ? 8.0 : 6.45) : (portrait ? 6.4 : 4.55)
  const look = new V(v.x, v.y + (portrait ? 0.68 : 1.32), v.z).addScaledVector(right, portrait ? 0 : -dist * (cam.aspect || 16 / 9) * (multiPodium ? 0.21 : 0.23))
  const pos = look.clone().addScaledVector(f, -dist)
  pos.y = v.y + (multiPodium ? (portrait ? 2.55 : 2.15) : (portrait ? 2.15 : 1.72))
  cam.fov = multiPodium ? (portrait ? 55 : 49) : (portrait ? 52 : 46)
  cam.updateProjectionMatrix()
  cam.position.copy(pos)
  cam.lookAt(look)
}
