import {T,PI,tau,cos,sin,abs,min,max,mix,clamp,wrap,group,box,orb,cyl,mesh,face,mat,texture,sign} from '../core/engine'

// === BUPT Shortcuts Definition (4 Distinct Circuits: Each has 1 Grass Boost-Cut + 1 Narrow Precision Apex Jump Ramp!) ===
export function getShortcuts(course){
 if(course.index===0){
  // Track 0 西土城金秋 (Forward)
  return [
   {type:'grass',s0:122,s1:176,side:-1,extra:3.4,name:'教四银杏草坪近道'},
   {type:'ramp',s:1098,side:1,d:course.width-1.55,name:'科学会堂飞跃跳台'}
  ]
 }
 if(course.index===1){
  // Track 1 沙河晚霞 (Forward)
  return [
   {type:'grass',s0:280,s1:334,side:-1,extra:3.4,name:'二维码广场草坪近道'},
   {type:'ramp',s:1392,side:-1,d:-(course.width-1.55),name:'双湖湾口水上跳台'}
  ]
 }
 if(course.index===2){
  // Track 2 西土城夜赛 (Reverse — completely different corners from daytime!)
  return [
   {type:'grass',s0:672,s1:726,side:-1,extra:3.4,name:'新科研楼通宵霓虹近道'},
   {type:'ramp',s:914,side:-1,d:-(course.width-1.55),name:'新食堂夜宵飞跃跳台'}
  ]
 }
 // Track 3 沙河夜赛 (Reverse — completely different corners from sunset!)
 return [
  {type:'grass',s0:698,s1:754,side:-1,extra:3.4,name:'沙河南门星河草坪近道'},
  {type:'ramp',s:1362,side:-1,d:-(course.width-1.55),name:'沙河图书馆夜袭跳台'}
 ]
}

// Soft feathered radial headlight pool texture (zero harsh rectangle edges!)
const headlightPoolTex=texture(256,256,(g,w,h)=>{
 g.clearRect(0,0,w,h)
 for(const cx of [w*.36,w*.64]){
  const gr=g.createRadialGradient(cx,h*.88,4,cx,h*.42,h*.54)
  gr.addColorStop(0,'rgba(255,248,210,0.62)')
  gr.addColorStop(.38,'rgba(255,238,175,0.28)')
  gr.addColorStop(.78,'rgba(220,235,255,0.08)')
  gr.addColorStop(1,'rgba(220,235,255,0)')
  g.fillStyle=gr
  g.beginPath();g.moveTo(cx-12,h*.95);g.lineTo(cx-w*.34,0);g.lineTo(cx+w*.34,0);g.lineTo(cx+12,h*.95);g.closePath();g.fill()
 }
})

// Sleek feathered 3D vehicle headlight beams projecting cleanly IN FRONT of the vehicle on Night Reverse tracks!
export function buildHeadlightBeams(parent,width=.76,y=.52,z0=1.25,len=11.5){
 const q=group(parent,0,0,0)
 const poolMat=new T.MeshBasicMaterial({map:headlightPoolTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 const pool=mesh(q,new T.PlaneGeometry(4.8,len),poolMat,0,.11,z0+len*.52)
 pool.rotation.x=-PI/2
 const beamMat=new T.MeshBasicMaterial({color:0xfff2c2,transparent:true,opacity:.09,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
 const coneGeo=new T.ConeGeometry(.62,len*.52,10,1,true);coneGeo.rotateX(-PI/2)
 for(const e of [-1,1]){
  const c=mesh(q,coneGeo,beamMat,e*width*.5,y*.82,z0+len*.28)
  c.rotation.x=.08
 }
 return q
}

// Build unmistakable 3D visuals for both campus shortcuts (attached to track.p — zero road obstruction!)
export function buildShortcutVisuals(parent,course,shortcuts){
 const {at,width:W}=course
 const chevTex=texture(128,128,(g,w,h)=>{
  g.fillStyle='#10479e';g.fillRect(0,0,w,h)
  g.fillStyle='#ffdf28'
  for(const y of [18,62]){
   g.beginPath();g.moveTo(18,y+34);g.lineTo(w/2,y);g.lineTo(w-18,y+34);g.lineTo(w-18,y+50);g.lineTo(w/2,y+16);g.lineTo(18,y+50);g.closePath();g.fill()
  }
 })
 chevTex.wrapS=chevTex.wrapT=T.RepeatWrapping;chevTex.repeat.set(1,3)
 const rampTex=texture(128,256,(g,w,h)=>{
  g.fillStyle='#0d3a84';g.fillRect(0,0,w,h)
  g.fillStyle='#ffdf28'
  for(let y=12;y<h;y+=44){
   g.beginPath();g.moveTo(14,y+28);g.lineTo(w/2,y);g.lineTo(w-14,y+28);g.lineTo(w-14,y+40);g.lineTo(w/2,y+12);g.lineTo(14,y+40);g.closePath();g.fill()
  }
  g.strokeStyle='#42f5ff';g.lineWidth=8;g.strokeRect(4,4,w-8,h-8)
 })
 const nt=!!course.night
 const tagMat=mat(sign(nt?'霓虹捷径 SHORTCUT':'捷径 SHORTCUT',nt?'#52f5ff':'#102346',nt?'#140d3a':'#ffdf28',256,64),true)
 const rampTagMat=mat(sign(nt?'霓虹跳台 JUMP':'跳台飞跃 JUMP',nt?'#ff70d4':'#fff',nt?'#0a153a':'#0d4ec2',256,64),true)

 for(const sc of shortcuts){
  if(sc.type==='grass'){
   // Striped glowing emerald/neon shortcut apron extending inside the open corner!
   for(let s=sc.s0+2;s<=sc.s1-2;s+=3.6){
    const v=at(s,sc.side*(W+sc.extra*.48))
    const p=box(parent,mat(nt?(Math.floor(s)%2?0x18e0ff:0xff3cb4):(Math.floor(s)%2?0x26b874:0x4ce088),nt),v.x,v.y+.045,v.z,sc.extra+.6,.06,3.8,0)
    p.rotation.y=v.angle
   }
   // Entry & exit glowing chevron gate markers on the open inner side
   for(const sPos of [sc.s0+2,sc.s1-2]){
    const v=at(sPos,sc.side*(W+sc.extra+.2))
    const post=group(parent,v.x,v.y,v.z,v.angle+PI)
    cyl(post,0x0d3a84,0,1.44,0,.10,2.88)
    box(post,0xffdf28,0,3.25,0,2.55,.74,.14,.04)
    face(post,tagMat,0,3.25,.08,2.40,.62)
    face(post,tagMat,0,3.25,-.08,2.40,.62,PI)
   }
  }else if(sc.type==='ramp'){
   // Precision Narrow Apex 3D Glowing Jump Ramp hugging the inner apex!
   const v=at(sc.s,sc.d),q=group(parent,v.x,v.y+.04,v.z,v.angle)
   // Wedge ramp sloping upward cleanly along +Z (travel direction)
   const rampBody=box(q,mat(rampTex,true),0,.42,0,2.25,.18,4.6,.04)
   rampBody.rotation.x=-.19
   for(const e of [-1,1])box(q,mat(0x42f5ff,true),e*1.12,.48,0,.10,.26,4.6,.03).rotation.x=-.19
   // Side mini marker flag right on inner barrier so player spots the narrow jump ramp early!
   const fv=at(sc.s-4,sc.side*(W+.85)),fq=group(parent,fv.x,fv.y,fv.z,fv.angle+PI)
   cyl(fq,0x1450b8,0,1.50,0,.09,3.0)
   box(fq,0x0d4ec2,0,3.35,0,2.4,.68,.12,.04)
   face(fq,rampTagMat,0,3.35,.07,2.28,.56)
  }
 }
}

// === 3D Campus Delivery Bot ("校园快递无人车") ===
const botSideTex=texture(256,128,(g,w,h)=>{
 g.fillStyle='#f6f9ff';g.fillRect(0,0,w,h)
 g.fillStyle='#ff7a1a';g.fillRect(0,0,w,30);g.fillRect(0,h-22,w,22)
 g.fillStyle='#102a5c';g.font='1000 32px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
 g.fillText('北邮快递车',w/2,h/2+4)
})

function buildDeliveryBot(parent){
 const root=group(parent),body=group(root)
 const white=new T.MeshPhongMaterial({color:0xf6f9ff,specular:0x8899aa,shininess:45})
 const orange=new T.MeshPhongMaterial({color:0xff7a1a,emissive:0x2b1200,specular:0x664422,shininess:40})
 const dark=new T.MeshPhongMaterial({color:0x1b2232,specular:0x445566,shininess:60})
 box(body,white,0,.64,0,1.32,.86,1.92,.14)
 box(body,orange,0,.98,0,1.34,.22,1.94,.06)
 // Cute front sensor screen + glowing cyan autonomous eyes!
 box(body,dark,0,.66,.95,1.06,.38,.08,.04)
 for(const e of [-1,1])orb(body,mat(0x3cf5ff,true),e*.26,.68,.99,.09,.07,.03)
 // Rooftop spinning LiDAR dome & flashing amber warning beacon
 cyl(body,dark,0,1.22,.22,.22,.22)
 const beacon=orb(body,mat(0xffbf14,true),0,1.38,-.38,.14,.16,.14)
 const blinkL=orb(body,mat(0xff9400,true),-.62,.92,.84,.08)
 const blinkR=orb(body,mat(0xff9400,true),.62,.92,.84,.08)
 // Side decals
 face(body,mat(botSideTex),-.67,.62,0,1.52,.66,-PI/2)
 face(body,mat(botSideTex),.67,.62,0,1.52,.66,PI/2)
 // 4 compact wheels
 const wheels=[]
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const w=cyl(body,0x19202e,sx*.66,.22,sz*.62,.22,.18);w.rotation.z=PI/2;wheels.push(w)
 }
 return {root,body,beacon,blinkL,blinkR,wheels}
}

// === 3D BUPT Campus Shuttle Bus ("北邮校车 | 西土城 ⇄ 沙河") ===
const busSideTex=texture(512,160,(g,w,h)=>{
 g.fillStyle='#f4f7fc';g.fillRect(0,0,w,h)
 g.fillStyle='#0d3a84';g.fillRect(0,h-52,w,52)
 g.fillStyle='#ffdf28';g.fillRect(0,h-60,w,9)
 // Tinted passenger windows
 g.fillStyle='#244875'
 for(let x=26;x<w-26;x+=78)g.fillRect(x,18,62,62)
 g.fillStyle='#ffffff';g.font='1000 32px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
 g.fillText('北京邮电大学 校园班车',w/2,h-25)
})
const busBackTex=texture(256,160,(g,w,h)=>{
 g.fillStyle='#0d3a84';g.fillRect(0,0,w,h)
 g.fillStyle='#141822';g.fillRect(22,22,w-44,44)
 g.fillStyle='#ffcf24';g.font='1000 24px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
 g.fillText('西土城 ⇄ 沙河',w/2,44)
 g.fillStyle='#ffffff';g.font='bold 22px "Microsoft YaHei",sans-serif';g.fillText('紧跟可蹭巨型尾流',w/2,102)
})

function buildShuttleBus(parent){
 const root=group(parent),body=group(root)
 const navy=new T.MeshPhongMaterial({color:0x0d3a84,specular:0x5577aa,shininess:38})
 const white=new T.MeshPhongMaterial({color:0xf4f7fc,specular:0x8899aa,shininess:40})
 const glass=new T.MeshPhongMaterial({color:0x1b3a66,specular:0xbbe8ff,shininess:95})
 // Sleek 6.2m long campus shuttle bus
 box(body,white,0,1.42,0,2.30,2.10,6.20,.16)
 box(body,navy,0,.74,0,2.34,.82,6.24,.12)
 box(body,0xffdf28,0,1.16,0,2.36,.12,6.26,.04)
 // Front panoramic windshield & glowing LED route header + headlights
 box(body,glass,0,1.62,3.08,2.04,.92,.09,.04)
 box(body,0x141822,0,2.22,3.09,1.56,.26,.08,.02)
 box(body,mat(0xffd236,true),0,2.22,3.14,1.25,.12,.02)
 for(const e of [-1,1]){
  box(body,mat(0xfff5c0,true),e*.84,.66,3.13,.38,.18,.06,.02)
  box(body,mat(0xff2b2b,true),e*.84,.66,-3.13,.38,.20,.06,.02)
 }
 // Rooftop AC pods
 box(body,0xdbe4f0,0,2.58,.6,1.35,.26,1.65,.08)
 box(body,0xdbe4f0,0,2.58,-1.5,1.20,.22,1.25,.08)
 // Crisp side & rear decals
 face(body,mat(busSideTex),-1.18,1.42,0,5.8,1.72,-PI/2)
 face(body,mat(busSideTex),1.18,1.42,0,5.8,1.72,PI/2)
 face(body,mat(busBackTex),0,1.48,-3.14,2.05,1.35,PI)
 const wheels=[]
 for(const sx of [-1,1])for(const sz of [-1.85,1.85]){
  const w=cyl(body,0x181d29,sx*1.12,.42,sz,.42,.28);w.rotation.z=PI/2;wheels.push(w)
 }
 return {root,body,wheels}
}

// === 3D Wholesome BUPT Campus Cat ("北邮大橘邮猫") — kept separate from hazards.list! ===
function buildCampusCat(parent){
 const root=group(parent),body=group(root)
 const orange=new T.MeshPhongMaterial({color:0xf49b38,specular:0x442208,shininess:22})
 const cream=new T.MeshPhongMaterial({color:0xfff3de,specular:0x443322,shininess:18})
 const dark=new T.MeshPhongMaterial({color:0x241c18,shininess:30})
 // Plump sitting/walking ginger tabby body, white belly, head, pointed ears & expressive curled tail!
 orb(body,orange,0,.44,0,.42,.36,.68)
 orb(body,cream,0,.36,.16,.30,.24,.44)
 orb(body,orange,0,.64,.56,.34,.31,.33)
 orb(body,cream,0,.58,.78,.17,.13,.14)
 orb(body,0xff8e9e,0,.61,.90,.05)
 for(const e of [-1,1]){
  const ear=mesh(body,new T.ConeGeometry(.11,.22,4),orange,e*.19,.92,.54)
  ear.rotation.z=-e*.22
  orb(body,dark,e*.12,.68,.84,.045)
  orb(body,0xffffff,e*.11,.70,.87,.018)
 }
 // Raised fluffy tail waving cheerfully
 const tail=cyl(body,orange,0,.68,-.66,.075,.58)
 tail.rotation.x=-.42
 // Little collar with golden BUPT bell tag!
 const collar=mesh(body,new T.TorusGeometry(.24,.045,6,14),mat(0x0f4be6,true),0,.54,.36)
 collar.rotation.x=PI/2
 orb(body,mat(0xffdf28,true),0,.40,.54,.07)
 // 4 tiny white paws
 const paws=[]
 for(const sx of [-1,1])for(const sz of [-1,1]){
  paws.push(orb(body,cream,sx*.22,.16,sz*.34,.11,.14,.14))
 }
 return {root,body,tail,paws}
}

// === Living Campus Traffic Manager (Toggleable before race!) ===
export function createCampusHazards(parent,course,enabled){
 const list=[]
 if(!enabled)return {list,cat:null,update(){}}
 const {at,length:L,width:W}=course
 // Xitucheng (1.42km): 2 Delivery Bots + 1 Shuttle Bus; Shahe (1.91km): 3 Delivery Bots + 2 Shuttle Buses for rich slipstream encounters!
 const specs=course.campus===1?[
  {kind:'bot',s:L*.15,d:2.7,targetD:2.7,v:8.6,laneTimer:3.2,spin:0,halfW:.78,halfL:1.15},
  {kind:'bot',s:L*.52,d:-2.7,targetD:-2.7,v:9.0,laneTimer:4.8,spin:0,halfW:.78,halfL:1.15},
  {kind:'bot',s:L*.82,d:2.6,targetD:2.6,v:8.4,laneTimer:5.6,spin:0,halfW:.78,halfL:1.15},
  {kind:'bus',s:L*.33,d:2.3,targetD:2.3,v:12.6,laneTimer:99,spin:0,halfW:1.26,halfL:3.25},
  {kind:'bus',s:L*.74,d:2.3,targetD:2.3,v:12.2,laneTimer:99,spin:0,halfW:1.26,halfL:3.25}
 ]:[
  {kind:'bot',s:L*.19,d:2.6,targetD:2.6,v:8.4,laneTimer:3.5,spin:0,halfW:.78,halfL:1.15},
  {kind:'bot',s:L*.64,d:-2.6,targetD:-2.6,v:8.8,laneTimer:5.2,spin:0,halfW:.78,halfL:1.15},
  {kind:'bus',s:L*.43,d:2.25,targetD:2.25,v:12.4,laneTimer:99,spin:0,halfW:1.26,halfL:3.25}
 ]
 for(const sp of specs){
  const m=sp.kind==='bus'?buildShuttleBus(parent):buildDeliveryBot(parent)
  if(course.night){
   if(sp.kind==='bus'){
    buildHeadlightBeams(m.body,1.5,.68,3.15,12.5)
    box(m.body,mat(0x38f2ff,true),0,2.52,0,2.36,.08,6.22,.02)
   }else{
    buildHeadlightBeams(m.body,.76,.45,1.0,6.5)
   }
  }
  list.push({...sp,m,hitCool:0})
 }

 // Wholesome BUPT Campus Cat strolls gently across a wide straightaway (separate from hazards.list!)
 const catModel=buildCampusCat(parent)
 const cat={
  s:course.campus===1?L*.58:L*.27,
  d:-(W-.8),dir:1,speed:1.75,hop:0,rewardCool:0,warnCool:0,m:catModel
 }

 function update(t,dt){
  for(const h of list){
   h.hitCool=max(0,h.hitCool-dt)
   h.spin=max(0,h.spin-dt)
   h.s=wrap(h.s+h.v*dt,L)
   if(h.kind==='bot'){
    h.laneTimer-=dt
    if(h.laneTimer<=0){
     h.laneTimer=6.5+Math.random()*4.5
     h.targetD=h.targetD>0?-2.6:2.6
    }
    const switching=abs(h.targetD-h.d)>.12
    h.d=mix(h.d,h.targetD,min(1,dt*1.35))
    h.m.beacon.scale.setScalar(.85+.25*sin(t*14))
    h.m.blinkL.visible=switching&&h.targetD<h.d&&sin(t*16)>0
    h.m.blinkR.visible=switching&&h.targetD>h.d&&sin(t*16)>0
   }else{
    // Shuttle bus smoothly hugs safe right-of-center lane leaving wide open passing room on the left
    const curv=course.bend(h.s+14,16)
    h.d=mix(h.d,clamp(2.2-curv*22,-2.2,2.5),min(1,dt*1.8))
   }
   const v=at(h.s,h.d)
   h.m.root.position.set(v.x,v.y+.03+(h.spin?sin(h.spin/.75*PI)*1.1:0),v.z)
   h.m.root.rotation.y=v.angle+(h.spin?tau*h.spin/.75:0)
   for(const w of h.m.wheels)w.rotation.x=wrap(h.s/(h.kind==='bus'?.42:.22),tau)
  }
  // Update BUPT Campus Cat stroll & agile safety hop!
  cat.rewardCool=max(0,cat.rewardCool-dt)
  cat.warnCool=max(0,cat.warnCool-dt)
  cat.hop=max(0,cat.hop-dt)
  cat.d+=cat.dir*cat.speed*dt*(cat.hop>0?2.6:1)
  if(cat.d>W-0.75){cat.d=W-0.75;cat.dir=-1}
  else if(cat.d<-(W-0.75)){cat.d=-(W-0.75);cat.dir=1}
  const cv=at(cat.s,cat.d)
  const hopY=cat.hop>0?sin(cat.hop/.65*PI)*1.35:abs(sin(t*7))*.06
  cat.m.root.position.set(cv.x,cv.y+.02+hopY,cv.z)
  cat.m.root.rotation.y=cv.angle+(cat.dir>0?-PI/2:PI/2)
  cat.m.tail.rotation.z=sin(t*6)*.35
 }
 return {list,cat,update}
}

// === 3D Bullet-Bill Glowing Mini BUPT Shuttle Bus Shell (wraps player during Item #6 北邮校车护航!) ===
export function buildBulletBusShell(parent){
 const q=group(parent,0,0,0)
 const shellMat=new T.MeshPhongMaterial({color:0x1362e0,emissive:0x0a3494,specular:0xa8e8ff,shininess:95,transparent:true,opacity:.86})
 const stripe=mat(0xffdf28,true)
 box(q,shellMat,0,1.08,.10,2.05,1.52,3.55,.35)
 box(q,stripe,0,.86,.10,2.10,.14,3.60,.06)
 box(q,mat(0x52f2ff,true),0,1.26,1.86,1.62,.58,.08,.04)
 for(const e of [-1,1]){
  orb(q,mat(0xfff7b8,true),e*.68,.62,1.88,.18,.14,.08)
  orb(q,mat(0x3cf5ff,true),e*.52,.55,-1.95,.22,.22,.72)
 }
 face(q,mat(sign('北邮校车护航','#102346','#ffdf28',256,64),true),0,1.55,-1.72,1.55,.42,PI)
 q.visible=false
 return q
}

// === 3D Blue-Shell Patrol Drone ("导员查寝无人机" Item #7!) ===
export function buildPatrolDrone(parent){
 const q=group(parent)
 const body=new T.MeshPhongMaterial({color:0x183268,emissive:0x0b1a42,specular:0x88ccff,shininess:80})
 orb(q,body,0,0,0,.46,.26,.46)
 // Flashing red/blue police-style dorm-inspection siren light on top!
 const siren=orb(q,mat(0xff2238,true),0,.30,0,.18,.18,.18)
 // 4 spinning quadcopter rotor arms
 const rotors=[]
 for(const sx of [-1,1])for(const sz of [-1,1]){
  box(q,0xc8d8f0,sx*.42,.04,sz*.42,.42,.06,.08,.02).rotation.y=sx*sz*PI/4
  const r=cyl(q,mat(0x42f5ff,true),sx*.58,.14,sz*.58,.28,.02)
  rotors.push(r)
 }
 // Winged glowing ring around drone
 mesh(q,new T.TorusGeometry(.72,.05,8,24),mat(0xff3848,true),0,0,0).rotation.x=PI/2
 return {q,siren,rotors}
}
