import skyfile from './sky.hdr'
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {T,V,PI,tau,cos,sin,atan2,hypot,min,max,abs,clamp,random as R,reset,group,box,orb,cyl,mesh,mat,texture,face,floor,sign,instancer,maps} from './engine'

const hdr=new RGBELoader().parse(skyfile.buffer)
const panorama=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type)
panorama.flipY=true;panorama.magFilter=panorama.minFilter=T.LinearFilter;panorama.needsUpdate=true

function facade(kind,night=false){
 let t=texture(256,256,g=>{
  if(night){
   // Midnight campus buildings with glowing warm dorm amber & cool late-night lab cyan windows!
   g.fillStyle=['#232136','#1a253d','#25293e','#2b1d2c'][kind];g.fillRect(0,0,256,256)
   g.fillStyle='#35405c';g.fillRect(0,0,256,14);g.fillRect(0,232,256,24)
   const cols=kind===1?3:2,rows=2
   for(let ry=0;ry<rows;ry++)for(let rx=0;rx<cols;rx++){
    const h=((rx*17+ry*31+kind*13)%11)
    const litCol=h<5?'#ffdf80':h<7?'#64e8ff':h===7?'#ff98c8':'#141c2e'
    const x=18+rx*(220/cols),y=28+ry*102,w=(220/cols)-16,hh=76
    g.fillStyle='#101522';g.fillRect(x-3,y-3,w+6,hh+6)
    g.fillStyle=litCol;g.fillRect(x,y,w,hh)
    if(litCol!=='#141c2e'){
     g.fillStyle='#ffffff66';g.fillRect(x+4,y+4,w-8,12)
     g.fillStyle='#242c4455';g.fillRect(x+w/2-2,y,4,hh);g.fillRect(x,y+hh/2-2,w,4)
    }
   }
   return
  }
  g.fillStyle=['#b9533c','#d9e2ec','#e6dfd2','#8e362c'][kind];g.fillRect(0,0,256,256)
  if(kind===0||kind===3){
   g.fillStyle=kind===0?'#d27a61':'#a94c40'
   for(let y=0;y<256;y+=12){
    g.fillRect(0,y,256,1)
    for(let x=(y%24?16:0);x<256;x+=32)g.fillRect(x,y,1,12)
   }
  }
  if(kind===1){
   let gr=g.createLinearGradient(0,22,0,225)
   gr.addColorStop(0,'#224a78');gr.addColorStop(.45,'#4c88b8');gr.addColorStop(1,'#96c8e0')
   g.fillStyle=gr;g.fillRect(10,20,236,204)
   g.fillStyle='#cdd8e4';g.fillRect(0,0,256,20);g.fillRect(0,224,256,32)
   for(let x of [84,170])g.fillRect(x,18,6,210)
   g.fillRect(10,118,236,5)
   return
  }
  g.fillStyle='#ede5d4';g.fillRect(0,0,256,14);g.fillRect(0,228,256,28)
  g.fillStyle='#f4efe4';g.fillRect(28,36,200,164)
  g.fillStyle='#4f4944';g.fillRect(38,45,180,146)
  let b=g.createLinearGradient(0,48,0,188)
  b.addColorStop(0,'#1f3652');b.addColorStop(.45,'#3d658a');b.addColorStop(1,'#8ebdd1')
  g.fillStyle=b;g.fillRect(44,54,168,132)
  g.fillStyle='#e8e1d2';for(let x of [98,154])g.fillRect(x,46,6,144);g.fillRect(44,96,168,6)
  g.fillStyle='#f7f2e8';g.fillRect(20,196,216,10)
 })
 t.wrapS=t.wrapT=T.RepeatWrapping;return t
}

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

function architecture(p,mp,sh,nt,add){
 const fac=[0,1,2,3].map(k=>facade(k,nt))
 const navy=nt?0x112b6e:0x0b2d6b,stone=nt?0x3a4663:0xeeeae0,cream=nt?0x465270:0xf6f1e4,glass=nt?0x2675b8:0x3976a8

 function building(x,z,w,d,h,a,kind,label='',rich=false,roofCol=0){
  let q=group(p,x,0,z,a)
  let m=fac[kind].clone();m.repeat.set(max(2,Math.round(w/4.2)),max(1,Math.round(h/4.0)));m.needsUpdate=true
  // On night tracks, emissiveMap makes lit dorm/lab windows literally GLOW in the dark!
  const bMat=nt?new T.MeshLambertMaterial({map:m,emissive:0xffffff,emissiveMap:m,emissiveIntensity:.62}):m
  let s=box(q,bMat,0,h/2,0,w,h,d);s.castShadow=true;s.receiveShadow=true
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
  // 1. 北邮西门牌楼 (-242, 46) right behind start straight
  const gateW=group(p,-242,0,46,PI/2)
  for(let e of [-1,1]){
   box(gateW,0xd9d4c7,e*11.5,4.8,0,3.2,9.6,3.2)
   box(gateW,navy,e*11.5,9.9,0,3.8,.9,3.8)
  }
  box(gateW,navy,0,8.6,0,26.5,2.6,2.2)
  box(gateW,0xffdf28,0,7.25,0,26.6,.22,2.3)
  for(let e of [-1,1])face(gateW,sign('北京邮电大学 西门','#ffffff','#0b2d6b',640,120),0,8.65,e*1.15,17.5,2.1,e>0?0:PI)

  // 2. 毛主席像中心花园广场 (-107, 63) right beside the West Gate central axis! (clear of z=44 & z=93 roads)
  floor(p,0xd9d3c5,-107,.03,63,34,24)
  const stat=group(p,-107,0,63,PI)
  box(stat,0xdcd6c8,0,.6,0,10,1.2,10)
  box(stat,0xb82924,0,2.8,0,4.2,3.4,4.2) // crimson pedestal
  box(stat,0xf7f5ef,0,6.6,0,1.6,4.2,1.5,.3) // stylized white marble statue silhouette
  orb(stat,0xf7f5ef,0,9.3,0,.68)
  face(stat,sign('毛主席像广场','#ffdf28','#9c221d',384,96),0,2.9,2.15,3.8,.95,0)

  // 3. 校训石 ("厚德博学 敬业乐群") at (-176, 62) facing West Gate axis
  const motto=group(p,-176,0,62,PI)
  box(motto,0xcfc8b8,0,1.7,0,8.4,3.4,1.3,.25)
  face(motto,sign('厚德博学  敬业乐群','#b2261e','#d7d0c0',512,110),0,1.9,.68,7.4,1.65,0)

  // 4. 教一楼 (Classic BUPT Red-Brick Central Main Teaching Bldg at (-9, -39))
  const j1=building(-9,-39,84,28,26,0,3,'教一楼',true,0x6e2a24)
  box(j1,stone,0,28.5,0,22,4.2,16)
  cyl(j1,0xffdf28,0,33,0,.32,5)
  for(let i=-3;i<=3;i++)cyl(j1,stone,i*3.8,5.2,14.8,.45,10.4)
  face(j1,sign('北京邮电大学 教一楼','#ffdf28','#0b2d6b',640,120),0,11.2,15.6,15,2.2,0)

  // 5. 未来学习大楼 / 原老图书馆 (25, 34) + 音乐喷泉 (-24, 42)
  const fut=building(25,34,46,60,26,0,1,'未来学习大楼',true,navy)
  box(fut,0xecf1f7,0,28.2,0,34,3.4,44)
  for(let i=-3;i<=3;i++)box(fut,0xf4f0e8,i*5.5,13,30.4,.9,24,1.1)
  face(fut,sign('未来学习大楼 / 图书馆','#ffdf28','#0b2d6b',640,120),0,12,31.2,16.5,2.3,0)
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

  // 7. 教三楼 (-139, 134) & 教四楼 (-152, -39)
  const j3=building(-139,134,110,36,24,0,0,'教三楼',true,0x7d3a2f)
  box(j3,stone,0,5.2,-18.8,24,10.4,3.0)
  for(let i=-3;i<=3;i++)cyl(j3,stone,i*3.4,4.8,-20,.42,9.6)
  face(j3,sign('教  三  楼','#ffefaa','#0b2d6b',512,112),0,10.8,-20.6,12.5,2.2,PI)
  building(-152,-39,112,36,23,0,0,'教四楼',true,0x7d3a2f)

  // 8. 科学会堂 (76, 28) & 北邮体育馆 (158, -40) & 12层新科研楼 (73, -286) & 红色田径场 (174, 107)
  const hall=building(76,28,36,52,18,0,1,'科学会堂',true,navy)
  box(hall,0xf4f0e8,0,19.8,0,26,3.2,40,.6)
  const gym=group(p,158,0,-40,0)
  box(gym,fac[1].clone(),0,9,0,88,18,58)
  const arch=cyl(gym,0xdce4ee,0,18.5,0,29,88);arch.rotation.z=PI/2;arch.scale.set(14,88,29)
  face(gym,sign('北邮体育馆','#ffffff','#0b2d6b',512,112),-44.4,11,0,16,2.8,-PI/2)
  const sci=building(73,-286,62,56,42,0,1,'新科研楼',true,navy)
  box(sci,0x1c4a82,0,44.5,0,42,4.5,36)
  stadium(p,174,107,88,156,0)
 }else{
  // === SHAHE HERO LANDMARKS ===
  const lib=building(172,-240,76,66,30,.12,1,'沙河图书馆',true,navy)
  box(lib,0xecf1f7,0,32.5,0,56,4.8,48)
  box(lib,glass,0,15,34,60,24,2.2)
  for(let i=-4;i<=4;i++)box(lib,0xf2ede4,i*6.8,15,35.2,1.1,28,1.2)
  face(lib,sign('北京邮电大学 沙河图书馆','#ffdf28','#0b2d6b',768,120),0,29.5,35.5,24,2.8,0)
  face(lib,sign('北京邮电大学 沙河图书馆','#ffdf28','#0b2d6b',768,120),0,29.5,-34.2,24,2.8,PI)

  const comp=building(218,-120,118,86,25,.28,1,'教学实验综合楼',true,0x1a4478)
  box(comp,0xf2eee6,0,26.5,0,108,2.2,26)

  building(78,-48,98,84,22,.32,0,'公共教学楼',true,0x7a392e)

  // 甲子钟 (-185, -72) safely North-West of start straight
  const bell=group(p,-185,0,-74,.35)
  cyl(bell,0xd9d2c4,0,.45,0,6.5,.9)
  for(let i=0;i<4;i++){let a=i*PI/2+PI/4;box(bell,0x8b2e24,cos(a)*2.8,4.6,sin(a)*2.8,.7,8.4,.7)}
  box(bell,0x0b2d6b,0,9.2,0,7.8,1.2,7.8)
  cyl(bell,0xd49b35,0,5.2,0,1.4,2.5)
  face(bell,sign('甲  子  钟','#ffdf28','#0b2d6b',384,96),0,9.2,3.98,5.2,1.1,0)

  const qr=texture(256,256,g=>{
   g.fillStyle=nt?'#0b1834':'#dcd8ce';g.fillRect(0,0,256,256)
   g.fillStyle=nt?'#3cf5ff':'#2a3b52'
   for(let y=0;y<16;y++)for(let x=0;x<16;x++){
    const corner=(x<5&&y<5)||(x>10&&y<5)||(x<5&&y>10)
    if(corner||((x*7+y*13+x*y)%5===0))g.fillRect(x*16+2,y*16+2,12,12)
   }
  })
  floor(p,mat(qr,nt),8,.05,-208,34,34,.32)

  const gateS=group(p,264,0,214,.32)
  for(let e of [-1,1]){
   box(gateS,0xe4dfd3,e*15,5.5,0,4.2,11,3.6)
   box(gateS,navy,e*15,11.5,0,4.8,1.1,4.2)
  }
  box(gateS,navy,0,9.8,0,34,2.8,2.6)
  box(gateS,0xffdf28,0,8.3,0,34.2,.26,2.7)
  for(let e of [-1,1])face(gateS,sign('北京邮电大学 沙河校区','#ffffff','#0b2d6b',768,120),0,9.9,e*1.35,23,2.2,e>0?0:PI)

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
}

export function scenery(scene,c){
 reset()
 const {at,width:W,length:L}=c,sh=c.campus===1,nt=!!c.night,mp=maps[c.campus],p=group(scene),{add,bake}=instancer(p)
 let sky=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{
   pan:{value:panorama},eve:{value:sh?1:0},nt:{value:nt?1:0},
   zen:{value:new T.Color(nt?(sh?0x04071a:0x050a20):(sh?0x3b4ba8:0x1068d8))},
   low:{value:new T.Color(nt?(sh?0x22174a:0x142454):(sh?0xffcf88:0xfff4d6))},
   mid:{value:new T.Color(nt?(sh?0x0f1a4d:0x0c1b46):(sh?0xfc8d7a:0x78d5ff))}
  },
  vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D pan;uniform float eve,nt;uniform vec3 zen,low,mid;varying vec3 dir;void main(){
   vec3 d=normalize(dir);float t=max(0.,d.y);
   vec3 col=mix(mix(low,mid,smoothstep(0.,.24,t)),zen,smoothstep(.16,.70,t));
   if(nt>0.5){
    // Starry midnight sky + luminous full moon + subtle Shahe aurora ribbon!
    vec3 moonDir=normalize(vec3(eve>.5?.42:-.48,eve>.5?.34:.42,eve>.5?.84:.76));
    float md=dot(d,moonDir);
    col+=vec3(.95,.96,1.)*smoothstep(.9965,.9982,md)*1.35;
    col+=vec3(.38,.54,.95)*pow(max(md,0.),28.)*.45;
    // Crisp pinpoint twinkling stars (circular soft dots instead of blocky grid squares!)
    vec2 sp=vec2(atan(d.z,d.x)*58.,asin(clamp(d.y,-1.,1.))*58.);
    vec2 sg=floor(sp),sf=fract(sp)-.5;
    float shash=fract(sin(dot(sg,vec2(127.1,311.7)))*43758.5453);
    float starDot=smoothstep(.20,.04,length(sf))*step(.972,shash);
    col+=vec3(.92,.96,1.)*starDot*smoothstep(.08,.30,t)*1.15;
    if(eve>0.5){
     float aur=sin(d.x*7.+d.z*5.)*.5+.5;
     col+=mix(vec3(.08,.75,.68),vec3(.65,.22,.92),aur)*smoothstep(.12,.38,t)*smoothstep(.65,.28,t)*.28;
    }
   }else{
    float a=dot(d,normalize(vec3(-.55,eve>.5?.18:.34,.75)));
    col+=vec3(1.,.74,.36)*pow(max(a,0.),eve>.5?32.:48.)*(eve>.5?.65:.42);
    vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(d.y)*.31830989+.5);
    vec3 env=texture2D(pan,uv).rgb;env=env/(.31+env);
    env=mix(env,env*vec3(1.32,.74,.62),eve);
    col=mix(col,env,(.7-.22*eve)*smoothstep(.0,.18,t));
   }
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`
 })
 let dome=mesh(p,new T.SphereGeometry(1180,32,18),sky)
 scene.fog=new T.FogExp2(nt?(sh?0x11183b:0x0c1836):(sh?0xfed5a8:0xcbeafa),nt?.00205:(sh?.00165:.00185))
 scene.add(new T.HemisphereLight(nt?0x6688cc:(sh?0xffeadf:0xfffaf2),nt?0x241d42:(sh?0x9d94b2:0xb8c2d6),nt?1.25:1.65))
 let sun=new T.DirectionalLight(nt?(sh?0xa8c8ff:0xb4d2ff):(sh?0xffb878:0xfff0d0),nt?1.35:(sh?2.35:2.25))
 scene.add(sun,sun.target)
 sun.position.set(sh?-240:-160,sh?240:330,sh?280:-60)
 sun.target.position.set(sh?80:-40,0,sh?-60:-60)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 let sr=sh?450:320
 Object.assign(sun.shadow.camera,{left:-sr,right:sr,top:sr,bottom:-sr,near:10,far:1050})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00035;sun.shadow.normalBias=.1;sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true

 let grass=texture(512,512,g=>{
  g.fillStyle=nt?'#192b28':(sh?'#7da348':'#7aa446');g.fillRect(0,0,512,512)
  for(let j=0;j<55000;j++){
   g.fillStyle=nt?['#12222088','#1d3a3666','#1a2c3877','#223d3266','#2a365055'][j%5]:['#4c722288','#e9c74a66','#6c963877','#507e2a66','#f2b72b55'][j%5]
   g.fillRect(R()*512,R()*512,1+R()*4,1+R()*4)
  }
 })
 grass.wrapS=grass.wrapT=T.RepeatWrapping;grass.repeat.set(240,240);grass.anisotropy=4
 let ground=floor(p,grass,0,-.18,0,2600,2600);ground.receiveShadow=true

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

 architecture(p,mp,sh,nt,add)

 for(let j=0;j<42;j++){
  let a=tau*j/42,r=680+R()*190,x=sin(a)*r,z=cos(a)*r
  if(j%3===0)add('soft',nt?0x111a38:(sh?0x6e6c88:0x5f88a2),x,-48,z,210,115+R()*110,165,a)
  else add('box',nt?0x162244:(sh?0x7b7892:0x8da6bc),x,22+R()*24,z,28+R()*24,55+R()*55,28+R()*24,a)
 }

 function ginkgo(x,z,h){
  add('pole',0x6c5a4b,x,h*.44,z,.24,h*.88,.24)
  for(let i=0;i<5;i++){
   let y=h*(.52+i*.13),rad=h*(.38-i*.045)
   add('soft',[0xf5c828,0xffd63b,0xe8ac1e,0xf7d046,0xdca01a][i%5],x+(R()-.5)*.9,y,z+(R()-.5)*.9,rad,h*.19,rad,i*1.3)
  }
 }
 function scholarTree(x,z,h){
  add('pole',0x664e3c,x,h*.42,z,.32,h*.84,.32)
  for(let i=0;i<6;i++){
   let a=i*2.2,d=i<5?h*.28:0
   add('soft',[0x3a7d34,0x549338,0x6ea137,0x8eab34,0xc8ae32,0x438236][i],x+sin(a)*d,h*(i<5?.76+R()*.25:1.08),z+cos(a)*d,h*.32,h*.26,h*.32,a)
  }
 }
 function pine(x,z,h){
  add('pole',0x5f4432,x,h*.3,z,.22,h*.6,.22)
  for(let i=0;i<4;i++)add('leaf',[0x1e5c38,0x276b40,0x1d5232,0x2e7545][i],x,h*(.42+i*.19),z,h*(.30-i*.055),h*.28,h*(.30-i*.055),i*.8)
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

 // Shahe Sunset & Moonlit Causeway glowing streetlamps (auto-mapped for forward OR reverse!)
 if(sh){
  const sA=c.reverse?Math.max(10,L-1620):1210,sB=c.reverse?Math.min(L-10,L-1210):1620
  for(let s=sA;s<sB;s+=34)for(const e of [-1,1]){
   const v=at(s,e*(W+2.8))
   if(c.pts.some((pt,k)=>k%5===0&&hypot(pt.x-v.x,pt.z-v.z)<W+1.8))continue
   add('pole',0x2a3346,v.x,3.4,v.z,.16,6.8,.16)
   orb(p,mat(nt?0x66f0ff:0xffe194,true),v.x,6.9,v.z,nt?.64:.52)
  }
 }

 bake()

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

 return {
  p,dome,
  update(t,cam){
   if(water)water.material.uniforms.time.value=t
   dome.position.copy(cam.position)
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
