# 北邮飞车 (BUPT KART) v1.8 跨年大版本设计文档

## 1. 版本目标与架构红线

v1.8 跨年大版本围绕三大核心体验升级展开，同时严格守住原有离线性能与交互规范：

1. **2027 跨年烟花氛围与明信片彩蛋** (`weather = 3`, `2027 NYE`)：为 4 条双校区赛道注入低开销 3D 空中烟花粒子与礼炮合成音效，并在拍照模式新增第 4 款节日构图相框「2027 跨年明信片」。
2. **6 车末位淘汰赛** (`gameMode = 3`, `ELIMINATION`)：20 秒热身 + 每 15 秒末位淘汰的紧凑大逃杀节奏，80 到 95 秒决出唯一幸存冠军。
3. **本地 2P 上下分屏对战** (`gameMode = 4`, `2P SPLIT`)：同机双真人 WASD 与方向键严格隔离，独立车手、独立载具参数、独立道具大招与双相机上下分屏渲染。

### 不可退让红线
- **100% 离线单文件**：`pnpm run build` 生成 `北邮飞车.html` 与 `docs/index.html`，零外部网络请求，单文件体积控制在 `1.38 MB` 以内。
- **单人局内视野净空**：单人模式（竞速、计时、杯赛、淘汰）保持中央 72% 视野净空，局内 `#hud` 严禁使用 `backdrop-filter`。
- **菜单 5 级结构不变**：保持 `['hub', 'driver', 'machine', 'circuit', 'archives']`，不新增顶级菜单层级。
- **向后兼容**：`race(...)` 原有调用签名、单人模式方向键控制、既有 10 项成就存档与 4 套既有回归测试全部保持兼容。

---

## 2. 2027 跨年烟花系统与性能预算

### 2.1 天气枚举扩展 (`src/ui/progression.js`)
- `WEATHERS` 扩展为 4 项，在原有晴朗 (`0`)、秋雨 (`1`)、初雪 (`2`) 基础上新增：
  - `{ id: 3, name: '跨年烟花', code: '2027 NYE' }`

### 2.2 3D 烟花粒子与显存预算 (`src/world/campus-art.js`, `src/world/world.js`)
- **单 DrawCall 预分配池**：使用 1 组预分配 `THREE.BufferGeometry` + `THREE.Points` + 自定义 `ShaderMaterial`（每顶点 `position`、`color`、`aSize`、`aAlpha`），零每帧对象分配，零 GC 抖动。
- **固定粒子上限**：最多 `7` 枚并发烟花弹，每枚 `64` 粒子（1 枚升空弹头 + 7 枚拖尾 + 56 枚 Fibonacci 球面绽放星雨），外加 `96` 枚漂浮节日金彩礼花光点，总计固定 `544` 顶点。
- **昼夜双视觉适配**：
  - **夜赛轨道**（西土城夜赛、沙河夜赛）：采用 `AdditiveBlending`，高饱和度金、红、青、紫、琥珀星芒在深蓝夜空中绚丽绽放。
  - **白昼与晚霞轨道**（西土城金秋、沙河晚霞）：采用 `NormalBlending` 与加深边缘光晕着色，搭配高对比暖金、绯红、湖青彩带礼花，确保白昼肉眼清晰可见且不刺眼。
- **动态视野锚点**：结合双校区地标天空锚点与相机前方 75 到 155 米高空扇区（海拔 34 到 68 米），无论正向或逆向行驶均可抬头欣赏。
- **资源回收**：实现 `dispose()` 显式释放 `BufferGeometry` 与 `ShaderMaterial`。

### 2.3 合成音效与 2027 明信片 (`src/audio/audio.js`, `src/main.js`)
- 新增 `sound('firework')`：克制柔和的升空短啸 + 低频暖闷礼炮爆音 + 3 声清脆高频星芒泛音（峰值增益 `<= 0.16`），严格受静音开关 `[M]` 与音频解锁状态控制，并设置最小间隔防连发轰炸。
- 拍照模式新增第 4 款滤镜「2027 跨年明信片」(`photo-nye`)：`capturePhotoPostcard` 导出时叠加暖金星光暗角、双层金青明信片画框、高空四角星芒与 `BUPT // 2027 HAPPY NEW YEAR` 节日印章。

---

## 3. 淘汰赛模式 (`gameMode = 3`)

### 3.1 节奏与淘汰规则 (`src/core/race.js`)
- 6 车满编发车，首轮热身倒计时 `20s`，此后每 `15s` 触发一次末位淘汰，共淘汰 5 名车手决出唯一幸存者（总时长约 80 到 95 秒）；赛道按无限圈持续奔跑，不因提前完圈中断大逃杀流程。
- **淘汰演出**：倒计时归零瞬间，当前存活车手中里程 `s` 最低者锁定 `eliminated = true`、`elimRank` 与 `elimTime`，原地炸出双色庆祝火花粒子，切换独立半透明材质向路肩减速靠边并淡出停赛，不再参与碰撞、道具锁定与排位。
- **危急预警**：最后 `5s` 内若玩家处于当前末位，顶部 `#elimHud` 切换红闪警告，边缘触发轻微红色脉冲，每秒播放 `sound('elimTick')`。
- **结算与成就**：玩家被淘汰时立即锁定名次进入结算；存活至最后 1 人时触发胜利庆祝并解锁成就「大逃杀幸存者」(`elim_survivor`)。

### 3.2 局内微 HUD 约束
- 仅在顶部边缘居中展示 24px 高紧凑胶囊 `#elimHud`（`存活 X/6 | 淘汰 XX.Xs`），不进入中央 72% 净空区，不使用 `backdrop-filter`。

---

## 4. 本地 2P 上下分屏对战 (`gameMode = 4`)

### 4.1 输入键位严格隔离表

| 操作 | 单人模式 (`gameMode !== 4`) | 2P 分屏 P1（上半屏） | 2P 分屏 P2（下半屏） |
| :--- | :--- | :--- | :--- |
| 油门 / 刹车 | `W / S` 或 `↑ / ↓` | `W / S` | `ArrowUp / ArrowDown` |
| 左转 / 右转 | `A / D` 或 `← / →` | `A / D` | `ArrowLeft / ArrowRight` |
| 漂移 / 单车兔跳 | `Space` | `Space` 或 `ShiftLeft` | `ShiftRight` 或 `Numpad0` |
| 使用道具 | `E` 或 `ShiftLeft` | `E`（`S + E` 后丢） | `Enter` 或 `Period (.)`（`↓` 配合后丢） |
| 释放大招 | `Q` 或 `F` | `Q` | `Slash (/)` 或 `ControlRight` |
| 全局系统键 | `M` 静音、`N` 配乐、`Esc / P` 暂停 | 同左（完全隔离不冲突） | 同左（完全隔离不冲突） |

注：比赛中对方向键、`Space`、`Enter`（2P 模式下）、`Period`、`Slash`、`Numpad0` 均调用 `e.preventDefault()`，防止页面滚动或误触按钮。

### 4.2 双真人引擎扩展 (`src/core/race.js`)
- `race(..., p2Config = null)` 在 `gameMode === 4` 时读取 `p2Config = { who, mode }`：
  - `cars[0]` 为 P1（使用 `who`, `mode`），`cars[1]` 为 P2（使用 `p2Who`, `p2Mode`），其余 4 辆为差异化 AI 车手；P1 与 P2 并排同线发车确保公平。
  - 每辆车独立持有 `vehMode`、`veh` (`vehicleMeta[vehMode]`) 与专属 `suspension`，碰撞体尺寸、加速曲线、转向灵敏度、兔跳与电驱减震各自生效。
  - P1 与 P2 各自独立追踪：道具槽、摇奖停盘、大招能量、护盾、尾流、漂移三段火花、金银杏币、个人消息队列 (`getPlayerNotice`)、独立受击震屏 (`getCameraImpulse(playerIdx)`)、个人圈速与完赛统计 (`stats` / `stats2`)。
  - 可见性裁剪与 3D 粒子发射以距任意真人车手距离为准，避免另一半屏车辆消失。
  - **10 秒冲线宽限**：P1 或 P2 率先冲线后，另一名玩家进入 `10s` 倒计时冲线期，双方冲线或倒计时结束即共同进入 P1 vs P2 结算页。

### 4.3 Three.js 上下分屏相机与渲染 (`src/main.js`, `src/index.html`)
- 新增独立相机 `cam2` 与通用追车函数 `chaseCar(camera, car, dt, playerIdx)`，每半屏渲染前仅临时隐藏紧贴该相机背后的遮挡车辆并在渲染后立即恢复可见，防止另一半屏丢车。
- 分屏开启 `renderer.setScissorTest(true)`（WebGL 原点位于左下角）：
  - **上半屏 (P1)**：`viewport(0, halfH, w, h - halfH)`、`scissor(0, halfH, w, h - halfH)`、`cam.aspect = w / (h - halfH)`。
  - **下半屏 (P2)**：`viewport(0, 0, w, halfH)`、`scissor(0, 0, w, halfH)`、`cam2.aspect = w / halfH`。
- 2D 速度线与漂移火花画布 `#fx` 同步按上半屏 / 下半屏 `ctx.clip()` 独立绘制。
- **严格退出清理**：离开分屏比赛（进入菜单、庆祝、结算、拍照或切换模式）时统一调用 `restoreFullViewport()`，立即执行 `renderer.setScissorTest(false)` 并恢复全屏 `viewport(0, 0, w, h)` 与 `cam.aspect = w / h`。
- 2P 专用双区边缘微 HUD (`#splitHud`)：中间 2px 青紫霓虹分割线，P1 青色徽标贴上半屏左右上角，P2 洋红琥珀徽标贴下半屏左右上角，开局前 4 秒显示单行键位提示并自动淡出。

---

## 5. 生涯成就扩展 (`src/ui/achievements.js`)

保留全部既有 10 项成就与 `bupt_kart_ach_v1` 存档格式不变，平滑新增 2 项 v1.8 成就（总计 12 项）：
1. `elim_survivor`（**大逃杀幸存者**）：在 6 车淘汰赛中存活到最后，夺得唯一幸存冠军。
2. `nye_firework`（**2027 跨年见证者**）：在 2027 跨年烟花天气下完成比赛，或在双人分屏对战中与好友同屏完赛。
