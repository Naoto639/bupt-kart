import {Reflector} from 'three/addons/objects/Reflector.js'
import {T,V,PI,tau,cos,sin,atan2,hypot,min,max,abs,clamp,random as R,reset,group,box,orb,cyl,mesh,mat,texture,face,floor,sign,instancer,maps} from '../core/engine'
import {createSkyMaterial,bakeCampusShade,applyShadeToMaterial,createFoliageBaker,createFireworksSystem} from './campus-art'
import {createFacadeMaterials,masonryBox,buildWestGate,buildJiaoYi,buildShaheLibrary,buildJiaziBell,buildMaoPlaza,buildShaheSouthGate,buildJiaoSan,buildFutureLibrary,buildBuptGym} from './landmarks'
import {encodeQr} from '../ui/qr'
import {buildCampusLife} from './campus-life'

function stadium(p,x,z,w,d,angle=0){
 const q=group(p,x,.02,z,angle)
 const trackTex=texture(512,512,(g,W,H)=>{
  g.fillStyle='#729c42';g.fillRect(0,0,W,H)
  const pad=22,r=W/2-pad
  g.fillStyle='#c94a38'
  g.beginPath();g.roundRect(pad,pad,W-pad*2,H-pad*2,r);g.fill()
  g.strokeStyle='#ffffffaa';g.lineWidth=3
  for(let i=0;i<5;i++){
   const o=pad+10+i*12
   g.beginPath();g.roundRect(o,o,W-o*2,H-o*2,Math.max(20,r-10-i*12));g.stroke()
  }
  const inPad=pad+72
  g.fillStyle='#57993c'
  g.beginPath();g.roundRect(inPad,inPad,W-inPad*2,H-inPad*2,Math.max(18,r-72));g.fill()
  g.fillStyle='#63a945'
  for(let y=inPad+10;y<H-inPad-10;y+=28)g.fillRect(inPad+18,y,W-(inPad+18)*2,14)
  g.strokeStyle='#fff';g.lineWidth=4
  g.strokeRect(inPad+22,inPad+28,W-(inPad+22)*2,H-(inPad+28)*2)
  g.beginPath();g.moveTo(inPad+22,H/2);g.lineTo(W-inPad-22,H/2);g.stroke()
  g.beginPath();g.arc(W/2,H/2,36,0,PI*2);g.stroke()
 })
 floor(q,trackTex,0,.04,0,w,d)
 box(q,0xe8e4db,-w*.46,2.8,0,5.2,5.6,d*.55)
 box(q,0x0b2d6b,-w*.46,6.1,0,6.6,.7,d*.56)
}

function makeCourtTex(){
 return texture(256,256,(g,w,h)=>{
  g.fillStyle='#2a7b6f';g.fillRect(0,0,w,h)
  g.fillStyle='#2e6ba8';g.fillRect(14,14,w-28,h-28)
  g.strokeStyle='#ffffffdd';g.lineWidth=4
  g.strokeRect(14,14,w-28,h-28)
  g.beginPath();g.moveTo(14,h/2);g.lineTo(w-14,h/2);g.stroke()
  g.beginPath();g.arc(w/2,h/2,26,0,PI*2);g.stroke()
  g.strokeRect(w/2-34,14,68,52);g.strokeRect(w/2-34,h-66,68,52)
 })
}

function architecture(p,mp,sh,nt,add,heroBoxes){
 let bellRig=null
 const {mats:facMats,roof:roofMat}=createFacadeMaterials(nt)
 const navy=nt?0x112b6e:0x0b2d6b,stone=nt?0x3a4663:0xeeeae0,cream=nt?0x465270:0xf6f1e4

 function building(x,z,w,d,h,a,kind,label='',rich=false,roofCol=0){
  heroBoxes.push([x,z,w,d,a])
  let q=group(p,x,0,z,a)
  // World-scale masonry UV: brick courses & windows stay physically uniform on all 4 walls!
  masonryBox(q,facMats[kind],roofMat,0,h/2,0,w,h,d,4.6,4.1)
  box(q,nt?0x262e42:0xb8b2a6,0,.55,0,w+.5,1.1,d+.5)
  box(q,stone,0,h+.35,0,w+.8,.7,d+.8)
  if(roofCol)box(q,roofCol,0,h+1.1,0,w*.86,1.1,d*.82)
  if(nt&&rich)box(q,mat(sh?0x38f2ff:0xffd84a,true),0,h+.82,0,w+.95,.22,d+.95)
  if(rich){
   for(let e of [-1,1]){
    for(let i=-w/2;i<=w/2+.1;i+=w/max(2,Math.ceil(w/10)))box(q,stone,i,h*.5,e*d*.5,.72,h,.72)
    box(q,cream,0,4.2,e*d*.5,w+.7,.55,1.1)
    box(q,cream,0,h-.3,e*d*.5,w+.8,.55,1.1)
   }
  }
  if(label){
   const bg=nt?'#08163a':(sh?'#0b2d6b':'#0d326e'),fg=nt?'#52f5ff':'#ffefaa'
   for(let e of [-1,1])face(q,mat(sign(label,fg,bg,512,112),nt),0,min(h-1.2,7.2),e*(d/2+.58),min(16,w*.68),2.35,e===1?0:PI)
  }
  return q
 }

 // Real outdoor basketball & tennis courts from OSM
 const courtTex=makeCourtTex()
 for(const [cx,cz,cw,cd] of (mp.courts||[])){
  floor(p,courtTex,cx,.04,cz,cw,cd)
 }

 if(!sh){
  // === XITUCHENG REAL INTERIOR LANDMARKS ===
  // 1. Handcrafted 北邮西门牌坊 (-242, 46)
  buildWestGate(p,heroBoxes,nt)

  // 2. Handcrafted 毛主席像中心花园广场 (-107, 63) right beside the West Gate central axis!
  buildMaoPlaza(p,heroBoxes,nt)

  // 3. 校训石 ("厚德博学 敬业乐群") at (-176, 62) facing West Gate axis
  const motto=group(p,-176,0,62,PI)
  box(motto,0xcfc8b8,0,1.7,0,8.4,3.4,1.3,.25)
  face(motto,sign('厚德博学  敬业乐群','#b2261e','#d7d0c0',512,110),0,1.9,.68,7.4,1.65,0)

  // 4. Handcrafted 教一楼 (-9, -39)
  buildJiaoYi(p,facMats,roofMat,heroBoxes,nt)

  // 5. Handcrafted 未来学习大楼 / 原老图书馆 (25, 34) + 音乐喷泉 (-24, 42)
  buildFutureLibrary(p,facMats,roofMat,heroBoxes,nt)
  // Music fountain plaza (-24, 42) (static basin here; animated water jets added in scenery!)
  floor(p,0xd9d2c4,-24,.03,42,32,28)
  cyl(p,0xdad4c6,-24,.35,42,7.8,.7)
  cyl(p,0x3bc8e6,-24,.72,42,6.8,.18)

  // 5b. 北邮麦当劳大金拱门 M 标志塔 (-48, -227 rooftop) & 物美超市标志 (-23, -232 rooftop)
  const mcd=group(p,-48,10.5,-227,0)
  box(mcd,0xd9201c,0,2.2,0,7.2,4.4,2.2,.25)
  const goldArch=mat(0xffcb18,true)
  for(const e of [-1,1]){
   const arc=mesh(mcd,new T.TorusGeometry(1.45,.34,10,20,PI),goldArch,e*1.38,2.2,1.18)
   arc.scale.set(.95,1.45,1)
   const arcB=mesh(mcd,new T.TorusGeometry(1.45,.34,10,20,PI),goldArch,e*1.38,2.2,-1.18)
   arcB.scale.set(.95,1.45,1)
  }
  for(const e of [-1,1])face(mcd,sign('麦当劳 McDonald\'s','#ffdf28','#c81c18',512,96),0,.55,e*1.16,6.4,1.2,e>0?0:PI)
  const wum=group(p,-23,10.5,-232,0)
  box(wum,0x0d5bb8,0,1.6,0,8.2,3.0,1.6,.2)
  for(const e of [-1,1])face(wum,sign('物美超市 WUMART','#ffef55','#0d5bb8',512,96),0,1.6,e*.85,7.4,1.8,e>0?0:PI)

  // 6. 时光广场 (-52, -104) paved campus square with clock sculpture
  floor(p,0xdad4c6,-52,.03,-104,24,26)
  const sg=group(p,-52,0,-104,0)
  cyl(sg,0x14458a,0,3.2,0,.45,6.4);orb(sg,0xffdf28,0,6.8,0,1.2)

  // 7. Handcrafted 教三楼 (-139, 134) & 教四楼 (-152, -39)
  buildJiaoSan(p,facMats,roofMat,heroBoxes,nt)
  building(-152,-39,112,36,23,0,0,'教四楼',true,0x7d3a2f)

  // 8. 科学会堂 (76, 28) & Handcrafted 北邮体育馆 (158, -40) & 12层新科研楼 (73, -286) & 红色田径场 (174, 107)
  const hall=building(76,28,36,52,18,0,1,'科学会堂',true,navy)
  box(hall,0xf4f0e8,0,19.8,0,26,3.2,40,.6)
  buildBuptGym(p,facMats,roofMat,heroBoxes,nt)
  const sci=building(73,-286,62,56,42,0,1,'新科研楼',true,navy)
  box(sci,0x1c4a82,0,44.5,0,42,4.5,36)
  stadium(p,174,107,88,156,0)
 }else{
  // === SHAHE HERO LANDMARKS ===
  // 1. Handcrafted 沙河图书馆 (172, -240)
  buildShaheLibrary(p,facMats,roofMat,heroBoxes,nt)

  const comp=building(218,-120,118,86,25,.28,1,'教学实验综合楼',true,0x1a4478)
  box(comp,0xf2eee6,0,26.5,0,108,2.2,26)

  building(78,-48,98,84,22,.32,0,'公共教学楼',true,0x7a392e)

  // 2. Handcrafted 甲子钟亭 (-185, -74)
  bellRig=buildJiaziBell(p,heroBoxes,nt)

  // Real scannable QR Code Plaza pointing to BUPT Kart online play URL!
  const qrData=encodeQr('https://naoto639.github.io/bupt-kart/')
  const qr=texture(512,512,g=>{
   const pad=2,tot=qrData.size+pad*2,cell=512/tot
   g.fillStyle=nt?'#081430':'#ece8de';g.fillRect(0,0,512,512)
   g.fillStyle=nt?'#48f5ff':'#0b2454'
   for(let r=0;r<qrData.size;r++)for(let c=0;c<qrData.size;c++){
    if(qrData.modules[r][c])g.fillRect((c+pad)*cell,(r+pad)*cell,Math.ceil(cell),Math.ceil(cell))
   }
  })
  floor(p,mat(qr,nt),8,.05,-208,34,34,.32)
  // Stylish photo-check-in placard at plaza north-east corner (well clear of track!)
  const qrSign=group(p,22,0,-220,.32)
  for(const e of [-1,1])cyl(qrSign,0x203a68,e*2.4,1.6,0,.11,3.2)
  box(qrSign,navy,0,2.85,0,5.4,1.35,.22,.05)
  for(const e of [-1,1])face(qrSign,mat(sign('扫码打卡 / 沙河二维码广场',nt?'#52f5ff':'#ffdf28',nt?'#061436':'#0b2d6b',512,112),nt),0,2.85,e*.13,5.0,1.05,e>0?0:PI)

  // 3. Handcrafted 沙河校区南门 (264, 214)
  buildShaheSouthGate(p,heroBoxes,nt)

  stadium(p,-311,-163,108,186,.34)
 }

 // Procedural real OSM campus buildings
 for(let [id,name,n,pts] of mp.buildings){
  let edges=pts.slice(1).map(([x,z],i)=>[x-pts[i][0],z-pts[i][1]]).sort((a,b)=>hypot(...b)-hypot(...a))
  let a=atan2(-edges[0][1],edges[0][0])
  let X=pts.map(([x,z])=>x*cos(a)-z*sin(a)),Z=pts.map(([x,z])=>x*sin(a)+z*cos(a))
  let u=(min(...X)+max(...X))/2,v=(min(...Z)+max(...Z))/2
  let w=max(...X)-min(...X),d=max(...Z)-min(...Z)
  let x=u*cos(a)+v*sin(a),z=v*cos(a)-u*sin(a)
  if(w<7||d<6||w>185||d>160)continue
  let kind=sh?(R()<.55?1:2):(/教[一二]|公寓/.test(name)?0:/楼|馆|中心/.test(name)&&R()<.45?1:2)
  let rich=!!name&&w>24
  let shortName=name.length>10?name.slice(0,10):name
  building(x,z,w-.8,d-.8,min(11,max(2,n))*3.5,a,kind,shortName,rich,rich?(sh?navy:0x7e3a2f):0)
 }
 return {bellRig}
}

export function scenery(scene,c,onFireworkBurst=null){
 reset()
 const {at,width:W,length:L}=c,sh=c.campus===1,nt=!!c.night,mp=maps[c.campus],p=group(scene),{add,bake}=instancer(p)
 const foliage=createFoliageBaker(p,nt)
 const heroBoxes=[],treeSpots=[]
 const sky=createSkyMaterial(sh,nt)
 let dome=mesh(p,new T.SphereGeometry(1180,32,18),sky)
 const baseFogHex=nt?(sh?0x11183b:0x0c1836):(sh?0xfed5a8:0xcbeafa)
 const baseFogDens=nt?.00205:(sh?.00165:.00185)
 scene.fog=new T.FogExp2(baseFogHex,baseFogDens)
 scene.add(new T.HemisphereLight(nt?0x6688cc:(sh?0xffeadf:0xfffaf2),nt?0x241d42:(sh?0x9d94b2:0xb8c2d6),nt?1.25:1.65))
 let sun=new T.DirectionalLight(nt?(sh?0xa8c8ff:0xb4d2ff):(sh?0xffb878:0xfff0d0),nt?1.35:(sh?2.35:2.25))
 scene.add(sun,sun.target)
 sun.position.set(sh?-240:-160,sh?240:330,sh?280:-60)
 sun.target.position.set(sh?80:-40,0,sh?-60:-60)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 let sr=sh?450:320
 Object.assign(sun.shadow.camera,{left:-sr,right:sr,top:sr,bottom:-sr,near:10,far:1050})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00035;sun.shadow.normalBias=.1;sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true

 // Studio-style showcase key & cyan rim lights (enabled ONLY in menu & victory podium -> zero race cost!)
 const showcaseRig=group(p)
 const scKey=new T.PointLight(0xfff1dc,nt?16:7.5,12,2),scRim=new T.PointLight(0x52ecff,nt?14:6.5,11,2)
 scKey.position.set(2.3,3.1,2.9);scRim.position.set(-2.6,2.2,-2.2)
 showcaseRig.add(scKey,scRim);showcaseRig.visible=false

 let grass=texture(512,512,g=>{
  g.fillStyle=nt?'#192b28':(sh?'#7da348':'#7aa446');g.fillRect(0,0,512,512)
  for(let j=0;j<55000;j++){
   g.fillStyle=nt?['#12222088','#1d3a3666','#1a2c3877','#223d3266','#2a365055'][j%5]:['#4c722288','#e9c74a66','#6c963877','#507e2a66','#f2b72b55'][j%5]
   g.fillRect(R()*512,R()*512,1+R()*4,1+R()*4)
  }
 })
 grass.wrapS=grass.wrapT=T.RepeatWrapping;grass.repeat.set(240,240);grass.anisotropy=4
 const grassMat=new T.MeshLambertMaterial({map:grass})
 let ground=floor(p,grassMat,0,-.18,0,2600,2600);ground.receiveShadow=true

 let water=null
 if(mp.lake.length){
  const waterShapes=mp.lake.map(pts=>{
   const cx=pts.reduce((a,p)=>a+p[0],0)/pts.length,cz=pts.reduce((a,p)=>a+p[1],0)/pts.length
   return new T.Shape(pts.map(([x,z])=>new T.Vector2(cx+(x-cx)*1.16,-(cz+(z-cz)*1.16))))
  })
  const rs=Reflector.ReflectorShader
  water=new Reflector(new T.ShapeGeometry(waterShapes),{
   textureWidth:768,textureHeight:384,multisample:0,clipBias:.0001,
   shader:{
    uniforms:{...rs.uniforms,time:{value:0},blue:{value:new T.Color(nt?0x0b1f44:0x288fa6)}},
    vertexShader:'varying vec2 pos;'+rs.vertexShader.replace('vUv =','pos=position.xy;vUv ='),
    fragmentShader:`uniform float time;uniform vec3 blue;uniform sampler2D tDiffuse;varying vec2 pos;varying vec4 vUv;
    void main(){
     float w=sin(pos.x*4.+sin(pos.y*1.6+time)*2.+time)+sin(pos.y*6.-time+sin(pos.x*1.5))+sin(pos.y*4.+pos.x+time);
     vec2 uv=vUv.xy/vUv.w+vec2(.0011*w,.0028*w);
     vec3 col=mix(blue,texture2D(tDiffuse,uv).rgb,${nt?'.74':'.58'})+w*.016+smoothstep(2.55,2.98,w)*${nt?'.35':'.5'};
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
    }`
   }
  })
  water.rotation.x=-PI/2;water.position.y=-.02;p.add(water)
 }

 function inLake(x,z){
  return mp.lake.some(poly=>{
   let inside=false
   for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    let [a,b]=poly[i],[u,v]=poly[j]
    if((b>z)!=(v>z)&&x<(u-a)*(z-b)/(v-b)+a)inside=!inside
   }
   return inside
  })
 }
 function inStadiumOrCourt(x,z){
  if(!sh&&x>122&&x<226&&z>22&&z<192)return true
  if(sh&&x>-385&&x<-235&&z>-275&&z<-55)return true
  for(const [cx,cz,cw,cd] of (mp.courts||[]))if(abs(x-cx)<cw*.55&&abs(z-cz)<cd*.55)return true
  return false
 }

 // Crisp FULL internal campus road network rendered clearly above grass (y = -0.05)
 for(let [w,pts] of mp.roads)for(let i=1;i<pts.length;i++){
  let [x,z]=pts[i-1],[u,v]=pts[i]
  add('box',nt?(w<=2.8?0x2b3650:0x1b2236):(w<=2.8?0xd4cab8:w>=7?0x575d66:0x7c838e),(x+u)/2,-.07,(z+v)/2,w,.09,hypot(u-x,v-z)+.6,atan2(u-x,v-z))
 }

 const {bellRig}=architecture(p,mp,sh,nt,add,heroBoxes)
 let bellRingTimer=0

 for(let j=0;j<42;j++){
  let a=tau*j/42,r=680+R()*190,x=sin(a)*r,z=cos(a)*r
  if(j%3===0)add('soft',nt?0x111a38:(sh?0x6e6c88:0x5f88a2),x,-48,z,210,115+R()*110,165,a)
  else add('box',nt?0x162244:(sh?0x7b7892:0x8da6bc),x,22+R()*24,z,28+R()*24,55+R()*55,28+R()*24,a)
 }

 function ginkgo(x,z,h){
  treeSpots.push([x,z,h*.44])
  add('pole',0x665140,x,h*.36,z,.24,h*.72,.24)
  for(let b=0;b<2;b++){
   const ba=b*PI+R()*1.2
   add('pole',0x6f5946,x+sin(ba)*.65,h*.64,z+cos(ba)*.65,.12,h*.34,.12,ba,.42,0)
  }
  const cols=[0xf7c928,0xffdc42,0xebb01e,0xffe46b,0xdf9f18]
  for(let i=0;i<5;i++){
   const ang=i*2.4+R()*.5,off=i<4?h*.16:0,rad=h*(i<4?.56:.46),sy=h*(i<4?.34:.30)
   const y=max(2.6+sy*.48,h*(.58+i*.10))
   foliage.push('ginkgo',cols[i%5],x+sin(ang)*off,y,z+cos(ang)*off,rad,sy,rad,ang)
  }
 }
 function scholarTree(x,z,h){
  treeSpots.push([x,z,h*.48])
  add('pole',0x5e4736,x,h*.35,z,.30,h*.70,.30)
  for(let b=0;b<3;b++){
   const ba=b*tau/3+R()*.6
   add('pole',0x68503d,x+sin(ba)*.85,h*.62,z+cos(ba)*.85,.14,h*.36,.14,ba,.48,0)
  }
  const cols=[0x3a7d34,0x52953a,0x6ea63c,0x89ae38,0xc4b034,0x458438]
  for(let i=0;i<5;i++){
   const a=i*2.3+R()*.4,d=i<4?h*.22:0,rad=h*(i<4?.58:.50),sy=h*.38
   const y=max(2.6+sy*.48,h*(i<4?.68+R()*.14:.94))
   foliage.push('scholar',cols[i%6],x+sin(a)*d,y,z+cos(a)*d,rad,sy,rad,a)
  }
 }
 function pine(x,z,h){
  treeSpots.push([x,z,h*.36])
  add('pole',0x5a3f2d,x,h*.32,z,.22,h*.64,.22)
  const cols=[0x1d5b36,0x276e42,0x1f5434,0x2f7948]
  for(let i=0;i<4;i++){
   const rad=h*(.46-i*.065),sy=h*.28
   const y=max(2.6+sy*.48,h*(.52+i*.15))
   foliage.push('pine',cols[i],x,y,z,rad,sy,rad,i*1.1)
  }
 }

 for(let i=0;i<(sh?560:340);i++){
  let x=(sh?40:-20)+(R()-.5)*(sh?1100:620),z=(sh?-60:-60)+(R()-.5)*(sh?800:660)
  if(inLake(x,z)||inStadiumOrCourt(x,z)||c.pts.some((v,k)=>k%5===0&&hypot(v.x-x,v.z-z)<W+8.5))continue
  if(!sh&&x>-130&&x<40&&z>18&&z<85)continue // Keep Mao Statue & Fountain central squares crisp & open!
  const pick=R()
  if(pick<.45)ginkgo(x,z,7+R()*6)
  else if(pick<.80)scholarTree(x,z,7+R()*7)
  else pine(x,z,6+R()*5)
 }

 for(let s=0;s<L;s+=5)for(let e of [-1,1]){
  let v=at(s,e*(W+4.6+R()*1.8)),{x,z}=v
  if(inLake(x,z)||inStadiumOrCourt(x,z)||c.pts.some((pt,k)=>k%5===0&&hypot(pt.x-x,pt.z-z)<W+3.6))continue
  if(!sh&&x>-126&&x<-88&&z>46&&z<78)continue // Clear sightline to Mao Statue!
  if(s%15===0){
   const golden=(!sh&&(s>1100||s<160))||(sh&&s%30===0)
   if(golden||R()<.55)ginkgo(x,z,7.5+R()*3.8)
   else if(R()<.72)scholarTree(x,z,8+R()*3.5)
   else pine(x,z,6.5+R()*3)
  }
  if(R()<.42)add('low',R()<.55?0x5d8f34:0xdba82a,x,.46,z,1.7,.76,2.6,v.angle)
 }

 // Shahe Sunset & Moonlit Causeway glowing streetlamps (auto-mapped for forward OR reverse + riding bridge elevation!)
 if(sh){
  const sA=c.reverse?Math.max(10,L-1620):1210,sB=c.reverse?Math.min(L-10,L-1210):1620
  for(let s=sA;s<sB;s+=34)for(const e of [-1,1]){
   const v=at(s,e*(W+2.8))
   if(c.pts.some((pt,k)=>k%5===0&&hypot(pt.x-v.x,pt.z-v.z)<W+1.8))continue
   add('pole',0x2a3346,v.x,v.y+3.4,v.z,.16,6.8,.16)
   orb(p,mat(nt?0x66f0ff:0xffe194,true),v.x,v.y+6.9,v.z,nt?.64:.52)
  }
 }

 const campusLife=buildCampusLife(p,c,add,inLake,nt)
 const shade=bakeCampusShade(mp,heroBoxes,treeSpots,sh,nt)
 c.shade=shade
 applyShadeToMaterial(grassMat,shade,'bupt_ground')
 bake()
 foliage.bake()

 // === Dynamic Seasonal & Night Atmosphere Layer ===
 const amb=group(scene),dummy=new T.Object3D()
 let fountainJets=[],ginkgoLeaves=null,leafData=[],geese=null,geeseData=[],fireflies=null,flyData=[]

 if(!sh){
  // 1. Animated Xitucheng Music Fountain water plumes (-24, 42) — rainbow neon glow at night!
  const jetGeo=new T.CylinderGeometry(.09,.15,3.2,6)
  for(let j=0;j<18;j++){
   const a=tau*j/18
   const jCol=nt?[0x38f2ff,0xff48c8,0xffdf28][j%3]:0xbef6ff
   const jm=mesh(amb,jetGeo,new T.MeshBasicMaterial({color:jCol,transparent:true,opacity:nt?.88:.76}),-24+sin(a)*3.3,2.2,42+cos(a)*3.3)
   jm.rotation.set(-.28*cos(a),0,.28*sin(a))
   fountainJets.push({m:jm,ph:j*.42})
  }
  const centerJet=mesh(amb,new T.CylinderGeometry(.16,.24,4.8,8),new T.MeshBasicMaterial({color:nt?0x58f8ff:0xbef6ff,transparent:true,opacity:.85}),-24,3.1,42)
  fountainJets.push({m:centerJet,ph:0,center:true})

  if(!nt){
   // 2a. Daytime: Fluttering 3D Golden Autumn Ginkgo Leaves
   const lShape=new T.Shape()
   lShape.moveTo(0,0);lShape.quadraticCurveTo(-.22,.18,-.16,.34);lShape.quadraticCurveTo(0,.26,.16,.34);lShape.quadraticCurveTo(.22,.18,0,0)
   const leafGeo=new T.ShapeGeometry(lShape)
   const leafMat=new T.MeshBasicMaterial({color:0xffd842,side:T.DoubleSide})
   ginkgoLeaves=new T.InstancedMesh(leafGeo,leafMat,160)
   for(let i=0;i<160;i++){
    ginkgoLeaves.setColorAt(i,new T.Color([0xffd93b,0xf7ba1e,0xffe875,0xeaa018][i%4]))
    leafData.push({ox:(R()-.5)*84,oy:R()*20,oz:(R()-.5)*84,sp:1.2+R()*1.8,sw:1.4+R()*2.2,ph:R()*tau,sc:.65+R()*.55})
   }
   ginkgoLeaves.instanceColor.needsUpdate=true;amb.add(ginkgoLeaves)
  }else{
   // 2b. Nighttime: Rising luminous neon cyan/gold "深夜灵感萤火" light orbs!
   fireflies=new T.InstancedMesh(new T.OctahedronGeometry(.14,0),new T.MeshBasicMaterial({color:0xffffff}),150)
   for(let i=0;i<150;i++){
    fireflies.setColorAt(i,new T.Color([0x42f5ff,0xffdf28,0xff62d4,0x82ffbc][i%4]))
    flyData.push({ox:(R()-.5)*84,oy:R()*18,oz:(R()-.5)*84,sp:.7+R()*1.3,sw:1.2+R()*2,ph:R()*tau,sc:.6+R()*.8})
   }
   fireflies.instanceColor.needsUpdate=true;amb.add(fireflies)
  }
 }else if(!nt){
  // 3a. Shahe Sunset: Gliding Wild Geese ("鸿雁中轴")
  const gGeo=new T.ConeGeometry(.55,1.9,4);gGeo.rotateX(PI/2)
  geese=new T.InstancedMesh(gGeo,new T.MeshBasicMaterial({color:0x2b2438}),18)
  for(let i=0;i<18;i++){
   const flock=Math.floor(i/6),idx=i%6,side=idx%2?1:-1,rank=Math.ceil(idx/2)
   geeseData.push({flock,rank,side,alt:28+flock*7+(R()-.5)*2,rad:95+flock*45,ph:flock*2.1})
  }
  amb.add(geese)
 }else{
  // 3b. Shahe Night: Shimmering Emerald-Gold Starlight Fireflies drifting over Twin Lakes!
  fireflies=new T.InstancedMesh(new T.OctahedronGeometry(.16,0),new T.MeshBasicMaterial({color:0xffffff}),150)
  for(let i=0;i<150;i++){
   fireflies.setColorAt(i,new T.Color([0x5cffb0,0xffe86b,0x52ecff,0xc88bff][i%4]))
   flyData.push({ox:(R()-.5)*92,oy:R()*16,oz:(R()-.5)*92,sp:.5+R()*1.1,sw:1.1+R()*1.8,ph:R()*tau,sc:.65+R()*.85})
  }
  fireflies.instanceColor.needsUpdate=true;amb.add(fireflies)
 }

 // === Optional Campus Weather Layers (0: Clear, 1: Autumn Rain, 2: First Snow, 3: 2027 NYE Fireworks) ===
 let activeWeather=0,lastAmbT=-1
 const rainMesh=new T.InstancedMesh(new T.BoxGeometry(.035,1.45,.035),new T.MeshBasicMaterial({color:0xc8e8ff,transparent:true,opacity:.52}),220)
 const rainData=Array.from({length:220},()=>({ox:(R()-.5)*70,oy:R()*24,oz:(R()-.5)*70,sp:24+R()*10}))
 rainMesh.visible=false;amb.add(rainMesh)
 const snowMesh=new T.InstancedMesh(new T.OctahedronGeometry(.11,0),new T.MeshBasicMaterial({color:0xf4f9ff,transparent:true,opacity:.88}),180)
 const snowData=Array.from({length:180},()=>({ox:(R()-.5)*78,oy:R()*22,oz:(R()-.5)*78,sp:2.0+R()*1.8,sw:1.1+R()*1.8,ph:R()*tau,sc:.6+R()*.7}))
 snowMesh.visible=false;amb.add(snowMesh)
 const fireworks=createFireworksSystem(amb,c,onFireworkBurst)

 function setWeather(w=0){
  activeWeather=w
  rainMesh.visible=w===1
  snowMesh.visible=w===2
  fireworks.setActive(w===3)
  if(ginkgoLeaves)ginkgoLeaves.visible=w===0||w===3
  if(w===1){
   scene.fog.color.setHex(nt?0x081326:0x869bb4)
   scene.fog.density=baseFogDens*1.45
   grassMat.color.setHex(0x8899a8)
  }else if(w===2){
   scene.fog.color.setHex(nt?0x14223e:0xdce8f6)
   scene.fog.density=baseFogDens*1.38
   grassMat.color.setHex(nt?0x9cb4d6:0xecf4ff)
  }else if(w===3){
   scene.fog.color.setHex(nt?(sh?0x0b102d:0x07112b):(sh?0xffcf9a:0xdce6f5))
   scene.fog.density=baseFogDens*(nt?.82:.92)
   grassMat.color.setHex(0xffffff)
  }else{
   scene.fog.color.setHex(baseFogHex)
   scene.fog.density=baseFogDens
   grassMat.color.setHex(0xffffff)
  }
 }

 return {
  p,dome,campusLife,fireworks,setWeather,
  dispose(){fireworks.dispose()},
  get weather(){return activeWeather},
  ringJiaziBell(){bellRingTimer=4.5},
  setShowcase(pos,yaw,on){
   showcaseRig.visible=!!(on&&pos)
   if(on&&pos){showcaseRig.position.copy(pos);showcaseRig.rotation.y=yaw}
  },
  update(t,cam){
   const dt=lastAmbT>=0?clamp(t-lastAmbT,.001,.05):.016
   lastAmbT=t
   sky.uniforms.time.value=t
   if(water)water.material.uniforms.time.value=t
   dome.position.copy(cam.position)
   campusLife.update(t)
   if(activeWeather===3)fireworks.update(t,dt,cam)
   if(activeWeather===1){
    const cx=cam.position.x,cz=cam.position.z
    for(let i=0;i<rainData.length;i++){
     const d=rainData[i]
     const y=24-((d.oy+t*d.sp)%24)
     const wx=cx+((((d.ox+t*2.6)%70)+70)%70)-35
     const wz=cz+((((d.oz+t*1.2)%70)+70)%70)-35
     dummy.position.set(wx,y,wz);dummy.rotation.set(.12,0,-.14);dummy.scale.set(1,1,1);dummy.updateMatrix()
     rainMesh.setMatrixAt(i,dummy.matrix)
    }
    rainMesh.instanceMatrix.needsUpdate=true
   }else if(activeWeather===2){
    const cx=cam.position.x,cz=cam.position.z
    for(let i=0;i<snowData.length;i++){
     const d=snowData[i]
     const y=22-((d.oy+t*d.sp)%21.5)
     const wx=cx+((((d.ox+sin(t*d.sw+d.ph)*2.6+t*1.1)%78)+78)%78)-39
     const wz=cz+((((d.oz+cos(t*d.sw*.8+d.ph)*2.6)%78)+78)%78)-39
     dummy.position.set(wx,y,wz);dummy.rotation.set(t+d.ph,t*1.4,0);dummy.scale.setScalar(d.sc);dummy.updateMatrix()
     snowMesh.setMatrixAt(i,dummy.matrix)
    }
    snowMesh.instanceMatrix.needsUpdate=true
   }
   if(bellRig&&bellRingTimer>0){
    bellRingTimer=max(0,bellRingTimer-.016)
    const decay=bellRingTimer/4.5
    bellRig.bellMesh.rotation.z=sin(t*7.5)*.14*decay
    bellRig.ram.position.z=2.65-abs(sin(t*5.0))*.72*decay
   }
   if(fountainJets.length){
    for(const j of fountainJets){
     const s=.55+.45*sin(t*(j.center?3.2:4.5)+j.ph)
     j.m.scale.y=s;j.m.position.y=.72+(j.center?2.4:1.6)*s
    }
   }
   if(ginkgoLeaves){
    const cx=cam.position.x,cz=cam.position.z
    for(let i=0;i<leafData.length;i++){
     const d=leafData[i]
     const y=20-((d.oy+t*d.sp)%19.2)
     const wx=cx+((((d.ox+t*2.4+sin(t*d.sw+d.ph)*2.2)%84)+84)%84)-42
     const wz=cz+((((d.oz+cos(t*d.sw*.8+d.ph)*2.2)%84)+84)%84)-42
     dummy.position.set(wx,y,wz)
     dummy.rotation.set(t*d.sw+d.ph,t*1.9+d.ph,sin(t*d.sw+d.ph)*1.2)
     dummy.scale.setScalar(d.sc)
     dummy.updateMatrix();ginkgoLeaves.setMatrixAt(i,dummy.matrix)
    }
    ginkgoLeaves.instanceMatrix.needsUpdate=true
   }
   if(fireflies){
    const cx=cam.position.x,cz=cam.position.z
    for(let i=0;i<flyData.length;i++){
     const d=flyData[i]
     const y=1.2+((d.oy+t*d.sp)%17)
     const wx=cx+((((d.ox+sin(t*d.sw+d.ph)*3.5)%84)+84)%84)-42
     const wz=cz+((((d.oz+cos(t*d.sw*.9+d.ph)*3.5)%84)+84)%84)-42
     dummy.position.set(wx,y,wz);dummy.rotation.set(t*2,t*2.5,0)
     dummy.scale.setScalar(d.sc*(.65+.45*sin(t*5+d.ph)))
     dummy.updateMatrix();fireflies.setMatrixAt(i,dummy.matrix)
    }
    fireflies.instanceMatrix.needsUpdate=true
   }
   if(geese){
    for(let i=0;i<geeseData.length;i++){
     const g=geeseData[i]
     const ang=t*.14+g.ph-g.rank*.06
     const r=g.rad+g.side*g.rank*4.5
     const x=40+cos(ang)*r,z=40+sin(ang)*r
     const y=g.alt+sin(t*3.2+i)*.9
     dummy.position.set(x,y,z)
     dummy.rotation.set(0,-ang,sin(t*9+i)*.18)
     dummy.scale.set(1.8+.35*sin(t*11+i),.35,1.2)
     dummy.updateMatrix();geese.setMatrixAt(i,dummy.matrix)
    }
    geese.instanceMatrix.needsUpdate=true
   }
  }
 }
}
