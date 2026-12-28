import {suspension} from './suspension'
import {T,group,mat,orb,box,PI,tau,cos,sin,abs,min,max,mix,clamp,wrap} from './engine'
import {vehicle} from '../entities/bike'
import {createCampusHazards,buildBulletBusShell,buildPatrolDrone,buildHeadlightBeams} from '../world/hazards'
import {createRaceVfx} from './vfx'
import {DIFFICULTIES,AI_PERSONAS} from '../ui/progression'
import {haptic} from '../audio/audio'
export {AI_PERSONAS}

export const items=['','5G 满格冲刺','校园网防火墙','404 追踪信号弹','银杏落叶堆','教务系统崩溃','北邮校车护航','导员查寝无人机']
export const itemMeta=[
 {name:'5G 满格冲刺',tag:'加速',color:'#19b5ff',icon:'⚡',desc:'加速 2.2 秒，可无视草地减速直接切近道。'},
 {name:'校园网防火墙',tag:'护盾',color:'#00d8c6',icon:'🛡',desc:'开启 6.5 秒护盾，抵挡追踪弹、陷阱、无人车和无人机攻击。'},
 {name:'404 追踪信号弹',tag:'追踪',color:'#587cff',icon:'📡',desc:'自动锁定前方最近对手，命中后使其打滑减速。'},
 {name:'银杏落叶堆',tag:'陷阱',color:'#f5b818',icon:'🍂',desc:'在车尾丢下银杏落叶，踩中的后车会原地打滑。'},
 {name:'教务系统崩溃',tag:'全场干扰',color:'#e0a800',icon:'🌩',desc:'让所有无护盾对手缩小并减速 4.4 秒，同时震落道具。'},
 {name:'北邮校车护航',tag:'无敌冲刺',color:'#1256c8',icon:'🚌',desc:'化身蓝色北邮校车自动高速过弯 4 秒，无敌并撞飞障碍。'},
 {name:'导员查寝无人机',tag:'锁定头名',color:'#e6283e',icon:'🚨',desc:'直追第 1 名并在头顶预警后引爆，可用护盾、奶豆大招或起跳躲开。'}
]

// Rank-weighted item drop table
function rollItem(rank){
 const r=Math.random()
 if(rank<=1)return r<.42?4:r<.76?2:1
 if(rank===2)return r<.30?3:r<.56?1:r<.76?2:r<.90?4:7
 if(rank<=4)return r<.26?1:r<.52?3:r<.74?7:r<.88?2:5
 // Ranks 5..6: comeback nukes!
 return r<.34?6:r<.64?5:r<.84?7:1
}

// 3 Dramatically Distinct Vehicle Classes!
export const vehicleMeta=[
 {
  name:'卡丁车',short:'极速漂移',
  bars:[95,62,68], // [topSpeed, accel, handling]
  perk:'极速最高，漂移蓄力更快，涡轮加速时间更长。',
  speedMult:1.12,accelMult:0.88,turnRate:1.78,driftCharge:1.35,driftBoost:1.45,bumpSlow:0.90,wallRecover:0.54,halfW:0.88,halfL:1.18
 },
 {
  name:'校园单车',short:'灵巧兔跳',
  bars:[74,78,98],
  perk:'转向最灵活不甩尾，直道轻点空格兔跳越过减速带、陷阱与无人车并获额外冲刺。',
  speedMult:0.90,accelMult:0.98,turnRate:2.55,driftCharge:0.88,driftBoost:0.95,bumpSlow:0.93,wallRecover:0.64,halfW:0.36,halfL:1.05
 },
 {
  name:'电动车',short:'电驱减震',
  bars:[84,99,78],
  perk:'起步与低速出弯电驱瞬爆，强力减震无视减速带，刹车还能回收大招能量。',
  speedMult:0.97,accelMult:1.68,turnRate:2.05,driftCharge:1.05,driftBoost:1.05,bumpSlow:1.00,wallRecover:0.70,halfW:0.44,halfL:1.02
 }
]

export const driverMeta=[
 {id:'frog',name:'奶蛙',num:'07',role:'弯道型',skill:'呱哈哈哈哈！笑到起飞',shout:'呱哈哈哈哈！笑死我了！',passive:'过弯最灵巧，抓地力强',desc:'连续 3 次弹跳加速，直接跳过减速带和陷阱，并震晕身边对手。',stats:[30.0,.64,1.08]},
 {id:'dragon',name:'奶龙',num:'09',role:'极速型',skill:'我是奶龙！我才是奶龙！',shout:'我是奶龙！不，我才是奶龙！',passive:'直道最高速度全场第一',desc:'召唤两台发光幻影并排极速冲刺，直接撞开贴近的对手。',stats:[32.0,.76,.95]},
 {id:'doubao',name:'奶豆',num:'03',role:'均衡型',skill:'豆包！把前面给我 P 掉',shout:'好的！已为你把前面全部 P 掉！',passive:'性能均衡，拾取道具范围更大',desc:'清除前方陷阱和追踪弹，推开挡路前车，附带护盾且无视减速带。',stats:[30.6,.70,1.02]},
 {id:'meituan',name:'美团袋鼠',num:'08',role:'配送型',skill:'你胆子真是肥嘟嘟的啊！',shout:'超我车？！你胆子真是肥嘟嘟的啊！吃我拼好饭！',passive:'压减速带和擦墙掉速更少',desc:'无视减速带和草地减速并撞飞抢道对手，沿途丢 2 份拼好饭绊人，结束送随机道具。',stats:[31.0,.74,.98]},
 {id:'niulai',name:'牛来',num:'25',role:'漂移型',skill:'妈妈——！有小绳头！',shout:'妈妈——！后面有小绳头！！',passive:'漂移蓄力更快，更容易出高阶加速',desc:'连续 2 段腾空跃过障碍并在身后丢下绊脚石头，末段开启护盾。',stats:[30.5,.68,1.04]},
 {id:'kobe',name:'牢大',num:'24',role:'爆发型',skill:'Man! What Can I Say',shout:'Man! What Can I Say! Mamba Out!',passive:'起步和低速提速全场最快',desc:'瞬间爆发强力冲刺，顶开身旁对手，擦碰护栏几乎不掉速。',stats:[30.8,.71,1.00]}
]
export const DRIFT_TIERS=[.42,1.05,1.75]
export const fmt=t=>[Math.floor(t/60),Math.floor(t%60),Math.floor(t*100)%100].map(x=>String(x).padStart(2,'0')).join(':').replace(/:(\d\d)$/,'.$1')

// gameMode: 0=6-car Race, 1=Solo Time Trial, 2=4-Stage Cup, 3=Elimination, 4=2P Split-Screen
export function race(world,c,track,who,notify,sound,mode=0,gameMode=0,ghostData=null,hazardsOn=true,difficulty=1,onAch=null,weather=0,p2Config=null){
 c.repave()
 const timeTrial=gameMode===1
 const elimination=gameMode===3
 const splitScreen=gameMode===4
 const p2Who=splitScreen?(p2Config&&typeof p2Config.who==='number'?clamp(Math.floor(p2Config.who),0,5):(who+1)%6):-1
 const p2Mode=splitScreen?(p2Config&&typeof p2Config.mode==='number'?clamp(Math.floor(p2Config.mode),0,2):mode):mode
 const diff=DIFFICULTIES[difficulty]||DIFFICULTIES[1]
 let p=group(world),cars=[],traps=[],shots=[],drones=[],coins=[],elapsed=0,count=3,ended=false
 let hadGasEarly=false,hadGasEarly2=false,warnCool=0,warnCool2=0,blueWarnCool=0,blueWarnCool2=0,lightningFlash=0,rouletteTick=0,ghostTimer=0,ghostRec=[],whooshCool=0
 let shake2Amp=0,shake2Time=0,fov2Kick=0
 let splitGrace=0,splitWinnerFirst=-1
 const ELIM_WARMUP=20,ELIM_INTERVAL=15
 let elimTimer=elimination?ELIM_WARMUP:0,elimRound=1,elimLastTick=6,elimResult=''
 const elimLog=[],elimMats=[]
 let {at,length:L,width:W,bend,laps}=c
 const shortcuts=track.shortcuts||[]
 const hazards=createCampusHazards(p,c,hazardsOn)
 const vfx=createRaceVfx(p)
 const flameHex=[0x36ff9a,0xff8214,0x3de4ff,0xffc814,0xff3424,0xffca18]
 const ach=id=>{if(onAch)onAch(id)}

 // Spawn 12 glowing Golden Ginkgo Coins along strategic corner apexes (+1% top speed each, up to +8%!)
 const coinMat=new T.MeshPhongMaterial({color:0xffd828,emissive:0x664400,specular:0xfff6b0,shininess:80})
 const coinGeo=new T.CylinderGeometry(.42,.42,.12,12);coinGeo.rotateX(PI/2)
 for(let ci=0;ci<12;ci++){
  const cs=(ci+.38)*L/12,cb=bend(cs,14)
  const cd=clamp(-cb*110,-W*.62,W*.62)
  const cu=at(cs,cd),cm=new T.Mesh(coinGeo,coinMat)
  cm.position.set(cu.x,cu.y+.88,cu.z);p.add(cm)
  coins.push({s:cs,d:cd,baseY:cu.y,mesh:cm,cool:0})
 }
 function delta(x){return wrap(x+L/2,L)-L/2}
 const carW=k=>k.bullet>0?1.02:k.veh.halfW*(k.shrink>0?.62:1)
 const carL=k=>k.bullet>0?1.75:k.veh.halfL*(k.shrink>0?.62:1)
 const aiPool=splitScreen?[0,1,2,3,4,5].filter(id=>id!==who&&id!==p2Who).slice(0,4):[0,1,2,3,4,5].filter(id=>id!==who)
 const grid=timeTrial?[who]:splitScreen?[who,p2Who,...aiPool]:[who,...aiPool]
 const slotMap=splitScreen?[4,5,0,1,2,3]:[4,2,0,1,3,5]
 for(let i=0;i<grid.length;i++){
  const id=grid[i],isHuman=i===0||(splitScreen&&i===1),playerIdx=i===0?0:(splitScreen&&i===1?1:-1)
  const kVehMode=playerIdx===1?p2Mode:mode,kVeh=vehicleMeta[kVehMode]||vehicleMeta[0]
  let n=timeTrial?0:slotMap[i],model=vehicle(p,id,isHuman,kVehMode)
  const busShell=buildBulletBusShell(model.p)
  // Tail-held Ginkgo Leaf Shield visual: protects rear against 1 incoming 404 tracking shot while item===4!
  const tailLeaf=group(model.p,0,.64,-1.68)
  for(let j=0;j<5;j++){let a=j*tau/5;orb(tailLeaf,j%2?0xf5b818:0xffe048,cos(a)*.26,sin(a)*.14,sin(a)*.22,.34,.12,.18)}
  tailLeaf.visible=false
  // Working 3D warm forward headlight cones on Night Reverse tracks!
  if(c.night)buildHeadlightBeams(model.p,kVehMode?.32:.76,kVehMode?.92:.52,kVehMode?.88:1.25,isHuman?12.5:8.5)
  cars.push({
   id,i,n,model,busShell,tailLeaf,vehMode:kVehMode,veh:kVeh,isHuman,playerIdx,
   s:timeTrial?-5:-6-Math.floor(n/2)*5,
   d:timeTrial?0:(n%2?2:-2),
   psi:0,visPsi:0,visSlip:0,
   v:0,lateral:0,turn:0,
   boost:0,drift:0,driftDir:0,driftTier:0,driftHop:0,lastSteer:0,lastSteerT:0,hopCool:0,wasSpace:false,
   spin:0,jump:0,shield:0,item:0,rolling:0,nextItem:0,inv:0,draft:0,busDraft:0,bump:0,bumpSlow:0,
   shrink:0,bullet:0,shortcutCool:0,coins:0,
   energy:35,ult:0,ultBeat:0,laughShake:0,ignoreBumps:false,wasAir:false,fxTimer:0,hoppedObs:false,
   eliminated:false,elimRank:0,elimTime:0,elimFade:1,elimMat:null,
   notice:'',noticeTime:0,prevLap:0,lastLap:0,
   road:suspension(c,model.wheels,kVehMode),
   delay:.4+i*.35,ultDelay:1.8+i*.9,
   rank:1,finish:0,wallHits:0
  })
 }
 // Solo Time Trial Holographic Ghost Racer (personal best, friend challenge, or built-in benchmark!)
 let ghost=null,ghostState=null,ghostMat=null
 if(timeTrial&&ghostData&&Array.isArray(ghostData.pts)&&ghostData.pts.length>2){
  const gm=vehicle(p,ghostData.id??who,false,ghostData.mode??mode)
  ghostMat=new T.MeshBasicMaterial({color:ghostData.challenge?0xff64e0:0x42f5ff,transparent:true,opacity:.36,depthWrite:false})
  gm.root.traverse(o=>{if(o.isMesh){o.material=ghostMat;o.castShadow=false;o.receiveShadow=false}})
  ghost={model:gm,pts:ghostData.pts,stepSec:ghostData.stepSec||.15}
 }
 for(const car of cars)car.road.update(car,0)
 for(const drop of track.drops){drop.cool=timeTrial?1e9:0}

 let me=cars[0],p2=splitScreen?cars[1]:null,prevLap=0,lastLap=0,lapTimes=[],lapTimes2=[]
 const stats={maxKmh:0,driftBoosts:0,ultCount:0,coins:0}
 const stats2={maxKmh:0,driftBoosts:0,ultCount:0,coins:0}
 const carStats=k=>k.playerIdx===1?stats2:stats
 function notifyCar(k,msg){
  if(!k||!k.isHuman)return
  k.notice=msg;k.noticeTime=1.85
  if(k.playerIdx===0)notify(msg)
 }
 function notifyAll(msg){
  notify(msg)
  me.notice=msg;me.noticeTime=1.85
  if(p2){p2.notice=msg;p2.noticeTime=1.85}
 }
 function shakeCar(k,amp=.22,fov=0){
  if(!k||!k.isHuman)return
  if(k.playerIdx===0)vfx.triggerShake(amp,fov)
  else{shake2Amp=max(shake2Amp,amp);fov2Kick=max(fov2Kick,fov)}
 }
 function boost(k,time){k.boost=max(k.boost,time);if(k.isHuman)sound('boost')}
 function charge(k,amt){if(k.ult<=0)k.energy=min(100,k.energy+amt)}

 function hit(k,msg='打滑啦！',heavy=false){
  if(k.eliminated||k.inv>0||k.bullet>0)return
  if(!heavy&&(k.id===3||k.id===5)&&k.ult>0)return
  if(k.shield>0){k.shield=0;k.inv=.65;if(k.isHuman){notifyCar(k,'🛡 防火墙挡下攻击！');shakeCar(k,.14,1.5)}return}
  k.spin=.66;k.inv=2;k.boost=0;k.v*=.45;k.drift=0;k.driftDir=0;k.driftTier=0
  if(k.coins>0)k.coins=max(0,k.coins-2)
  const u=at(k.s,k.d)
  vfx.emitBurst(u.x,u.y,u.z,heavy?0xff2b56:0xffba1a,0x38f2ff,heavy?24:14,heavy?8.5:5.8)
  if(k.isHuman){notifyCar(k,msg);sound('hit');shakeCar(k,heavy?.42:.25,heavy?4:1.8);if(!splitScreen)haptic(heavy?[40,25,45]:35)}
 }

 function eliminateCar(victim){
  const aliveBefore=cars.filter(q=>!q.eliminated).length
  victim.eliminated=true
  victim.elimRank=aliveBefore
  victim.elimTime=elapsed
  victim.elimFade=1.0
  victim.item=0;victim.rolling=0;victim.nextItem=0;victim.boost=0;victim.ult=0;victim.bullet=0;victim.shield=0
  victim.drift=0;victim.driftDir=0;victim.driftTier=0
  victim.busShell.visible=false;victim.tailLeaf.visible=false
  const em=new T.MeshBasicMaterial({color:0x86a8d4,transparent:true,opacity:.54,depthWrite:false})
  victim.elimMat=em;elimMats.push(em)
  victim.model.p.traverse(o=>{if(o.isMesh&&o!==victim.busShell)o.material=em})
  const vu=at(victim.s,victim.d)
  vfx.emitBurst(vu.x,vu.y+.6,vu.z,0xff2b56,0xffdf28,28,9.0)
  vfx.emitBurst(vu.x,vu.y+1.0,vu.z,0x38f5ff,0xd26bff,20,7.4)
  for(const sh of shots)if(sh.target===victim)sh.life=0
  for(const dr of drones)if(dr.target===victim)dr.life=0
  sound('elimOut')
  if(abs(delta(victim.s-me.s))<40||victim===me)vfx.triggerShake(.32,2.6)
  elimLog.push({id:victim.id,rank:victim.elimRank,time:elapsed,me:victim===me})
  notifyAll('淘汰出局：'+driverMeta[victim.id].name+' (第 '+victim.elimRank+' 名)')
  const rem=cars.filter(q=>!q.eliminated).length
  if(victim===me){
   me.rank=victim.elimRank;me.finish=elapsed;ended=true;elimResult='eliminated'
  }else if(rem<=1){
   const surv=cars.find(q=>!q.eliminated)||me
   surv.rank=1;surv.finish=elapsed;ended=true;elimResult=surv===me?'winner':'eliminated'
   if(surv===me){sound('finish');ach('elim_survivor')}
  }else{
   elimTimer=ELIM_INTERVAL;elimRound++;elimLastTick=6
   if(rem===2)notifyAll('最终决战！15 秒冲刺决出唯一幸存冠军！')
  }
 }

 function useItem(k,holdBack=false){
  if(timeTrial||!k||k.eliminated||k.spin||count>0||ended)return
  // Roulette snap-stop if player taps item key after 0.22s of spinning!
  if(k.rolling>0){
   if(k.rolling<.43){
    k.rolling=0;k.item=k.nextItem;k.nextItem=0
    if(k.isHuman){notifyCar(k,'获得 '+items[k.item]);sound('item')}
   }
   return
  }
  if(!k.item)return
  let item=k.item;k.item=0
  if(k.isHuman){notifyCar(k,items[item]);if(item<5)sound('item')}
  if(item===1)boost(k,2.2)
  if(item===2)k.shield=6.5
  if(item===3){
   let target=cars.filter(a=>a!==k&&!a.eliminated&&delta(a.s-k.s)>0).sort((a,b)=>delta(a.s-k.s)-delta(b.s-k.s))[0]
   if(!target){boost(k,1.5);return}
   let q=group(p);orb(q,mat(0x14d8ff,true),0,0,0,.54);orb(q,mat(0xffffff,true),0,.23,-.255,.21)
   shots.push({s:k.s+1,d:k.d,q,target,life:6,owner:k})
  }
  if(item===4){
   // Context-smart forward lob when a rival sits ahead & player isn't holding brake (S+E / Down+Enter drops behind!)
   const rivalAhead=k.isHuman&&!holdBack&&cars.some(q=>q!==k&&!q.eliminated&&delta(q.s-k.s)>4&&delta(q.s-k.s)<22&&abs(q.d-k.d)<3.5)
   const q=group(p)
   for(let j=0;j<7;j++){let a=j*tau/7;orb(q,j%2?0xf5b818:0xffdc42,cos(a)*.42,.04,sin(a)*.42,.64,.16,.28).rotation.y=-a}
   if(rivalAhead){
    const u=at(k.s+2,k.d);q.position.set(u.x,u.y+.6,u.z)
    traps.push({s:k.s+2,d:k.d,q,life:22,lob:.44,s0:k.s+2,s1:k.s+18,d0:k.d})
    sound('throwLeaf');notifyCar(k,'前抛银杏落叶！')
   }else{
    const u=at(k.s-3,k.d);q.position.set(u.x,u.y+.16,u.z)
    traps.push({s:k.s-3,d:k.d,q,life:22})
   }
  }
  if(item===5){
   // Item #5 教务系统崩溃 (Lightning!)
   lightningFlash=.72;sound('lightning')
   if(k.isHuman)notifyCar(k,'⚡ 教务系统 502 崩溃！全员缩水卡顿！')
   for(const q of cars){
    if(q===k||q.eliminated||q.bullet>0||q.inv>0)continue
    if(q.shield>0){q.shield=0;q.inv=.5;if(q.isHuman)notifyCar(q,'🛡 防火墙硬扛教务崩溃！');continue}
    if(q.isHuman)notifyCar(q,'⚡ 教务系统崩溃！你变小卡顿了！')
    q.shrink=4.4;q.v*=.62;q.boost=0;q.item=0;q.rolling=0;q.drift=0;q.driftDir=0;q.driftTier=0
   }
  }
  if(item===6){
   // Item #6 北邮校车护航 (Autopilot invincible bus!)
   k.bullet=4.0;k.shrink=0;k.spin=0;k.inv=max(k.inv,4.2);k.busShell.visible=true
   if(k.isHuman){notifyCar(k,'🚌 北邮校车护航！自动贴弯无敌狂飙！');sound('bullet')}
  }
  if(item===7){
   // Item #7 导员查寝无人机 (Leader-seeking patrol drone!)
   const activeList=cars.filter(a=>!a.eliminated)
   const leader=[...activeList].sort((a,b)=>b.s-a.s)[0]||k
   const target=leader===k?(activeList.find(a=>a!==k)||k):leader
   const dr=buildPatrolDrone(p)
   drones.push({s:k.s+1.5,d:k.d,dr,target,owner:k,state:'chase',hover:.95,life:14})
   if(k.isHuman){notifyCar(k,'🚨 导员查寝无人机已起飞锁定第 1 名！');sound('blueWarn')}
  }
 }

 function dropPinHaoFan(k){
  // Drop a steaming "拼好饭" bento box trap behind 肥嘟嘟美团袋鼠!
  const u=at(k.s-3.2,k.d),q=group(p,u.x,u.y+.22,u.z)
  box(q,mat(0xfffef2,true),0,0,0,.92,.36,.72,.05)
  box(q,mat(0xff4238,true),0,.19,0,.96,.09,.76,.03)
  box(q,mat(0xffd100,true),0,.24,0,.38,.04,.78,.02)
  traps.push({s:k.s-3.2,d:k.d,q,life:20,kind:'bento'})
 }

 function dropNiulaiRock(k){
  // Drop a hilarious flat-shaded low-poly square "绊倒体（半导体）" stone trap behind Niulai!
  const u=at(k.s-3.2,k.d),q=group(p,u.x,u.y+.34,u.z)
  const rockMat=new T.MeshPhongMaterial({color:0x8e939b,emissive:0x1b1e24,flatShading:true,shininess:8})
  box(q,rockMat,0,0,0,1.05,.68,.88,.04).rotation.set(.12,.35,-.08)
  box(q,0x6d727a,.32,-.10,.20,.46,.42,.44,.02).rotation.y=.5
  traps.push({s:k.s-3.2,d:k.d,q,life:20,kind:'rock'})
 }

 function useUlt(k){
  if(!k||k.eliminated||k.energy<100||k.ult>0||k.spin||count>0||ended)return
  k.energy=0
  const meta=driverMeta[k.id]
  const dur=[3.6,3.8,4.2,4.4,3.8,4.0][k.id]
  k.ult=dur;k.ultBeat=0
  if(k.isHuman){carStats(k).ultCount++;notifyCar(k,meta.shout);sound('ult'+k.id);shakeCar(k,.24,4.2);if(!splitScreen)haptic([24,26,34])}
  const u0=at(k.s,k.d)
  vfx.emitBurst(u0.x,u0.y,u0.z,flameHex[k.id],0xffffff,16,6.8)
  if(k.id===0){k.jump=.78;boost(k,1.4);triggerFrogLaughWave(k)}
  else if(k.id===1){boost(k,dur)}
  else if(k.id===2){k.shield=max(k.shield,dur);boost(k,2.4)}
  else if(k.id===3){boost(k,dur);dropPinHaoFan(k)}
  else if(k.id===4){k.jump=.72;boost(k,1.25);k.ultBeat=1;dropNiulaiRock(k)}
  else if(k.id===5){k.v=max(k.v+8,25);boost(k,dur);sound('kobeWave')}
 }

 function triggerFrogLaughWave(k){
  for(const q of cars){
   if(q===k||q.eliminated)continue
   if(abs(delta(q.s-k.s))<14&&abs(q.d-k.d)<5.2){
    q.laughShake=max(q.laughShake,1.15);q.v*=.86
    if(q.isHuman)notifyCar(q,'被奶蛙魔性大笑震晕了！')
   }
  }
 }

 function triggerNiulaiSurge(k,boardIdx){
  boost(k,1.20)
  if(boardIdx===2){
   k.jump=.72
   if(k.isHuman){notifyCar(k,'牛来！僵硬飞跃过河！');sound('ult4_beat')}
  }else if(boardIdx===3){
   k.shield=max(k.shield,3.2)
   if(k.isHuman){notifyCar(k,'豹拉护体！我们不一样！');sound('ult4_beat')}
  }
  for(const q of cars){
   if(q===k||q.eliminated)continue
   if(abs(delta(q.s-k.s))<13&&abs(q.d-k.d)<5.4){
    const dir=q.d>=k.d?1:-1
    q.lateral+=dir*7.2;q.v*=.86;q.laughShake=max(q.laughShake,.8)
    if(q.isHuman)notifyCar(q,'被牛来僵硬飞跃吓懵了！')
   }
  }
 }

 function advance(dt,key){
  if(ended)return
  if(count>0){
   const p1Gas=splitScreen?!!key.KeyW:!!(key.KeyW||key.ArrowUp)
   const p2Gas=splitScreen?!!key.ArrowUp:false
   if(count>1.75&&p1Gas)hadGasEarly=true
   if(count>1.75&&p2Gas)hadGasEarly2=true
   let a=Math.ceil(count);count-=dt
   if(Math.ceil(count)!==a)sound(count>0?'tick':'go')
   if(count<=0){
    if(p1Gas){
     if(!hadGasEarly){
      boost(me,me.vehMode===2?1.42:1.18);charge(me,14)
      notifyCar(me,'🔥 完美弹射起步！');sound('perfectStart');ach('perfect_launch');if(!splitScreen)haptic([20,25,28])
     }else{
      boost(me,me.vehMode===2?.95:.65)
      notifyCar(me,me.vehMode===2?'电动车火箭弹射！':'起步加速！')
     }
    }
    if(p2&&p2Gas){
     if(!hadGasEarly2){
      boost(p2,p2.vehMode===2?1.42:1.18);charge(p2,14)
      notifyCar(p2,'完美弹射起步！');sound('perfectStart')
     }else{
      boost(p2,p2.vehMode===2?.95:.65)
      notifyCar(p2,p2.vehMode===2?'电动车火箭弹射！':'起步加速！')
     }
    }
   }
   return
  }
  elapsed+=dt
  warnCool=max(0,warnCool-dt)
  warnCool2=max(0,warnCool2-dt)
  blueWarnCool=max(0,blueWarnCool-dt)
  blueWarnCool2=max(0,blueWarnCool2-dt)
  lightningFlash=max(0,lightningFlash-dt)
  rouletteTick=max(0,rouletteTick-dt)
  whooshCool=max(0,whooshCool-dt)
  shake2Time+=dt
  shake2Amp=max(0,shake2Amp-dt*1.35)
  fov2Kick=max(0,fov2Kick-dt*14)
  hazards.update(elapsed,dt)
  if(timeTrial){
   ghostTimer+=dt
   if(ghostTimer>=.15){
    ghostTimer-=.15
    ghostRec.push([Math.round(me.s*10)/10,Math.round(me.d*100)/100,Math.round(me.psi*100)/100,me.jump>0?1:0])
   }
  }
  if(!timeTrial)for(let b of track.drops)b.cool-=dt
  for(const cn of coins)if(cn.cool>0)cn.cool=max(0,cn.cool-dt)

  // Wholesome BUPT Campus Cat encounter (never harms cat — rewards polite yielding for P1 & P2!)
  if(hazards.cat){
   const cat=hazards.cat
   const humans=p2?[me,p2]:[me]
   for(const hk of humans){
    if(hk.eliminated)continue
    const ds=delta(cat.s-hk.s)
    if(ds>12&&ds<58&&cat.warnCool<=0){cat.warnCool=12;notifyCar(hk,'前方北邮邮猫过街！绕行或礼让')}
    if(abs(ds)<2.3&&cat.rewardCool<=0){
     const cu=at(cat.s,cat.d)
     if(abs(hk.d-cat.d)<1.25&&hk.jump<=0){
      cat.hop=.65;cat.rewardCool=4.0;hk.v*=.84;sound('meow')
      notifyCar(hk,'邮猫灵活跳开了！记得文明礼让校猫')
     }else{
      cat.rewardCool=6.0;charge(hk,22);boost(hk,.72);sound('meow');ach('cat_friend')
      vfx.emitBurst(cu.x,cu.y+.6,cu.z,0xff9eb5,0xffdf28,12,5.2)
      notifyCar(hk,'礼让北邮邮猫！撸猫好运大招充能！')
     }
    }
   }
  }

  const leadHumanS=p2?max(me.s,p2.s):me.s

  for(let k of cars){
   if(k.isHuman&&k.noticeTime>0)k.noticeTime=max(0,k.noticeTime-dt)
   if(k.eliminated){
    k.v=max(0,k.v-dt*16)
    const pullSide=k.d>=0?1:-1
    k.d=mix(k.d,pullSide*(W-.22),min(1,dt*2.4))
    k.psi=mix(k.psi,0,min(1,dt*6))
    k.s+=k.v*dt
    k.elimFade=max(0,k.elimFade-dt*.52)
    k.road.update(k,dt)
    continue
   }
   let {i,s,d,v}=k,veh=k.veh,kMode=k.vehMode,bot=!k.isHuman,turn=0
   const finishedCruise=splitScreen&&k.isHuman&&k.finish>0
   const wasAirNow=k.jump>0
   for(let a of ['jump','boost','spin','inv','shield','bump','bumpSlow','laughShake','hopCool','shrink','bullet','shortcutCool','driftHop'])k[a]=max(0,k[a]-dt)
   if(wasAirNow&&k.jump<=0){
    const lu=at(s,d)
    vfx.emitLanding(lu.x,lu.y,lu.z)
    if(!bot)sound('land')
    k.hoppedObs=false
   }
   k.wasAir=k.jump>0
   // Item Roulette countdown!
   if(k.rolling>0){
    k.rolling=max(0,k.rolling-dt)
    if(!bot&&rouletteTick<=0&&k.rolling>0){sound('roulette');rouletteTick=.075}
    if(k.rolling<=0){
     k.item=k.nextItem;k.nextItem=0
     if(!bot){notifyCar(k,'获得 '+items[k.item]);sound('item')}
    }
   }
   // Check whether car is inside a Grass Boost-Cut shortcut bay (using vehicle-true half-width!)
   const hw=carW(k),hl=carL(k)
   const wallLim=W+.46-hw
   const sMod=wrap(s,L)
   const grassSc=shortcuts.find(sc=>sc.type==='grass'&&sMod>=sc.s0&&sMod<=sc.s1)
   const minD=grassSc&&grassSc.side<0?-(W+grassSc.extra+.48-hw):-wallLim
   const maxD=grassSc&&grassSc.side>0?(W+grassSc.extra+.48-hw):wallLim
   const inGrassCut=!!grassSc&&(grassSc.side<0?d<-(W-.55):d>(W-.55))
   const off=abs(d)+hw>W+.13
   const [topSpeed,slide,handling]=driverMeta[k.id].stats
   k.ignoreBumps=(kMode===2||k.bullet>0)

   if(k.ult>0){
    const prevUlt=k.ult
    k.ult=max(0,k.ult-dt)
    if(k.id===0){
     for(const m of [2.40,1.20])if(prevUlt>=m&&k.ult<m){k.jump=.78;boost(k,1.15);triggerFrogLaughWave(k)}
    }else if(k.id===1){
     for(const q of cars)if(q!==k&&!q.eliminated&&abs(delta(q.s-s))<3.6&&abs(q.d-d)<3.2){
      const dir=q.d>=d?1:-1
      q.d=clamp(q.d+dir*dt*10,-W+.5,W-.5);q.lateral+=dir*dt*26;q.v*=.97
     }
    }else if(k.id===2){
     k.ignoreBumps=true
     for(const tr of traps)if(tr.life>0){
      const ds=delta(tr.s-s)
      if(ds>-1&&ds<26&&abs(tr.d-d)<3.2){tr.life=0;if(!bot)notifyCar(k,'前方落叶已 P 掉！')}
     }
     for(const sh of shots)if(sh.life>0&&sh.target===k&&abs(delta(sh.s-s))<22){
      sh.life=0;if(!bot)notifyCar(k,'追踪弹已 P 掉！')
     }
     for(const dr of drones)if(dr.life>0&&dr.target===k&&abs(delta(dr.s-s))<22){
      dr.life=0;if(!bot)notifyCar(k,'导员查寝无人机已 P 掉！')
     }
     for(const hz of hazards.list)if(hz.kind==='bot'&&abs(delta(hz.s-s))<22&&abs(hz.d-d)<2.6){
      hz.d=clamp(hz.d+(hz.d>=0?1:-1)*dt*12,-W+.9,W-.9)
      if(!bot&&!hz.hitCool){hz.hitCool=1.5;notifyCar(k,'快递无人车已 P 偏让道！')}
     }
     for(const q of cars)if(q!==k&&!q.eliminated){
      const ds=delta(q.s-s)
      if(ds>0&&ds<22&&abs(q.d-d)<2.8){
       const side=q.d>=0?1:-1
       q.d=clamp(q.d+side*dt*9.5,-W+.5,W-.5);q.lateral+=side*dt*22
      }
     }
    }else if(k.id===3){
     k.ignoreBumps=true
     if(prevUlt>=2.2&&k.ult<2.2){
      dropPinHaoFan(k)
      if(!bot)notifyCar(k,'被迫黄袍加身！再来一份拼好饭！')
     }
     // PinHaoFan group-order bonus: if item slot is empty when sprint ends, award a free random item!
     if(prevUlt>0&&k.ult<=0&&!timeTrial&&!k.item){
      k.item=1+Math.floor(Math.random()*4)
      if(!bot){notifyCar(k,'拼好饭拼单成功！送你 '+items[k.item]);sound('item')}
     }
    }else if(k.id===4){
     if(prevUlt>=2.55&&k.ult<2.55){k.ultBeat=2;triggerNiulaiSurge(k,2)}
     if(prevUlt>=1.35&&k.ult<1.35){k.ultBeat=3;triggerNiulaiSurge(k,3)}
    }else if(k.id===5){
     // Mamba 24 purple-gold shockwave: actively shoves flanking rivals aside!
     for(const q of cars)if(q!==k&&!q.eliminated&&abs(delta(q.s-s))<4.4&&abs(q.d-d)<3.6){
      const dir=q.d>=d?1:-1
      q.d=clamp(q.d+dir*dt*11,-W+.5,W-.5);q.lateral+=dir*dt*28;q.v*=.97;q.laughShake=max(q.laughShake,.45)
      if(!bot&&!k.ultBeat){
       k.ultBeat=1;sound('kobeWave');shakeCar(k,.18,2.5)
       const ku=at(s,d);vfx.emitBurst(ku.x,ku.y,ku.z,0xffca18,0x7632d6,16,7.4)
      }
     }
    }
   }else{
    charge(k,dt*4.5)
   }

   let curve=bend(s,8),next=bend(s+12,13)
   let steer=0,throttle=bot||finishedCruise,brake=false,spaceNow=false
   if(!bot&&!finishedCruise){
    if(splitScreen){
     if(k.playerIdx===0){
      steer=Number(!!key.KeyD)-Number(!!key.KeyA)
      throttle=!!key.KeyW
      brake=!!key.KeyS
      spaceNow=!!(key.Space||key.ShiftLeft)
     }else{
      steer=Number(!!key.ArrowRight)-Number(!!key.ArrowLeft)
      throttle=!!key.ArrowUp
      brake=!!key.ArrowDown
      spaceNow=!!(key.ShiftRight||key.Numpad0)
     }
    }else{
     steer=Number(!!(key.ArrowRight||key.KeyD))-Number(!!(key.ArrowLeft||key.KeyA))
     throttle=!!(key.ArrowUp||key.KeyW)
     brake=!!(key.ArrowDown||key.KeyS)
     spaceNow=!!key.Space
    }
   }
   let spaceJustPressed=spaceNow&&!k.wasSpace
   k.wasSpace=spaceNow

   const per=AI_PERSONAS[k.id]||AI_PERSONAS[0]
   let vmax=bot?max(18.5,(30.2-i*.40+sin(i+elapsed*.53)*1.05)*per.pace*diff.aiSpeed+clamp((leadHumanS-s)*.024*diff.rubber,-2.4,2.8*diff.rubber)-min(abs(next)*120,8)):(finishedCruise?topSpeed*.76:topSpeed)

   if(k.bullet>0||finishedCruise){
    // Autopilot centerline cruise (Bullet Bus or post-finish 2P grace coasting)
    const dErr=-d,targetPsi=clamp(dErr*.16,-.45,.45)
    k.psi=mix(k.psi,targetPsi,min(1,dt*10))
    turn=clamp((targetPsi-k.psi)*4+next*14,-1,1)
    k.drift=0;k.driftDir=0;k.driftTier=0
   }else if(bot){
    // Personality-driven AI apex racing, shortcut cutting, item hunting & reactive defense!
    let apexTarget=clamp(-next*112*per.apexBias,-W*.64,W*.64)+sin(k.i*2.6+s*.015)*(W*.16)
    let pad=track.pads.find(a=>delta(a.s-s)>0&&delta(a.s-s)<40)
    if(pad&&(per.padHungry+diff.aiSkill*.25>1.05||i%2===1))apexTarget=pad.off
    if(!timeTrial&&!k.item&&diff.aiSkill*per.itemHungry>=.48){
     const boxDrop=track.drops.find(b=>b.cool<=0&&delta(b.s-s)>4&&delta(b.s-s)<28)
     if(boxDrop)apexTarget=boxDrop.off
    }
    // Skilled AI with active boost/ult/shield cuts open grass shortcuts!
    if(grassSc&&diff.aiSkill>=.65&&(k.boost>0||k.ult>0||k.shield>0)&&per.cutChance>.55){
     apexTarget=grassSc.side*(W+grassSc.extra*.42)
    }
    for(let q of cars)if(q!==k&&!q.eliminated&&q.s>s&&q.s-s<7&&abs(q.d-d)<veh.halfW*2+.2)apexTarget=d+(d<q.d?-2.0:2.0)
    for(const hz of hazards.list){
     const ds=delta(hz.s-s)
     if(ds>0&&ds<22&&abs(hz.d-d)<hz.halfW+veh.halfW+.55)apexTarget=hz.d>0?-2.5:2.5
    }
    if(hazards.cat&&abs(delta(hazards.cat.s-s))<16&&abs(hazards.cat.d-d)<2.2)apexTarget=hazards.cat.d>0?-2.4:2.4
    const dErr=clamp(apexTarget,-W+1.1,W-1.1)-d
    const targetPsi=clamp(dErr*.12,-.55,.55)
    k.psi=mix(k.psi,targetPsi,min(1,dt*6.5))
    turn=clamp((targetPsi-k.psi)*4+next*18,-1,1)
    // 150cc corner-exit boost burst
    if(diff.aiSkill>=.95&&abs(curve)>.019&&k.boost<=0&&Math.random()<dt*.35)k.boost=.55
    // Smart reactive AI item timing
    if(k.item){
     const threatened=shots.some(sh=>sh.life>0&&sh.target===k)||drones.some(dr=>dr.life>0&&dr.target===k)
     const rivalBehind=cars.some(q=>q!==k&&!q.eliminated&&delta(k.s-q.s)>2&&delta(k.s-q.s)<14&&abs(q.d-d)<2.8)
     if(k.item===2&&threatened)k.delay=0
     if(k.item===4&&!rivalBehind&&k.delay<.2)k.delay=.65
     if((k.delay-=dt)<0)useItem(k)
    }
    if(k.energy>=100&&(k.ultDelay-=dt)<0){useUlt(k);k.ultDelay=3.5+Math.random()*3}
   }else{
    // === TRUE MANUAL COMPETITIVE STEERING (ZERO AUTO-TURNING ON RAILS!) ===
    if(steer){k.lastSteer=steer;k.lastSteerT=.18}
    else k.lastSteerT=max(0,k.lastSteerT-dt)

    // 1. Campus Bike EXCLUSIVE Gimmick: tap drift/hop key on straight / no steer -> Bunny Hop!
    if(kMode===1&&spaceJustPressed&&!steer&&k.lastSteerT<=0&&!k.driftDir&&!k.jump&&k.hopCool<=0&&v>7){
     k.jump=.56;k.hopCool=1.85;k.hoppedObs=false;boost(k,.42);notifyCar(k,'单车兔跳越障！');sound('bell')
     const hu=at(s,d);vfx.emitLanding(hu.x,hu.y,hu.z,0x7cf7ff)
    }
    // 2. Smooth Arcade Drift State Machine (forgiving entry, counter-steer widening, crisp 3-tier Mini-Turbo!)
    const canDrift=spaceNow&&v>6.2&&!k.spin&&!k.jump
    if(canDrift){
     if(!k.driftDir){
      const dir=steer||(k.lastSteerT>0?k.lastSteer:(abs(curve)>.012?(curve>0?1:-1):0))
      if(dir){k.driftDir=dir;k.driftHop=.14;sound('bump')}
     }
    }else if(k.driftDir){
     // Release drift -> trigger 3-tier Mini-Turbo (Blue -> Orange -> Purple)!
     if(k.drift>=DRIFT_TIERS[0]){
      const tier=k.drift>DRIFT_TIERS[2]?3:k.drift>DRIFT_TIERS[1]?2:1
      const baseDur=[0,.82,1.42,2.10][tier]*veh.driftBoost
      boost(k,baseDur)
      charge(k,[0,12,22,34][tier])
      carStats(k).driftBoosts++
      notifyCar(k,['','蓝火漂移加速！','橙火超级漂移！','紫火极限氮气！！'][tier])
     }
     k.drift=0;k.driftDir=0;k.driftTier=0
    }

    // 3. Road Curvature Rotates Relative Heading psi when you DON'T steer!
    const roadCurvEffect=curve*v*dt
    k.psi-=roadCurvEffect

    // 4. Player Active Steering Torque!
    const speedFactor=clamp(v/7.5,0,1)
    let yawRate=0
    if(k.driftDir){
     const baseDriftRate=mix(veh.turnRate,1.75,.5)*handling
     const mod=steer===k.driftDir?1.02:steer===-k.driftDir?-.45:.42
     yawRate=k.driftDir*baseDriftRate*mod
     const drvMult=(k.id===4?(k.ult>0?2.1:1.25):1)*veh.driftCharge
     const steerCharge=steer===k.driftDir?1.45:steer===-k.driftDir?.82:1.08
     k.drift=min(2.2,k.drift+dt*drvMult*steerCharge)
     const newTier=k.drift>DRIFT_TIERS[2]?3:k.drift>DRIFT_TIERS[1]?2:k.drift>=DRIFT_TIERS[0]?1:0
     if(newTier>k.driftTier){k.driftTier=newTier;sound('drift'+newTier);if(!splitScreen)haptic(12)}
     charge(k,dt*15)
     turn=k.driftDir*.72+steer*.38
    }else{
     yawRate=steer*veh.turnRate*handling*(kMode===1?1.08:1.0)
     turn=steer
    }
    if(k.laughShake>0)yawRate+=sin(elapsed*26)*1.35
    if(!k.jump&&!k.ignoreBumps)yawRate+=k.road.steer*(kMode===1?3.8:2.4)

    k.psi+=yawRate*speedFactor*dt
    if(k.driftDir){
     if(k.psi*k.driftDir>.44)k.psi=k.driftDir*.44
     else if(k.psi*k.driftDir<-.24)k.psi=-k.driftDir*.24
    }else if(!steer&&abs(curve)<.008&&abs(k.psi)<.14){
     k.psi=mix(k.psi,0,min(1,dt*1.6))
    }
    k.psi=clamp(k.psi,-.88,.88)
    if(k.id===2&&k.ult>0)k.psi=mix(k.psi,0,min(1,dt*2.4))

    if(!timeTrial&&v>8&&cars.some(q=>q!==k&&!q.eliminated&&q.s-s>2&&q.s-s<13&&abs(q.d-d)<1.67)){
     k.draft+=dt
     if(k.draft>1.0){boost(k,.92);charge(k,16);notifyCar(k,'尾流弹射！');k.draft=-1}
    }else k.draft=max(0,k.draft-dt*1.3)

    // Signature BUPT Shuttle Bus 1.6x Mega-Slipstream Draft!
    const bus=v>8?hazards.list.find(h=>h.kind==='bus'&&delta(h.s-s)>3.5&&delta(h.s-s)<23&&abs(h.d-d)<2.3):null
    if(bus){
     k.busDraft+=dt*1.6
     if(k.busDraft>1.0){boost(k,1.55);charge(k,22);notifyCar(k,'🚌 蹭到北邮校车巨型尾流！');sound('busDraft');ach('bus_surfer');k.busDraft=-1.2}
    }else k.busDraft=max(0,k.busDraft-dt*1.3)
   }

   k.turn=mix(k.turn,turn,min(1,dt*10))

   // Apply velocity components along & across track from TRUE heading angle k.psi!
   const driftSlide=(!bot&&!finishedCruise&&k.driftDir&&k.bullet<=0)?(-k.driftDir*v*(kMode===1?.015:.045)*min(1,k.drift*2.5)):0
   const vxAcross=v*sin(k.psi)+driftSlide
   const vsAlong=v*max(.28,cos(k.psi))
   k.lateral=mix(k.lateral,vxAcross,min(1,dt*12))
   if(!k.spin)k.d+=vxAcross*dt

   // Grass Boost-Cut shortcut reward when cutting inside WITH boost/ult/jump/bullet!
   if(inGrassCut&&(k.boost>0||k.ult>0||k.jump>0||k.bullet>0)){
    if(!bot&&!k.shortcutCool){k.shortcutCool=3.0;charge(k,16);notifyCar(k,'🌿 '+grassSc.name+' 切弯成功！');sound('shortcut');ach('shortcut_pro')}
   }

   // Smooth Wall-Slide Collision
   if(k.d<minD||k.d>maxD){
    const wallSign=k.d>maxD?1:-1
    const impactAngle=max(0,wallSign*k.psi)
    k.d=wallSign>0?maxD-.02:minD+.02
    if(wallSign*k.psi>0){
     k.psi=wallSign>0?min(k.psi,.26):max(k.psi,-.26)
     k.psi=mix(k.psi,0,min(1,dt*14))
    }
    k.lateral*=max(0,1-dt*16)
    if(impactAngle>=.32){k.drift=0;k.driftDir=0;k.driftTier=0}
    else if(k.driftDir)k.drift=max(0,k.drift-dt*1.2)
    if(!k.bump&&k.bullet<=0){
     k.wallHits++
     const sev=clamp((impactAngle-.06)/.38,0,1)
     const baseKeep=(k.id===3&&k.ult>0)?1:(k.id===5&&k.ult>0)?.96:(k.id===3)?min(.90,veh.wallRecover+.24):veh.wallRecover
     const keep=mix(min(.94,baseKeep+.28),baseKeep,sev)
     k.v*=keep;k.bump=.42
     if(!bot&&keep<.92){
      sound('hit');shakeCar(k,.12+sev*.18,0)
      if(sev>.4&&k.coins>0)k.coins=max(0,k.coins-1)
      const wu=at(s,k.d);vfx.emitBurst(wu.x,wu.y,wu.z,0xffdf4a,0x38f2ff,10,5.2)
      if(sev>.35&&keep<.78)notifyCar(k,'撞墙减速！提前入漂过弯更顺')
     }
    }else if(k.bullet<=0&&wallSign*k.psi>.03){
     k.v=max(0,k.v-dt*4.5)
    }
   }

   // Speed & Acceleration with STRONG 3-Vehicle Contrast + Night Reverse +4% Midnight Rush + Golden Ginkgo Coins
   vmax=vmax*veh.speedMult*(c.night?1.04:1)*(1+k.coins*.01)
   if(k.shrink>0)vmax*=.76
   if(inGrassCut){
    if(k.boost>0||k.ult>0||k.jump>0||k.bullet>0)vmax*=1.12
    else vmax*=.56
   }else if(off&&!k.ignoreBumps)vmax*=.72
   if(k.boost)vmax+=(kMode===0?14.5:11.5)
   if(k.ult>0)vmax+=[7.5,14.0,7.0,10.0,9.0,13.0][k.id]
   if(k.bullet>0)vmax+=17.5
   if(!bot&&abs(k.psi)>.45&&!k.driftDir&&!k.boost&&k.bullet<=0)vmax*=(kMode===1?.96:.89)

   if((brake||k.spin)&&k.bullet<=0){
    k.v=max(0,k.v-dt*(brake?30:8))
    if(kMode===2&&!bot&&brake&&k.v>4)charge(k,dt*10)
   }else if(throttle||k.boost||k.ult>0||k.bullet>0){
    const baseAccel=bot?13.2:(k.id===5?18.5:14.2)
    const eSurge=(kMode===2&&!bot&&k.v<16)?1.18:1
    const accel=k.bullet>0?54:k.boost||k.ult>0?(kMode===2?42:35):baseAccel*veh.accelMult*eSurge
    k.v+=clamp(vmax-k.v,-20*dt,accel*dt)
   }else k.v=max(0,k.v-dt*10)
   if(c.grade&&k.bullet<=0&&k.v>3)k.v=max(0,k.v-c.grade(k.s)*16*dt)
   if(bot&&elapsed<i*.06)k.v=0

   k.s+=vsAlong*dt/clamp(1-curve*k.d,.80,1.16)

   // Precision Narrow Apex Jump Ramp Shortcuts!
   for(const sc of shortcuts)if(sc.type==='ramp'&&!k.jump&&abs(delta(sc.s-k.s))<2.8&&abs(k.d-sc.d)<1.45){
    k.jump=.92;boost(k,1.55);charge(k,20)
    if(!bot){notifyCar(k,'🚀 '+sc.name+' 飞跃捷径！');sound('shortcut');ach('shortcut_pro')}
   }

   // Golden Ginkgo Coin pickup
   for(const cn of coins)if(cn.cool<=0&&abs(delta(cn.s-k.s))<1.55&&abs(k.d-cn.d)<1.45){
    cn.cool=16
    k.coins=min(8,k.coins+1);charge(k,6)
    if(!bot){
     carStats(k).coins=k.coins;sound('coin')
     const cu=at(cn.s,cn.d);vfx.emitBurst(cu.x,cu.y+.6,cu.z,0xffdf28,0xfff8b0,8,4.6)
     if(k.coins===8)ach('coin_hoarder')
    }
   }

   // Boost & Jump pads
   for(let a of track.pads)if(abs(delta(a.s-k.s))<2.2&&abs(a.off-k.d)<1.95&&k.boost<.45){
    boost(k,1.25);charge(k,18)
    if(a.jump)k.jump=.84
    if(!bot)notifyCar(k,a.jump?'腾空飞跃！':'5G 加速带！')
   }

   // Item Boxes with Rank-Weighted Drop Odds & 0.65s Roulette Spin!
   if(!timeTrial&&!k.item&&k.rolling<=0){
    const pickR=k.id===2?1.95:1.5
    for(let b of track.drops)if(b.cool<=0&&abs(delta(b.s-k.s))<1.4&&abs(k.d-b.off)<pickR){
     b.cool=1.65
     const rolled=rollItem(k.rank)
     if(bot){k.item=rolled;k.delay=.7+Math.random()*1.6}
     else{k.rolling=.65;k.nextItem=rolled;sound('roulette')}
     charge(k,12)
     break
    }
   }

   // Living Campus Hazard Collisions & Counterplay (matched to vehicle-true halfW/halfL!)
   const hzPadW=hw*.88,hzPadL=hl*.88
   for(const hz of hazards.list){
    const ds=abs(delta(hz.s-k.s)),dd=abs(hz.d-k.d)
    if(ds<hz.halfL+hzPadL&&dd<hz.halfW+hzPadW){
     if(k.jump>0&&hz.kind==='bot'){
      if(!bot&&!hz.hitCool){hz.hitCool=1.2;k.hoppedObs=true;boost(k,kMode===1?.78:.45);charge(k,14);notifyCar(k,'🐇 飞跃快递无人车！');if(kMode===1)ach('bike_hopper')}
      continue
     }
     const powerHit=k.bullet>0||k.shield>0||((k.id===3||k.id===5)&&k.ult>0)
     if(powerHit){
      if(hz.kind==='bot'){
       hz.spin=.75;hz.d=clamp(hz.d+(hz.d>=k.d?2.4:-2.4),-W+.9,W-.9)
       if(!bot&&!hz.hitCool){hz.hitCool=1.0;notifyCar(k,'💥 撞飞校园快递无人车！');sound('boost')}
      }else{
       const dir=k.d>=hz.d?1:-1;k.d=clamp(hz.d+dir*(hz.halfW+hzPadW+.18),-wallLim,wallLim)
      }
     }else if(!k.bump){
      const dir=k.d>=hz.d?1:-1
      k.d=clamp(hz.d+dir*(hz.halfW+hzPadW+.16),-wallLim,wallLim)
      k.bump=.55
      if(hz.kind==='bot')hit(k,'撞上校园快递无人车！可兔跳或大招化解！')
      else{k.v*=.52;if(!bot){notifyCar(k,'🚌 撞上北邮校车！跟车尾可蹭巨型尾流！');sound('hit')}}
     }
    }
   }

   // Traps
   for(let a of traps)if(a.life>0&&!(a.lob>0)&&abs(delta(a.s-k.s))<.45+hl*.74&&abs(k.d-a.d)<.46+hw){
    if(k.jump>0){
     if(kMode===1&&!bot&&!k.hoppedObs){k.hoppedObs=true;boost(k,.72);charge(k,12);notifyCar(k,'单车精准兔跳越过陷阱！');ach('bike_hopper')}
     continue
    }
    const msg=a.kind==='rock'?'踩到牛来的绊倒体（半导体）石头！':a.kind==='bento'?'偷吃美团袋鼠的拼好饭！吃撑打滑了！':'踩到银杏大滑坡！'
    const tu=at(a.s,a.d);vfx.emitBurst(tu.x,tu.y,tu.z,a.kind==='rock'?0x9aa2ad:0xf5b818,0xffdc42,16,6.4)
    hit(k,msg);a.life=0
   }
   if(kMode===1&&!bot&&k.jump>0&&!k.hoppedObs&&c.bumpAt&&c.bumpAt(k.s,k.d)>.02){
    k.hoppedObs=true;boost(k,.65);charge(k,10);notifyCar(k,'兔跳越过减速带！');ach('bike_hopper')
   }

   k.road.update(k,dt)
   if(k.road.bumpHit>.25&&!k.bumpSlow&&!k.jump&&!k.ignoreBumps){
    const slow=k.id===3?mix(veh.bumpSlow,1,.5):veh.bumpSlow
    k.v*=slow;k.bumpSlow=.48
    if(!bot)sound('bump')
   }

   if(!elimination&&k.s>=L*laps&&!k.finish)k.finish=elapsed
   if(!bot){const kmh=Math.round(k.v*3.6);const st=carStats(k);if(kmh>st.maxKmh)st.maxKmh=kmh}
  }

  for(let a of shots){
   a.s+=dt*56;a.d=mix(a.d,a.target.d,dt*6);a.life-=dt
   let u=at(a.s,a.d);a.q.position.set(u.x,u.y+1+sin(elapsed*12)*.25,u.z)
   if(a.target===me&&warnCool<=0){sound('warn');warnCool=.52}
   if(p2&&a.target===p2&&warnCool2<=0){sound('warn');warnCool2=.52}
   if(a.target.eliminated){a.life=0;continue}
   if(delta(a.target.s-a.s)<1.55){
    if(a.target.item===4&&a.target.bullet<=0){
     a.target.item=0;a.life=0
     vfx.emitBurst(u.x,u.y+.6,u.z,0xffdf28,0x38f2ff,18,6.8)
     if(a.target.isHuman){notifyCar(a.target,'车尾银杏叶挡下 404 信号弹！');sound('item');shakeCar(a.target,.14,1.2)}
     if(a.owner.isHuman)notifyCar(a.owner,'信号弹被对手车尾银杏叶挡下！')
    }else{
     hit(a.target,'校园网 404 断线啦！');a.life=0
     if(a.owner.isHuman)notifyCar(a.owner,'404 信号弹命中！')
    }
   }
  }
  // Patrol Drones ("导员查寝无人机")
  for(const d of drones){
   d.life-=dt
   for(const r of d.dr.rotors)r.rotation.y+=dt*28
   d.dr.siren.scale.setScalar(.85+.35*sin(elapsed*24))
   if(d.state==='chase'){
    const activeList=cars.filter(a=>!a.eliminated)
    const leader=[...activeList].sort((a,b)=>b.s-a.s)[0]
    if(leader&&leader!==d.owner)d.target=leader
    if(!d.target||d.target.eliminated){d.life=0;continue}
    d.s+=dt*74
    d.d=mix(d.d,d.target.d*.6,dt*5)
    const u=at(d.s,d.d)
    d.dr.q.position.set(u.x,u.y+2.1+.25*sin(elapsed*14),u.z)
    if(d.target===me&&delta(d.target.s-d.s)<55&&blueWarnCool<=0){sound('blueWarn');blueWarnCool=.36}
    if(p2&&d.target===p2&&delta(d.target.s-d.s)<55&&blueWarnCool2<=0){sound('blueWarn');blueWarnCool2=.36}
    if(abs(delta(d.target.s-d.s))<2.4){d.state='hover';d.hover=.95}
   }else{
    d.hover-=dt
    if(d.target===me&&blueWarnCool<=0){sound('blueWarn');blueWarnCool=.24}
    if(p2&&d.target===p2&&blueWarnCool2<=0){sound('blueWarn');blueWarnCool2=.24}
    const u=at(d.target.s,d.target.d)
    const ang=elapsed*12
    d.dr.q.position.set(u.x+cos(ang)*.95,u.y+2.75+max(0,d.hover)*.8,u.z+sin(ang)*.95)
    if(d.hover<=0){
     sound('blueBoom');d.life=0
     vfx.emitBurst(u.x,u.y+.6,u.z,0xff2b56,0x38f2ff,28,9.5)
     if(abs(delta(me.s-d.target.s))<22)shakeCar(me,.38,3.2)
     if(p2&&abs(delta(p2.s-d.target.s))<22)shakeCar(p2,.38,3.2)
     for(const q of cars){
      if(q.eliminated)continue
      if(abs(delta(q.s-d.target.s))<4.8&&abs(q.d-d.target.d)<4.0){
       if(q.jump>0&&q===d.target){if(q.isHuman)notifyCar(q,'✨ 极限起跳躲过导员查寝！');continue}
       hit(q,'🚨 导员查寝突击！第 1 名被精准抓包！',true)
      }
     }
     if(d.owner.isHuman&&d.target!==d.owner)notifyCar(d.owner,'🚨 导员查寝无人机精准爆破第 1 名！')
    }
   }
  }
  for(let a of traps){
   a.life-=dt
   if(a.lob>0){
    a.lob=max(0,a.lob-dt)
    const pFrac=1-a.lob/.44
    a.s=mix(a.s0,a.s1,pFrac)
    const u=at(a.s,a.d)
    a.q.position.set(u.x,u.y+.16+sin(pFrac*PI)*2.4,u.z)
    a.q.rotation.y+=dt*9
   }
  }
  if(whooshCool<=0&&me.v>20){
   const closeRival=cars.some(q=>q!==me&&!q.eliminated&&abs(delta(q.s-me.s))<2.8&&abs(q.d-me.d)<3.2&&abs(q.v-me.v)>4)
   const closeBus=hazards.list.some(h=>h.kind==='bus'&&abs(delta(h.s-me.s))<4.5&&abs(h.d-me.d)<3.4)
   if(closeRival||closeBus){sound('whoosh');whooshCool=1.8}
  }
  for(let arr of [traps,shots])for(let j=arr.length-1;j>=0;j--)if(arr[j].life<=0)p.remove(arr.splice(j,1)[0].q)
  for(let j=drones.length-1;j>=0;j--)if(drones[j].life<=0)p.remove(drones.splice(j,1)[0].dr.q)

  for(let k of cars)for(let q of cars)if(k.i<q.i&&!k.eliminated&&!q.eliminated&&abs(delta(k.s-q.s))<(carL(k)+carL(q))*.88&&abs(k.d-q.d)<(carW(k)+carW(q))&&!k.jump&&!q.jump){
   let dir=k.d>q.d?1:-1
   const kHeavy=k.bullet>0||(k.id===3&&k.ult>0)||(k.id===5&&k.ult>0)
   const qHeavy=q.bullet>0||(q.id===3&&q.ult>0)||(q.id===5&&q.ult>0)
   if(!kHeavy){k.d+=dir*dt*2.6;k.psi+=dir*dt*.4}
   if(!qHeavy){q.d-=dir*dt*2.6;q.psi-=dir*dt*.4}
   if(k.bullet>0&&!qHeavy)hit(q,'被北邮护航校车撞飞了！',true)
   else if(q.bullet>0&&!kHeavy)hit(k,'被北邮护航校车撞飞了！',true)
   else if(k.id===3&&k.ult>0&&!qHeavy)hit(q,'超车抢单？你胆子真是肥嘟嘟的啊！')
   else if(q.id===3&&q.ult>0&&!kHeavy)hit(k,'超车抢单？你胆子真是肥嘟嘟的啊！')
   else if(k.shield&&!q.shield)hit(q,'撞上防火墙！')
   else if(q.shield&&!k.shield)hit(k,'撞上防火墙！')
  }

  if(elimination){
   const activeCars=cars.filter(k=>!k.eliminated).sort((a,b)=>b.s-a.s)
   activeCars.forEach((k,idx)=>k.rank=idx+1)
   if(me.s>=L*(prevLap+1)){
    prevLap++;lapTimes.push(elapsed-lastLap);lastLap=elapsed
    notifyCar(me,'第 '+(prevLap+1)+' 圈')
   }
   elimTimer-=dt
   const aliveN=activeCars.length
   if(elimTimer<=5.0&&elimTimer>0&&me.rank===aliveN){
    const tickSec=Math.ceil(elimTimer)
    if(tickSec<elimLastTick){elimLastTick=tickSec;sound('elimTick')}
   }
   if(elimTimer<=0&&aliveN>1){
    eliminateCar(activeCars[aliveN-1])
   }
  }else if(splitScreen){
   ;[...cars].sort((a,b)=>a.finish&&b.finish?a.finish-b.finish:a.finish?-1:b.finish?1:b.s-a.s).forEach((k,idx)=>k.rank=idx+1)
   if(me.s>=L*(prevLap+1)&&prevLap<laps){
    prevLap++;lapTimes.push(elapsed-lastLap);lastLap=elapsed
    if(prevLap<laps){notifyCar(me,prevLap===laps-1?'最后一圈！冲刺！':'第 '+(prevLap+1)+' 圈');sound('go')}
    else{
     if(!me.finish)me.finish=elapsed
     if(p2&&!p2.finish){
      if(splitWinnerFirst<0){splitWinnerFirst=0;splitGrace=10.0}
      notifyCar(me,'P1 冲线完赛！等待 P2 冲线')
      notifyCar(p2,'P1 已冲线！10 秒内冲刺过线！')
      sound('go')
     }
    }
   }
   if(p2&&p2.s>=L*(p2.prevLap+1)&&p2.prevLap<laps){
    p2.prevLap++;lapTimes2.push(elapsed-p2.lastLap);p2.lastLap=elapsed
    if(p2.prevLap<laps){notifyCar(p2,p2.prevLap===laps-1?'最后一圈！冲刺！':'第 '+(p2.prevLap+1)+' 圈');sound('go')}
    else{
     if(!p2.finish)p2.finish=elapsed
     if(!me.finish){
      if(splitWinnerFirst<0){splitWinnerFirst=1;splitGrace=10.0}
      notifyCar(p2,'P2 冲线完赛！等待 P1 冲线')
      notifyCar(me,'P2 已冲线！10 秒内冲刺过线！')
      sound('go')
     }
    }
   }
   if(splitWinnerFirst>=0&&!(me.finish&&p2&&p2.finish)){
    splitGrace=max(0,splitGrace-dt)
   }
   if((me.finish&&p2&&p2.finish)||(splitWinnerFirst>=0&&splitGrace<=0)){
    ended=true;sound('finish')
   }
  }else{
   ;[...cars].sort((a,b)=>a.finish&&b.finish?a.finish-b.finish:b.s-a.s).forEach((k,idx)=>k.rank=idx+1)
   if(me.s>=L*(prevLap+1)){
    prevLap++;lapTimes.push(elapsed-lastLap);lastLap=elapsed
    if(prevLap<laps){notify(prevLap===laps-1?'最后一圈！冲刺！':'第 '+(prevLap+1)+' 圈');sound('go')}
    else{ended=true;sound('finish')}
   }
  }
 }

 function place(t,dt){
  for(let k of cars){
   let model=k.model,v=at(k.s,k.d),road=k.road
   if(k.eliminated){
    model.root.visible=k.elimFade>.04&&(abs(delta(k.s-me.s))<175||(p2&&abs(delta(k.s-p2.s))<175))
    if(!model.root.visible)continue
    if(k.elimMat)k.elimMat.opacity=clamp(k.elimFade*.55,0,.55)
    model.root.position.set(v.x,v.y+.022+road.height,v.z)
    model.root.rotation.y=v.angle-k.visPsi
    model.p.scale.setScalar(.72+.28*k.elimFade)
    continue
   }
   const nearHuman=k.isHuman||abs(delta(k.s-me.s))<175||(p2&&abs(delta(k.s-p2.s))<175)
   model.root.visible=nearHuman
   if(!model.root.visible)continue
   let air=k.jump?sin(k.jump/(k.jump>.6?.84:.56)*PI)*(k.jump>.6?1.75:1.15):(k.driftHop?sin(k.driftHop/.14*PI)*.24:0)
   model.root.position.set(v.x,v.y+.022+road.height,v.z)
   k.visPsi=mix(k.visPsi,k.psi,min(1,dt*18))
   const targetSlip=k.driftDir?(-k.driftDir*(.22+min(.10,k.drift*.06))):0
   k.visSlip=mix(k.visSlip,targetSlip,min(1,dt*11))
   model.root.rotation.y=v.angle-k.visPsi+k.visSlip-tau*k.spin/.66+(k.laughShake>0?sin(t*36)*.14:0)
   model.animate(t+k.i,k.turn,!!k.boost||k.bullet>0,k.shield,air,ended||k.ult>0?1:0,0,k.s,road,k.ult,W-abs(k.d))
   if(k.shrink>0)model.p.scale.multiplyScalar(.58)
   k.busShell.visible=k.bullet>0
   k.tailLeaf.visible=k.item===4&&k.bullet<=0
   if(k.tailLeaf.visible)k.tailLeaf.rotation.y=t*4.5
   const contact=k.jump?0:1
   const slopePitch=c.grade?-c.grade(k.s)*.85:0
   model.p.rotation.z+=road.roll
   model.p.rotation.x=road.pitch+slopePitch-(k.jump?.16*cos((.84-k.jump)/.84*PI):0)
   model.guy.body.position.y=model.seat+road.rider
   for(let w of model.wheels){
    const travel=contact*(w.userData.road-road.height-road.roll*w.position.x+road.pitch*w.position.z)
    w.position.y=.014+model.radius+travel
    w.rotation.x=wrap(k.s/model.radius,tau)
   }
   // 3D Spatial Drift Sparks / Smoke, Rubber Skid Marks, Slipstream Streaks, Rain Spray & Boost Trails!
   k.fxTimer-=dt
   const nearFx=k.isHuman||abs(delta(k.s-me.s))<48||(p2&&abs(delta(k.s-p2.s))<48)
   if(k.fxTimer<=0&&nearFx){
    k.fxTimer=.042
    const yaw=v.angle-k.visPsi+k.visSlip
    const fxv=sin(yaw),fzv=cos(yaw),rxv=fzv,rzv=-fxv
    if(k.driftDir&&k.drift>.10&&!k.jump){
     vfx.emitDrift(v.x,v.y,v.z,fxv,fzv,rxv,rzv,k.driftTier,k.isHuman?2:1)
     vfx.addSkid(v.x,v.y,v.z,fxv,fzv,rxv,rzv,yaw,k.vehMode?.22:.64)
    }else if(k.spin>0&&!k.jump){
     vfx.addSkid(v.x,v.y,v.z,fxv,fzv,rxv,rzv,yaw,k.vehMode?.22:.64)
    }else if(k.boost>0||k.ult>0||k.bullet>0){
     vfx.emitBoost(v.x,v.y,v.z,fxv,fzv,k.ult>0?flameHex[k.id]:0x38f2ff)
    }
    if(k.isHuman&&(k.draft>.12||k.busDraft>.12)){
     vfx.emitSlipstream(v.x,v.y,v.z,fxv,fzv,rxv,rzv,k.busDraft>k.draft)
    }
    if(k.isHuman&&weather===1&&k.v>14&&!k.jump){
     vfx.emitSplash(v.x,v.y,v.z,fxv,fzv,rxv,rzv)
    }
   }
  }
  for(const cn of coins){
   cn.mesh.visible=cn.cool<=0
   if(cn.mesh.visible){
    cn.mesh.rotation.y=t*3.2+cn.s*.05
    cn.mesh.position.y=cn.baseY+.88+.14*sin(t*3.6+cn.s*.1)
   }
  }
  vfx.update(dt)
  if(ghost){
   const gStep=ghost.stepSec||.15
   const idx=elapsed/gStep,i0=min(ghost.pts.length-1,Math.floor(idx)),i1=min(ghost.pts.length-1,i0+1),f=idx-i0
   const p0=ghost.pts[i0],p1=ghost.pts[i1]
   const gs=mix(p0[0],p1[0],f),gd=mix(p0[1],p1[1],f),gpsi=mix(p0[2],p1[2],f),gj=p0[3]?1.0:0
   const gv=at(gs,gd)
   ghostState={s:gs,d:gd}
   ghost.model.root.visible=count<=0&&abs(delta(gs-me.s))<175
   ghost.model.root.position.set(gv.x,gv.y+.05+gj*.85,gv.z)
   ghost.model.root.rotation.y=gv.angle-gpsi
   ghost.model.animate(t,0,false,false,0,0,0,gs,null,0,4)
  }
 }

 function standings(){
  if(elimination){
   const alive=cars.filter(k=>!k.eliminated).sort((a,b)=>b.s-a.s)
   const out=cars.filter(k=>k.eliminated).sort((a,b)=>a.elimRank-b.elimRank)
   const ordered=[...alive,...out]
   return ordered.map((k,idx)=>({
    id:k.id,rank:k.eliminated?k.elimRank:(idx+1),me:!k.i,p2:k.playerIdx===1,
    time:k.eliminated?k.elimTime:elapsed,finished:!k.eliminated,eliminated:!!k.eliminated,elimTime:k.elimTime||0
   }))
  }
  const sorted=[...cars].sort((a,b)=>a.finish&&b.finish?a.finish-b.finish:a.finish?-1:b.finish?1:b.s-a.s)
  let prev=0
  return sorted.map((k,idx)=>{
   const rem=max(0,L*laps-k.s)
   const raw=k.finish||(elapsed+max(.08,rem/max(19,k.v||24)))
   const est=idx?max(prev+.06,raw):raw
   prev=est
   return {id:k.id,rank:idx+1,me:!k.i,p2:k.playerIdx===1,time:est,finished:!!k.finish}
  })
 }

 // Top-3 Live 3D Victory Podium Formation (v1.4)
 let podiumCars=[],podiumGrp=null,podiumAnchor=null
 function arrangePodium(board){
  if(podiumGrp)p.remove(podiumGrp)
  podiumGrp=group(p);podiumCars=[]
  const topIds=(board||standings()).slice(0,3).map(r=>r.id)
  const slots=[
   {s:13.2,d:0,lift:.28,yawOff:0,col:0xffd838,rim:0xfff5a8},
   {s:11.6,d:-2.45,lift:.16,yawOff:.14,col:0xc8dcf0,rim:0xf0f8ff},
   {s:11.6,d:2.45,lift:.10,yawOff:-.14,col:0xd98a4a,rim:0xffd0a0}
  ]
  podiumAnchor=at(12.4,0)
  for(const k of cars){
   const slotIdx=topIds.indexOf(k.id)
   if(slotIdx<0){k.model.root.visible=false;continue}
   const sl=slots[slotIdx],v=at(sl.s,sl.d)
   k.model.root.visible=true
   if(k.elimMat)k.elimMat.opacity=.85
   k.busShell.visible=false
   k.tailLeaf.visible=false
   k.model.p.scale.setScalar(1)
   k.model.root.position.set(v.x,v.y+sl.lift+.02,v.z)
   k.model.root.rotation.set(0,v.angle+sl.yawOff,0)
   const pad=group(podiumGrp,v.x,v.y,v.z,v.angle+sl.yawOff)
   box(pad,0x0b2458,0,sl.lift*.5,0,2.25,sl.lift,3.2,.05)
   box(pad,mat(sl.col,true),0,sl.lift+.015,0,2.30,.04,3.24,.02)
   box(pad,mat(sl.rim,true),0,sl.lift*.5,1.62,1.6,.12,.04)
   podiumCars.push({car:k,rank:slotIdx+1,pos:k.model.root.position.clone(),yaw:v.angle+sl.yawOff})
  }
  return podiumAnchor
 }
 function animatePodium(t){
  for(const item of podiumCars){
   const wave=item.rank===1?1:(item.rank===2?.55:.35)
   item.car.model.animate(t+item.rank*.7,0,false,false,0,1,wave,0,null,0,4)
  }
 }

 function dispose(){
  vfx.dispose()
  coinGeo.dispose();coinMat.dispose()
  if(ghostMat)ghostMat.dispose()
  for(const em of elimMats)em.dispose()
  // Safely reclaim per-race geometries created dynamically inside p while preserving shared module primitives
  const seenGeo=new Set()
  p.traverse(o=>{
   if(o.isMesh&&o.geometry&&!o.geometry.userData?.shared&&!seenGeo.has(o.geometry)){
    seenGeo.add(o.geometry);o.geometry.dispose()
   }
  })
 }

 function getCameraImpulse(playerIdx=0){
  if(playerIdx===1){
   if(shake2Amp<=.002&&fov2Kick<=.05)return {x:0,y:0,roll:0,fov:0}
   return {
    x:sin(shake2Time*58)*shake2Amp*.42,
    y:cos(shake2Time*71)*shake2Amp*.36,
    roll:sin(shake2Time*47)*shake2Amp*.07,
    fov:fov2Kick
   }
  }
  return vfx.getCameraImpulse()
 }

 return {
  p,me,p2,cars,advance,place,standings,hazards,vfx,coins,shots,drones,shortcuts,arrangePodium,animatePodium,dispose,
  elimination,splitScreen,elimLog,
  get podiumAnchor(){return podiumAnchor},
  get nearBus(){return hazards.list.some(h=>h.kind==='bus'&&delta(h.s-me.s)>3&&delta(h.s-me.s)<28&&abs(h.d-me.d)<3.5)},
  get surfaceState(){return {type:c.surfaceType?c.surfaceType(me.s,me.d):'asphalt',off:abs(me.d)>W+.08}},
  getCameraImpulse,
  getPlayerNotice:(playerIdx=0)=>{
   const k=playerIdx===1?p2:me
   return k&&k.noticeTime>0?k.notice:''
  },
  hasIncomingShot:(playerIdx=0)=>{
   const k=playerIdx===1?p2:me
   return !!k&&shots.some(a=>a.life>0&&a.target===k)
  },
  hasIncomingBlue:(playerIdx=0)=>{
   const k=playerIdx===1?p2:me
   return !!k&&drones.some(d=>d.life>0&&d.target===k)
  },
  ghostIsBenchmark:!!(ghostData&&ghostData.benchmark),
  ghostIsChallenge:!!(ghostData&&ghostData.challenge),
  use:(holdBack=false,playerIdx=0)=>useItem(playerIdx===1?p2:me,holdBack),
  useUlt:(playerIdx=0)=>useUlt(playerIdx===1?p2:me),
  lapTimes,lapTimes2,timeTrial,ghostRec,stats,stats2,
  get ghostPos(){return ghostState},
  get incomingShot(){return shots.some(a=>a.life>0&&a.target===me)},
  get incomingBlue(){return drones.some(d=>d.life>0&&d.target===me)},
  get lightningFlash(){return lightningFlash},
  get cornerAhead(){return bend(me.s+26,20)},
  get finalLap(){return elimination?false:prevLap>=laps-1},
  get elapsed(){return elapsed},
  get count(){return count},
  get launchEarly(){return hadGasEarly},
  get elimTimer(){return elimTimer},
  get elimRound(){return elimRound},
  get elimAlive(){return cars.filter(k=>!k.eliminated).length},
  get elimDanger(){return elimination&&count<=0&&!ended&&elimTimer<=5.0&&me.rank===cars.filter(k=>!k.eliminated).length},
  get elimResult(){return elimResult},
  get splitGrace(){return splitGrace},
  get splitWinnerFirst(){return splitWinnerFirst},
  get ended(){return ended}
 }
}
