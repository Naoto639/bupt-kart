import {T,V,PI,tau,sin,cos,abs,max,min,mix,clamp,mesh,orb,box,group,texture} from '../core/engine'

import {bell,sqrt,profile,surface,sweep,paint,complexion} from './character'
import samples from '../../assets/doujie.rgb'
const faceRows=[
 [-.49,.003,.012,.194],[-.477,.095,.126,.167],[-.435,.202,.244,.113],
 [-.37,.304,.324,.07],[-.285,.39,.393,.028],[-.19,.434,.43,.006],
 [-.066,.449,.455,0],[.07,.455,.458,-.004],[.23,.42,.423,-.02],
 [.36,.35,.35,-.032],[.484,.19,.207,-.035],[.53,.002,.004,-.037]
]
function relief(x,y){
 const side=abs(x),eye=(side-.198)/.104
 const tip=.052*bell(x/.05)*bell((y+.238)/.036)
 const bridge=.032*bell(x/.043)*bell((y+.18)/.087)
 const wing=.015*bell((side-.035)/.02)*bell((y+.249)/.018)
 const corner=(x/.118)**2
 const lip=y+.342-.019*corner
 return tip+bridge+wing+.024*bell(x/.153)*bell((y+.33)/.074)
   +bell(corner)*(.013*bell((lip-.012)/.012)+.016*bell((lip+.013)/.014))
   -.008*bell((side-.115)/.019)*bell((y+.32)/.022)
   +.021*bell((side-.247)/.105)*bell((y+.21)/.078)
   -.034*bell(eye)*bell((y+.083)/.091)
   +.048*bell(eye*1.13)*bell((y+.097)/.061)
   +.014*bell(eye)*bell((y-.019)/.046)
}
const facePaint=paint(samples,162,170,(i,j)=>{
 const x=i-80,y=j-68
 const margin=profile([[-68,2],[-50,29],[-30,51],[-16,62],[7,68],[43,70],[62,62],[81,45],[98,10]],y)[0]
 return min((margin+(x>0?10*bell((y+4)/27):0)-abs(x))/7,(j-3)/11,(165-j)/9)
})
const skin=new T.MeshPhongMaterial({color:0xffc5ac,emissive:0x673328,specular:0x281710,shininess:24})
function sculptFace(head,detail){
 const blush=new T.Color(0xff897a),peach=new T.Color(0xffc5ac)
 const eyes={value:new T.Vector2()}
 const porcelain=complexion(facePaint,eyes,.56)
 surface(head,porcelain,detail?164:60,detail?96:42,(u,v)=>{
  let a=tau*(u-.5),y=mix(-.49,.53,v)
  const [w,d,z]=profile(faceRows,y),x=w*sin(a),side=abs(x),f=max(0,cos(a))
  let col=peach.clone().lerp(blush,.48*bell((side-.266)/.102)*bell((y+.203)/.067))
  col.multiplyScalar(1-.38*(1-f)-.37*bell((y+.49)/.06)-.23*bell((y-.326)/.11))
  return [x,y,z+d*cos(a)+min(1,f*3)*relief(x,y),col,f?(80+200*x)/162:(a<0?0:1),(68-y*200)/170]
 })
 for(let sign of [-1,1]){
  const ear=group(head,sign*.447,-.192,.02,sign*.69)
  orb(ear,skin,0,0,0,.094,.109,.059)
  orb(ear,0xf59c83,0,.001,.021,.067,.076,.043)
  orb(ear,skin,-sign*.016,-.018,.036,.037,.049,.032)
  if(detail)sweep(ear,skin,[[sign*.018,-.051,.048],[sign*.049,.002,.049],[sign*.026,.056,.046],[0,.063,.043],[-sign*.035,.03,.042]],t=>.014*sin(PI*t),1,17,7)
 }
 return eyes
}
// The two edges leave the parting at different angles. The right one tucks behind the ear.
// height, horizontal and sagittal radii, left and right boundary angles, centre offset
const cut=[
 [-.513,.50,.48,-.58,1.88,0],[-.494,.516,.493,-.57,1.85,0],
 [-.36,.548,.54,-.564,1.8,-.009],[-.194,.558,.566,-.566,1.68,-.014],
 [-.085,.564,.591,-.586,1.32,-.014],[.038,.553,.593,-.519,.89,-.013],
 [.152,.534,.57,-.392,.647,-.011],[.258,.516,.549,-.135,.429,-.007],
 [.326,.479,.499,.277,.277,0],[.41,.425,.443,.277,.277,.012],
 [.508,.325,.344,.277,.277,.038],[.583,.188,.204,.277,.277,.067],
 [.605,.105,.116,.277,.277,.084],[.615,0,0,.277,.277,.096]
]
const strands=texture(1024,256,(g,w,h)=>{
 for(let i=0;i<w;i++){
  let val=Math.round(221+9*sin(i*.25)+14*sin(17.07*i)+10*sin(i*.072)+8*sin(i*.047))
  g.fillStyle='rgb('+[val,val,val].join(',')+')';g.fillRect(i,0,1,h)
 }
})
const satin=new T.MeshPhongMaterial({map:strands,vertexColors:true,specular:0x372e2b,shininess:23,side:T.DoubleSide,emissive:0x170d0b})
function bob(parent,detail){
 const hair=group(parent),segments=detail?112:38,rows=detail?58:26
 const fall=v=>v*(.5+.5*v)
 for(const side of [-1,1]){
  // The longitudinal grooves change direction as the hair falls around the temple.
  function lock(u,v,thickness=0){
   const y=mix(.615,-.513,v)
   const [w,d,l,r,cx]=profile(cut,y)
   let a=mix(y>=.326?.277:(side<0?l:r),side*PI,u)
   let bend=sin(u*PI)*sin(PI*v),s=u+.025*bend
   a+=side*(.13*bend+.019*sin(12*u)*v*sin(PI*u))
   let part=bell(u/.022),ridge=.009*sin(36*s+.6)+.003*sin(101*s)+.002*cos(157*s)
   let offset=(ridge-.012*part+.025*bell((u-.056)/.06))*sin(v*PI)**.5*(1-u)-thickness
   let x=cx+(w+offset)*sin(a),z=-.055+(d+offset)*cos(a)
   let h=y+(.008*cos(11*s)+.002*sin(127*s)-.012*side*(1-u)*sin(PI*u))*v**7
   h+=.022*bell((u-.064)/.047)*bell((v-.16)/.167)
   const col=new T.Color(0x4e382e).lerp(new T.Color(0x32241e),.36+.16*cos(33*s)+.11*cos(99*s))
   const sheen=bell((v-.33-.067*sin(5*u))/.112)
   col.multiplyScalar((1+.52*sheen+.22*bell((v-.75)/.185)-.34*part-.39*v**8)*(thickness?.52:1))
   return [x,h,z,col,s,1-v]
  }
  surface(hair,satin,segments,rows,(u,v)=>lock(u,fall(v)),side>0)
  // Rolled-under ends and a solid inner edge at the temples.
  surface(hair,satin,segments,5,(u,v)=>{
   let p=lock(u,1,.12*v);p[1]+=.026*v-.019*sin(PI*v);return p
  })
  surface(hair,satin,rows,5,(u,v)=>{
   let p=lock(0,fall(u),.07*v);p[1]-=.008*sin(PI*v);return p
  })
 }
 orb(hair,0x35201c,0,-.17,-.207,.482,.405,.38)
 return hair
}
const knit=texture(256,256,(g,w,h)=>{
 g.fillStyle='#dadada';g.fillRect(0,0,w,h)
 for(let i=0;i<w;i+=8)for(let j=0;j<h;j+=8){
  g.strokeStyle='#ffffff';g.lineWidth=2
  g.beginPath();g.moveTo(i,j);g.lineTo(i+4,j+6);g.lineTo(i+8,j);g.stroke()
 }
})
knit.wrapS=knit.wrapT=T.RepeatWrapping
knit.repeat.set(3,2)
const wool=new T.MeshPhongMaterial({color:0x393537,map:knit,shininess:10,specular:0x141315})
const red=new T.MeshPhongMaterial({color:0xd91218,map:knit,emissive:0x2b0102,specular:0x391214,shininess:12})
function outfit(body,detail,riding){
 orb(body,wool,0,.4,0,.341,.465,.254)
 orb(body,wool,0,.685,0,.381,.213,.241)
 orb(body,skin,0,.91,0,.167,.232,.156)
 for(let s of [-1,1]){
  if(!riding)sweep(body,wool,[[s*.135,.03,-.088],[s*.201,.152,.358],[s*.201,.05,.519],[s*.215,.02,.74]],t=>.16-.068*t)
  if(!riding)box(body,0x201e20,s*.219,.05,.732,.197,.17,.3,.076)
  sweep(body,wool,[[s*.222,.749,0],[s*.344,.686,.056],[s*.416,.403,.204],[s*.376,.39,.441],[s*.311,.409,.578]],
    t=>.133-.059*t+.013*sin(PI*t)+.006*sin(37*t),1,30)
  sweep(body,0x29262a,[[s*.334,.405,.51],[s*.309,.414,.578]],.091,1,4)
  orb(body,skin,s*.296,.415,.632,.081,.084,.088)
  orb(body,skin,s*.242,.459,.647,.039,.056,.044)
  if(detail)for(let j=0;j<4;j++)orb(body,skin,s*(.291+.006*sin(j)),.36+.035*j,.696,.057,.023,.036)
 }
 // Two hanging panels, finished with ribbed hems.
 const tails=group(body,0,.8,.23)
 for(let s of [-1,1]){
  const end=group(tails,s*.056,0,s*.026)
  end.rotation.z=s>0?.19:-.035;end.rotation.x=-.147
  box(end,red,0,-.197,0,.157,.427,.063,.03)
  if(detail)for(let j=-5;j<=5;j++)box(end,red,j*.013,-.405,.004,.012,.058,.056,.005)
 }
 for(let j=0;j<3;j++){
  surface(body,red,detail?68:34,detail?18:10,(u,v)=>{
   const a=tau*u,b=tau*v,r=.078+.009*sin(4*a+j)+.012*cos(3*b+2*a)
   const w=.261-.015*j+r*cos(b)
   let y=.816+j*.078+r*sin(b)+.014*cos(2*a+j)-.076*max(0,cos(a))**3+(j===1?.04:-.032)*sin(a)
   return [w*sin(a),y,(w+.013)*cos(a)]
  })
 }
 sweep(body,red,[[-.201,.692,.211],[-.108,.733,.294],[.091,.814,.298],[.245,.888,.177]],
  t=>.044+.021*sin(PI*t),1,28)
 return tails
}
export function doujie(parent,detail,riding){
 const body=group(parent,0,.63,-.155),head=group(body,0,1.509,.024)
 const tails=outfit(body,detail,riding),eyes=sculptFace(head,detail),hair=bob(head,detail)
 function animate(t,lean,boost,pose,greet){
  const blink=clamp((.092-abs(t%3.83-2.75))/.062,0,1)
  head.rotation.set(.022*sin(t*2.4)+.084*boost+.09*pose,.18*lean+.334*greet+.217*pose,-.117*lean-.096*greet+.09*pose,'YXZ')
  head.position.y=1.509+.009*sin(t*3.1)-.023*pose
  hair.rotation.z=.017*lean+.009*sin(t*3)
  tails.rotation.x=-.035-.024*sin(t*4)-(boost?.11:0)
  eyes.value.set(blink,max(pose,blink))
 }
 return {body,head,animate}
}
