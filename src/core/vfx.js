import { T, PI, tau, sin, cos, max, min, clamp } from './engine'

// Lightweight 3D Spatial Particle Pool + Camera Shake Controller (v1.3)
// Renders up to 240 live 3D particles in 2 InstancedMesh draw calls (zero per-frame allocations!)
export function createRaceVfx(parent) {
  const MAX_SPARK = 160
  const MAX_PUFF = 96
  const sparkGeo = new T.OctahedronGeometry(0.14, 0)
  const sparkMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 })
  const sparkMesh = new T.InstancedMesh(sparkGeo, sparkMat, MAX_SPARK)
  sparkMesh.frustumCulled = false
  parent.add(sparkMesh)

  const puffGeo = new T.DodecahedronGeometry(0.24, 0)
  const puffMat = new T.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
  const puffMesh = new T.InstancedMesh(puffGeo, puffMat, MAX_PUFF)
  puffMesh.frustumCulled = false
  parent.add(puffMesh)

  // 3D Ground Rubber Skid Marks Ring Buffer (1 single DrawCall, hugs bridge elevation!)
  const MAX_SKID = 220
  const skidGeo = new T.PlaneGeometry(0.24, 0.96)
  skidGeo.rotateX(-PI / 2)
  const skidMat = new T.MeshBasicMaterial({ color: 0x0e121c, transparent: true, opacity: 0.42, depthWrite: false })
  const skidMesh = new T.InstancedMesh(skidGeo, skidMat, MAX_SKID)
  skidMesh.frustumCulled = false
  parent.add(skidMesh)
  const skids = Array.from({ length: MAX_SKID }, () => ({ life: 0 }))
  let skidCur = 0

  const makePool = n => Array.from({ length: n }, () => ({
    life: 0, maxLife: 1,
    x: 0, y: -99, z: 0,
    vx: 0, vy: 0, vz: 0,
    s0: 1, s1: 0, grav: 0,
    rot: 0, vr: 0,
    col: new T.Color(0xffffff)
  }))
  const sparks = makePool(MAX_SPARK)
  const puffs = makePool(MAX_PUFF)
  let sCur = 0, pCur = 0

  const dummy = new T.Object3D()
  const hideMat = new T.Matrix4().makeScale(0, 0, 0)
  for (let i = 0; i < MAX_SPARK; i++) { sparkMesh.setMatrixAt(i, hideMat); sparkMesh.setColorAt(i, sparks[i].col) }
  for (let i = 0; i < MAX_PUFF; i++) { puffMesh.setMatrixAt(i, hideMat); puffMesh.setColorAt(i, puffs[i].col) }
  for (let i = 0; i < MAX_SKID; i++) skidMesh.setMatrixAt(i, hideMat)
  sparkMesh.instanceMatrix.needsUpdate = sparkMesh.instanceColor.needsUpdate = true
  puffMesh.instanceMatrix.needsUpdate = puffMesh.instanceColor.needsUpdate = true
  skidMesh.instanceMatrix.needsUpdate = true

  let shakeAmp = 0, shakeTime = 0, fovKick = 0

  function spawn(pool, idxRef, maxN, x, y, z, vx, vy, vz, colorHex, life, s0, s1, grav) {
    const p = pool[idxRef]
    p.life = life; p.maxLife = life
    p.x = x; p.y = y; p.z = z
    p.vx = vx; p.vy = vy; p.vz = vz
    p.s0 = s0; p.s1 = s1; p.grav = grav
    p.rot = Math.random() * tau; p.vr = (Math.random() - 0.5) * 14
    p.col.setHex(colorHex)
    return (idxRef + 1) % maxN
  }

  function addSpark(x, y, z, vx, vy, vz, colorHex, life = 0.34, s0 = 1.0, s1 = 0.1, grav = 9.5) {
    sCur = spawn(sparks, sCur, MAX_SPARK, x, y, z, vx, vy, vz, colorHex, life, s0, s1, grav)
  }

  function addPuff(x, y, z, vx, vy, vz, colorHex, life = 0.48, s0 = 0.7, s1 = 1.85, grav = -0.8) {
    pCur = spawn(puffs, pCur, MAX_PUFF, x, y, z, vx, vy, vz, colorHex, life, s0, s1, grav)
  }

  function addSkid(x, y, z, fx, fz, rx, rz, yaw, halfTrack = 0.62) {
    for (const side of [-halfTrack, halfTrack]) {
      const idx = skidCur
      skidCur = (skidCur + 1) % MAX_SKID
      skids[idx].life = 7.5
      dummy.position.set(x + rx * side - fx * 0.85, y + 0.048, z + rz * side - fz * 0.85)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      skidMesh.setMatrixAt(idx, dummy.matrix)
    }
    skidMesh.instanceMatrix.needsUpdate = true
  }

  function emitSlipstream(x, y, z, fx, fz, rx, rz, isBus = false) {
    const col = isBus ? 0x58f8ff : 0xc8f4ff
    for (const side of [-1, 1]) {
      const ox = side * (0.85 + Math.random() * 0.45)
      addSpark(
        x + rx * ox + fx * (1.8 + Math.random() * 2.2),
        y + 0.55 + Math.random() * 0.75,
        z + rz * ox + fz * (1.8 + Math.random() * 2.2),
        -fx * (14 + Math.random() * 6), 0.15, -fz * (14 + Math.random() * 6),
        col, 0.22, isBus ? 1.15 : 0.78, 0.10, 0
      )
    }
  }

  function emitSplash(x, y, z, fx, fz, rx, rz) {
    for (const side of [-0.62, 0.62]) {
      addPuff(
        x + rx * side - fx * 0.9, y + 0.16, z + rz * side - fz * 0.9,
        -fx * 2.4 + (Math.random() - 0.5) * 1.2, 1.1 + Math.random() * 1.1, -fz * 2.4 + (Math.random() - 0.5) * 1.2,
        0xb8dcff, 0.28, 0.36, 1.05, 6.5
      )
    }
  }

  function emitDrift(x, y, z, fx, fz, rx, rz, tier, count = 2) {
    const col = tier >= 3 ? 0xd26bff : tier === 2 ? 0xffb818 : tier === 1 ? 0x1eeaff : 0xdff6ff
    for (const side of [-0.62, 0.62]) {
      const px = x + rx * side - fx * 0.95
      const pz = z + rz * side - fz * 0.95
      for (let i = 0; i < count; i++) {
        const sp = 2.6 + Math.random() * 3.8
        addSpark(
          px + (Math.random() - 0.5) * 0.18, y + 0.16, pz + (Math.random() - 0.5) * 0.18,
          -fx * sp + rx * side * (1.2 + Math.random() * 2.2) + (Math.random() - 0.5) * 1.4,
          1.4 + Math.random() * 2.6,
          -fz * sp + rz * side * (1.2 + Math.random() * 2.2) + (Math.random() - 0.5) * 1.4,
          col, 0.24 + Math.random() * 0.16, 0.75 + tier * 0.28, 0.08, 10
        )
      }
      if (Math.random() < 0.45) {
        addPuff(px, y + 0.2, pz, -fx * 1.8 + (Math.random() - 0.5) * 0.8, 0.7 + Math.random() * 0.8, -fz * 1.8 + (Math.random() - 0.5) * 0.8, 0xd8e8f8, 0.36, 0.55, 1.45, -1.2)
      }
    }
  }

  function emitBoost(x, y, z, fx, fz, colorHex = 0x38f2ff) {
    for (let i = 0; i < 2; i++) {
      const spread = (Math.random() - 0.5) * 0.9
      addSpark(
        x - fx * 1.2 + (Math.random() - 0.5) * 0.5, y + 0.32 + Math.random() * 0.22, z - fz * 1.2 + (Math.random() - 0.5) * 0.5,
        -fx * (5 + Math.random() * 4) + spread, 0.6 + Math.random() * 1.2, -fz * (5 + Math.random() * 4) + spread,
        colorHex, 0.24, 1.05, 0.12, 2.5
      )
    }
  }

  function emitLanding(x, y, z, colorHex = 0xe8e2d0) {
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10 + Math.random() * 0.3
      const sp = 2.4 + Math.random() * 2.2
      addPuff(x + cos(a) * 0.5, y + 0.18, z + sin(a) * 0.5, cos(a) * sp, 0.8 + Math.random() * 1.1, sin(a) * sp, colorHex, 0.42, 0.65, 1.65, 1.8)
    }
  }

  function emitBurst(x, y, z, colorA = 0xffca28, colorB = 0x38f2ff, count = 18, speed = 7.2) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * tau, el = 0.25 + Math.random() * 1.0
      const sp = speed * (0.45 + Math.random() * 0.75)
      addSpark(
        x, y + 0.5, z,
        cos(a) * sp, sp * el, sin(a) * sp,
        i % 2 ? colorA : colorB, 0.42 + Math.random() * 0.26, 1.35, 0.12, 13.5
      )
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6
      addPuff(x, y + 0.45, z, cos(a) * 3.0, 1.6 + Math.random() * 1.5, sin(a) * 3.0, colorA, 0.52, 0.9, 2.2, 0.5)
    }
  }

  function triggerShake(amp = 0.22, fov = 0) {
    shakeAmp = max(shakeAmp, amp)
    fovKick = max(fovKick, fov)
  }

  function stepPool(pool, instMesh, dt) {
    let any = false
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i]
      if (p.life <= 0) {
        if (p.y > -50) {
          p.y = -99
          instMesh.setMatrixAt(i, hideMat)
          any = true
        }
        continue
      }
      any = true
      p.life -= dt
      if (p.life <= 0) {
        p.y = -99
        instMesh.setMatrixAt(i, hideMat)
        continue
      }
      p.vy -= p.grav * dt
      p.x += p.vx * dt; p.y = max(0.06, p.y + p.vy * dt); p.z += p.vz * dt
      p.rot += p.vr * dt
      const t = 1 - p.life / p.maxLife
      const sc = p.s0 + (p.s1 - p.s0) * t
      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(p.rot, p.rot * 0.7, p.rot * 0.4)
      dummy.scale.setScalar(max(0.01, sc))
      dummy.updateMatrix()
      instMesh.setMatrixAt(i, dummy.matrix)
      instMesh.setColorAt(i, p.col)
    }
    if (any) {
      instMesh.instanceMatrix.needsUpdate = true
      if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true
    }
  }

  function update(dt) {
    const step = clamp(dt, 0.001, 0.05)
    shakeTime += step
    shakeAmp = max(0, shakeAmp - step * 1.35)
    fovKick = max(0, fovKick - step * 14)
    stepPool(sparks, sparkMesh, step)
    stepPool(puffs, puffMesh, step)
    let skidDirty = false
    for (let i = 0; i < MAX_SKID; i++) {
      if (skids[i].life > 0) {
        skids[i].life -= step
        if (skids[i].life <= 0) { skidMesh.setMatrixAt(i, hideMat); skidDirty = true }
      }
    }
    if (skidDirty) skidMesh.instanceMatrix.needsUpdate = true
  }

  function getCameraImpulse() {
    if (shakeAmp <= 0.002 && fovKick <= 0.05) return { x: 0, y: 0, roll: 0, fov: 0 }
    return {
      x: sin(shakeTime * 58) * shakeAmp * 0.42,
      y: cos(shakeTime * 71) * shakeAmp * 0.36,
      roll: sin(shakeTime * 47) * shakeAmp * 0.07,
      fov: fovKick
    }
  }

  function dispose() {
    sparkGeo.dispose(); sparkMat.dispose()
    puffGeo.dispose(); puffMat.dispose()
    skidGeo.dispose(); skidMat.dispose()
  }

  return {
    addSkid, emitSlipstream, emitSplash, emitDrift, emitBoost, emitLanding, emitBurst,
    triggerShake, update, getCameraImpulse, dispose,
    get skidCount() {
      let n = 0
      for (const s of skids) if (s.life > 0) n++
      return n
    },
    get activeCount() {
      let n = 0
      for (const p of sparks) if (p.life > 0) n++
      for (const p of puffs) if (p.life > 0) n++
      return n
    }
  }
}
