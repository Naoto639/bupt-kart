import {driver} from './drivers'
import {doujie} from './doujie'
import {meituan,niulai,kobe,attachUltFx} from './bupt-drivers'
import {T,V,PI,tau,cos,sin,clamp,group,box,orb,cyl,mesh,mat,texture,face,floor,sign} from '../core/engine'

// 6 BUPT Kart driver liveries: [paint, stripe, chassisInk, accent, number, plateColor]
// 0: 奶蛙 (07) | 1: 奶龙 (09) | 2: 奶豆/豆包 (03) | 3: 美团袋鼠 (08) | 4: 牛来 (25) | 5: 牢大/Kobe (24)
export const liveries=[
 [0x1ac6a1,0xfff3ce,0x103c43,0xbce458,'07','#ffefac'],
 [0xff7914,0xffebac,0x512719,0xffc421,'09','#ffea9c'],
 [0xd92638,0x48b8ff,0x1e202b,0xfff3e6,'03','#e6f7ff'],
 [0xffd100,0x1e2026,0x17181d,0xffffff,'08','#fff6b8'],
 [0xd49635,0xe62b2b,0x3a2414,0xffe169,'25','#ffeaea'],
 [0xffca18,0x532294,0x2b1152,0xffffff,'24','#fff8dc']
]

const sh=texture(128,128,g=>{
 let b=g.createRadialGradient(64,64,14,64,64,64)
 b.addColorStop(0,'#080d1fe0');b.addColorStop(.64,'#101d3686');b.addColorStop(1,'#16243d00')
 g.fillStyle=b;g.fillRect(0,0,128,128)
})

// Cached procedural textures shared across all karts (zero per-car texture churn)
const carbonTex=texture(64,64,(g,w,h)=>{
 g.fillStyle='#191f2c';g.fillRect(0,0,w,h)
 g.fillStyle='#262f42'
 for(let y=0;y<h;y+=8)for(let x=(y%16)?0:4;x<w;x+=8)g.fillRect(x,y,4,4)
 g.fillStyle='#10141e'
 for(let y=4;y<h;y+=8)for(let x=(y%16)?4:0;x<w;x+=8)g.fillRect(x,y,4,4)
})
carbonTex.wrapS=carbonTex.wrapT=T.RepeatWrapping;carbonTex.repeat.set(4,4)
const carbonMat=new T.MeshPhongMaterial({color:0xffffff,map:carbonTex,specular:0x4a5b72,shininess:38})

const grilleTex=texture(64,64,(g,w,h)=>{
 g.fillStyle='#090d16';g.fillRect(0,0,w,h)
 g.fillStyle='#1e293d'
 for(let y=5;y<h;y+=10)g.fillRect(2,y,w-4,4)
 g.strokeStyle='#00e5ff';g.lineWidth=2;g.strokeRect(2,2,w-4,h-4)
})
const grilleMat=new T.MeshBasicMaterial({map:grilleTex})

const dashTex=texture(128,64,(g,w,h)=>{
 g.fillStyle='#040c1f';g.fillRect(0,0,w,h)
 g.strokeStyle='#00e5ff';g.lineWidth=3;g.strokeRect(3,3,w-6,h-6)
 const cols=['#00e5ff','#00e5ff','#36ff9a','#36ff9a','#ffdf28','#ffdf28','#ff3b56','#ff3b56']
 cols.forEach((c,i)=>{g.fillStyle=c;g.fillRect(10+i*13.5,9,10,8)})
 g.fillStyle='#f4fbff';g.font='900 18px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle'
 g.fillText('BUPT 5G',w/2,41)
})
const dashMat=new T.MeshBasicMaterial({map:dashTex})

const tagCache=new Map(),sideCache=new Map()
function getTagMat(num,plate){
 const key=num+plate
 if(!tagCache.has(key))tagCache.set(key,mat(sign(String(num),'#0c1630',plate,128,128)))
 return tagCache.get(key)
}
function getSideBadge(num,hex){
 const key=num+'_'+hex
 if(!sideCache.has(key)){
  const col='#'+hex.toString(16).padStart(6,'0')
  sideCache.set(key,new T.MeshBasicMaterial({map:texture(256,64,(g,w,h)=>{
   g.fillStyle='#07132c';g.fillRect(0,0,w,h)
   g.fillStyle=col;g.beginPath();g.moveTo(0,0);g.lineTo(54,0);g.lineTo(38,h);g.lineTo(0,h);g.closePath();g.fill()
   g.fillStyle='#00e5ff';g.fillRect(0,h-7,w,7)
   g.fillStyle='#f5fbff';g.font='italic 900 30px Arial,sans-serif';g.textAlign='left';g.textBaseline='middle'
   g.fillText('BUPT // '+num,62,h*.46)
  })}))
 }
 return sideCache.get(key)
}

function tube(p,m,pts,w,segs=14){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new V(...a))),segs,w,8,false),m)}
function glossy(c,spec=0x8090a6,shininess=72){return new T.MeshPhongMaterial({color:c,specular:spec,shininess})}
const alloyMat=glossy(0xd5e0ec,0xffffff,96)
const caliperMat=glossy(0xe82438,0xff99a8,64)
const burntTipMat=glossy(0x3a62b8,0x88e8ff,110)

export function rider(p,id,detail,riding=false){
 return id<2?driver(p,id===0,detail,riding):[doujie,meituan,niulai,kobe][id-2](p,detail,riding)
}

// BUPT "Hongyan" Formula-Kart (sculpted tapered nosecone, front aero wing, radiator sidepods,
// twin outboard aero buttresses, swan-neck GT spoiler, continuous LED taillight & 5-Y racing wheels)
export function kart(parent,id,detail=true){
 const [paint,stripe,ink,accent,num,plate]=liveries[id]
 const trim=glossy(stripe,0x888888,58),dark=glossy(ink,0x3a485e,36),enamel=glossy(paint),accMat=glossy(accent,0x99aacc,66)
 const rubber=new T.MeshPhongMaterial({color:0x171d2c,specular:0x2a3245,shininess:18})
 let root=group(parent),p=group(root)
 floor(root,new T.MeshBasicMaterial({map:sh,transparent:true,depthWrite:false}),0,.124,0,3.25,3.92)

 // 4 Racing Wheels: exact suspension coordinates (±.805, .36, ±.748), YXZ order allows clean front-wheel visual steering!
 const wheels=[],frontWheels=[]
 for(let e of [-1,1])for(let a of [-1,1]){
  let w=group(p,e*.805,.36,.748*a)
  w.rotation.order='YXZ'
  wheels.push(w)
  if(a>0)frontWheels.push(w)
  let tire=cyl(w,rubber,0,0,0,.338,.386);tire.rotation.z=PI/2
  for(let s of [-1,1]){let wall=mesh(w,new T.TorusGeometry(.278,.067,8,24),rubber,s*.164,0,0);wall.rotation.y=PI/2}
  // Deep-dish metallic outer rim + colored rim pinstripe
  let dish=mesh(w,new T.TorusGeometry(.228,.020,6,24),alloyMat,e*.198,0,0);dish.rotation.y=PI/2
  let pin=mesh(w,new T.TorusGeometry(.246,.011,6,24),accMat,e*.204,0,0);pin.rotation.y=PI/2
  for(let [x,r,m] of [[.190,.224,dark],[.212,.152,alloyMat],[.228,.076,accMat]]){
   let d=cyl(w,m,e*x,0,0,r,.030);d.rotation.z=PI/2
  }
  if(detail){
   // 5-spoke Y-split racing spokes + center-lock cap
   for(let i=0;i<5;i++){
    const ang=i*tau/5
    for(const off of [-.14,.14]){
     const sp=box(w,alloyMat,e*.226,.118*sin(ang+off),.118*cos(ang+off),.018,.026,.135)
     sp.rotation.x=-(ang+off)
    }
   }
   // Stationary red brake caliper + exposed suspension wishbones attached to chassis p (never spin with tire!)
   box(p,caliperMat,e*.635,.415,.748*a-.06,.09,.15,.15,.02)
   tube(p,alloyMat,[[e*.38,.27,.748*a+.10],[e*.66,.34,.748*a]],.022,6)
   tube(p,alloyMat,[[e*.38,.43,.748*a-.08],[e*.66,.39,.748*a]],.019,6)
  }
 }

 // Low-slung carbon undertray floorpan + side aero skirts
 box(p,carbonMat,0,.205,-.04,1.56,.105,2.28,.04)
 for(let e of [-1,1])box(p,carbonMat,e*.87,.225,-.06,.11,.065,1.18,.02)

 // Sculpted monocoque center tub
 box(p,enamel,0,.365,.02,1.06,.30,1.94,.12)
 box(p,dark,0,.515,-.16,.96,.06,.78,.02)

 // Tapered Formula Nosecone (replaces blunt square xmu nose!)
 box(p,enamel,0,.525,.76,.74,.29,.90,.12).rotation.x=.22
 box(p,enamel,0,.395,1.14,.48,.19,.56,.08).rotation.x=.16
 box(p,trim,0,.645,.74,.24,.032,.84,.014).rotation.x=.22
 box(p,trim,0,.478,1.14,.18,.028,.50,.012).rotation.x=.16
 for(let e of [-1,1])box(p,accMat,e*.155,.640,.74,.024,.028,.82,.01).rotation.x=.22

 const tag=getTagMat(num,plate)
 // High-visibility angled nosecone number plate cleanly above tapered nose tip (zero burial!)
 const noseBadge=group(p,0,.535,1.21)
 noseBadge.rotation.x=-.56
 box(noseBadge,dark,0,0,-.012,.34,.24,.022,.008)
 face(noseBadge,tag,0,0,.002,.30,.20)

 // Multi-plane Front Aero Wing + swept endplates + nose wing pylons
 box(p,carbonMat,0,.205,1.32,1.88,.062,.34,.024)
 for(let e of [-1,1]){
  box(p,enamel,e*.57,.308,1.32,.68,.055,.24,.02).rotation.x=.18
  box(p,accMat,e*.57,.338,1.25,.66,.022,.06,.008).rotation.x=.18
  box(p,enamel,e*.95,.295,1.31,.055,.23,.38,.02)
  box(p,mat(0x38f2ff,true),e*.972,.355,1.31,.018,.032,.34,.006)
  // Twin front wing pylons
  box(p,carbonMat,e*.16,.315,1.26,.042,.19,.24,.01)
 }

 // Recessed angled LED DRL Headlight blades on nosecone shoulders
 const drlMat=new T.MeshBasicMaterial({color:0xeafcff})
 for(let e of [-1,1]){
  const d1=box(p,drlMat,e*.37,.468,1.06,.21,.048,.075,.018)
  d1.rotation.set(.16,e*-.24,e*-.12)
  box(p,mat(0xfff1a6,true),e*.33,.468,1.09,.09,.036,.04,.01)
 }

 // Sculpted Radiator Sidepods with dark intake louvers + glowing trim + BUPT badge
 const sideBadge=getSideBadge(num,paint)
 for(let e of [-1,1]){
  box(p,enamel,e*.71,.455,-.06,.42,.335,1.10,.125)
  box(p,enamel,e*.60,.425,-.66,.34,.27,.50,.10)
  // Dark angled intake mouth + radiator louver grille
  box(p,dark,e*.71,.445,.47,.37,.26,.09,.03)
  face(p,grilleMat,e*.71,.445,.52,.32,.21)
  // Sidepod shoulder aero blade & cyan trim accent
  box(p,trim,e*.88,.555,-.06,.055,.048,.96,.018)
  box(p,mat(0x00e5ff,true),e*.922,.435,-.06,.022,.028,.86,.008)
  face(p,sideBadge,e*.924,.475,-.06,.66,.16,e>0?PI/2:-PI/2)
 }

 // Low contoured bucket seat backrest (y <= 0.92, cleanly below Meituan thermal box & all driver backs!)
 box(p,dark,0,.585,-.42,.92,.59,.24,.105).rotation.x=-.14
 for(let e of [-1,1])box(p,accMat,e*.41,.615,-.39,.10,.46,.22,.04).rotation.x=-.14

 // Twin Outboard Aero Buttresses at |x| = 0.48 (leaves center tunnel 100% open for tails & Meituan delivery box!)
 for(let e of [-1,1]){
  tube(p,enamel,[[e*.49,.62,-.44],[e*.50,.79,-.68],[e*.47,.66,-1.02]],.068,10)
  box(p,trim,e*.50,.73,-.72,.028,.11,.56,.012)
 }

 // Formula Flat-Bottom Steering Wheel + glowing OLED Telemetry Dash (exact hub center (0, 1.016, 0.515)!)
 let controls=group(p)
 tube(controls,carbonMat,[[0,.58,.82],[0,.84,.65],[0,1.013,.515]],.046,10)
 const wheelHub=group(controls,0,1.016,.515)
 wheelHub.rotation.x=-.40
 // Flat-bottom Formula rim segments
 box(wheelHub,dark,0,.225,0,.36,.052,.056,.022)
 box(wheelHub,carbonMat,0,-.205,0,.38,.050,.054,.020)
 for(let e of [-1,1]){
  box(wheelHub,dark,e*.245,.01,0,.068,.40,.062,.026)
  box(wheelHub,accMat,e*.255,.04,.012,.028,.15,.046,.012)
  box(wheelHub,carbonMat,e*.135,.0,0,.18,.048,.038,.015)
 }
 // Center OLED Formula Dash facing driver
 box(wheelHub,dark,0,.01,.008,.22,.13,.046,.018)
 face(wheelHub,dashMat,0,.01,-.017,.19,.10,PI)

 // Rear Engine Deck (lowered cleanly below kangaroo tail), Carbon Diffuser & Low-Slung Outboard Swan-Neck GT Wing
 box(p,enamel,0,.44,-.96,1.26,.22,.46,.08)
 box(p,carbonMat,0,.565,-.94,.72,.030,.32,.012)
 box(p,carbonMat,0,.24,-1.16,1.62,.14,.20,.04)
 if(detail)for(let sx of [-.52,-.20,.20,.52])box(p,carbonMat,sx,.21,-1.20,.038,.15,.24,.01)

 // Twin Outboard Swan-Neck Pylons (|x| = 0.50 -> wide clearance for tails & Meituan thermal box!)
 for(let e of [-1,1]){
  tube(p,alloyMat,[[e*.50,.53,-.96],[e*.50,.86,-1.10],[e*.50,.98,-1.24]],.036,10)
 }
 // Sleek Low-Slung GT Main Wing (y = 0.95 sits cleanly below Meituan thermal box y >= 1.07!)
 box(p,enamel,0,.95,-1.25,1.74,.076,.32,.030).rotation.x=-.14
 box(p,trim,0,.992,-1.25,.30,.018,.32,.008).rotation.x=-.14
 box(p,carbonMat,0,.98,-1.40,1.72,.034,.042,.01)
 for(let e of [-1,1]){
  box(p,enamel,e*.88,.93,-1.24,.052,.30,.42,.020)
  box(p,accMat,e*.91,.99,-1.24,.018,.040,.38,.008)
 }

 // Cleanly separated rear signals: Upper Continuous LED Taillight | Center Unobstructed Plate | Lower F1 Diffuser Rain-Light!
 const tailBarMat=new T.MeshBasicMaterial({color:0xff2442})
 box(p,tailBarMat,0,.595,-1.195,1.40,.048,.032,.014)
 box(p,dark,0,.435,-1.192,.35,.23,.026,.008)
 face(p,tag,0,.435,-1.208,.31,.195,PI)
 const rainLightMat=new T.MeshBasicMaterial({color:0xff1a36})
 box(p,rainLightMat,0,.245,-1.265,.11,.085,.034,.012)

 // Twin Metallic-Titanium Burnt-Tip Exhausts + Dual Boost Flames
 let flame=[]
 const flameColor=[0x36ff9a,0xff8214,0x3de4ff,0xffc814,0xff3424,0xffca18][id]
 for(let e of [-1,1]){
  cyl(p,alloyMat,e*.34,.365,-1.24,.108,.20).rotation.x=PI/2
  cyl(p,burntTipMat,e*.34,.365,-1.285,.088,.14).rotation.x=PI/2
  cyl(p,ink,e*.34,.365,-1.31,.068,.10).rotation.x=PI/2
  let f=group(p,e*.34,.365,-1.38);flame.push(f)
  orb(f,mat(flameColor,true),0,0,-.24,.095,.095,.40)
  orb(f,mat(0xffffd8,true),0,0,-.10,.076,.076,.26)
 }

 let shield=orb(p,new T.MeshBasicMaterial({color:0x00e9ff,transparent:true,opacity:.22,depthWrite:false}),0,1.05,0,1.62,1.42,1.72)
 const frog=id===0,guy=rider(p,id,detail)
 const ultFx=attachUltFx(p,id,0)

 function animate(t,lean,boost,protectedNow,jump,mood=0,wave=0,distance=0,road,ult=0,wallGap=4){
  const powered=!!boost||ult>0
  p.position.y=road?jump:.008*sin(t*13)+jump
  p.rotation.z=-lean*.063
  const steerYaw=clamp(-lean*.22+(road?.steer||0)*.9,-.34,.34)
  for(const fw of frontWheels)fw.rotation.y=steerYaw
  controls.rotation.z=(road?.steer||0)*1.9
  controls.position.z=frog?.075*mood:0
  // Chubby "肥嘟嘟" swell during Meituan Kangaroo ult!
  p.scale.setScalar((id===3&&ult>0)?1.12:1)
  guy.animate(t,lean,boost,ult>0?1:mood,wave)
  ultFx.update(t,ult,wallGap)
  for(let f of flame){f.visible=powered;f.scale.z=(ult>0?1.38:.98)+.24*sin(t*48)}
  drlMat.color.setHex(powered?0x7cf7ff:0xeafcff)
  rainLightMat.color.setHex(powered?(sin(t*28)>0?0xffffff:0xff2442):0xff1a36)
  shield.visible=!!protectedNow
  for(let w of wheels)w.rotation.x=t*12
 }
 animate(1,0,false,false,0)
 return {root,p,animate,wheels,guy,radius:.338,seat:.63}
}
