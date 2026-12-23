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

// gameMode: 0 = 6-car Competitive Race, 1 = Solo Time Trial, 2 = 4-Stage Cup; difficulty: 0=50cc, 1=100cc, 2=150cc
export function race(world,c,track,who,notify,sound,mode=0,gameMode=0,ghostData=null,hazardsOn=true,difficulty=1,onAch=null,weather=0){
 c.repave()
 const timeTrial=gameMode===1
 const veh=vehicleMeta[mode]
 const diff=DIFFICULTIES[difficulty]||DIFFICULTIES[1]
 let p=group(world),cars=[],traps=[],shots=[],drones=[],coins=[],elapsed=0,count=3,ended=false
 let hadGasEarly=false,warnCool=0,blueWarnCool=0,lightningFlash=0,rouletteTick=0,ghostTimer=0,ghostRec=[],whooshCool=0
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
 const carW=k=>k.bullet>0?1.02:veh.halfW*(k.shrink>0?.62:1)
 const carL=k=>k.bullet>0?1.75:veh.halfL*(k.shrink>0?.62:1)
 const grid=timeTrial?[who]:[who,...[0,1,2,3,4,5].filter(id=>id!==who)]
 for(let i=0;i<grid.length;i++){
  let id=grid[i],n=timeTrial?0:[4,2,0,1,3,5][i],model=vehicle(p,id,!i,mode)
  const busShell=buildBulletBusShell(model.p)
  // Tail-held Ginkgo Leaf Shield visual: protects rear against 1 incoming 404 tracking shot while item===4!
  const tailLeaf=group(model.p,0,.64,-1.68)
  for(let j=0;j<5;j++){let a=j*tau/5;orb(tailLeaf,j%2?0xf5b818:0xffe048,cos(a)*.26,sin(a)*.14,sin(a)*.22,.34,.12,.18)}
  tailLeaf.visible=false
  // Working 3D warm forward headlight cones on Night Reverse tracks!
  if(c.night)buildHeadlightBeams(model.p,mode?.32:.76,mode?.92:.52,mode?.88:1.25,!i?12.5:8.5)
  cars.push({
   id,i,n,model,busShell,tailLeaf,
   s:timeTrial?-5:-6-Math.floor(n/2)*5,
   d:timeTrial?0:(n%2?2:-2),
   psi:0,visPsi:0,visSlip:0,
   v:0,lateral:0,turn:0,
   boost:0,drift:0,driftDir:0,driftTier:0,driftHop:0,lastSteer:0,lastSteerT:0,hopCool:0,wasSpace:false,
   spin:0,jump:0,shield:0,item:0,rolling:0,nextItem:0,inv:0,draft:0,busDraft:0,bump:0,bumpSlow:0,
   shrink:0,bullet:0,shortcutCool:0,coins:0,
   energy:35,ult:0,ultBeat:0,laughShake:0,ignoreBumps:false,wasAir:false,fxTimer:0,hoppedObs:false,
   road:suspension(c,model.wheels,mode),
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

 let me=cars[0],prevLap=0,lastLap=0,lapTimes=[]
 const stats={maxKmh:0,driftBoosts:0,ultCount:0,coins:0}
 function boost(k,time){k.boost=max(k.boost,time);if(!k.i)sound('boost')}
 function charge(k,amt){if(k.ult<=0)k.energy=min(100,k.energy+amt)}

 function hit(k,msg='打滑啦！',heavy=false){
  if(k.inv>0||k.bullet>0)return
  if(!heavy&&(k.id===3||k.id===5)&&k.ult>0)return
  if(k.shield>0){k.shield=0;k.inv=.65;if(!k.i){notify('🛡 防火墙挡下攻击！');vfx.triggerShake(.14,1.5)}return}
  k.spin=.66;k.inv=2;k.boost=0;k.v*=.45;k.drift=0;k.driftDir=0;k.driftTier=0
  if(k.coins>0)k.coins=max(0,k.coins-2)
  const u=at(k.s,k.d)
  vfx.emitBurst(u.x,u.y,u.z,heavy?0xff2b56:0xffba1a,0x38f2ff,heavy?24:14,heavy?8.5:5.8)
  if(!k.i){notify(msg);sound('hit');vfx.triggerShake(heavy?.42:.25,heavy?4:1.8);haptic(heavy?[40,25,45]:35)}
 }

 function useItem(k,holdBack=false){
  if(timeTrial||k.spin||count>0||ended)return
  // Mario Kart Roulette snap-stop if player taps E after 0.22s of spinning!
  if(k.rolling>0){
   if(k.rolling<.43){
    k.rolling=0;k.item=k.nextItem;k.nextItem=0
    if(!k.i){notify('获得 '+items[k.item]);sound('item')}
   }
   return
  }
  if(!k.item)return
  let item=k.item;k.item=0
  if(!k.i){notify(items[item]);if(item<5)sound('item')}
  if(item===1)boost(k,2.2)
  if(item===2)k.shield=6.5
  if(item===3){
   let target=cars.filter(a=>a!==k&&delta(a.s-k.s)>0).sort((a,b)=>delta(a.s-k.s)-delta(b.s-k.s))[0]
   if(!target){boost(k,1.5);return}
   let q=group(p);orb(q,mat(0x14d8ff,true),0,0,0,.54);orb(q,mat(0xffffff,true),0,.23,-.255,.21)
   shots.push({s:k.s+1,d:k.d,q,target,life:6,owner:k})
  }
  if(item===4){
   // Context-smart forward lob when a rival sits ahead & player isn't holding brake (S+E always drops behind!)
   const rivalAhead=!k.i&&!holdBack&&cars.some(q=>q!==k&&delta(q.s-k.s)>4&&delta(q.s-k.s)<22&&abs(q.d-k.d)<3.5)
   const q=group(p)
   for(let j=0;j<7;j++){let a=j*tau/7;orb(q,j%2?0xf5b818:0xffdc42,cos(a)*.42,.04,sin(a)*.42,.64,.16,.28).rotation.y=-a}
   if(rivalAhead){
    const u=at(k.s+2,k.d);q.position.set(u.x,u.y+.6,u.z)
    traps.push({s:k.s+2,d:k.d,q,life:22,lob:.44,s0:k.s+2,s1:k.s+18,d0:k.d})
    sound('throwLeaf');notify('前抛银杏落叶！')
   }else{
    const u=at(k.s-3,k.d);q.position.set(u.x,u.y+.16,u.z)
    traps.push({s:k.s-3,d:k.d,q,life:22})
   }
  }
  if(item===5){
   // Item #5 教务系统崩溃 (Mario Kart Lightning!)
   lightningFlash=.72;sound('lightning')
   if(!k.i)notify('⚡ 教务系统 502 崩溃！全员缩水卡顿！')
   else notify('⚡ 教务系统崩溃！你变小卡顿了！')
   for(const q of cars){
    if(q===k||q.bullet>0||q.inv>0)continue
    if(q.shield>0){q.shield=0;q.inv=.5;if(!q.i)notify('🛡 防火墙硬扛教务崩溃！');continue}
    q.shrink=4.4;q.v*=.62;q.boost=0;q.item=0;q.rolling=0;q.drift=0;q.driftDir=0;q.driftTier=0
   }
  }
  if(item===6){
   // Item #6 北邮校车护航 (Mario Kart Bullet Bill!)
   k.bullet=4.0;k.shrink=0;k.spin=0;k.inv=max(k.inv,4.2);k.busShell.visible=true
   if(!k.i){notify('🚌 北邮校车护航！自动贴弯无敌狂飙！');sound('bullet')}
  }
  if(item===7){
   // Item #7 导员查寝无人机 (Mario Kart Spiny Blue Shell!)
   const leader=[...cars].sort((a,b)=>b.s-a.s)[0]
   const target=leader===k?cars.find(a=>a!==k)||k:leader
   const dr=buildPatrolDrone(p)
   drones.push({s:k.s+1.5,d:k.d,dr,target,owner:k,state:'chase',hover:.95,life:14})
   if(!k.i){notify('🚨 导员查寝无人机已起飞锁定第 1 名！');sound('blueWarn')}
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
  if(k.energy<100||k.ult>0||k.spin||count>0||ended)return
  k.energy=0
  const meta=driverMeta[k.id]
  const dur=[3.6,3.8,4.2,4.4,3.8,4.0][k.id]
  k.ult=dur;k.ultBeat=0
  if(!k.i){stats.ultCount++;notify(meta.shout);sound('ult'+k.id);vfx.triggerShake(.24,4.2);haptic([24,26,34])}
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
   if(q===k)continue
   if(abs(delta(q.s-k.s))<14&&abs(q.d-k.d)<5.2){
    q.laughShake=max(q.laughShake,1.15);q.v*=.86
    if(!q.i)notify('被奶蛙魔性大笑震晕了！')
   }
  }
 }

 function triggerNiulaiSurge(k,boardIdx){
  boost(k,1.20)
  if(boardIdx===2){
   k.jump=.72
   if(!k.i){notify('牛来！僵硬飞跃过河！');sound('ult4_beat')}
  }else if(boardIdx===3){
   k.shield=max(k.shield,3.2)
   if(!k.i){notify('豹拉护体！我们不一样！');sound('ult4_beat')}
  }
  for(const q of cars){
   if(q===k)continue
   if(abs(delta(q.s-k.s))<13&&abs(q.d-k.d)<5.4){
    const dir=q.d>=k.d?1:-1
    q.lateral+=dir*7.2;q.v*=.86;q.laughShake=max(q.laughShake,.8)
    if(!q.i)notify('被牛来僵硬飞跃吓懵了！')
   }
  }
 }

 function advance(dt,key){
  if(ended)return
  if(count>0){
   if(count>1.75&&(key.KeyW||key.ArrowUp))hadGasEarly=true
   let a=Math.ceil(count);count-=dt
   if(Math.ceil(count)!==a)sound(count>0?'tick':'go')
   if(count<=0&&(key.KeyW||key.ArrowUp)){
    if(!hadGasEarly){
     boost(me,mode===2?1.42:1.18);charge(me,14)
     notify('🔥 完美弹射起步！');sound('perfectStart');ach('perfect_launch');haptic([20,25,28])
    }else{
     boost(me,mode===2?.95:.65)
     notify(mode===2?'电动车火箭弹射！':'起步加速！')
    }
   }
   return
  }
  elapsed+=dt
  warnCool=max(0,warnCool-dt)
  blueWarnCool=max(0,blueWarnCool-dt)
  lightningFlash=max(0,lightningFlash-dt)
  rouletteTick=max(0,rouletteTick-dt)
  whooshCool=max(0,whooshCool-dt)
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

  // Wholesome BUPT Campus Cat encounter (never harms cat — rewards polite yielding!)
  if(hazards.cat){
   const cat=hazards.cat,ds=delta(cat.s-me.s)
   if(ds>12&&ds<58&&cat.warnCool<=0){cat.warnCool=12;notify('前方北邮邮猫过街！绕行或礼让')}
   if(abs(ds)<2.3&&cat.rewardCool<=0){
    const cu=at(cat.s,cat.d)
    if(abs(me.d-cat.d)<1.25&&me.jump<=0){
     cat.hop=.65;cat.rewardCool=4.0;me.v*=.84;sound('meow')
     notify('邮猫灵活跳开了！记得文明礼让校猫')
    }else{
     cat.rewardCool=6.0;charge(me,22);boost(me,.72);sound('meow');ach('cat_friend')
     vfx.emitBurst(cu.x,cu.y+.6,cu.z,0xff9eb5,0xffdf28,12,5.2)
     notify('礼让北邮邮猫！撸猫好运大招充能！')
    }
   }
  }

  for(let k of cars){
   let {i,s,d,v}=k,bot=i>0,turn=0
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
     if(!bot){notify('获得 '+items[k.item]);sound('item')}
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
   k.ignoreBumps=(mode===2||k.bullet>0)

   if(k.ult>0){
    const prevUlt=k.ult
    k.ult=max(0,k.ult-dt)
    if(k.id===0){
     for(const m of [2.40,1.20])if(prevUlt>=m&&k.ult<m){k.jump=.78;boost(k,1.15);triggerFrogLaughWave(k)}
    }else if(k.id===1){
     for(const q of cars)if(q!==k&&abs(delta(q.s-s))<3.6&&abs(q.d-d)<3.2){
      const dir=q.d>=d?1:-1
      q.d=clamp(q.d+dir*dt*10,-W+.5,W-.5);q.lateral+=dir*dt*26;q.v*=.97
     }
    }else if(k.id===2){
     k.ignoreBumps=true
     for(const tr of traps)if(tr.life>0){
      const ds=delta(tr.s-s)
      if(ds>-1&&ds<26&&abs(tr.d-d)<3.2){tr.life=0;if(!bot)notify('前方落叶已 P 掉！')}
     }
     for(const sh of shots)if(sh.life>0&&sh.target===k&&abs(delta(sh.s-s))<22){
      sh.life=0;if(!bot)notify('追踪弹已 P 掉！')
     }
     for(const dr of drones)if(dr.life>0&&dr.target===k&&abs(delta(dr.s-s))<22){
      dr.life=0;if(!bot)notify('导员查寝无人机已 P 掉！')
     }
     for(const hz of hazards.list)if(hz.kind==='bot'&&abs(delta(hz.s-s))<22&&abs(hz.d-d)<2.6){
      hz.d=clamp(hz.d+(hz.d>=0?1:-1)*dt*12,-W+.9,W-.9)
      if(!bot&&!hz.hitCool){hz.hitCool=1.5;notify('快递无人车已 P 偏让道！')}
     }
     for(const q of cars)if(q!==k){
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
      if(!bot)notify('被迫黄袍加身！再来一份拼好饭！')
     }
     // PinHaoFan group-order bonus: if item slot is empty when sprint ends, award a free random item!
     if(prevUlt>0&&k.ult<=0&&!timeTrial&&!k.item){
      k.item=1+Math.floor(Math.random()*4)
      if(!bot){notify('拼好饭拼单成功！送你 '+items[k.item]);sound('item')}
     }
    }else if(k.id===4){
     if(prevUlt>=2.55&&k.ult<2.55){k.ultBeat=2;triggerNiulaiSurge(k,2)}
     if(prevUlt>=1.35&&k.ult<1.35){k.ultBeat=3;triggerNiulaiSurge(k,3)}
    }else if(k.id===5){
     // Mamba 24 purple-gold shockwave: actively shoves flanking rivals aside!
     for(const q of cars)if(q!==k&&abs(delta(q.s-s))<4.4&&abs(q.d-d)<3.6){
      const dir=q.d>=d?1:-1
      q.d=clamp(q.d+dir*dt*11,-W+.5,W-.5);q.lateral+=dir*dt*28;q.v*=.97;q.laughShake=max(q.laughShake,.45)
      if(!bot&&!k.ultBeat){
       k.ultBeat=1;sound('kobeWave');vfx.triggerShake(.18,2.5)
       const ku=at(s,d);vfx.emitBurst(ku.x,ku.y,ku.z,0xffca18,0x7632d6,16,7.4)
      }
     }
    }
   }else{
    charge(k,dt*4.5)
   }

   let curve=bend(s,8),next=bend(s+12,13)
   let steer=Number(!!(key.ArrowRight||key.KeyD))-Number(!!(key.ArrowLeft||key.KeyA))
   let throttle=bot||key.ArrowUp||key.KeyW
   let brake=!bot&&(key.ArrowDown||key.KeyS)
   let spaceNow=!bot&&!!key.Space
   let spaceJustPressed=spaceNow&&!k.wasSpace
   k.wasSpace=spaceNow

   const per=AI_PERSONAS[k.id]||AI_PERSONAS[0]
   let vmax=bot?max(18.5,(30.2-i*.40+sin(i+elapsed*.53)*1.05)*per.pace*diff.aiSpeed+clamp((me.s-s)*.024*diff.rubber,-2.4,2.8*diff.rubber)-min(abs(next)*120,8)):topSpeed

   if(k.bullet>0){
    // Item #6 Bullet Bill Autopilot: razor-clean centerline cruise + invincible slam!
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
    for(let q of cars)if(q!==k&&q.s>s&&q.s-s<7&&abs(q.d-d)<veh.halfW*2+.2)apexTarget=d+(d<q.d?-2.0:2.0)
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
     const rivalBehind=cars.some(q=>q!==k&&delta(k.s-q.s)>2&&delta(k.s-q.s)<14&&abs(q.d-d)<2.8)
     if(k.item===2&&threatened)k.delay=0
     if(k.item===4&&!rivalBehind&&k.delay<.2)k.delay=.65
     if((k.delay-=dt)<0)useItem(k)
    }
    if(k.energy>=100&&(k.ultDelay-=dt)<0){useUlt(k);k.ultDelay=3.5+Math.random()*3}
   }else{
    // === TRUE MANUAL COMPETITIVE STEERING (ZERO AUTO-TURNING ON RAILS!) ===
    if(steer){k.lastSteer=steer;k.lastSteerT=.18}
    else k.lastSteerT=max(0,k.lastSteerT-dt)

    // 1. Campus Bike EXCLUSIVE Gimmick: tap Space on straight / no steer -> Bunny Hop over speed bumps & traps!
    if(mode===1&&spaceJustPressed&&!steer&&k.lastSteerT<=0&&!k.driftDir&&!k.jump&&k.hopCool<=0&&v>7){
     k.jump=.56;k.hopCool=1.85;k.hoppedObs=false;boost(k,.42);notify('单车兔跳越障！');sound('bell')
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
      stats.driftBoosts++
      notify(['','蓝火漂移加速！','橙火超级漂移！','紫火极限氮气！！'][tier])
     }
     k.drift=0;k.driftDir=0;k.driftTier=0
    }

    // 3. Road Curvature Rotates Relative Heading psi when you DON'T steer!
    // (In world space, not steering keeps your car going STRAIGHT -> drives straight into the outside wall on corners!)
    const roadCurvEffect=curve*v*dt
    k.psi-=roadCurvEffect

    // 4. Player Active Steering Torque!
    const speedFactor=clamp(v/7.5,0,1)
    let yawRate=0
    if(k.driftDir){
     // Arcade power-slide: inward steer carves tight apex, neutral tracks standard curve, counter-steer genuinely widens line!
     const baseDriftRate=mix(veh.turnRate,1.75,.5)*handling
     const mod=steer===k.driftDir?1.02:steer===-k.driftDir?-.45:.42
     yawRate=k.driftDir*baseDriftRate*mod
     // Charge drift turbo smoothly (deep inside fastest, neutral & counter-steer still build charge!)
     const drvMult=(k.id===4?(k.ult>0?2.1:1.25):1)*veh.driftCharge
     const steerCharge=steer===k.driftDir?1.45:steer===-k.driftDir?.82:1.08
     k.drift=min(2.2,k.drift+dt*drvMult*steerCharge)
     const newTier=k.drift>DRIFT_TIERS[2]?3:k.drift>DRIFT_TIERS[1]?2:k.drift>=DRIFT_TIERS[0]?1:0
     if(newTier>k.driftTier){k.driftTier=newTier;sound('drift'+newTier);haptic(12)}
     charge(k,dt*15)
     turn=k.driftDir*.72+steer*.38
    }else{
     // Pure manual grip steering (bike turns sharpest, kart rewards drifting on tight 90° bends!)
     yawRate=steer*veh.turnRate*handling*(mode===1?1.08:1.0)
     turn=steer
    }
    if(k.laughShake>0)yawRate+=sin(elapsed*26)*1.35
    if(!k.jump&&!k.ignoreBumps)yawRate+=k.road.steer*(mode===1?3.8:2.4)

    k.psi+=yawRate*speedFactor*dt
    if(k.driftDir){
     // Keep drift velocity heading inside controllable 25 deg arcade envelope (while visual tail-slip still looks dramatic!)
     if(k.psi*k.driftDir>.44)k.psi=k.driftDir*.44
     else if(k.psi*k.driftDir<-.24)k.psi=-k.driftDir*.24
    }else if(!steer&&abs(curve)<.008&&abs(k.psi)<.14){
     // Subtle straight-line caster centering ONLY on straightaways (never turns corners for you!)
     k.psi=mix(k.psi,0,min(1,dt*1.6))
    }
    k.psi=clamp(k.psi,-.88,.88)
    // Gentle Doubao P-smooth anti-spin damping while her ult is active
    if(k.id===2&&k.ult>0)k.psi=mix(k.psi,0,min(1,dt*2.4))

    if(!timeTrial&&cars.some(q=>q!==k&&q.s-s>2&&q.s-s<13&&abs(q.d-d)<1.67)){
     k.draft+=dt
     if(k.draft>1.0){boost(k,.92);charge(k,16);notify('尾流弹射！');k.draft=-1}
    }else k.draft=max(0,k.draft-dt*1.3)

    // Signature BUPT Shuttle Bus 1.6x Mega-Slipstream Draft!
    const bus=hazards.list.find(h=>h.kind==='bus'&&delta(h.s-s)>3.5&&delta(h.s-s)<23&&abs(h.d-d)<2.3)
    if(bus){
     k.busDraft+=dt*1.6
     if(k.busDraft>1.0){boost(k,1.55);charge(k,22);notify('🚌 蹭到北邮校车巨型尾流！');sound('busDraft');ach('bus_surfer');k.busDraft=-1.2}
    }else k.busDraft=max(0,k.busDraft-dt*1.3)
   }

   k.turn=mix(k.turn,turn,min(1,dt*10))

   // Apply velocity components along & across track from TRUE heading angle k.psi!
   const driftSlide=(!bot&&k.driftDir&&k.bullet<=0)?(-k.driftDir*v*(mode===1?.015:.045)*min(1,k.drift*2.5)):0
   const vxAcross=v*sin(k.psi)+driftSlide
   const vsAlong=v*max(.28,cos(k.psi))
   k.lateral=mix(k.lateral,vxAcross,min(1,dt*12))
   if(!k.spin)k.d+=vxAcross*dt

   // Grass Boost-Cut shortcut reward when cutting inside WITH boost/ult/jump/bullet!
   if(inGrassCut&&(k.boost>0||k.ult>0||k.jump>0||k.bullet>0)){
    if(!bot&&!k.shortcutCool){k.shortcutCool=3.0;charge(k,16);notify('🌿 '+grassSc.name+' 切弯成功！');sound('shortcut');ach('shortcut_pro')}
   }

   // Smooth Wall-Slide Collision (aligns chassis parallel to barrier instead of reverse-snapping into ping-pong!)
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
      sound('hit');vfx.triggerShake(.12+sev*.18,0)
      if(sev>.4&&k.coins>0)k.coins=max(0,k.coins-1)
      const wu=at(s,k.d);vfx.emitBurst(wu.x,wu.y,wu.z,0xffdf4a,0x38f2ff,10,5.2)
      if(sev>.35&&keep<.78)notify('撞墙减速！提前入漂过弯更顺')
     }
    }else if(k.bullet<=0&&wallSign*k.psi>.03){
     k.v=max(0,k.v-dt*4.5)
    }
   }

   // Speed & Acceleration with STRONG 3-Vehicle Contrast + Night Reverse +4% Midnight Rush + Golden Ginkgo Coins (+1% each up to +8%)!
   vmax=vmax*veh.speedMult*(c.night?1.04:1)*(1+k.coins*.01)
   if(k.shrink>0)vmax*=.76
   if(inGrassCut){
    if(k.boost>0||k.ult>0||k.jump>0||k.bullet>0)vmax*=1.12
    else vmax*=.56
   }else if(off&&!k.ignoreBumps)vmax*=.72
   if(k.boost)vmax+=(mode===0?14.5:11.5)
   if(k.ult>0)vmax+=[7.5,14.0,7.0,10.0,9.0,13.0][k.id]
   if(k.bullet>0)vmax+=17.5
   if(!bot&&abs(k.psi)>.45&&!k.driftDir&&!k.boost&&k.bullet<=0)vmax*=(mode===1?.96:.89)

   if((brake||k.spin)&&k.bullet<=0){
    k.v=max(0,k.v-dt*(brake?30:8))
    // E-Scooter regenerative braking subtly recharges ultimate energy!
    if(mode===2&&!bot&&brake&&k.v>4)charge(k,dt*10)
   }else if(throttle||k.boost||k.ult>0||k.bullet>0){
    const baseAccel=bot?13.2:(k.id===5?18.5:14.2)
    const eSurge=(mode===2&&!bot&&k.v<16)?1.18:1
    const accel=k.bullet>0?54:k.boost||k.ult>0?(mode===2?42:35):baseAccel*veh.accelMult*eSurge
    k.v+=clamp(vmax-k.v,-20*dt,accel*dt)
   }else k.v=max(0,k.v-dt*10)
   // Bridge slope physics: gentle downhill rush & subtle uphill load on Shahe Twin Lakes Arch Bridge!
   if(c.grade&&k.bullet<=0&&k.v>3)k.v=max(0,k.v-c.grade(k.s)*16*dt)
   if(bot&&elapsed<i*.06)k.v=0

   k.s+=vsAlong*dt/clamp(1-curve*k.d,.80,1.16)

   // Precision Narrow Apex Jump Ramp Shortcuts!
   for(const sc of shortcuts)if(sc.type==='ramp'&&!k.jump&&abs(delta(sc.s-k.s))<2.8&&abs(k.d-sc.d)<1.45){
    k.jump=.92;boost(k,1.55);charge(k,20)
    if(!bot){notify('🚀 '+sc.name+' 飞跃捷径！');sound('shortcut');ach('shortcut_pro')}
   }

   // Golden Ginkgo Coin pickup (guides clean apex lines & boosts top speed up to +8%!)
   for(const cn of coins)if(cn.cool<=0&&abs(delta(cn.s-k.s))<1.55&&abs(k.d-cn.d)<1.45){
    cn.cool=16
    k.coins=min(8,k.coins+1);charge(k,6)
    if(!bot){
     stats.coins=k.coins;sound('coin')
     const cu=at(cn.s,cn.d);vfx.emitBurst(cu.x,cu.y+.6,cu.z,0xffdf28,0xfff8b0,8,4.6)
     if(k.coins===8)ach('coin_hoarder')
    }
   }

   // Boost & Jump pads
   for(let a of track.pads)if(abs(delta(a.s-k.s))<2.2&&abs(a.off-k.d)<1.95&&k.boost<.45){
    boost(k,1.25);charge(k,18)
    if(a.jump)k.jump=.84
    if(!bot)notify(a.jump?'腾空飞跃！':'5G 加速带！')
   }

   // Mario Kart Item Boxes with Rank-Weighted Drop Odds & 0.65s Roulette Spin!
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
      if(!bot&&!hz.hitCool){hz.hitCool=1.2;k.hoppedObs=true;boost(k,mode===1?.78:.45);charge(k,14);notify('🐇 飞跃快递无人车！');if(mode===1)ach('bike_hopper')}
      continue
     }
     const powerHit=k.bullet>0||k.shield>0||((k.id===3||k.id===5)&&k.ult>0)
     if(powerHit){
      if(hz.kind==='bot'){
       hz.spin=.75;hz.d=clamp(hz.d+(hz.d>=k.d?2.4:-2.4),-W+.9,W-.9)
       if(!bot&&!hz.hitCool){hz.hitCool=1.0;notify('💥 撞飞校园快递无人车！');sound('boost')}
      }else{
       const dir=k.d>=hz.d?1:-1;k.d=clamp(hz.d+dir*(hz.halfW+hzPadW+.18),-wallLim,wallLim)
      }
     }else if(!k.bump){
      const dir=k.d>=hz.d?1:-1
      k.d=clamp(hz.d+dir*(hz.halfW+hzPadW+.16),-wallLim,wallLim)
      k.bump=.55
      if(hz.kind==='bot')hit(k,'撞上校园快递无人车！可兔跳或大招化解！')
      else{k.v*=.52;if(!bot){notify('🚌 撞上北邮校车！跟车尾可蹭巨型尾流！');sound('hit')}}
     }
    }
   }

   // Traps (Ginkgo leaves, Meituan PinHaoFan bento, or Niulai's low-poly square "半导体" stone!)
   for(let a of traps)if(a.life>0&&!(a.lob>0)&&abs(delta(a.s-k.s))<.45+hl*.74&&abs(k.d-a.d)<.46+hw){
    if(k.jump>0){
     if(mode===1&&!bot&&!k.hoppedObs){k.hoppedObs=true;boost(k,.72);charge(k,12);notify('单车精准兔跳越过陷阱！');ach('bike_hopper')}
     continue
    }
    const msg=a.kind==='rock'?'踩到牛来的绊倒体（半导体）石头！':a.kind==='bento'?'偷吃美团袋鼠的拼好饭！吃撑打滑了！':'踩到银杏大滑坡！'
    const tu=at(a.s,a.d);vfx.emitBurst(tu.x,tu.y,tu.z,a.kind==='rock'?0x9aa2ad:0xf5b818,0xffdc42,16,6.4)
    hit(k,msg);a.life=0
   }
   // Campus Bike bunny-hop bonus over physical speed bumps!
   if(mode===1&&!bot&&k.jump>0&&!k.hoppedObs&&c.bumpAt&&c.bumpAt(k.s,k.d)>.02){
    k.hoppedObs=true;boost(k,.65);charge(k,10);notify('兔跳越过减速带！');ach('bike_hopper')
   }

   // Suspension + vehicle-specific speed-bump slowdown (Electric scooter ignores bump slowdown; Meituan kangaroo cuts slowdown in half!)
   k.road.update(k,dt)
   if(k.road.bumpHit>.25&&!k.bumpSlow&&!k.jump&&!k.ignoreBumps){
    const slow=k.id===3?mix(veh.bumpSlow,1,.5):veh.bumpSlow
    k.v*=slow;k.bumpSlow=.48
    if(!bot)sound('bump')
   }

   if(k.s>=L*laps&&!k.finish)k.finish=elapsed
   if(!bot){const kmh=Math.round(k.v*3.6);if(kmh>stats.maxKmh)stats.maxKmh=kmh}
  }

  for(let a of shots){
   a.s+=dt*56;a.d=mix(a.d,a.target.d,dt*6);a.life-=dt
   let u=at(a.s,a.d);a.q.position.set(u.x,u.y+1+sin(elapsed*12)*.25,u.z)
   if(a.target===me&&warnCool<=0){sound('warn');warnCool=.52}
   if(delta(a.target.s-a.s)<1.55){
    // Classic Tail-Hold Defense: holding Ginkgo Leaves (item===4) intercepts 1 incoming 404 tracking shot!
    if(a.target.item===4&&a.target.bullet<=0){
     a.target.item=0;a.life=0
     vfx.emitBurst(u.x,u.y+.6,u.z,0xffdf28,0x38f2ff,18,6.8)
     if(!a.target.i){notify('车尾银杏叶挡下 404 信号弹！');sound('item');vfx.triggerShake(.14,1.2)}
     else if(!a.owner.i)notify('信号弹被对手车尾银杏叶挡下！')
    }else{
     hit(a.target,'校园网 404 断线啦！');a.life=0
     if(!a.owner.i)notify('404 信号弹命中！')
    }
   }
  }
  // Update Mario Kart Blue-Shell Patrol Drones ("导员查寝无人机")!
  for(const d of drones){
   d.life-=dt
   for(const r of d.dr.rotors)r.rotation.y+=dt*28
   d.dr.siren.scale.setScalar(.85+.35*sin(elapsed*24))
   if(d.state==='chase'){
    const leader=[...cars].sort((a,b)=>b.s-a.s)[0]
    if(leader!==d.owner)d.target=leader
    d.s+=dt*74
    d.d=mix(d.d,d.target.d*.6,dt*5)
    const u=at(d.s,d.d)
    d.dr.q.position.set(u.x,u.y+2.1+.25*sin(elapsed*14),u.z)
    if(d.target===me&&delta(d.target.s-d.s)<55&&blueWarnCool<=0){sound('blueWarn');blueWarnCool=.36}
    if(abs(delta(d.target.s-d.s))<2.4){d.state='hover';d.hover=.95}
   }else{
    d.hover-=dt
    if(d.target===me&&blueWarnCool<=0){sound('blueWarn');blueWarnCool=.24}
    const u=at(d.target.s,d.target.d)
    const ang=elapsed*12
    d.dr.q.position.set(u.x+cos(ang)*.95,u.y+2.75+max(0,d.hover)*.8,u.z+sin(ang)*.95)
    if(d.hover<=0){
     sound('blueBoom');d.life=0
     vfx.emitBurst(u.x,u.y+.6,u.z,0xff2b56,0x38f2ff,28,9.5)
     if(abs(delta(me.s-d.target.s))<22)vfx.triggerShake(.38,3.2)
     for(const q of cars){
      if(abs(delta(q.s-d.target.s))<4.8&&abs(q.d-d.target.d)<4.0){
       if(q.jump>0&&q===d.target){if(!q.i)notify('✨ 极限起跳躲过导员查寝！');continue}
       hit(q,'🚨 导员查寝突击！第 1 名被精准抓包！',true)
      }
     }
     if(!d.owner.i&&d.target!==me)notify('🚨 导员查寝无人机精准爆破第 1 名！')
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
  // Close-range flyby whoosh when speeding past rivals or BUPT Shuttle Bus
  if(whooshCool<=0&&me.v>20){
   const closeRival=cars.some(q=>q!==me&&abs(delta(q.s-me.s))<2.8&&abs(q.d-me.d)<3.2&&abs(q.v-me.v)>4)
   const closeBus=hazards.list.some(h=>h.kind==='bus'&&abs(delta(h.s-me.s))<4.5&&abs(h.d-me.d)<3.4)
   if(closeRival||closeBus){sound('whoosh');whooshCool=1.8}
  }
  for(let arr of [traps,shots])for(let j=arr.length-1;j>=0;j--)if(arr[j].life<=0)p.remove(arr.splice(j,1)[0].q)
  for(let j=drones.length-1;j>=0;j--)if(drones[j].life<=0)p.remove(drones.splice(j,1)[0].dr.q)

  for(let k of cars)for(let q of cars)if(k.i<q.i&&abs(delta(k.s-q.s))<(carL(k)+carL(q))*.88&&abs(k.d-q.d)<(carW(k)+carW(q))&&!k.jump&&!q.jump){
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

  ;[...cars].sort((a,b)=>a.finish&&b.finish?a.finish-b.finish:b.s-a.s).forEach((k,idx)=>k.rank=idx+1)
  if(me.s>=L*(prevLap+1)){
   prevLap++;lapTimes.push(elapsed-lastLap);lastLap=elapsed
   if(prevLap<laps){notify(prevLap===laps-1?'最后一圈！冲刺！':'第 '+(prevLap+1)+' 圈');sound('go')}
   else{ended=true;sound('finish')}
  }
 }

 function place(t,dt){
  for(let k of cars){
   let model=k.model,v=at(k.s,k.d),road=k.road
   model.root.visible=!k.i||abs(delta(k.s-me.s))<175
   if(!model.root.visible)continue
   let air=k.jump?sin(k.jump/(k.jump>.6?.84:.56)*PI)*(k.jump>.6?1.75:1.15):(k.driftHop?sin(k.driftHop/.14*PI)*.24:0)
   model.root.position.set(v.x,v.y+.022+road.height,v.z)
   // Smoothly interpolate visual yaw & progressive drift tail-slip so wall contacts and drift entry/exit never snap!
   k.visPsi=mix(k.visPsi,k.psi,min(1,dt*18))
   const targetSlip=k.driftDir?(-k.driftDir*(.22+min(.10,k.drift*.06))):0
   k.visSlip=mix(k.visSlip,targetSlip,min(1,dt*11))
   model.root.rotation.y=v.angle-k.visPsi+k.visSlip-tau*k.spin/.66+(k.laughShake>0?sin(t*36)*.14:0)
   // Pass safe clone lateral clearance into model animate so Nailong clones never clip into walls!
   model.animate(t+k.i,k.turn,!!k.boost||k.bullet>0,k.shield,air,ended||k.ult>0?1:0,0,k.s,road,k.ult,W-abs(k.d))
   // Mario Kart Lightning shrink scale (0.58x mini-kart!) & Bullet Bill glowing bus shell!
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
   if(k.fxTimer<=0&&(!k.i||abs(delta(k.s-me.s))<48)){
    k.fxTimer=.042
    const yaw=v.angle-k.visPsi+k.visSlip
    const fxv=sin(yaw),fzv=cos(yaw),rxv=fzv,rzv=-fxv
    if(k.driftDir&&k.drift>.10&&!k.jump){
     vfx.emitDrift(v.x,v.y,v.z,fxv,fzv,rxv,rzv,k.driftTier,k.i?1:2)
     vfx.addSkid(v.x,v.y,v.z,fxv,fzv,rxv,rzv,yaw,mode?.22:.64)
    }else if(k.spin>0&&!k.jump){
     vfx.addSkid(v.x,v.y,v.z,fxv,fzv,rxv,rzv,yaw,mode?.22:.64)
    }else if(k.boost>0||k.ult>0||k.bullet>0){
     vfx.emitBoost(v.x,v.y,v.z,fxv,fzv,k.ult>0?flameHex[k.id]:0x38f2ff)
    }
    if(!k.i&&(k.draft>.12||k.busDraft>.12)){
     vfx.emitSlipstream(v.x,v.y,v.z,fxv,fzv,rxv,rzv,k.busDraft>k.draft)
    }
    if(!k.i&&weather===1&&k.v>14&&!k.jump){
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
  const sorted=[...cars].sort((a,b)=>a.finish&&b.finish?a.finish-b.finish:b.s-a.s)
  let prev=0
  return sorted.map((k,idx)=>{
   const rem=max(0,L*laps-k.s)
   const raw=k.finish||(elapsed+max(.08,rem/max(19,k.v||24)))
   const est=idx?max(prev+.06,raw):raw
   prev=est
   return {id:k.id,rank:idx+1,me:!k.i,time:est,finished:!!k.finish}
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
  // Safely reclaim per-race geometries created dynamically inside p while preserving shared module primitives
  const seenGeo=new Set()
  p.traverse(o=>{
   if(o.isMesh&&o.geometry&&!o.geometry.userData?.shared&&!seenGeo.has(o.geometry)){
    seenGeo.add(o.geometry);o.geometry.dispose()
   }
  })
 }

 return {
  p,me,cars,advance,place,standings,hazards,vfx,coins,shots,drones,shortcuts,arrangePodium,animatePodium,dispose,
  get podiumAnchor(){return podiumAnchor},
  get nearBus(){return hazards.list.some(h=>h.kind==='bus'&&delta(h.s-me.s)>3&&delta(h.s-me.s)<28&&abs(h.d-me.d)<3.5)},
  get surfaceState(){return {type:c.surfaceType?c.surfaceType(me.s,me.d):'asphalt',off:abs(me.d)>W+.08}},
  getCameraImpulse:()=>vfx.getCameraImpulse(),
  ghostIsBenchmark:!!(ghostData&&ghostData.benchmark),
  ghostIsChallenge:!!(ghostData&&ghostData.challenge),
  use:(holdBack=false)=>useItem(me,holdBack),
  useUlt:()=>useUlt(me),
  lapTimes,timeTrial,ghostRec,stats,
  get ghostPos(){return ghostState},
  get incomingShot(){return shots.some(a=>a.life>0&&a.target===me)},
  get incomingBlue(){return drones.some(d=>d.life>0&&d.target===me)},
  get lightningFlash(){return lightningFlash},
  get cornerAhead(){return bend(me.s+26,20)},
  get finalLap(){return prevLap>=laps-1},
  get elapsed(){return elapsed},
  get count(){return count},
  get launchEarly(){return hadGasEarly},
  get ended(){return ended}
 }
}
