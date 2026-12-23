import {paving} from '../core/paving'
import colorMap from '../../assets/diff.jpg'
import normal from '../../assets/nor_gl.jpg'
import {T,PI,cos,sin,abs,max,group,box,cyl,mat,texture,face,sign,instancer} from '../core/engine'
import {getShortcuts,buildShortcutVisuals} from './hazards'

const buptBlue=0x0b2d6b,buptGold=0xffdf28,buptCyan=0x1688e5

export function racetrack(scene,course){
 const {length:L,width:W,at,bend,campus,night:nt,reverse:rev}=course,sh=campus===1,p=group(scene),{add:place,bake}=instancer(p)
 const add=(type,color,x,y,z,...args)=>place(type,color,x,y,z,...args)

 function tile(src,srgb=false){
  let t=new T.TextureLoader().load(src)
  if(srgb)t.colorSpace=T.SRGBColorSpace
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(sh?3.5:3.0,1);t.anisotropy=8
  return t
 }
 let stone=new T.MeshPhongMaterial({
  map:tile(colorMap,true),normalMap:tile(normal),
  normalScale:new T.Vector2(.55,.55),specular:nt?0x385888:0x222530,shininess:nt?36:12,
  color:new T.Color(nt?.76:1.05,nt?.82:1.08,nt?.98:1.15)
 })
 let arrow=mat(texture(128,128,(g,w,h)=>{
  g.fillStyle=nt?'#081436':'#0b2d6b';g.fillRect(0,0,w,h)
  g.fillStyle=nt?'#38f2ff':'#ffdf28';g.beginPath()
  for(let [x,y] of [[12,14],[67,14],[115,64],[67,114],[12,114],[56,64]])g.lineTo(x,y)
  g.fill()
 }),true)

 const shortcuts=getShortcuts(course)
 const inGrassCut=(s,e)=>shortcuts.some(sc=>sc.type==='grass'&&sc.side===e&&s>=sc.s0&&s<=sc.s1)
 const lampSpots=[]

 for(let e of [-1,1]){
  let n=Math.ceil(L/2)
  for(let i=0;i<n;i++){
   let s=(i+.5)*L/n,b=bend(s),v=at(s,e*(W+.37)),r=at(s,e*(W+.92)),len=L/n*(1-b*e*(W+.4))
   const openCut=inGrassCut(s,e)
   if(!openCut)add('box',nt?(abs(b)>.008?(i%2?0x28f0ff:0xff3cb4):(i%2?0x2e3b5c:0x222c46)):(abs(b)>.008?(i%2?0xfffaf2:0x0f56b8):(i%2?0xa4a9b2:0x9398a1)),v.x,v.y+.072,v.z,.74,.10,max(.35,len+.06),v.angle,0,0,!(nt&&abs(b)>.008))
   if(!openCut&&abs(b)>.011){
    add('box',nt?(i%4<2?0x38f2ff:(sh?0xff54c8:0xffd838)):(i%4<2?0xfaf7eb:(sh?0xef6c2f:0x1359b8)),r.x,r.y+.32,r.z,.45,.66,max(.37,len+.12),r.angle,0,0,!nt)
    add('box',buptBlue,r.x,r.y+.10,r.z,.47,.21,max(.37,len+.13),r.angle)
   }
   if(!openCut&&b*e<-.012&&i%3===0){
    let q=group(p,r.x,r.y+1.55,r.z,r.angle+PI-e*.57)
    box(q,buptBlue,0,-.51,-.09,.10,1.62,.11)
    face(q,arrow,0,0,0,1.46,1.44).scale.x=-e
   }
   if(i%19===0){
    let l=at(s,e*(W+1.65))
    add('pole',0x203b66,l.x,l.y+3.05,l.z,.085,6.1,.085)
    add('box',nt?0xfff0a0:0xfff6d4,l.x,l.y+6.0,l.z,nt?.55:.29,nt?.34:.2,nt?.95:.75,l.angle,0,0,!nt)
    if(nt)lampSpots.push({lp:at(s,e*(W-.35)),lh:l,cyan:i%38===0})
    if(i%38===0){
     let flag=at(s,e*(W+1.06))
     add('box',nt?(i%76?0x18e0ff:0xff44c0):(i%76?buptBlue:buptGold),flag.x,flag.y+4.5,flag.z,1.04,2.42,.06,flag.angle,0,0,!nt)
     for(let j=0;j<3;j++)add('box',0xffffff,flag.x,flag.y+4.82-.41*j,flag.z,1.05,.17,.072,flag.angle,0,.22,!nt)
    }
   }
  }
 }

 // White stone balustrades + arched under-deck masonry piers & night light ribbons on Shahe Twin Lakes Arch Bridge!
 if(sh){
  const spans=rev?[[L-1405,L-1285,1],[L-1405,L-1285,-1],[L-1475,L-1405,1]]:[[1285,1405,-1],[1285,1405,1],[1405,1475,-1]]
  for(const [a,b,e] of spans)for(let s=a;s<b;s+=3.2){
   let v=at(s,e*(W+1.16)),k=at(s+1.6,e*(W+1.16))
   add('box',nt?0x48628a:0xe6e0d2,v.x,v.y+.53,v.z,.3,1.1,.3,v.angle)
   add('box',nt?0x58f2ff:0xf7f2e2,v.x,v.y+1.12,v.z,.38,.12,.38,v.angle,0,0,!nt)
   for(let h of [.32,.80])add('box',nt?0x3a5478:0xded9cb,k.x,k.y+h,k.z,.18,.14,3.4,k.angle)
   // Under-deck stone side apron & lake piers grounding the arched bridge cleanly into water!
   if(v.y>.08){
    const apronH=v.y+.55
    add('box',nt?0x263858:0xcbc4b5,k.x,k.y*.5-.22,k.z,.62,apronH,3.35,k.angle)
    if(nt)add('box',0x38f2ff,k.x,k.y-.04,k.z,.72,.10,3.35,k.angle,0,0,false)
    if(Math.floor((s-a)/3.2)%5===0){
     add('box',nt?0x324668:0xb8b0a0,v.x,v.y*.5-.25,v.z,1.15,apronH+.2,1.15,v.angle)
    }
   }
  }
 }

 for(const bs of course.speedBumps){
  for(let e of [-1,1]){
   let v=at(bs,e*(W+.82))
   add('pole',0xffcf14,v.x,v.y+.55,v.z,.09,1.1,.09)
   add('box',nt?0xff40b4:0x181c26,v.x,v.y+.75,v.z,.20,.16,.20,v.angle,0,0,!nt)
  }
 }

 const baseSigns=!sh?[
  [35,'北邮西门','BUPT WEST GATE'],
  [125,'毛主席像广场','CENTRAL PLAZA'],
  [225,'教四 / 教一中轴','JIAO 4 & JIAO 1'],
  [305,'时光广场','TIME SQUARE'],
  [425,'学生公寓区','DORM CHICANE'],
  [515,'综合新食堂','NEW CANTEEN'],
  [605,'麦当劳 / 物美','MCDONALD & WUMEI'],
  [705,'新科研楼','RESEARCH TOWER'],
  [795,'学生老食堂','OLD CANTEEN'],
  [895,'篮球场 / 体育馆','COURTS & GYM'],
  [1015,'科学会堂 / 田径场','SCIENCE HALL & TRACK'],
  [1155,'未来学习大楼 / 教二','FUTURE BLDG & JIAO 2'],
  [1305,'教三楼银杏大道','JIAO 3 GINKGO AVE']
 ]:[
  [35,'甲子钟 / 鸿雁路','JIAZI BELL & HONGYAN RD'],
  [125,'信息楼 S1','INFO BLDG S1'],
  [255,'二维码广场 / 活动中心','QR CODE PLAZA'],
  [410,'行政楼 / 校医院','ADMIN BLDG'],
  [530,'沙河图书馆','SHAHE LIBRARY'],
  [650,'网安与邮院楼','CYBERSEC & POST'],
  [785,'教学实验综合楼','TEACHING COMPLEX'],
  [955,'王于路 / 理学院','WANGYU RD'],
  [1155,'沙河校区南门','SHAHE SOUTH GATE'],
  [1315,'双湖亲水大桥','TWIN LAKES BRIDGE'],
  [1435,'西湖晚霞北岸','SUNSET WEST LAKE'],
  [1585,'南区食堂 / 雁南园','YANNANYUAN']
 ]
 const signs=rev?baseSigns.map(([s,t,en])=>[(L-s+L)%L,t,en]):baseSigns
 for(let [s,title,en] of signs){
  let v=at(s,W+2.35),q=group(p,v.x,v.y,v.z,v.angle+PI-.30)
  cyl(q,0x556474,0,1.68,0,.07,3.36)
  box(q,nt?0x18e8ff:0xf7f5ef,0,3.18,0,3.85,1.42,.11)
  face(q,mat(sign(title,nt?'#52f5ff':'#ffffff',nt?'#081436':'#0b2d6b',512,120),true),0,3.42,.065,3.72,.84)
  face(q,mat(sign(en,nt?'#ff78d8':'#ffefaa',nt?'#141d46':'#144b9a',512,76),true),0,2.78,.065,3.72,.45)
 }

 const checker=mat(texture(256,64,g=>{
  for(let j=0;j<16;j++)for(let k=0;k<4;k++){g.fillStyle=(j+k)%2?(nt?'#42f5ff':'#fff'):'#0b2d6b';g.fillRect(j*16,k*16,16,16)}
 }),nt)
 let v=at(0),gate=group(p,v.x,0,v.z,v.angle)
 for(let e of [-1,1]){
  box(gate,buptBlue,e*(W+.52),3.4,0,.76,6.8,.84)
  box(gate,nt?mat(0xff42be,true):buptGold,e*(W+.52),2.0,0,.83,2.0,.88)
  box(gate,nt?mat(0x38f2ff,true):buptCyan,e*(W+.52),5.15,0,.81,1.22,.88)
 }
 box(gate,buptBlue,0,6.35,0,2*W+2.2,1.65,.84)
 box(gate,nt?mat(0x38f2ff,true):buptGold,0,5.55,0,2*W+2.2,.18,.90)
 for(let e of [-1,1]){
  face(gate,mat(sign('北 京 邮 电 大 学   /   '+course.short+(rev?' ↺':'')+'  B U P T',nt?'#52f5ff':'#fffdf3',nt?'#081436':'#0b2d6b',1024,152),true),0,6.38,e*.43,10.2,1.34,e>0?0:PI)
  for(let j of [-1,1])face(gate,checker,j*(W-.32),6.35,e*.435,1.53,1.22,e>0?0:PI)
 }

 // Night reverse tracks feature +2 extra Neon Boost/Jump Pads for faster midnight rhythm!
 const pads=[],drops=[],count=(sh?8:6)+(nt?2:0)
 for(let i=0;i<count;i++)pads.push({s:(i+.72)*L/count,off:[-1.9,1.8,0,2.0,-1.7,0][i%6],jump:i%3===1})
 paving(course,p,stone,pads)
 buildShortcutVisuals(p,course,shortcuts)

 let glow=new T.MeshPhongMaterial({color:0x1cdfff,emissive:0x1166c8,shininess:56,transparent:true,opacity:.85})
 let icon=mat(sign('?','#ffef24','#0f3c96',128,128),true)
 for(let i=0;i<count;i++)for(let off of [-2.95,0,2.95]){
  let s=58+i*L/count,u=at(s,off),q=group(p,u.x,u.y+1.22,u.z)
  box(q,glow,0,0,0,1.32,1.32,1.32,.18)
  for(let j=0;j<4;j++){let f=group(q,0,0,0,j*PI/2);face(f,icon,0,0,.666,.94,.94)}
  drops.push({q,s,off,baseY:u.y,cool:0})
 }

 bake()
 // Night Streetlamp Ground Light Pools & Soft Head Halos (single InstancedMesh batch -> cinematic midnight glow!)
 if(nt&&lampSpots.length){
  const poolTex=texture(128,128,(g,w,h)=>{
   const gr=g.createRadialGradient(w/2,h/2,2,w/2,h/2,w/2)
   gr.addColorStop(0,'rgba(255,244,195,0.44)')
   gr.addColorStop(.45,'rgba(120,210,255,0.18)')
   gr.addColorStop(1,'rgba(20,60,140,0)')
   g.fillStyle=gr;g.fillRect(0,0,w,h)
  })
  const poolGeo=new T.PlaneGeometry(8.8,8.8);poolGeo.rotateX(-PI/2)
  const poolMat=new T.MeshBasicMaterial({map:poolTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  const poolMesh=new T.InstancedMesh(poolGeo,poolMat,lampSpots.length)
  const haloGeo=new T.SphereGeometry(1.15,8,6)
  const haloMat=new T.MeshBasicMaterial({color:0xffe8a0,transparent:true,opacity:.24,blending:T.AdditiveBlending,depthWrite:false})
  const haloMesh=new T.InstancedMesh(haloGeo,haloMat,lampSpots.length)
  const dObj=new T.Object3D(),cWarm=new T.Color(0xffe088),cCyan=new T.Color(0x48f2ff)
  lampSpots.forEach(({lp,lh,cyan},idx)=>{
   dObj.position.set(lp.x,lp.y+.055,lp.z);dObj.rotation.set(0,lp.angle,0);dObj.scale.set(1,1,1);dObj.updateMatrix()
   poolMesh.setMatrixAt(idx,dObj.matrix);poolMesh.setColorAt(idx,cyan?cCyan:cWarm)
   dObj.position.set(lh.x,lh.y+6.0,lh.z);dObj.scale.set(1,1,1);dObj.updateMatrix()
   haloMesh.setMatrixAt(idx,dObj.matrix);haloMesh.setColorAt(idx,cyan?cCyan:cWarm)
  })
  poolMesh.instanceMatrix.needsUpdate=poolMesh.instanceColor.needsUpdate=true
  haloMesh.instanceMatrix.needsUpdate=haloMesh.instanceColor.needsUpdate=true
  p.add(poolMesh,haloMesh)
 }
 return {
  p,pads,drops,shortcuts,
  update(t){
   for(let d of drops){
    d.q.visible=d.cool<=0
    d.q.rotation.set(.13,t*1.8+d.off,.12)
    d.q.position.y=d.baseY+1.24+.16*sin(t*3+d.off)
   }
  }
 }
}
