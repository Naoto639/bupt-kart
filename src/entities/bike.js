import {T,V,PI,tau,cos,sin,group,mesh,orb,box,face,sign,mat,floor,texture} from '../core/engine'
import {rider,liveries,kart} from './kart'
import {attachUltFx} from './bupt-drivers'

const shade=texture(64,128,g=>{
 let a=g.createRadialGradient(32,64,0,32,64,32)
 a.addColorStop(0,'#101124aa');a.addColorStop(1,'#13162e00')
 g.scale(1,2);g.translate(0,-32);g.fillStyle=a;g.fillRect(0,32,64,64)
})
const axis=new V(0,1,0),cylinder=new T.CylinderGeometry(1,1,1,10)
cylinder.userData.shared=true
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
 const ring=mesh(p,new T.TorusGeometry(r,t,8,40),c,x,y,z)
 ring.rotation.y=PI/2;return ring
}

export function vehicle(parent,id,detail=true,mode=0){
 if(!mode)return kart(parent,id,detail)
 const electric=mode===2,[paint,trim,ink,accent,num,plate]=liveries[id]
 const enamel=new T.MeshPhongMaterial({color:paint,specular:0x737373,shininess:32})
 const metal=0xcad3dd,root=group(parent),p=group(root),guy=rider(p,id,detail,true)
 const seat=electric?1.035:1.184,radius=electric?.346:.478,wheels=[]
 guy.body.position.y=seat
 floor(root,new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),0,.148,0,1.63,3.43)
 for(let e of [-1,1]){
  const w=group(p,0,radius+.015,e*.838);wheels.push(w)
  rim(w,0x151729,radius-(electric?.088:.056),electric?.088:.056,0,0,0)
  rim(w,enamel,radius-(electric?.16:.107),.031,0,0,0)
  rim(w,trim,radius-(electric?.146:.084),.012,0,0,0)
  bar(w,metal,[-.142,0,0],[.142,0,0],.069)
  for(let i=0;i<(detail?14:6);i++){
   let a=tau*i/(detail?14:6),r=radius-(electric?.145:.095)
   bar(w,i===0?accent:metal,[0,0,0],[0,sin(a)*r,cos(a)*r],electric?.026:.008)
  }
  bar(p,ink,[e*.106,radius,.838],[e*.106,1.06,.619],.031)
  bar(p,enamel,[e*.106,radius,.838],[e*.106,.757,.741],.049)
  bar(p,enamel,[e*.106,radius,-.838],[0,seat-.13,-.224],.035)
  bar(p,trim,[e*.106,radius,-.838],[0,.423,0],.031)
 }
 const pivot=seat+.421
 bar(p,ink,[0,.856,.685],[0,pivot,.566],.041)
 const bars=group(p,0,pivot,.509)
 bar(bars,metal,[-.429,0,0],[.429,0,0],.032)
 for(let e of [-1,1])bar(bars,ink,[e*.22,0,0],[e*.435,0,0],.052)
 box(p,ink,0,seat-.036,-.248,electric?.56:.366,.151,electric?.839:.48,.074)
 const label=mat(sign(num,'#14152a',plate,128,96))
 if(electric){
  box(p,enamel,0,.689,-.363,.615,.548,1.003,.18)
  box(p,trim,0,.78,-.377,.622,.119,.993,.054)
  box(p,ink,0,.335,.174,.599,.133,1.056,.056)
  box(p,enamel,0,.861,.693,.618,.958,.255,.12).rotation.x=-.178
  box(p,trim,0,.922,.823,.198,.653,.022,.01).rotation.x=-.178
  box(p,enamel,0,pivot-.07,.653,.82,.312,.261,.116)
  box(p,mat(0xfff5bd,true),0,pivot-.058,.798,.412,.175,.067,.033)
  box(p,0xff2920,0,.835,-.881,.48,.114,.067,.032)
  face(p,label,0,1.052,.848,.295,.213)
  face(p,label,0,.653,-.901,.294,.216,PI)
 }else{
  bar(p,enamel,[0,.429,.006],[0,seat,-.233],.06)
  bar(p,enamel,[0,.427,.003],[0,1.15,.596],.069)
  bar(p,enamel,[0,1.016,-.19],[0,1.182,.607],.046)
  bar(p,trim,[0,1.064,-.052],[0,1.137,.277],.048)
  bar(p,ink,[0,1.039,.635],[0,1.25,.59],.078)
  for(const x of [-.21,.21]){
   rim(p,accent,.142,.025,x,.429,0)
   for(let e of [-1,1])bar(p,ink,[x,.429+e*.14,0],[x,.478+e*.061,-.838],.012)
  }
  const basket=group(bars,0,-.15,.27)
  box(basket,ink,0,-.12,0,.58,.038,.34,.01)
  for(let e of [-1,1]){
   box(basket,metal,e*.28,0,0,.032,.25,.34)
   box(basket,metal,0,0,e*.16,.58,.25,.032)
  }
  box(basket,enamel,0,.115,0,.60,.042,.36,.01)
  face(basket,label,0,0,.185,.32,.21)
  orb(bars,0xffe45c,.17,.065,.02,.052,.042,.052)
  box(p,trim,0,.996,-.824,.402,.079,.533,.035)
  face(p,label,0,.86,-1.08,.311,.232,PI)
 }
 const shield=orb(p,new T.MeshBasicMaterial({color:0x00e9ff,transparent:true,opacity:.22,depthWrite:false}),0,1.55,0,1.48,1.72,1.62)
 // Sleek dual aero boost light trails for Bike & E-Scooter (matches Kart exhaust flame excitement!)
 const trailCol=[0x36ff9a,0xff8214,0x3de4ff,0xffc814,0xff3424,0xffca18][id]
 const trails=[-1,1].map(e=>{
  const tg=group(p,e*(electric?.24:.18),electric?.54:.64,-1.08)
  orb(tg,mat(trailCol,true),0,0,-.22,.065,.065,.36)
  orb(tg,mat(0xffffff,true),0,0,-.09,.042,.042,.20)
  tg.visible=false
  return tg
 })
 // Pass exact seatOffset (seat - 0.63) so head-level VFX (countdown pill, stock ticker, Ha sprites, Mamba 24 badge) NEVER clip rider's head on Bike or Scooter!
 const ultFx=attachUltFx(p,id,seat-.63)
 const legs=[]
 for(let e of [-1,1]){
  const color=[0xffbd30,0xffab23,0x242328,0xffcf00,0xdba544,0x532294][id]
  const thigh=mesh(p,cylinder,color),calf=mesh(p,cylinder,id===5?(e===1?0x532294:0x844b2c):color)
  const knee=orb(p,color,0,0,0,.102),shoe=box(p,id===5?trim:id===4?0x3a2414:ink,0,0,0,.167,.129,.293,.063)
  const crank=mesh(p,cylinder,metal),pedal=box(p,accent,0,0,0,.15,.049,.129)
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
