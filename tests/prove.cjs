const fs = require('fs'), path = require('path'), assert = require('node:assert/strict')
const { chromium } = require('playwright-core'), { pathToFileURL } = require('url')
const ROOT = path.resolve(__dirname, '..')

function findBrowser() {
  const list = [
    process.env.BROWSER_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean)
  return list.find(p => fs.existsSync(p))
}

function rectsOverlap(a, b, pad = -0.5) {
  return !(a.right + pad <= b.left || b.right + pad <= a.left || a.bottom + pad <= b.top || b.bottom + pad <= a.top)
}

;(async () => {
  const shotDir = process.env.SHOT_DIR || ''
  if (shotDir) fs.mkdirSync(shotDir, { recursive: true })
  const snap = async (p, name) => { if (shotDir) await p.screenshot({ path: path.join(shotDir, name) }) }
  const exe = findBrowser()
  const b = await chromium.launch(exe ? { executablePath: exe, args: ['--enable-unsafe-swiftshader'] } : { channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 }, offline: true })
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    p.on('request', r => { if (/^https?:/.test(r.url())) errors.push('REMOTE_REQ:' + r.url()) })

    await p.goto(pathToFileURL(process.argv[2] || path.join(ROOT, '北邮飞车.html')) + '#qa')
    await p.waitForTimeout(300)

    // 0. Verify P3R 5-stage multi-stage menu clicks & 3D camera rig choreography
    assert.equal(await p.evaluate(() => qa.getStage()), 'hub')
    const hubCam = await p.evaluate(() => qa.getMenuCamState())
    await snap(p, 'menu_hub.png')

    await p.locator('#st-hub [data-go="driver"]').click()
    await p.waitForTimeout(160)
    assert.equal(await p.evaluate(() => qa.getStage()), 'driver')
    const drvCam = await p.evaluate(() => qa.getMenuCamState())
    assert.ok(drvCam.fov < hubCam.fov, 'Driver stage must zoom to tighter FOV than hub')
    await p.locator('#doubao').click()
    await p.waitForTimeout(140)
    await snap(p, 'menu_driver.png')

    await p.locator('#st-driver .backBtn').focus()
    await p.keyboard.press('Enter')
    assert.equal(await p.evaluate(() => qa.getStage()), 'hub', 'Enter on focused .backBtn must activate back, not start race')
    assert.equal(await p.evaluate(() => qa.state), 'menu', 'Enter on focused .backBtn must remain in menu')

    await p.locator('#st-hub [data-go="machine"]').click()
    await p.waitForTimeout(160)
    assert.equal(await p.evaluate(() => qa.getStage()), 'machine')
    const machCam = await p.evaluate(() => qa.getMenuCamState())
    assert.ok(machCam.pos[1] < hubCam.pos[1] - 0.5, 'Machine stage must lower camera for low-angle wheel inspection')
    await p.locator('#vehicles button').nth(2).click()
    await p.waitForTimeout(140)
    assert.deepEqual(await p.evaluate(() => [document.getElementById('menu').scrollTop, document.getElementById('menu').scrollLeft]), [0, 0], '#menu must never drift via hidden scroll in machine stage')
    await snap(p, 'menu_machine.png')

    await p.locator('#st-machine .backBtn').click()
    await p.locator('#st-hub [data-go="circuit"]').click()
    await p.waitForTimeout(160)
    assert.equal(await p.evaluate(() => qa.getStage()), 'circuit')
    const cirCam = await p.evaluate(() => qa.getMenuCamState())
    assert.ok(cirCam.pos[1] >= 11 && cirCam.fov >= 52, 'Circuit stage must elevate camera to high aerial vista')
    await snap(p, 'menu_circuit.png')

    await p.locator('#st-circuit .backBtn').click()
    await p.locator('#st-hub [data-go="archives"]').click()
    await p.waitForTimeout(140)
    assert.equal(await p.evaluate(() => qa.getStage()), 'archives')
    assert.equal(await p.evaluate(() => document.getElementById('loadoutDock').classList.contains('off')), true)
    await p.locator('#arcTabs button').nth(1).click()
    await p.waitForTimeout(100)
    assert.deepEqual(await p.evaluate(() => [document.getElementById('menu').scrollTop, document.getElementById('menu').scrollLeft]), [0, 0], '#menu must never drift via hidden scroll in archives stage')
    await snap(p, 'menu_archives.png')

    await p.locator('#arcBackBtn').click()
    assert.equal(await p.evaluate(() => qa.getStage()), 'hub')
    assert.equal(await p.evaluate(() => document.getElementById('loadoutDock').classList.contains('off')), false)

    // Verify persistent #loadoutDock direct cross-stage jumps (hub -> driver -> machine -> circuit -> hub)
    await p.locator('#dockDriver').click()
    assert.equal(await p.evaluate(() => qa.getStage()), 'driver')
    assert.equal(await p.evaluate(() => document.getElementById('dockDriver').classList.contains('active')), true)
    await p.locator('#dockVeh').click()
    assert.equal(await p.evaluate(() => qa.getStage()), 'machine', 'Clicking #dockVeh inside driver stage must jump directly to machine')
    assert.equal(await p.evaluate(() => document.getElementById('dockVeh').getAttribute('aria-current')), 'page')
    await p.locator('#dockTrack').click()
    assert.equal(await p.evaluate(() => qa.getStage()), 'circuit', 'Clicking #dockTrack inside machine stage must jump directly to circuit')
    assert.equal(await p.evaluate(() => document.getElementById('dockTrack').classList.contains('active')), true)
    await p.locator('#st-circuit .backBtn').click()
    assert.equal(await p.evaluate(() => qa.getStage()), 'hub')
    console.log('P3R_MENU_CHECK PASSED:', JSON.stringify({ hubY: +hubCam.pos[1].toFixed(2), drvFov: drvCam.fov, machY: +machCam.pos[1].toFixed(2), cirY: +cirCam.pos[1].toFixed(2) }))

    // 1. Capture close-up driver showcase shots in driver stage
    for (const [ci, di, vi, fname] of [
      [0, 2, 0, 'portrait_doubao.png'],
      [1, 3, 2, 'portrait_meituan.png'],
      [0, 4, 1, 'portrait_niulai.png'],
      [1, 5, 0, 'portrait_kobe.png']
    ]) {
      await p.evaluate(([c, d, v]) => {
        qa.load(c)
        qa.setStage('driver', true)
        qa.choose(d)
        qa.setWave(0.9)
        document.querySelectorAll('#vehicles button')[v].click()
      }, [ci, di, vi])
      await p.waitForTimeout(200)
      await snap(p, fname)
    }
    await p.evaluate(() => qa.setWave(null))

    // 2. Verify 3-2-1 Launch Cue + Live Delta + Draft/Shield Micro-Bars + zero-obstruction 72% central sightline with WORST-CASE copy!
    await p.evaluate(() => { qa.home(); qa.load(0); qa.setGameMode(0); qa.choose(3); qa.start(); qa.sim(0.6, {}); qa.syncHud() })
    const cueWait = await p.evaluate(() => ({ off: document.getElementById('launchCue').classList.contains('off'), ready: document.getElementById('launchCue').classList.contains('ready'), txt: document.getElementById('launchTxt').textContent }))
    assert.equal(cueWait.off, false, '#launchCue must show during early countdown')
    assert.equal(cueWait.ready, false, '#launchCue must not show ready before 1.75s window')
    await p.evaluate(() => { qa.sim(1.2, {}); qa.syncHud() })
    const cueReady = await p.evaluate(() => ({ off: document.getElementById('launchCue').classList.contains('off'), ready: document.getElementById('launchCue').classList.contains('ready'), txt: document.getElementById('launchTxt').textContent }))
    assert.equal(cueReady.off, false)
    assert.equal(cueReady.ready, true, '#launchCue must illuminate ready inside <= 1.75s launch window')
    await snap(p, 'launch_cue.png')

    for (const [vw, vh, shotName] of [[1280, 720, 'hud_day_ult_warns.png'], [900, 540, 'hud_900x540_tight.png']]) {
      await p.setViewportSize({ width: vw, height: vh })
      await p.evaluate(() => {
        qa.home(); qa.load(0); qa.setGameMode(0); qa.choose(3) // 美团袋鼠 longest skill name!
        document.querySelectorAll('#vehicles button')[0].click()
        qa.start(); qa.sim(5.2, { KeyW: true }) // elapsed > 2s so live #delta is active inside #timing!
        qa.r.me.busDraft = 0.72
        qa.giveItem(7) // 导员查寝无人机 longest item name!
        qa.setEnergy(100); qa.useUlt(); qa.sim(0.12, { KeyW: true }); qa.syncHud()
        const cw = document.getElementById('cornerWarn')
        const mw = document.getElementById('missileWarn')
        cw.classList.remove('off'); cw.textContent = '❮❮ 急左弯'
        mw.classList.remove('off'); mw.textContent = '导员锁定 [E]/跳'
      })
      // Wait deterministically for #ultRibbon CSS transform to finish sliding into top: 0 (no SwiftShader timing flake!)
      await p.waitForFunction(() => {
        const el = document.getElementById('ultRibbon')
        return el.classList.contains('show') && el.getBoundingClientRect().top >= -2
      }, { timeout: 3000 })
      const hudGeo = await p.evaluate(() => {
        const rect = id => {
          const r = document.getElementById(id).getBoundingClientRect()
          return { id, left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
        }
        return {
          ribbonShow: document.getElementById('ultRibbon').classList.contains('show'),
          ribbonTxt: document.getElementById('ultRibbonTxt').textContent,
          auraOn: document.getElementById('ultAura').classList.contains('on'),
          noticeTxt: document.getElementById('notice').textContent,
          launchOff: document.getElementById('launchCue').classList.contains('off'),
          deltaOff: document.getElementById('delta').classList.contains('off'),
          deltaTxt: document.getElementById('delta').textContent,
          draftBus: document.getElementById('draftBar').classList.contains('bus') && document.getElementById('draftBar').classList.contains('on'),
          boxes: ['ultRibbon', 'warnStack', 'notice', 'hud-tl', 'topBar', 'radarWrap', 'speed', 'tools', 'credit'].map(rect)
        }
      })
      await snap(p, shotName)

      assert.equal(hudGeo.launchOff, true, '#launchCue must hide after countdown finishes')
      assert.equal(hudGeo.deltaOff, false, 'Live #delta must display inside #timing during race')
      assert.ok(/^[+-]\d+\.\ds$|^±0\.0s$/.test(hudGeo.deltaTxt), 'Unexpected live delta text: ' + hudGeo.deltaTxt)
      assert.equal(hudGeo.draftBus, true, 'Shuttle bus slipstream must activate #draftBar.on.bus')
      assert.equal(hudGeo.ribbonShow, true, 'Option A #ultRibbon must show on ultimate activation')
      assert.ok(hudGeo.ribbonTxt.includes('美团袋鼠') && hudGeo.ribbonTxt.includes('肥嘟嘟'), 'Unexpected ribbon text: ' + hudGeo.ribbonTxt)
      assert.equal(hudGeo.auraOn, true, '#ultAura must glow while ultimate active')
      assert.ok(!hudGeo.noticeTxt.includes('肥嘟嘟') && !hudGeo.noticeTxt.includes('超我车'), 'Duplicate driver shout must be suppressed from #notice, got: ' + hudGeo.noticeTxt)
      assert.ok(!/[\p{Extended_Pictographic}]/u.test(hudGeo.noticeTxt), '#notice must have decorative emojis stripped, got: ' + hudGeo.noticeTxt)

      // Also verify #ultRibbon has actually settled on-screen (top ~ 0)
      const ribBox = hudGeo.boxes.find(b => b.id === 'ultRibbon')
      assert.ok(ribBox.top >= -3 && ribBox.bottom <= 34, 'Settled #ultRibbon bounds unexpected: ' + JSON.stringify(ribBox))

      // Protected 72% central sightline box: [0.15*W, 0.85*W] x [0.16*H, 0.86*H]
      const safeBox = { left: vw * 0.15, right: vw * 0.85, top: vh * 0.16, bottom: vh * 0.86 }
      for (const bx of hudGeo.boxes) {
        if (bx.id === 'credit') continue
        assert.ok(!rectsOverlap(bx, safeBox, 0), `HUD #${bx.id} intruded into central 72% sightline at ${vw}x${vh}: ${JSON.stringify(bx)} vs ${JSON.stringify(safeBox)}`)
      }
      for (let i = 0; i < hudGeo.boxes.length; i++) {
        for (let j = i + 1; j < hudGeo.boxes.length; j++) {
          assert.ok(!rectsOverlap(hudGeo.boxes[i], hudGeo.boxes[j], -1), `HUD overlap at ${vw}x${vh}: #${hudGeo.boxes[i].id} vs #${hudGeo.boxes[j].id}`)
        }
      }
    }
    await p.setViewportSize({ width: 1280, height: 720 })
    console.log('HUD_GEOMETRY_CHECK PASSED: 72% central sightline & credit clear at 1280x720 & 900x540!')

    // 2b. Verify Pause -> Archives hides #hud, preserves race camera, blocks HUD clicks, and returns cleanly to Pause!
    await p.evaluate(() => { qa.giveItem(7); qa.setEnergy(100); qa.r.me.ult = 0; qa.syncHud() })
    await p.keyboard.press('Escape')
    await p.waitForTimeout(100)
    assert.equal(await p.evaluate(() => qa.state), 'pause')
    const pausedCam = await p.evaluate(() => qa.getRaceCamState())
    await snap(p, 'pause_modal.png')
    await p.locator('#dialog button.act').nth(1).click()
    await p.waitForTimeout(120)
    const archState = await p.evaluate(() => {
      document.getElementById('item').click()
      document.getElementById('ultBtn').click()
      return {
        state: qa.state,
        stage: qa.getStage(),
        hudOff: document.getElementById('hud').classList.contains('off'),
        item: qa.r.me.item,
        ult: qa.r.me.ult,
        cam: qa.getRaceCamState()
      }
    })
    assert.equal(archState.state, 'guide')
    assert.equal(archState.stage, 'archives')
    assert.equal(archState.hudOff, true, 'Pause -> Archives must hide #hud so HUD never bleeds over Archives')
    assert.equal(archState.item, 7, 'Clicking #item during Pause->Archives must NOT consume item')
    assert.equal(archState.ult, 0, 'Clicking #ultBtn during Pause->Archives must NOT trigger ultimate')
    assert.deepEqual(archState.cam, pausedCam, 'Pause -> Archives must NOT hijack the paused 3D race camera')
    await p.locator('#arcTabs button').nth(2).click()
    await p.keyboard.press('Escape')
    await p.waitForTimeout(100)
    assert.equal(await p.evaluate(() => qa.state), 'pause', 'Esc from Archives opened via Pause must return to Pause')
    assert.equal(await p.evaluate(() => document.getElementById('hud').classList.contains('off')), false, 'Returning to Pause must restore #hud')
    assert.equal(await p.evaluate(() => !!qa.r), true, 'Active race instance must survive Pause->Archives->Pause')
    await p.keyboard.press('Escape')
    assert.equal(await p.evaluate(() => qa.state), 'race')
    console.log('PAUSE_ARCHIVES_ROUNDTRIP PASSED')

    // 2c. Verify Portrait Mobile (375x667) zero horizontal overflow, 6-key thumb layout, top #tAuto & zero HUD overlap!
    await p.setViewportSize({ width: 375, height: 667 })
    await p.evaluate(() => qa.home())
    await p.waitForTimeout(140)
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 375), 'Portrait menu has horizontal overflow')
    assert.deepEqual(await p.evaluate(() => [document.getElementById('menu').scrollTop, document.getElementById('menu').scrollLeft]), [0, 0], 'Portrait menu #menu must not drift')
    await snap(p, 'mobile_menu_hub.png')
    await p.evaluate(() => {
      qa.start(); qa.sim(5.2, { KeyW: true }); qa.giveItem(2); qa.r.use(); qa.setEnergy(100); qa.useUlt(); qa.sim(0.12, { KeyW: true }); qa.syncHud()
    })
    await p.waitForFunction(() => {
      const el = document.getElementById('ultRibbon')
      return el.classList.contains('show') && el.getBoundingClientRect().top >= 90
    }, { timeout: 3000 })
    const mobCheck = await p.evaluate(() => {
      const rect = id => {
        const el = document.getElementById(id), r = el.getBoundingClientRect()
        return { id, left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height, hidden: getComputedStyle(el).display === 'none' }
      }
      const btns = [...document.querySelectorAll('#touch button')].filter(b => !b.classList.contains('off')).map(b => b.getBoundingClientRect())
      const fillW = parseFloat(document.getElementById('itemFill').style.width) || 0
      return {
        scrollW: document.documentElement.scrollWidth,
        btnCount: btns.length,
        minW: Math.min(...btns.map(b => b.width)),
        minH: Math.min(...btns.map(b => b.height)),
        creditHidden: getComputedStyle(document.getElementById('credit')).display === 'none',
        shieldFillW: fillW,
        boxes: ['hud-tl', 'tools', 'tAuto', 'topBar', 'ultRibbon', 'radarWrap', 'speed', 'touch'].map(rect)
      }
    })
    assert.ok(mobCheck.scrollW <= 375, 'Portrait race HUD has horizontal overflow: ' + mobCheck.scrollW)
    assert.equal(mobCheck.btnCount, 6, 'Portrait touch row must show all 6 reflex thumb buttons')
    assert.ok(mobCheck.minW >= 46 && mobCheck.minH >= 46, 'Touch buttons must be >= 46x46px: ' + JSON.stringify(mobCheck))
    assert.equal(mobCheck.creditHidden, true, '#credit must hide during mobile race so it does not cover #touch')
    assert.ok(mobCheck.shieldFillW > 50, 'Active firewall shield must populate #itemFill bar, got ' + mobCheck.shieldFillW)
    for (let i = 0; i < mobCheck.boxes.length; i++) {
      for (let j = i + 1; j < mobCheck.boxes.length; j++) {
        assert.ok(!rectsOverlap(mobCheck.boxes[i], mobCheck.boxes[j], -1), `Mobile 375x667 HUD overlap: #${mobCheck.boxes[i].id} vs #${mobCheck.boxes[j].id}`)
      }
    }
    await snap(p, 'mobile_race_hud.png')
    console.log('MOBILE_PORTRAIT_CHECK PASSED')

    // 2d. Verify Mobile Landscape (844x390) zero overflow, HUD non-overlap, central sightline & concurrent multi-touch isolation!
    await p.setViewportSize({ width: 844, height: 390 })
    await p.evaluate(() => qa.home())
    await p.waitForTimeout(120)
    const landMenu = await p.evaluate(() => {
      const r = el => { const b = el.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom } }
      return {
        scrollW: document.documentElement.scrollWidth,
        dockBottom: document.getElementById('loadoutDock').getBoundingClientRect().bottom,
        brand: r(document.getElementById('brand')),
        firstHub: r(document.querySelector('#st-hub .hub-item')),
        dock: r(document.getElementById('loadoutDock')),
        menuScroll: [document.getElementById('menu').scrollTop, document.getElementById('menu').scrollLeft]
      }
    })
    assert.ok(landMenu.scrollW <= 844, 'Landscape 844x390 menu has horizontal overflow: ' + landMenu.scrollW)
    assert.ok(landMenu.dockBottom <= 390, 'Landscape #loadoutDock clipped below 390px: ' + landMenu.dockBottom)
    assert.ok(!rectsOverlap(landMenu.brand, landMenu.firstHub, 0), `Landscape #brand overlapped first hub item: ${JSON.stringify(landMenu.brand)} vs ${JSON.stringify(landMenu.firstHub)}`)
    assert.ok(!rectsOverlap(landMenu.firstHub, landMenu.dock, 0), 'Landscape hub rail overlapped #loadoutDock')
    assert.deepEqual(landMenu.menuScroll, [0, 0])
    await snap(p, 'mobile_landscape_menu.png')

    await p.evaluate(() => {
      qa.start(); qa.sim(5.2, { KeyW: true }); qa.giveItem(2); qa.setEnergy(100); qa.useUlt(); qa.sim(0.12, { KeyW: true }); qa.syncHud()
    })
    await p.waitForFunction(() => {
      const el = document.getElementById('ultRibbon')
      return el.classList.contains('show') && el.getBoundingClientRect().top >= -2
    }, { timeout: 3000 })
    const landRace = await p.evaluate(() => {
      const rect = id => {
        const r = document.getElementById(id).getBoundingClientRect()
        return { id, left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
      }
      const btns = [...document.querySelectorAll('#touch button')].filter(b => !b.classList.contains('off')).map(b => b.getBoundingClientRect())
      return {
        scrollW: document.documentElement.scrollWidth,
        btnCount: btns.length,
        minW: Math.min(...btns.map(b => b.width)),
        minH: Math.min(...btns.map(b => b.height)),
        creditHidden: getComputedStyle(document.getElementById('credit')).display === 'none',
        boxes: ['hud-tl', 'tools', 'tAuto', 'topBar', 'ultRibbon', 'radarWrap', 'speed', 'touch'].map(rect)
      }
    })
    assert.ok(landRace.scrollW <= 844, 'Landscape 844x390 race has horizontal overflow: ' + landRace.scrollW)
    assert.equal(landRace.btnCount, 6, 'Landscape touch row must show all 6 reflex buttons')
    assert.ok(landRace.minW >= 46 && landRace.minH >= 46, 'Landscape touch buttons must be >= 46x46px')
    assert.equal(landRace.creditHidden, true, '#credit must hide during landscape mobile race')
    for (let i = 0; i < landRace.boxes.length; i++) {
      for (let j = i + 1; j < landRace.boxes.length; j++) {
        assert.ok(!rectsOverlap(landRace.boxes[i], landRace.boxes[j], -1), `Landscape 844x390 HUD overlap: #${landRace.boxes[i].id} vs #${landRace.boxes[j].id}`)
      }
    }
    const landCenter = { left: 150, right: 694, top: 82, bottom: 326 }
    for (const bx of landRace.boxes) {
      assert.ok(!rectsOverlap(bx, landCenter, 0), `Landscape 844x390 #${bx.id} intruded into central driving view: ${JSON.stringify(bx)}`)
    }
    await snap(p, 'mobile_landscape_race.png')

    // Multi-touch isolation: hold Left (pointer 11) + Drift (pointer 12), tap Item (pointer 13), release Drift while Left stays active, then blur clears stuck keys
    const mt = await p.evaluate(() => {
      const leftBtn = document.querySelector('#touch button[data-key="KeyA"]')
      const driftBtn = document.querySelector('#touch button[data-key="Space"]')
      const itemBtn = document.getElementById('tItem')
      leftBtn.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 11, pointerType: 'touch', bubbles: true }))
      driftBtn.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 12, pointerType: 'touch', bubbles: true }))
      const bothHeld = { a: !!qa.getKeys().KeyA, sp: !!qa.getKeys().Space, hitCount: document.querySelectorAll('#touch button.hit').length }
      itemBtn.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 13, pointerType: 'touch', bubbles: true }))
      const afterItemTap = { item: qa.r.me.item, shield: qa.r.me.shield, a: !!qa.getKeys().KeyA, sp: !!qa.getKeys().Space }
      driftBtn.dispatchEvent(new PointerEvent('pointerup', { pointerId: 12, pointerType: 'touch', bubbles: true }))
      const afterDriftUp = { a: !!qa.getKeys().KeyA, sp: !!qa.getKeys().Space, aHit: leftBtn.classList.contains('hit'), spHit: driftBtn.classList.contains('hit') }
      window.dispatchEvent(new Event('blur'))
      const afterBlur = { a: !!qa.getKeys().KeyA, state: qa.state, hitCount: document.querySelectorAll('#touch button.hit').length }
      return { bothHeld, afterItemTap, afterDriftUp, afterBlur }
    })
    assert.deepEqual(mt.bothHeld, { a: true, sp: true, hitCount: 2 }, 'Concurrent multi-touch must hold both Left & Drift independently')
    assert.ok(mt.afterItemTap.item === 0 && mt.afterItemTap.shield > 0 && mt.afterItemTap.a && mt.afterItemTap.sp, '3rd-finger #tItem touch tap must trigger immediately without dropping steer/drift: ' + JSON.stringify(mt.afterItemTap))
    assert.deepEqual(mt.afterDriftUp, { a: true, sp: false, aHit: true, spHit: false }, 'Releasing Drift pointer must keep Left pointer active')
    assert.deepEqual(mt.afterBlur, { a: false, state: 'pause', hitCount: 0 }, 'Window blur must clear stuck touch keys/highlights and pause race')

    await p.setViewportSize({ width: 1280, height: 720 })
    console.log('MOBILE_LANDSCAPE_AND_MULTITOUCH_CHECK PASSED')

    // 3. Verify TRUE MANUAL STEERING & 3-VEHICLE MECHANICAL CONTRAST
    const physCheck = await p.evaluate(() => {
      qa.home(); qa.load(0); qa.setGameMode(1); qa.choose(0)
      document.querySelectorAll('#vehicles button')[0].click()
      qa.start(); qa.sim(12, { KeyW: true })
      const noSteerWallHits = qa.r.me.wallHits

      const launchV = [], topV = []
      for (const vMode of [0, 1, 2]) {
        qa.home(); qa.load(1); qa.setGameMode(1); qa.choose(0)
        document.querySelectorAll('#vehicles button')[vMode].click()
        qa.start(); qa.sim(3.0, {})
        qa.sim(1.5, { KeyW: true }); launchV.push(qa.r.me.v)
        qa.tele(800); qa.r.me.d = 0; qa.r.me.psi = 0; qa.r.me.boost = 0
        for (let s = 0; s < 80; s++) {
          const k = qa.r.me, lc = qa.c.bend(k.s + 10, 12), dp = Math.max(-.35, Math.min(.35, -k.d * .12 + lc * 8.5)), pe = dp - k.psi
          k.boost = 0; qa.sim(.05, { KeyW: true, KeyA: pe < -.04, KeyD: pe > .04 })
        }
        topV.push(qa.r.me.v)
      }

      qa.home(); qa.load(0); qa.setGameMode(1); qa.choose(0)
      document.querySelectorAll('#vehicles button')[1].click()
      qa.start(); qa.sim(4.5, { KeyW: true })
      qa.sim(0.05, { KeyW: true, Space: true })
      const bikeHopJump = qa.r.me.jump

      // Verify smooth wall-slide (zero reverse whip when grazing right wall!)
      qa.home(); qa.load(1); qa.setGameMode(1); qa.choose(0)
      document.querySelectorAll('#vehicles button')[0].click()
      qa.start(); qa.sim(4.5, { KeyW: true }); qa.tele(800); qa.r.me.d = 2.0; qa.r.me.psi = 0.22; qa.r.me.bump = 0
      let minPsiAfterRightHit = 99, hitTriggered = false
      for (let s = 0; s < 35; s++) {
        qa.sim(0.03, { KeyW: true })
        if (qa.r.me.wallHits > 0) { hitTriggered = true; minPsiAfterRightHit = Math.min(minPsiAfterRightHit, qa.r.me.psi) }
      }

      // Verify controllable arcade drift: easy entry, capped angle, counter-steer widens line, release triggers boost!
      qa.home(); qa.load(1); qa.setGameMode(1); qa.choose(0)
      document.querySelectorAll('#vehicles button')[0].click()
      qa.start(); qa.sim(4.5, { KeyW: true }); qa.tele(800); qa.r.me.d = -1.5; qa.r.me.psi = 0; qa.r.me.boost = 0
      qa.sim(0.55, { KeyW: true, KeyD: true, Space: true })
      const driftMid = { dir: qa.r.me.driftDir, charge: qa.r.me.drift, psi: qa.r.me.psi }
      qa.sim(0.30, { KeyW: true, KeyA: true, Space: true }) // counter-steer widens arc while keeping drift alive!
      const driftCounter = { dir: qa.r.me.driftDir, charge: qa.r.me.drift, psi: qa.r.me.psi }
      qa.sim(0.05, { KeyW: true }) // release Space -> triggers mini-turbo!
      const driftRelease = { boost: qa.r.me.boost, boosts: qa.r.stats.driftBoosts }

      // Verify vehicle-true hitboxes: slim Bike (0.36m) & Scooter (0.44m) clear road edge & side-by-side gaps that Kart (0.88m) hits!
      const edgeWallHits = [], sideCarHits = []
      for (const vMode of [0, 1, 2]) {
        qa.home(); qa.load(1); qa.setGameMode(0); qa.choose(0)
        document.querySelectorAll('#vehicles button')[vMode].click()
        qa.start(); qa.sim(3.5, { KeyW: true }); qa.tele(800)
        // Test 1: driving along d = W - 0.15 (inside clean asphalt!) -> Kart clips outer wall, Bike & Scooter clear cleanly
        qa.r.me.d = qa.c.width - 0.15; qa.r.me.psi = 0; qa.r.me.bump = 0; qa.r.me.wallHits = 0
        qa.sim(0.12, { KeyW: true })
        edgeWallHits.push(qa.r.me.wallHits)
        // Test 2: rival with active firewall shield at Δd = 1.15m -> Kart collides (1.76m), Bike (0.72m) & Scooter (0.88m) pass cleanly!
        qa.r.me.d = 0; qa.r.me.psi = 0; qa.r.me.spin = 0; qa.r.me.inv = 0; qa.r.me.shield = 0
        const rival = qa.r.cars[1]
        rival.s = qa.r.me.s; rival.d = 1.15; rival.psi = 0; rival.jump = 0; rival.shield = 5; rival.v = qa.r.me.v
        qa.sim(0.05, { KeyW: true })
        sideCarHits.push(qa.r.me.spin > 0 ? 1 : 0)
      }

      return { noSteerWallHits, launchV, topV, bikeHopJump, hitTriggered, minPsiAfterRightHit, driftMid, driftCounter, driftRelease, edgeWallHits, sideCarHits }
    })
    console.log('PHYSICS_CHECK:', JSON.stringify(physCheck))
    assert.ok(physCheck.noSteerWallHits >= 1, 'Auto-turn still active!')
    assert.ok(physCheck.launchV[2] > physCheck.launchV[0] * 1.25, 'E-Scooter must accelerate faster than Kart')
    assert.ok(physCheck.topV[0] > physCheck.topV[2] && physCheck.topV[2] > physCheck.topV[1], 'Top speed order must be Kart > Scooter > Bike')
    assert.ok(physCheck.bikeHopJump > 0.4, 'Campus Bike straight-line Space Bunny Hop failed')
    assert.equal(physCheck.hitTriggered, true, 'Wall-slide test must trigger right wall contact')
    assert.ok(physCheck.minPsiAfterRightHit > -0.05, 'Wall collision must smoothly slide parallel without reverse-whip snap, got minPsi=' + physCheck.minPsiAfterRightHit)
    assert.equal(physCheck.driftMid.dir, 1, 'Right drift must lock cleanly')
    assert.ok(physCheck.driftMid.charge >= 0.42, 'Blue drift charge must build cleanly within 0.55s, got ' + physCheck.driftMid.charge)
    assert.ok(physCheck.driftMid.psi <= 0.46, 'Drift heading must stay capped instead of overspinning into inner wall, got ' + physCheck.driftMid.psi)
    assert.equal(physCheck.driftCounter.dir, 1, 'Counter-steering while holding Space must preserve active drift')
    assert.ok(physCheck.driftCounter.psi < physCheck.driftMid.psi - 0.04, 'Counter-steering during drift must genuinely widen/straighten line')
    assert.ok(physCheck.driftCounter.charge > physCheck.driftMid.charge, 'Counter-steering during drift must keep charging turbo')
    assert.ok(physCheck.driftRelease.boost > 0.6 && physCheck.driftRelease.boosts >= 1, 'Releasing charged drift must fire Mini-Turbo boost')
    assert.deepEqual(physCheck.edgeWallHits, [1, 0, 0], 'Bike & Scooter must clear asphalt edge without phantom kart-width wall collision')
    assert.deepEqual(physCheck.sideCarHits, [1, 0, 0], 'Bike & Scooter must pass side-by-side at 1.15m gap without phantom kart-width collision')

    // 4. Full manual-steering E2E races across ALL 6 drivers x ALL 4 tracks x ALL 3 vehicles x BOTH modes!
    const roster = [[0, '奶蛙', '#frog'], [1, '奶龙', '#dragon'], [2, '奶豆', '#doubao'], [3, '美团袋鼠', '#meituan'], [4, '牛来', '#niulai'], [5, '牢大', '#kobe']]
    for (const [id, name, sel] of roster) {
      await p.evaluate(() => qa.home())
      await p.locator('#st-hub [data-go="driver"]').click()
      await p.locator(sel).click()
      const tracks = id % 2 === 0 ? [0, 3] : [1, 2]
      for (const ci of tracks) {
        const vehMode = (id + ci) % 3, gMode = id % 2
        const res = await p.evaluate(([i, vMode, gm]) => {
          qa.load(i); qa.setGameMode(gm)
          document.querySelectorAll('#vehicles button')[vMode].click()
          qa.start()
          const { r, c } = qa
          let ultUsed = 0, keys = { KeyW: true }
          for (let step = 0; step < 5200 && !r.ended; step++) {
            const k = r.me
            const lookCurve = c.bend(k.s + 10, 12)
            const desiredPsi = Math.max(-.42, Math.min(.42, -k.d * .11 + lookCurve * 8.5))
            const psiErr = desiredPsi - k.psi
            keys.KeyA = psiErr < -.06
            keys.KeyD = psiErr > .06
            keys.Space = vMode !== 1 && Math.abs(lookCurve) > .014 && (keys.KeyA || keys.KeyD)
            if (k.item) r.use()
            if (k.energy >= 100 && k.ult <= 0) { r.useUlt(); ultUsed++ }
            qa.sim(.05, keys)
            if (!isFinite(k.s)) throw Error('Nonfinite s')
          }
          return { ended: r.ended, laps: r.lapTimes.length, expectedLaps: c.laps, elapsed: r.elapsed, ultUsed, wallHits: r.me.wallHits, standingsCount: r.standings().length, ghostRecLen: r.ghostRec.length, hasGhost: !!r.ghostPos }
        }, [ci, vehMode, gMode])
        assert.ok(res.ended, name + ' did not finish course ' + ci)
        assert.equal(res.laps, res.expectedLaps)
        assert.ok(res.ultUsed >= 1)
        assert.equal(res.standingsCount, gMode ? 1 : 6, 'Standings count mismatch')
        if (gMode) assert.ok(res.ghostRecLen > 20, 'Time Trial must record Ghost trajectory')
        await p.locator('#dialog').getByText(new RegExp(name)).waitFor()
        if (id === 0 && ci === 0) {
          await p.waitForTimeout(260)
          const resCheck = await p.evaluate(() => ({
            split: document.getElementById('modal').classList.contains('result-split'),
            hudOff: document.getElementById('hud').classList.contains('off'),
            chips: [...document.querySelectorAll('#dialog .t-chip b')].map(el => el.textContent),
            stats: qa.r.stats,
            soundPressed: document.getElementById('sound').getAttribute('aria-pressed')
          }))
          assert.equal(resCheck.split, true, 'Result screen must enable P3R .result-split live 3D podium layout')
          assert.equal(resCheck.hudOff, true, 'Result screen must hide #hud so 3D celebration stays clean')
          assert.equal(resCheck.chips.length, 3, 'Result screen must render 3 telemetry highlight chips')
          assert.ok(resCheck.stats.maxKmh >= 100, 'Peak speed telemetry must reflect real race speed >= 100 KM/H, got ' + resCheck.stats.maxKmh)
          assert.ok(resCheck.stats.ultCount >= 1, 'ultCount telemetry must be >= 1, got ' + resCheck.stats.ultCount)
          assert.equal(resCheck.soundPressed, 'true', '#sound must expose aria-pressed')
          await snap(p, 'finish_leaderboard.png')
        }
        console.log('PASS', name, 'track=' + ci, 'veh=' + vehMode, 'mode=' + (gMode ? 'TT' : 'GP'), 'time=' + res.elapsed.toFixed(1) + 's', 'walls=' + res.wallHits, 'ults=' + res.ultUsed + (res.hasGhost ? ' [GHOST_LIVE]' : ''))
        await p.locator('#dialog button.act').last().click()
      }
    }

    // 5. Verify Solo Time Trial Ghost Racer playback after saved personal best
    const ghostCheck = await p.evaluate(() => {
      qa.home(); qa.load(2); qa.setGameMode(1); qa.setHazards(false); qa.choose(3)
      qa.start(); qa.sim(4.5, { KeyW: true })
      return { hasGhost: !!qa.r.ghostPos, s: qa.r.ghostPos?.s || 0, hazardsCount: qa.r.hazards.list.length }
    })
    assert.ok(ghostCheck.hasGhost, 'Ghost racer failed to spawn on Time Trial replay')
    assert.equal(ghostCheck.hazardsCount, 0, 'Hazards toggle OFF failed to disable campus hazards')
    await p.waitForTimeout(160); await snap(p, 'tt_ghost.png')
    console.log('GHOST_CHECK:', JSON.stringify(ghostCheck))

    // 6. Verify Mario Kart items + Campus Hazards ON
    const mkCheck = await p.evaluate(() => {
      qa.home(); qa.load(0); qa.setGameMode(0); qa.setHazards(true); qa.choose(3)
      qa.start(); qa.sim(3.6, { KeyW: true })
      const hazardsOnCount = qa.r.hazards.list.length
      qa.giveItem(5); qa.r.use(); qa.sim(.15, { KeyW: true })
      const shrunkRivals = qa.r.cars.filter(c => c.i > 0 && c.shrink > 0).length
      qa.giveItem(7); qa.r.use(); qa.sim(.25, { KeyW: true })
      qa.giveItem(6); qa.r.use(); qa.sim(.25, { KeyW: true })
      const bulletActive = qa.r.me.bullet > 0 && qa.r.me.busShell.visible
      return { hazardsOnCount, shrunkRivals, bulletActive }
    })
    assert.equal(mkCheck.hazardsOnCount, 3, 'Hazards ON must spawn 2 bots + 1 BUPT shuttle bus')
    assert.ok(mkCheck.shrunkRivals >= 1, 'Lightning item failed to shrink rival cars')
    assert.ok(mkCheck.bulletActive, 'Bullet-Bill BUPT Bus morph failed to activate')
    console.log('MK_ITEMS_CHECK:', JSON.stringify(mkCheck))

    // 6b. Verify v1.3 features: Shahe 5 hazards, Benchmark Ghost on fresh vehicle, Cup mode session, Kobe shockwave & 3D VFX
    const v13Check = await p.evaluate(() => {
      // Shahe hazards density = 5 (3 bots + 2 buses)
      qa.home(); qa.load(1); qa.setGameMode(0); qa.setHazards(true); qa.choose(5)
      document.querySelectorAll('#vehicles button')[0].click()
      qa.start(); qa.sim(3.5, { KeyW: true })
      const shaheHazards = qa.r.hazards.list.length
      // Kobe ult active shockwave + 3D VFX pool
      qa.setEnergy(100); qa.useUlt(); qa.sim(0.15, { KeyW: true })
      const vfxActive = qa.r.vfx.activeCount
      // Fresh Bike Time Trial -> built-in Silver Benchmark Ghost spawns immediately!
      qa.home(); qa.load(0); qa.setGameMode(1); qa.choose(0)
      document.querySelectorAll('#vehicles button')[1].click()
      qa.start(); qa.sim(4.2, { KeyW: true })
      const benchGhost = { hasPos: !!qa.r.ghostPos, isBench: qa.r.ghostIsBenchmark }
      // 4-Stage Cup mode initialization
      qa.home(); qa.setGameMode(2); qa.setDifficulty(2); qa.start()
      const cupInit = qa.getCupState()
      return { shaheHazards, vfxActive, benchGhost, cupInit }
    })
    assert.equal(v13Check.shaheHazards, 5, 'Shahe 1.91km must spawn 5 hazards (3 bots + 2 buses)')
    assert.ok(v13Check.vfxActive > 0, '3D VFX particle pool must emit live particles')
    assert.equal(v13Check.benchGhost.hasPos, true, 'Fresh Bike Time Trial must spawn built-in benchmark ghost')
    assert.equal(v13Check.benchGhost.isBench, true, 'Fresh Bike Time Trial ghost must flag ghostIsBenchmark')
    assert.equal(v13Check.cupInit.total, 4, 'Grand Prix Cup must track 4 stages')
    console.log('V13_CHECK PASSED:', JSON.stringify(v13Check))

    // 6c. Verify v1.4/v1.5 features: Shahe Bridge elevation, Golden Ginkgo Coins, Tail-Leaf 404 Intercept, BUPT Cat, Achievements & Share Card
    const v15Check = await p.evaluate(() => {
      qa.home(); qa.load(1); qa.setGameMode(0); qa.setHazards(true); qa.choose(0)
      document.querySelectorAll('#vehicles button')[0].click()
      qa.start(); qa.sim(3.5, { KeyW: true })
      const bridgeY = qa.c.at(1345, 0).y
      const coinCount = qa.r.coins.length
      // Pick up a Ginkgo Coin cleanly
      const c0 = qa.r.coins[0]
      qa.r.me.s = c0.s - 0.5; qa.r.me.d = c0.d; qa.sim(0.15, { KeyW: true })
      const coinsAfter = qa.r.me.coins
      // Test polite Campus Cat yield -> triggers cat_friend achievement & energy boost!
      const cat = qa.r.hazards.cat
      const hasCat = !!cat
      if (cat) {
        qa.r.me.s = cat.s - 0.6; qa.r.me.d = cat.d > 0 ? cat.d - 2.4 : cat.d + 2.4; qa.sim(0.2, { KeyW: true })
      }
      const achList = qa.getAchievements()
      // Verify 720px share card renderer works from last race result payload
      const shareW = qa.renderShareCard()
      return { bridgeY, coinCount, coinsAfter, hasCat, catUnlocked: achList.includes('cat_friend'), achCount: achList.length, shareW }
    })
    assert.ok(v15Check.bridgeY >= 1.8, 'Shahe Twin Lakes Bridge elevation must be >= 1.8m')
    assert.equal(v15Check.coinCount, 12, 'Track must spawn 12 Golden Ginkgo Coins')
    assert.ok(v15Check.coinsAfter >= 1, 'Driving over Ginkgo Coin must increment player coin count')
    assert.equal(v15Check.hasCat, true, 'Hazards ON must spawn wholesome BUPT Campus Cat')
    assert.equal(v15Check.catUnlocked, true, 'Politely bypassing BUPT Campus Cat must unlock cat_friend achievement')
    assert.equal(v15Check.shareW, 720, 'Offline share poster Canvas must render 720px PNG')
    // Verify 4th Archives tab (Achievements) renders cleanly
    await p.evaluate(() => qa.home())
    await p.locator('#st-hub [data-go="archives"]').click()
    await p.locator('#arcTabs button').nth(3).click()
    await p.waitForTimeout(80)
    const achCards = await p.locator('#arcBody .card').count()
    assert.ok(achCards >= 10, 'Achievements tab must render all career achievement cards (>=10), got ' + achCards)
    await p.locator('#arcBackBtn').click()
    console.log('V14_V15_CHECK PASSED:', JSON.stringify(v15Check))

    // 6d. Verify v1.6 features: High-precision Meituan & Niulai vertex counts, 3D skid marks, weather switch, Photo Mode, Challenge Codec & clean dispose on repeated restarts!
    const v16Check = await p.evaluate(() => {
      // Check high-precision sculpted vertex budgets on Meituan Kangaroo (id=3) & Niulai (id=4)
      const countVerts = id => {
        qa.home(); qa.load(0); qa.setGameMode(1); qa.choose(id); qa.start()
        let v = 0
        qa.r.me.model.guy.body.traverse(o => { if (o.isMesh && o.geometry?.attributes?.position) v += o.geometry.attributes.position.count })
        return v
      }
      const meituanVerts = countVerts(3), niulaiVerts = countVerts(4)
      // Trigger drift -> 3D skid marks laid on asphalt during rendered place() frame
      qa.sim(4.2, { KeyW: true }); qa.sim(0.55, { KeyW: true, KeyD: true, Space: true }); qa.r.place(10, 0.05)
      const skids = qa.r.vfx.skidCount
      // Encode & decode live Friend Ghost Challenge code
      const chCode = qa.encodeChallenge()
      const chDec = qa.decodeChallenge(chCode)
      // Weather switching (Rain & Snow) + Photo Mode enter/exit
      qa.setWeather(1); const wRain = qa.env.weather
      qa.setWeather(2); const wSnow = qa.env.weather
      qa.setWeather(0)
      qa.enterPhotoMode()
      const photoState = qa.state, photoVisible = !document.getElementById('photoBar').classList.contains('off')
      qa.exitPhotoMode(true)
      const afterPhotoState = qa.state
      // Stress-test clean GPU dispose across 3 rapid restarts
      for (let k = 0; k < 3; k++) { qa.start(); qa.sim(0.2, { KeyW: true }) }
      return { meituanVerts, niulaiVerts, skids, chOk: !!(chDec && chDec.challenge && chDec.pts.length >= 4), wRain, wSnow, photoState, photoVisible, afterPhotoState }
    })
    assert.ok(v16Check.meituanVerts >= 9000, 'Sculpted Meituan Kangaroo must have high-precision mesh (>=9000 verts), got ' + v16Check.meituanVerts)
    assert.ok(v16Check.niulaiVerts >= 7000, 'Sculpted Niulai must have high-precision mesh (>=7000 verts), got ' + v16Check.niulaiVerts)
    assert.ok(v16Check.skids >= 2, 'Drifting must lay 3D rubber skid marks on road, got ' + v16Check.skids)
    assert.equal(v16Check.chOk, true, 'Friend ghost challenge URL codec roundtrip failed')
    assert.equal(v16Check.wRain, 1); assert.equal(v16Check.wSnow, 2)
    assert.equal(v16Check.photoState, 'photo'); assert.equal(v16Check.photoVisible, true)
    assert.equal(v16Check.afterPhotoState, 'pause')
    console.log('V16_CHECK PASSED:', JSON.stringify(v16Check))

    // 6e. Verify v1.7 features: Remodeled 3 BUPT Vehicles, Startup Loading Shutter Cut-In, Zero-Overlap Race Cut-In across all 4 viewports & real non-#qa async boot!
    await p.setViewportSize({ width: 1280, height: 720 })
    // 1) Startup loading progress + Cut-in slash visual preview
    await p.evaluate(() => { qa.home(); qa.load(0); qa.previewLoading(68, '03 // 构建西土城与沙河实景赛道') })
    const ldMid = await p.evaluate(() => qa.getLoadingState())
    assert.equal(ldMid.off, false); assert.equal(ldMid.pct, '68%')
    await snap(p, 'loading_progress.png')
    await p.evaluate(() => qa.previewLoading(100, 'READY // 全员就位', 'cutin'))
    const ldCut = await p.evaluate(() => qa.getLoadingState())
    assert.equal(ldCut.cutin, true)
    await snap(p, 'loading_cutin.png')
    await p.evaluate(() => qa.previewLoading(100, '', 'hide'))

    // 2) Machine showcase captures for all 3 remodeled vehicles + Meituan E-Scooter rack check
    const vehChecks = []
    for (const [vIdx, drvIdx, shotName] of [
      [0, 0, 'veh_kart_hongyan.png'],
      [1, 2, 'veh_bike_campus.png'],
      [2, 0, 'veh_scooter_ev.png'],
      [2, 3, 'veh_scooter_meituan.png']
    ]) {
      await p.evaluate(([vi, di]) => {
        qa.home(); qa.load(0); qa.choose(di)
        document.querySelectorAll('#vehicles button')[vi].click()
        qa.setStage('machine', true)
      }, [vIdx, drvIdx])
      await p.waitForTimeout(160)
      await snap(p, shotName)
      const chassisMeshCount = await p.evaluate(() => {
        qa.start()
        const bodySet = new Set()
        qa.r.me.model.guy.body.traverse(o => bodySet.add(o))
        let count = 0
        qa.r.me.model.p.traverse(o => { if (o.isMesh && !bodySet.has(o)) count++ })
        return count
      })
      vehChecks.push({ vIdx, drvIdx, chassisMeshCount })
      assert.ok(chassisMeshCount >= 28, `Remodeled vehicle mode=${vIdx} driver=${drvIdx} must have rich chassis detail (>=28 meshes), got ${chassisMeshCount}`)
    }

    // 3) Zero-Overlap Race-Entry Cut-In across ALL 4 viewports (1280x720, 900x540, 844x390, 375x667) + clean exit before 1.75s window!
    for (const [vw, vh, shot] of [
      [1280, 720, 'cutin_desktop.png'],
      [900, 540, null],
      [844, 390, 'cutin_mobile_landscape.png'],
      [375, 667, 'cutin_mobile_portrait.png']
    ]) {
      await p.setViewportSize({ width: vw, height: vh })
      await p.evaluate(() => {
        qa.home(); qa.load(0); qa.setGameMode(0); qa.choose(3)
        document.querySelectorAll('#vehicles button')[2].click()
        qa.start(); qa.sim(0.35, {}); qa.syncHud()
      })
      await p.waitForTimeout(80)
      const ci = await p.evaluate(() => {
        const rect = id => {
          const el = document.getElementById(id)
          if (!el || el.classList.contains('off') || getComputedStyle(el).display === 'none') return null
          const r = el.getBoundingClientRect()
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
        }
        return {
          st: qa.getCutInState(),
          cutIn: rect('raceCutIn'),
          launch: rect('launchCue'),
          grid: rect('gridIntro'),
          topBar: rect('topBar'),
          tAuto: rect('tAuto')
        }
      })
      assert.equal(ci.st.state, 'in', `Cut-in must be active at count=2.65 on ${vw}x${vh}`)
      assert.equal(ci.st.off, false)
      assert.equal(ci.st.hudActive, true)
      assert.equal(ci.st.imgReady, true, 'Cut-in 3D driver portrait must be populated')
      assert.ok(ci.cutIn && ci.launch, `Missing cutIn/launch box on ${vw}x${vh}`)
      assert.ok(!rectsOverlap(ci.cutIn, ci.launch, 0), `Cut-in overlapped #launchCue on ${vw}x${vh}: ${JSON.stringify(ci.cutIn)} vs ${JSON.stringify(ci.launch)}`)
      if (ci.grid) assert.ok(!rectsOverlap(ci.cutIn, ci.grid, 0), `Cut-in overlapped #gridIntro on ${vw}x${vh}: ${JSON.stringify(ci.cutIn)} vs ${JSON.stringify(ci.grid)}`)
      if (ci.topBar) assert.ok(!rectsOverlap(ci.cutIn, ci.topBar, 0), `Cut-in overlapped #topBar on ${vw}x${vh}: ${JSON.stringify(ci.cutIn)} vs ${JSON.stringify(ci.topBar)}`)
      if (ci.tAuto) assert.ok(!rectsOverlap(ci.cutIn, ci.tAuto, 0), `Cut-in overlapped #tAuto on ${vw}x${vh}: ${JSON.stringify(ci.cutIn)} vs ${JSON.stringify(ci.tAuto)}`)
      if (shot) await snap(p, shot)
      // Advance past 1.80s exit threshold -> Cut-in must completely vacate before 1.75s launch window!
      await p.evaluate(() => { qa.sim(1.05, {}); qa.syncHud() })
      const ciAfter = await p.evaluate(() => qa.getCutInState())
      assert.equal(ciAfter.state, 'off', `Cut-in must exit by count=1.60 on ${vw}x${vh}`)
      assert.equal(ciAfter.off, true)
      assert.equal(ciAfter.hudActive, false)
    }
    await p.setViewportSize({ width: 1280, height: 720 })

    // 4) Real non-#qa startup link boot flow (async staged loading -> 100% Cut-in -> shutter reveal -> live menu)
    const pBoot = await b.newPage({ viewport: { width: 1280, height: 720 } })
    const bootErrors = []
    pBoot.on('pageerror', e => bootErrors.push('BOOT_PAGEERROR: ' + e.message))
    pBoot.on('request', req => { if (/^https?:/i.test(req.url())) bootErrors.push('BOOT_REMOTE_REQ: ' + req.url()) })
    try {
      await pBoot.goto(pathToFileURL(path.join(ROOT, '北邮飞车.html')).href)
      await pBoot.waitForFunction(() => document.getElementById('loading').classList.contains('off') && !document.getElementById('menu').classList.contains('off'), { timeout: 15000 })
      const bootFinal = await pBoot.evaluate(() => ({
        pct: document.getElementById('loadPct').textContent,
        menuVisible: !document.getElementById('menu').classList.contains('off'),
        avatarsOk: [...document.querySelectorAll('#choose img')].every(img => img.src && img.src.startsWith('data:image/'))
      }))
      assert.equal(bootFinal.pct, '100%')
      assert.equal(bootFinal.menuVisible, true)
      assert.equal(bootFinal.avatarsOk, true, 'All 6 driver 3D avatars must finish rendering during async boot')
      assert.deepEqual(bootErrors, [], 'Real startup boot errors: ' + JSON.stringify(bootErrors))
      console.log('V17_CHECK PASSED:', JSON.stringify({ vehChecks, bootFinal }))
    } finally {
      await pBoot.close()
    }

    // 7. Capture Night Reverse Track menu + live race shots
    for (const [ci, di, vi, ts, mShot, rShot] of [
      [2, 5, 0, 150, 'night_xitucheng_menu.png', 'night_xitucheng_race.png'],
      [3, 3, 2, 460, 'night_shahe_menu.png', 'night_shahe_race.png']
    ]) {
      await p.evaluate(([c, d, v]) => { qa.home(); qa.load(c); qa.choose(d); document.querySelectorAll('#vehicles button')[v].click() }, [ci, di, vi])
      await p.waitForTimeout(200); await snap(p, mShot)
      await p.evaluate(([s]) => { qa.start(); qa.sim(3.5, { KeyW: true }); qa.tele(s); qa.r.me.d = 0; qa.r.me.psi = 0; qa.sim(.15, { KeyW: true }); qa.syncHud() }, [ts])
      await p.waitForTimeout(200); await snap(p, rShot)
    }

    assert.deepEqual(errors, [], 'Page errors or external requests: ' + JSON.stringify(errors))
    console.log('PROVE PASSED: P3R 5-stage menu, 3D rigs, 72% sightline HUD, pause/archives roundtrip, portrait mobile & full E2E verified!')
  } finally {
    await b.close()
  }
})()
