import {T,V,PI,tau,cos,sin,group,mesh,orb,box,cyl,face,sign,mat,floor,texture} from '../core/engine'
import {rider,liveries,kart} from './kart'
import {attachUltFx} from './bupt-drivers'

const shade=texture(64,128,g=>{
 let a=g.createRadialGradient(32,64,0,32,64,32)
 a.addColorStop(0,'#101124aa');a.addColorStop(1,'#13162e00')
 g.scale(1,2);g.translate(0,-32);g.fillStyle=a;g.fillRect(0,32,64,64)
})
const axis=new V(0,1,0),cylinder=new T.CylinderGeometry(1,1,1,10)
cylinder.userData.shared=true

// Cached procedural BUPT campus textures for Bike & E-Scooter (zero per-vehicle allocations)
const bookTex=texture(128,160,(g,w,h)=>{
 g.fillStyle='#0d4ec2';g.fillRect(0,0,w,h)
 g.fillStyle='#f6fbff';g.fillRect(0,22,w,74)
 g.fillStyle='#00d8ff';g.fillRect(0,96,w,10)
 g.fillStyle='#0b2d6b';g.font='900 22px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
 g.fillText('通信原理',w/2,52)
 g.fillStyle='#1970e0';g.font='700 13px Arial,sans-serif';g.fillText('BUPT PRESS',w/2,78)
 g.fillStyle='#ffdf28';g.font='900 14px Arial,sans-serif';g.fillText('EDITION 7',w/2,130)
})
const bookMat=new T.MeshPhongMaterial({map:bookTex,shininess:22})

const evDashTex=texture(128,96,(g,w,h)=>{
 g.fillStyle='#040d22';g.fillRect(0,0,w,h)
 g.strokeStyle='#00e5ff';g.lineWidth=4;g.strokeRect(4,4,w-8,h-8)
 g.fillStyle='#2eff9c'
 for(let i=0;i<5;i++)g.fillRect(14+i*14,14,10,12)
 g.fillStyle='#7cf7ff';g.font='900 12px Arial,sans-serif';g.textAlign='right';g.fillText('100%',w-12,24)
 g.fillStyle='#ffffff';g.font='italic 900 26px Arial,sans-serif';g.textAlign='center';g.fillText('BUPT EV',w/2,64)
})
const evDashMat=new T.MeshBasicMaterial({map:evDashTex})

const qrPlateCache=new Map(),evPlateCache=new Map()
function getCampusQrPlate(num,plate,title='北邮单车'){
 const key=num+'_'+plate+'_'+title
 if(!qrPlateCache.has(key)){
  qrPlateCache.set(key,mat(texture(160,96,(g,w,h)=>{
   g.fillStyle=plate;g.fillRect(0,0,w,h)
   g.strokeStyle='#0b2d6b';g.lineWidth=5;g.strokeRect(3,3,w-6,h-6)
   // Mini stylized QR grid on left
   g.fillStyle='#0b2d6b'
   const qx=12,qy=16,s=7
   for(let r=0;r<9;r++)for(let c=0;c<9;c++){
    const corner=(r<3&&c<3)||(r<3&&c>5)||(r>5&&c<3)
    if(corner||((r*7+c*13+Number(num))%3===0))g.fillRect(qx+c*s,qy+r*s,s-1,s-1)
   }
   g.fillStyle='#0b2d6b';g.font='900 18px "Microsoft YaHei",sans-serif';g.textAlign='center'
   g.fillText(title,118,34)
   g.font='italic 900 32px Arial,sans-serif';g.fillText(String(num),118,70)
  })))
 }
 return qrPlateCache.get(key)
}

function getEvLicensePlate(num){
 if(!evPlateCache.has(num)){
  evPlateCache.set(num,mat(texture(160,88,(g,w,h)=>{
   g.fillStyle='#f4fff7';g.fillRect(0,0,w,h)
   g.fillStyle='#0fa85a';g.fillRect(0,h-26,w,26)
   g.strokeStyle='#0d7a42';g.lineWidth=5;g.strokeRect(3,3,w-6,h-6)
   g.fillStyle='#093c22';g.font='900 22px "Microsoft YaHei",sans-serif';g.textAlign='center'
   g.fillText('北邮电 '+num,w/2,36)
   g.fillStyle='#ffffff';g.font='900 14px Arial,sans-serif';g.fillText('BUPT CAMPUS EV',w/2,h-11)
  })))
 }
 return evPlateCache.get(num)
}

function join(m,a,b,r){
 const dir=b.clone().sub(a)
 m.position.copy(a).lerp(b,.5)
 m.scale.set(r,dir.length(),r)
 m.quaternion.setFromUnitVectors(axis,dir.normalize())
}
function bar(p,color,a,b,r){
 const o=mesh(p,cylinder,color)
 join(o,new V(...a),new V(...b),r);return o
}
function rim(p,c,r,t,x,y,z){
 const ring=mesh(p,new T.TorusGeometry(r,t,8,34),c,x,y,z)
 ring.rotation.y=PI/2;return ring
}
function tube(p,m,pts,r,segs=14){
 return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new V(...a))),segs,r,8,false),m)
}

const chromeMat=new T.MeshPhongMaterial({color:0xd8e2ec,specular:0xffffff,shininess:105})
const caliperMat=new T.MeshPhongMaterial({color:0xe82438,specular:0xff99a8,shininess:64})
const discMat=new T.MeshPhongMaterial({color:0xb8c4d2,specular:0xffffff,shininess:90})
const screenGlassMat=new T.MeshPhongMaterial({color:0x38d8ff,emissive:0x062848,specular:0xffffff,shininess:140,transparent:true,opacity:.24,side:T.DoubleSide})
const mirrorGlassMat=new T.MeshBasicMaterial({color:0xbcf5ff})
const cupBodyMat=new T.MeshPhongMaterial({color:0xf8f2e4,specular:0xffffff,shininess:80,transparent:true,opacity:.78})

export function vehicle(parent,id,detail=true,mode=0){
 if(!mode)return kart(parent,id,detail)
 const electric=mode===2,[paint,trim,ink,accent,num,plate]=liveries[id]
 const enamel=new T.MeshPhongMaterial({color:paint,specular:0x8c98a8,shininess:66})
 const trimMat=new T.MeshPhongMaterial({color:trim,specular:0x7c8694,shininess:52})
 const inkMat=new T.MeshPhongMaterial({color:ink,specular:0x3c485a,shininess:34})
 const accMat=new T.MeshPhongMaterial({color:accent,specular:0x99aacc,shininess:60})
 const tireMat=new T.MeshPhongMaterial({color:0x171b28,specular:0x2b3448,shininess:18})
 const root=group(parent),p=group(root),guy=rider(p,id,detail,true)
 const seat=electric?1.035:1.184,radius=electric?.346:.478,wheels=[]
 guy.body.position.y=seat
 floor(root,new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),0,.148,0,1.68,3.48)

 // 2 Wheels: preserve exact suspension coordinates (0, radius + 0.015, ±0.838)
 for(let e of [-1,1]){
  const w=group(p,0,radius+.015,e*.838);wheels.push(w)
  rim(w,tireMat,radius-(electric?.092:.056),electric?.092:.056,0,0,0)
  rim(w,enamel,radius-(electric?.168:.108),electric?.034:.028,0,0,0)
  rim(w,electric?accMat:0xeef7ff,radius-(electric?.146:.086),.011,0,0,0)
  bar(w,chromeMat,[-.145,0,0],[.145,0,0],electric?.072:.058)
  if(electric){
   // Deep-dish 3-spoke Y-cast alloy scooter wheel
   for(let i=0;i<3;i++){
    const a=tau*i/3,r=radius-.155
    bar(w,chromeMat,[0,0,0],[0,sin(a)*r,cos(a)*r],.034)
    if(detail)bar(w,accMat,[0,sin(a)*r*.45,cos(a)*r*.45],[0,sin(a+.22)*r,cos(a+.22)*r],.018)
   }
  }else{
   const spCnt=detail?16:6
   for(let i=0;i<spCnt;i++){
    const a=tau*i/spCnt,r=radius-.098
    bar(w,i===0?accMat:chromeMat,[0,0,0],[0,sin(a)*r,cos(a)*r],.0075)
   }
  }
  if(detail){
   // Spinning hub brake rotor disc on left side of wheel
   const disc=cyl(w,discMat,-.105,0,0,electric?.125:.145,.016);disc.rotation.z=PI/2
  }
  // Fork legs / swingarm stays
  bar(p,inkMat,[e*.112,radius,.838],[e*.106,electric?.96:1.10,.615],electric?.038:.028)
  bar(p,enamel,[e*.112,radius,.838],[e*.112,.73,.745],electric?.052:.040)
  bar(p,enamel,[e*.112,radius,-.838],[e*.08,seat-.16,-.26],electric?.040:.032)
  bar(p,trimMat,[e*.112,radius,-.838],[e*.06,.425,0],electric?.034:.026)
 }
 if(detail)box(p,caliperMat,-.125,radius+.06,.838-.10,.05,.09,.09,.015)

 // Exact steering stem & handlebar pivot preserved so rider hands grip with zero clip
 const pivot=seat+.421
 bar(p,inkMat,[0,.856,.685],[0,pivot,.566],.042)
 const bars=group(p,0,pivot,.509)
 // Swept ergonomic riser bar (ends sit cleanly at x = ±0.43, y = 0, z = 0)
 tube(bars,chromeMat,[[-.425,0,0],[-.20,.028,.045],[0,.034,.055],[.20,.028,.045],[.425,0,0]],.028,16)
 for(let e of [-1,1]){
  bar(bars,inkMat,[e*.225,.006,.008],[e*.435,0,0],.048)
  bar(bars,accMat,[e*.215,.008,.010],[e*.245,.005,.006],.052)
  if(detail)bar(bars,chromeMat,[e*.24,-.015,.05],[e*.36,-.025,.085],.012)
 }

 const qrLabel=getCampusQrPlate(num,plate,electric?'北邮电驴':'北邮单车')
 const evLabel=getEvLicensePlate(num)

 if(electric){
  // === MODE 2: BUPT CAMPUS RETRO-CYBER E-SCOOTER ("潮改复古机能小电驴") ===
  // Curved front & rear wheel mudguard fenders (YXZ keeps arcs cleanly in YZ wheel plane)
  const fFend=mesh(p,new T.TorusGeometry(radius+.046,.052,8,18,PI*.54),inkMat,0,radius+.015,.838)
  fFend.rotation.order='YXZ';fFend.rotation.set(0,PI/2,PI*.24)
  const rFend=mesh(p,new T.TorusGeometry(radius+.044,.048,8,18,PI*.58),inkMat,0,radius+.015,-.838)
  rFend.rotation.order='YXZ';rFend.rotation.set(0,PI/2,PI*.14)

  // Sculpted tapered front leg-shield apron + dark contrast tie + chrome U-bezel trim
  box(p,enamel,0,.85,.69,.64,.96,.24,.12).rotation.x=-.19
  box(p,inkMat,0,.64,.74,.52,.44,.22,.11).rotation.x=-.12
  box(p,inkMat,0,.90,.825,.26,.62,.042,.018).rotation.x=-.19
  for(let e of [-1,1])box(p,chromeMat,e*.29,.84,.78,.038,.74,.05,.016).rotation.x=-.19

  // Ribbed anti-slip footboard + glowing cyan under-trim strips
  box(p,inkMat,0,.33,.16,.64,.125,1.06,.052)
  box(p,enamel,0,.29,.16,.66,.055,1.02,.025)
  for(let e of [-1,1])box(p,mat(0x00e5ff,true),e*.335,.295,.14,.018,.024,.84,.008)
  if(detail)for(let rz=-.22;rz<=.42;rz+=.16)box(p,0x2c3446,0,.398,rz,.50,.016,.04,.006)

  // Sculpted curved rear side bodywork fairing (tapered to 0.54 width so exposed coil shocks pop clearly!)
  box(p,enamel,0,.69,-.34,.54,.50,.96,.17)
  box(p,trimMat,0,.78,-.36,.56,.10,.92,.048)
  for(let e of [-1,1])box(p,inkMat,e*.28,.69,-.34,.024,.05,.72,.014)

  // Contoured two-tone quilted scooter saddle
  box(p,inkMat,0,seat-.025,-.24,.56,.155,.84,.075)
  box(p,0x2a3142,0,seat+.042,-.24,.46,.042,.74,.02)
  if(detail)for(let qz=-.48;qz<=.02;qz+=.12)box(p,0x141822,0,seat+.062,qz,.42,.010,.022)

  // Iconic Retro Circular LED Halo Headlamp ("天使眼大灯") + Twin Amber Turn-Signal Pods
  const cowl=group(p,0,pivot-.065,.66)
  box(cowl,inkMat,0,0,0,.74,.29,.26,.115)
  box(cowl,enamel,0,.04,-.02,.70,.22,.22,.09)
  mesh(cowl,new T.TorusGeometry(.145,.024,8,24),mat(0xf2ffff,true),0,0,.145)
  orb(cowl,mat(0xfff5be,true),0,0,.135,.105,.105,.045)
  mesh(cowl,new T.TorusGeometry(.168,.020,8,24),chromeMat,0,0,.132)
  for(let e of [-1,1]){
   box(cowl,chromeMat,e*.28,-.03,.11,.08,.07,.06,.025)
   orb(cowl,mat(0xffa818,true),e*.29,-.03,.145,.046,.042,.032)
  }

  // Handlebar cockpit: Low-profile crystal-tinted curved mini windscreen (stays cleanly BELOW Meituan chest logo!)
  const shieldGrp=group(bars,0,.125,.13)
  shieldGrp.rotation.x=-.28
  box(shieldGrp,screenGlassMat,0,0,0,.38,.14,.016,.008)
  for(let e of [-1,1]){
   const wing=box(shieldGrp,screenGlassMat,e*.21,0,-.02,.10,.13,.016,.006)
   wing.rotation.y=e*-.35
  }
  box(shieldGrp,chromeMat,0,-.075,.006,.42,.022,.024,.008)
  box(shieldGrp,mat(0x7cf7ff,true),0,.072,0,.38,.010,.018,.004)
  // OLED EV dashboard embedded cleanly in bar center facing upward toward rider
  box(bars,inkMat,0,.045,.055,.24,.14,.055,.02).rotation.x=-.35
  face(bars,evDashMat,0,.060,.025,.20,.11,PI).rotation.x=-.35
  // Classic round chrome rearview mirrors positioned cleanly outboard of driver arms!
  for(let e of [-1,1]){
   tube(bars,chromeMat,[[e*.27,.02,.03],[e*.42,.15,.05],[e*.49,.21,.04]],.013,6)
   const mp=group(bars,e*.50,.22,.04,e*-.24)
   cyl(mp,chromeMat,0,0,0,.072,.028).rotation.x=PI/2
   cyl(mp,mirrorGlassMat,0,0,-.016,.060,.006).rotation.x=PI/2
  }

  // Prominent Outboard Twin Rear Coil-Over Shock Absorbers ("电驱减震" clearly visible from rear chase view!)
  for(let e of [-1,1]){
   bar(p,chromeMat,[e*.29,.40,-.84],[e*.30,.84,-.54],.024)
   if(detail){
    for(let k=0;k<6;k++){
     const f=(k+.5)/6
     const cy=.45+f*.34,cz=-.81+f*.24
     const coil=mesh(p,new T.TorusGeometry(.048,.015,6,14),accMat,e*.295,cy,cz)
     coil.rotation.x=PI/2-.56
    }
   }else{
    bar(p,accMat,[e*.29,.47,-.79],[e*.30,.77,-.59],.045)
   }
  }

  // Smart Zero-Clip Rear Utility:
  // - Universal chrome twin side grab-rails (|x| = 0.28) + flat lower rack + protruding LED taillight + wheel-clear EV plate
  // - Standard drivers (id !== 3 && id !== 4) get a rounded campus storage tailbox
  // - Meituan Kangaroo (id === 3) & Niulai (id === 4) get an open cargo rack -> 100% zero clip!
  for(let e of [-1,1]){
   tube(p,chromeMat,[[e*.28,.96,-.62],[e*.28,.95,-1.06],[e*.22,.93,-1.16]],.022,8)
  }
  box(p,inkMat,0,.92,-.97,.46,.042,.44,.015)
  if(id!==3&&id!==4){
   box(p,enamel,0,1.11,-.98,.46,.30,.38,.09)
   box(p,trimMat,0,1.22,-.98,.47,.07,.39,.035)
   box(p,mat(0xff2c42,true),0,1.12,-1.175,.30,.048,.02,.008)
  }else{
   for(let rz=-.82;rz>=-1.12;rz-=.15)box(p,chromeMat,0,.945,rz,.44,.020,.028,.008)
  }

  // Rear-protruding Continuous Crimson LED Taillight Bar (visible above rack!) + Rear Wheel-Clear EV Plate (z = -1.24 < -1.184 tire outer edge!)
  box(p,inkMat,0,.89,-1.18,.56,.10,.06,.02)
  box(p,mat(0xff243c,true),0,.895,-1.208,.52,.072,.028,.014)
  bar(p,inkMat,[0,.86,-1.16],[0,.74,-1.21],.028)
  box(p,inkMat,0,.72,-1.22,.38,.22,.034,.010)
  face(p,evLabel,0,.72,-1.242,.35,.195,PI)
  face(p,qrLabel,0,1.04,.848,.30,.19)
 }else{
  // === MODE 1: BUPT CAMPUS AERO-COMMUTER BIKE ("北邮潮改共享/公路单车") ===
  // Curved front & rear mudguards hugging tires cleanly in YZ plane!
  const frontMud=mesh(p,new T.TorusGeometry(radius+.034,.032,8,20,PI*.56),enamel,0,radius+.015,.838)
  frontMud.rotation.order='YXZ';frontMud.rotation.set(0,PI/2,PI*.22)
  const rearMud=mesh(p,new T.TorusGeometry(radius+.034,.032,8,20,PI*.66),enamel,0,radius+.015,-.838)
  rearMud.rotation.order='YXZ';rearMud.rotation.set(0,PI/2,PI*.12)
  if(detail){
   for(let e of [-1,1]){
    bar(p,chromeMat,[e*.095,radius,-.838],[e*.045,radius+.36,-1.18],.009)
    bar(p,chromeMat,[e*.095,radius,.838],[e*.045,radius+.36,1.15],.009)
   }
  }

  // Hydroformed sloping aluminum frame
  bar(p,enamel,[0,.429,.006],[0,seat-.04,-.233],.052)
  bar(p,enamel,[0,.435,.012],[0,1.18,.575],.068)
  bar(p,trimMat,[0,.64,.18],[0,1.06,.48],.071)
  bar(p,enamel,[0,1.05,-.20],[0,1.24,.59],.045)
  bar(p,inkMat,[0,1.06,.625],[0,1.30,.575],.074)
  // Headset collar accent rings
  cyl(p,accMat,0,1.31,.572,.052,.03)

  // Crankset + chain guard
  for(const x of [-.21,.21]){
   rim(p,accMat,.144,.024,x,.429,0)
   for(let e of [-1,1])bar(p,inkMat,[x,.429+e*.138,0],[x,.478+e*.060,-.838],.012)
  }
  if(detail){
   const guard=cyl(p,inkMat,.225,.429,0,.135,.014);guard.rotation.z=PI/2
  }

  // Ergonomic road saddle + seatpost clamp
  box(p,inkMat,0,seat-.035,-.24,.31,.115,.49,.055)
  box(p,trimMat,0,seat+.015,-.28,.26,.032,.36,.014)
  box(p,mat(0xff2c42,true),0,seat-.04,-.49,.09,.036,.025,.01)

  // Signature Open-Wire BUPT Campus Front Basket (see-through bars so textbook & milk-tea stand out!)
  const basket=group(bars,0,-.16,.27)
  box(basket,inkMat,0,-.125,0,.58,.026,.34,.008)
  // Upper colored rim rail (open inside, not a solid lid!)
  for(let e of [-1,1]){
   box(basket,enamel,e*.288,.112,0,.028,.032,.36,.01)
   box(basket,enamel,0,.112,e*.168,.60,.032,.028,.01)
   // 4 corner posts + open wire horizontal slats
   for(let s of [-1,1])box(basket,chromeMat,e*.285,0,s*.162,.020,.23,.020)
   for(const ry of [-.045,.035]){
    box(basket,chromeMat,e*.285,ry,0,.014,.014,.33)
    box(basket,chromeMat,0,ry,e*.165,.57,.014,.014)
   }
   if(detail){
    for(const rx of [-.14,0,.14])box(basket,chromeMat,rx,0,e*.165,.012,.22,.012)
   }
  }
  // Campus QR Bike Plate mounted cleanly on front lower half of basket!
  box(basket,inkMat,0,-.02,.176,.34,.20,.016,.005)
  face(basket,qrLabel,0,-.02,.186,.32,.185)

  if(detail){
   // Iconic BUPT Campus Props peeking proudly above the open-wire basket rim!
   // 1. Tilted blue-white 《通信原理》 textbook rising visibly above basket edge
   const book=group(basket,-.10,.035,-.01)
   book.rotation.set(.48,.18,-.14)
   box(book,0xf7f7f2,0,0,0,.23,.058,.28,.008)
   box(book,bookMat,0,.032,0,.236,.008,.286,.003)
   // 2. Tall iced campus milk-tea cup with dome lid & bright cyan straw peeking cleanly above rim!
   const cup=group(basket,.16,.04,.02)
   cyl(cup,cupBodyMat,0,0,0,.058,.20)
   cyl(cup,0xd48638,0,-.015,0,.050,.15)
   orb(cup,0xffffff,0,.105,0,.058,.032,.058)
   cyl(cup,0xffffff,0,.098,0,.062,.016)
   bar(cup,0x00e5ff,[.012,.09,0],[.052,.225,.018],.009)
  }

  // Glossy Brass Campus Bike Bell on right handlebar
  orb(bars,0xffd848,.19,.058,.028,.048,.040,.048)
  box(bars,inkMat,.19,.036,.028,.032,.018,.032)

  // Slender Open Tubular Rear Utility Luggage Rack (dark charcoal -> zero glare; plate mounted cleanly behind mudguard arc z = -1.24!)
  for(let e of [-1,1]){
   bar(p,inkMat,[e*.145,1.045,-.64],[e*.145,1.045,-1.14],.018)
   bar(p,chromeMat,[e*.145,1.035,-.94],[e*.105,radius,-.838],.014)
  }
  for(const rz of [-.68,-.84,-.98,-1.12])box(p,inkMat,0,1.045,rz,.31,.024,.026,.006)
  box(p,mat(0xff243c,true),0,1.07,-1.155,.22,.048,.028,.01)
  bar(p,inkMat,[0,1.04,-1.13],[0,.98,-1.22],.020)
  box(p,inkMat,0,.97,-1.225,.31,.195,.024,.008)
  face(p,qrLabel,0,.97,-1.242,.285,.175,PI)
 }

 const shield=orb(p,new T.MeshBasicMaterial({color:0x00e9ff,transparent:true,opacity:.22,depthWrite:false}),0,1.55,0,1.48,1.72,1.62)
 // Sleek dual aero boost light trails for Bike & E-Scooter
 const trailCol=[0x36ff9a,0xff8214,0x3de4ff,0xffc814,0xff3424,0xffca18][id]
 const trails=[-1,1].map(e=>{
  const tg=group(p,e*(electric?.24:.18),electric?.54:.64,-1.08)
  orb(tg,mat(trailCol,true),0,0,-.22,.065,.065,.38)
  orb(tg,mat(0xffffff,true),0,0,-.09,.042,.042,.21)
  tg.visible=false
  return tg
 })
 // Exact seatOffset (seat - 0.63) keeps head-level VFX aligned cleanly on Bike & Scooter
 const ultFx=attachUltFx(p,id,seat-.63)

 // Existing rider leg/pedal IK preserved 100%
 const legs=[]
 for(let e of [-1,1]){
  const color=[0xffbd30,0xffab23,0x242328,0xffcf00,0xdba544,0x532294][id]
  const thigh=mesh(p,cylinder,color),calf=mesh(p,cylinder,id===5?(e===1?0x532294:0x844b2c):color)
  const knee=orb(p,color,0,0,0,.102),shoe=box(p,id===5?trim:id===4?0x3a2414:ink,0,0,0,.167,.129,.293,.063)
  const crank=mesh(p,cylinder,chromeMat),pedal=box(p,accent,0,0,0,.15,.049,.129)
  pedal.visible=crank.visible=!electric
  legs.push((angle,lift)=>{
   const a=angle+(e<0?PI:0),hip=new V(.218*e,seat+.044+lift,-.13)
   const foot=electric?new V(e*.207,.469,.32):new V(e*.246,.527+.154*cos(a),.154*sin(a))
   const delta=foot.clone().sub(hip)
   const reach=Math.sqrt(Math.max(.018,.475**2-delta.lengthSq()*.25))
   knee.position.copy(hip).lerp(foot,.5).addScaledVector(new V(0,delta.z,-delta.y).normalize(),reach)
   join(thigh,hip,knee.position,.11);join(calf,knee.position,foot,.084)
   shoe.position.copy(foot);shoe.position.z+=.048
   pedal.position.copy(foot);pedal.position.y-=.091
   join(crank,new V(e*.207,.429,0),pedal.position,.024)
  })
 }

 function animate(t,lean,boost,protectedNow,jump,mood=0,wave=0,distance=0,road,ult=0,wallGap=4){
  p.position.y=jump;p.rotation.z=-lean*.21
  p.scale.setScalar((id===3&&ult>0)?1.10:1)
  shield.visible=!!protectedNow
  for(const tr of trails){tr.visible=!!boost||ult>0;tr.scale.z=(ult>0?1.35:.95)+.24*sin(t*48)}
  guy.animate(t,lean,boost,ult>0?1:mood,wave)
  ultFx.update(t,ult,wallGap)
  bars.rotation.y=(road?.steer||0)*1.7
  for(let pedal of legs)pedal(distance*1.03,road?.rider||0)
 }
 animate(0,0,false,false,0)
 return {root,p,guy,seat,radius,wheels,animate}
}
