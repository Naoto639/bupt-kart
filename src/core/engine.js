import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import maps from '../../assets/map.json'
export {T,maps}
export const V=T.Vector3,PI=Math.PI,tau=2*PI,{sin,cos,atan2,abs,min,max,hypot}=Math
export const clamp=(x,a,b)=>max(a,min(b,x)),mix=(a,b,k)=>a+(b-a)*k,wrap=(s,l)=>((s%l)+l)%l
let seed=0
export function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
export function reset(){seed=12345}
export function group(parent,x=0,y=0,z=0,angle=0){let o=new T.Group();o.position.set(x,y,z);o.rotation.y=angle;parent?.add(o);return o}
export function texture(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex}
export function mat(c,s=false){return c.isMaterial?c:new (s?T.MeshBasicMaterial:T.MeshLambertMaterial)(c.isTexture?{map:c}:{color:c})}
export function mesh(parent,geo,c,x=0,y=0,z=0){let m=new T.Mesh(geo,mat(c));m.position.set(x,y,z);parent.add(m);return m}
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,24,14),can=new T.CylinderGeometry(1,1,1,24)
cube.userData.shared=ball.userData.shared=can.userData.shared=true
export function box(p,c,x,y,z,w,h,d,r=0){let o=mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):cube,c,x,y,z);if(!r)o.scale.set(w,h,d);return o}
export function orb(p,c,x,y,z,w,h=w,d=w){let o=mesh(p,ball,c,x,y,z);o.scale.set(w,h,d);return o}
export function cyl(p,c,x,y,z,r,h){let o=mesh(p,can,c,x,y,z);o.scale.set(r,h,r);return o}
export function face(p,c,x,y,z,w,h,a=0){let o=mesh(p,new T.PlaneGeometry(w,h),c,x,y,z);o.rotation.y=a;return o}
export function floor(p,c,x,y,z,w,h,a=0){let o=face(p,c,x,y,z,w,h);o.rotation.set(-PI/2,a,0,'YXZ');return o}
export function planePoly(p,pts,y,c){let s=new T.Shape(pts.map(([x,z])=>new T.Vector2(x,-z))),g=new T.ShapeGeometry(s);g.rotateX(-PI/2);return mesh(p,g,c,0,y,0)}
export function sign(txt,color,bg,w=512,h=112){
 return texture(w,h,(g,w,h)=>{
  g.fillStyle=bg;g.fillRect(0,0,w,h)
  g.textAlign='center';g.textBaseline='middle'
  g.font='1000 '+min(h*.66,w/(txt.length+.6))+'px "Microsoft YaHei", sans-serif'
  g.fillStyle=color;g.fillText(txt,w/2,h*.53)
 })
}
export function instancer(parent){
 let bins=new Map(),tmp=new T.Object3D()
 let geos={box:cube,low:new T.DodecahedronGeometry(1,0),soft:new T.IcosahedronGeometry(1,1),pole:new T.CylinderGeometry(1,1,1,8),leaf:new T.ConeGeometry(1,1,6)}
 let m=new T.MeshLambertMaterial(),white=new T.MeshBasicMaterial()
 function add(type,c,x,y,z,w,h,d,a=0,b=0,k=0,lit=true){
  let key=[Math.floor(x/100),Math.floor(z/100),type,lit].join('/')
  if(!bins.has(key))bins.set(key,{t:type,arr:[],lit})
  tmp.position.set(x,y,z);tmp.rotation.set(b,a,k,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix()
  bins.get(key).arr.push([tmp.matrix.clone(),new T.Color(c)])
 }
 function bake(){
  for(let {t,arr,lit} of bins.values()){
   let o=new T.InstancedMesh(geos[t],lit?m:white,arr.length)
   arr.forEach(([mx,c],i)=>{o.setMatrixAt(i,mx);o.setColorAt(i,c)})
   o.castShadow=o.receiveShadow=lit;parent.add(o)
  }
  bins.clear()
 }
 return {add,bake}
}

export const courseDefs=[
 {
  campus:0,night:false,reverse:false,
  name:'西土城校区',title:'本部中轴金秋赛道',short:'西 土 城',
  width:5.5,laps:3,radius:14,
  brickZones:[[0.02,0.14],[0.78,0.95]],
  bumpFracs:[0.07,0.20,0.36,0.47,0.63,0.75,0.89],
  manholes:[[0.15,-1.6],[0.30,1.6],[0.55,-1.5],[0.83,1.6]],
  sections:[
   [0,'北邮西门中轴大道'],[105,'毛主席像广场'],[195,'教四 / 教一中轴夹道'],
   [280,'时光广场'],[385,'学生公寓 S 弯'],[490,'综合新食堂 / 活动中心'],
   [580,'麦当劳 / 物美美食街'],[680,'新科研楼 / 矮食堂'],[765,'学生老食堂'],
   [870,'室外篮球场 / 体育馆'],[985,'科学会堂 / 红色田径场'],[1135,'未来学习大楼 / 教二楼'],[1275,'教三楼银杏大道']
  ]
 },
 {
  campus:1,night:false,reverse:false,
  name:'沙河校区',title:'鸿雁中轴双湖赛道',short:'沙 河',
  width:6.4,laps:2,radius:22,
  brickZones:[[0.25,0.36],[0.70,0.82]],
  bumpFracs:[0.07,0.19,0.33,0.48,0.62,0.77,0.91],
  manholes:[[0.14,2.0],[0.41,-2.0],[0.56,2.1],[0.85,-1.9]],
  sections:[
   [0,'甲子钟 / 鸿雁路中轴'],[95,'信息楼 S1 / 雁北园'],[220,'学生活动中心 / 二维码广场'],
   [380,'行政办公楼 / 沙河校医院'],[505,'沙河图书馆'],[630,'网安与邮院楼'],
   [760,'王于路 / 教学实验综合楼'],[930,'理学院高速直道'],[1130,'沙河校区南门'],
   [1285,'双湖亲水大桥'],[1415,'西湖晚霞北岸 / 公共教学楼'],[1545,'南区食堂 / 雁南园'],[1725,'小南门 / 沙河西门方向']
  ]
 },
 {
  campus:0,night:true,reverse:true,
  name:'西土城夜赛 🌙',title:'熬夜赶 DDL 霓虹逆环 ↺',short:'西 土 城 夜 赛',
  width:5.5,laps:3,radius:14,
  brickZones:[[0.05,0.22],[0.86,0.98]],
  bumpFracs:[0.11,0.25,0.37,0.53,0.64,0.80,0.93],
  manholes:[[0.17,-1.6],[0.45,1.5],[0.70,-1.6],[0.85,1.6]],
  sections:[
   [0,'西门霓虹逆向发车'],[95,'教三银杏灯火夜道'],[225,'未来学习大楼通宵灯火'],
   [375,'红色田径场夜跑弯'],[490,'体育馆 / 夜间灯光球场'],[605,'老食堂深夜夜宵'],
   [710,'新科研楼通宵实验室'],[815,'麦当劳 24h 金拱门'],[910,'综合新食堂 / 活动中心'],
   [1010,'学生公寓熬夜 S 弯'],[1125,'时光广场霓虹钟'],[1215,'教一 / 教四中轴逆冲'],[1310,'毛主席像星空广场']
  ]
 },
 {
  campus:1,night:true,reverse:true,
  name:'沙河夜赛 🌙',title:'双湖星河映月逆环 ↺',short:'沙 河 夜 赛',
  width:6.4,laps:2,radius:22,
  brickZones:[[0.18,0.30],[0.64,0.75]],
  bumpFracs:[0.09,0.23,0.38,0.52,0.67,0.81,0.93],
  manholes:[[0.15,1.9],[0.44,-2.1],[0.59,2.0],[0.86,-2.0]],
  sections:[
   [0,'甲子钟星空逆向发车'],[165,'雁南园 / 南区食堂夜宵'],[340,'西湖映月北岸夜道'],
   [455,'双湖星河亲水大桥'],[640,'沙河校区南门霓虹拱门'],[810,'理学院深夜极速直道'],
   [1020,'王于路 / 综合楼灯火'],[1215,'网安与邮院楼通宵机房'],[1345,'沙河图书馆深夜自习灯'],
   [1490,'行政楼 / 校医院夜巡'],[1610,'发光夜光二维码广场'],[1765,'信息楼 S1 / 鸿雁夜路']
  ]
 }
]

export function course(index){
 const def=courseDefs[index],campus=def.campus
 const rawSrc=maps[campus].path
 let raw=def.reverse?[rawSrc[0],...rawSrc.slice(1).reverse()]:rawSrc,points=[]
 for(const [x,z] of raw)if(!points.length||points.at(-1).distanceTo(new V(x,0,z))>8)points.push(new V(x,0,z))
 let path=[]
 points.forEach((p,i)=>{
  let a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length],r=def.radius
  let from=p.clone().lerp(a,min(.46,r/a.distanceTo(p))),to=p.clone().lerp(b,min(.46,r/b.distanceTo(p)))
  for(let j=0;j<=5;j++){let t=j/5;path.push(from.clone().lerp(p,t).lerp(p.clone().lerp(to,t),t))}
 })
 let curve=new T.CatmullRomCurve3(path,true);curve.arcLengthDivisions=4096
 const length=curve.getLength(),n=Math.ceil(length*2),pts=curve.getSpacedPoints(n),cache=[]
 let origin=pts.reduce((i,p,j)=>p.distanceTo(points[0])<pts[i].distanceTo(points[0])?j:i,0)
 for(let i=0;i<n;i++){
  let j=(i+origin)%n,p=pts[j],v=pts[(j+3)%n].clone().sub(pts[(j+n-3)%n]).normalize()
  cache.push({x:p.x,z:p.z,dx:v.x,dz:v.z})
 }
 const bridgeA=def.reverse?(length-1405):1285
 const bridgeB=def.reverse?(length-1285):1405
 const bridgeMid=(bridgeA+bridgeB)*.5,bridgeHalf=(bridgeB-bridgeA)*.5,bridgePeak=1.95
 function elevation(s){
  if(campus!==1)return 0
  const u=wrap(s,length),dx=abs(u-bridgeMid)
  if(dx>=bridgeHalf)return 0
  const t=.5*(1+cos(PI*dx/bridgeHalf))
  return bridgePeak*t*t
 }
 function grade(s){
  if(campus!==1)return 0
  return (elevation(s+.5)-elevation(s-.5))
 }
 function at(s,off=0){
  let u=wrap(s,length)*n/length,i=Math.floor(u)%n,k=u-Math.floor(u),a=cache[i],b=cache[(i+1)%n]
  let dx=mix(a.dx,b.dx,k),dz=mix(a.dz,b.dz,k)
  return {y:elevation(s),x:mix(a.x,b.x,k)-dz*off,z:mix(a.z,b.z,k)+dx*off,dx,dz,angle:atan2(dx,dz)}
 }
 function bend(s,d=9){let a=at(s-d),b=at(s+d);return atan2(a.dx*b.dz-a.dz*b.dx,a.dx*b.dx+a.dz*b.dz)/(2*d)}
 const speedBumps=def.bumpFracs.map(f=>f*length)
 const brickZones=def.brickZones.map(([a,b])=>[a*length,b*length])
 const manholes=def.manholes.map(([f,d])=>({s:f*length,d}))
 return {
  index,campus,night:def.night,reverse:def.reverse,
  at,bend,length,elevation,grade,pts:cache,
  width:def.width,laps:def.laps,name:def.name,title:def.title,short:def.short,
  sections:def.sections,speedBumps,brickZones,manholes
 }
}
