import {T,V,PI,tau,sin,cos,abs,max,min,mix,clamp,group,mesh,orb,box,cyl,face,mat,texture} from './engine'
import {bell,profile,surface,sweep,paint,complexion} from './character'
import kobeRgb from './kobe.rgb'

// Custom BUPT Kart Drivers:
// 3: 美团袋鼠（肥嘟嘟）   - Custom Pixar plush shader + ultra-chubby pear-dumpling "肥嘟嘟" body & plump cheeks + goofy clear innocent eyes + kangaroo snout + black-tipped tall ears + mini Meituan cap + "拼好饭" pouch bento + "美团外卖" thermal back box!
// 4: 牛来（2026抽象小牛） - Faithfully sculpted low-poly flat-shaded earthy-yellow calf + tapered cow snout + glazed deadpan eyes w/ heavy eyelids + cupped drooping cow ears + tiny calf horn buds + red "牛来" amulet + cloven hooves!
// 5: 牢大（Kobe 24）      - True 1:1 athletic Kobe skull + sleek curved purple-gold Mamba sunglasses + cylindrical wrinkled LAKERS #24 / BRYANT #24 jersey!

const knitTex=texture(256,256,(g,w,h)=>{
 g.fillStyle='#dadada';g.fillRect(0,0,w,h)
 g.strokeStyle='#ffffff';g.lineWidth=2
 for(let i=0;i<w;i+=8)for(let j=0;j<h;j+=8){
  g.beginPath();g.moveTo(i,j);g.lineTo(i+4,j+6);g.lineTo(i+8,j);g.stroke()
 }
})
knitTex.wrapS=knitTex.wrapT=T.RepeatWrapping;knitTex.repeat.set(3,2)

// Soft Pixar vinyl-plush shader matching drivers.js (奶蛙 & 奶龙) for 肥嘟嘟美团袋鼠!
function meituanPlushMat(lowHex,highHex,rimHex=0xfff2a8){
 return new T.ShaderMaterial({
  uniforms:{
   cLow:{value:new T.Color(lowHex)},
   cHigh:{value:new T.Color(highHex)},
   cRim:{value:new T.Color(rimHex)}
  },
  vertexShader:`
   varying vec3 vN,vEye;
   void main(){
    vN=normalMatrix*normal;
    vec4 mv=modelViewMatrix*vec4(position,1.);
    vEye=-mv.xyz;
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:`
   uniform vec3 cLow,cHigh,cRim;
   varying vec3 vN,vEye;
   void main(){
    vec3 N=normalize(vN),V=normalize(vEye);
    vec3 L=normalize(vec3(-.50,.80,.58));
    float diff=clamp(.50+.52*dot(N,L),0.,1.);
    float rim=pow(1.-max(0.,dot(N,V)),2.3);
    float spec=pow(max(0.,dot(N,normalize(V+L))),14.);
    vec3 col=mix(cLow,cHigh,diff);
    col+=cRim*(.16*rim+.10*spec);
    col*=1.-.10*smoothstep(.15,.85,-N.y);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 })
}

function clothMat(color,emissive=0x0a0c14){
 return new T.MeshPhongMaterial({color,map:knitTex,emissive,specular:0x222634,shininess:14})
}
function toyMat(c,shininess=46){
 return new T.MeshPhongMaterial({color:c,specular:0x555c68,shininess})
}
function lowPolyMat(c,emissive=0x1c1205){
 return new T.MeshPhongMaterial({color:c,emissive,specular:0x2a2216,shininess:10,flatShading:true})
}

// === 3. 肥嘟嘟美团袋鼠（“你胆子真是肥嘟嘟的啊！”）===
const meituanBoxTex=texture(256,256,(g,w,h)=>{
 g.fillStyle='#ffd100';g.fillRect(0,0,w,h)
 g.fillStyle='#1b1d22';g.fillRect(0,0,w,36);g.fillRect(0,h-26,w,26)
 // Iconic cute chubby kangaroo silhouette logo
 g.fillStyle='#1b1d22'
 g.beginPath();g.ellipse(w/2,86,32,26,0,0,PI*2);g.fill()
 g.beginPath();g.ellipse(w/2-14,50,8,20,-.18,0,PI*2);g.fill()
 g.beginPath();g.ellipse(w/2+14,50,8,20,.18,0,PI*2);g.fill()
 g.fillStyle='#ffd100'
 g.beginPath();g.arc(w/2-11,83,5,0,PI*2);g.arc(w/2+11,83,5,0,PI*2);g.fill()
 g.textAlign='center';g.textBaseline='middle'
 g.fillStyle='#1b1d22';g.font='1000 48px "Microsoft YaHei",sans-serif';g.fillText('美团外卖',w/2,154)
 g.fillStyle='#1b1d22';g.fillRect(30,186,w-60,36)
 g.fillStyle='#ffd100';g.font='bold 24px "Microsoft YaHei",sans-serif';g.fillText('拼好饭 肥嘟嘟',w/2,205)
})
const meituanChestTex=texture(160,72,(g,w,h)=>{
 g.fillStyle='#1a1c22';g.fillRect(0,0,w,h)
 g.strokeStyle='#ffd100';g.lineWidth=6;g.strokeRect(4,4,w-8,h-8)
 g.fillStyle='#ffd100';g.font='1000 32px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
 g.fillText('美团外卖',w/2,h/2+2)
})

// Ultra-chubby pear-dumpling body profile (extra 肥嘟嘟 belly & squish!)
const meituanTorso=[
 [-.04,.02,-.06,-.04],[.05,.38,-.32,.32],[.20,.56,-.42,.52],
 [.42,.60,-.44,.58],[.64,.52,-.38,.48],[.84,.42,-.32,.36],
 [.98,.31,-.25,.28],[1.06,.02,-.02,.02]
]
// Iconic viral "肥嘟嘟" pear-shaped chubby kangaroo head (plump sagging lower cheeks, narrower forehead!)
const meituanHeadRows=[
 [-.44,.02,.02,.02],[-.40,.30,-.22,.28],[-.30,.46,-.36,.44],
 [-.16,.54,-.42,.49],[-.02,.52,-.43,.48],[.14,.46,-.41,.43],
 [.28,.38,-.36,.36],[.39,.26,-.24,.24],[.45,.02,-.02,.02]
]

export function meituan(parent,detail=true,riding=false){
 const body=group(parent,0,.63,-.155),head=group(body,0,1.38,.05)
 const fur=meituanPlushMat(0xd69600,0xffd814,0xfff7ba)
 const furWarm=meituanPlushMat(0xc88200,0xffc600,0xffe890)
 const cream=meituanPlushMat(0xe5cfa0,0xfff7de,0xffffff)
 const pink=meituanPlushMat(0xe67268,0xffa69e,0xffd6d0)
 const black=clothMat(0x1b1d22,0x08090c)
 const vestYellow=clothMat(0xffd000,0x2a1f00)
 const darkBrown=toyMat(0x281409,95)
 const whiteSclera=new T.MeshPhongMaterial({color:0xffffff,emissive:0x444444,specular:0xffffff,shininess:80})

 // 1. Ultra-chubby plush "肥嘟嘟" pear-dumpling torso!
 surface(body,fur,detail?52:26,detail?30:16,(u,v)=>{
  const a=tau*(u-.5),y=mix(-.04,1.06,v),[w,back,tip]=profile(meituanTorso,y)
  return [w*sin(a),y,mix(back,tip,(1+cos(a))*.5)]
 })
 // Big round cream belly + squishy kangaroo pouch (育儿袋) holding a "拼好饭" bento box & milk tea!
 orb(body,cream,0,.42,.29,.42,.38,.30)
 const pouch=orb(body,furWarm,0,.28,.43,.32,.18,.18)
 pouch.rotation.x=.22
 // Tiny cute "拼好饭" bento box & milk tea peeking out of his kangaroo pouch!
 box(body,0xfffdf5,-.07,.39,.50,.15,.11,.10,.02).rotation.z=.12
 box(body,0xff5252,-.07,.445,.50,.16,.025,.11,.01).rotation.z=.12
 cyl(body,0xffe4b8,.08,.41,.50,.052,.11)
 cyl(body,0x1d1f24,.095,.51,.50,.009,.08).rotation.z=-.24

 // 2. Iconic Meituan Rider Zip Jacket (sleek black collar + shoulder trim + chest badge)
 const collarPts=Array.from({length:25},(_,i)=>{
  const a=tau*i/24
  return [.32*sin(a),.91-.05*max(0,cos(a)),.28*cos(a)]
 })
 sweep(body,black,collarPts,.052,1,32,8)
 for(const s of [-1,1]){
  orb(body,black,s*.37,.78,-.02,.18,.15,.24)
  orb(body,vestYellow,s*.26,.68,.20,.15,.22,.16)
 }
 face(body,mat(meituanChestTex),0,.75,.48,.24,.11)

 // 3. Iconic "肥嘟嘟" Pear-Cheeked Plush Kangaroo Head!
 surface(head,fur,detail?56:28,detail?32:16,(u,v)=>{
  const a=tau*(u-.5),y=mix(-.44,.45,v),[w,back,tip]=profile(meituanHeadRows,y)
  return [w*sin(a),y,mix(back,tip,(1+cos(a))*.5)]
 })
 // Soft plump cream lower cheek/snout cushion
 orb(head,cream,0,-.12,.33,.30,.20,.23)
 // Tapered cute kangaroo nose bridge + plump chubby rosy cheeks
 orb(head,fur,0,-.01,.42,.16,.11,.14)
 for(const s of [-1,1])orb(head,pink,s*.33,-.11,.34,.115,.068,.050)
 // Glossy dark-brown kangaroo button nose + cheeky "ω" fat-kangaroo smile!
 orb(head,darkBrown,0,.015,.545,.074,.052,.048)
 for(const s of [-1,1]){
  sweep(head,darkBrown,[
   [0,-.065,.525],[s*.048,-.115,.515],[s*.098,-.102,.49],[s*.128,-.078,.47]
  ],.015,1,12,6)
  // Viral "清澈愚蠢" Big Glossy Innocent Eyes (crisp white sclera + big round dark pupils + huge catchlights!)
  const eye=group(head,s*.185,.105,.405)
  orb(eye,whiteSclera,0,0,0,.112,.120,.064)
  orb(eye,darkBrown,-s*.010,.004,.034,.082,.092,.046)
  orb(eye,mat(0xffffff,true),-s*.032,.038,.070,.034,.038,.018)
  orb(eye,mat(0xffffff,true),s*.022,-.024,.068,.016,.018,.012)
  // Cute slightly arched naive eyebrows
  sweep(head,darkBrown,[[s*.105,.255,.395],[s*.185,.280,.385],[s*.26,.250,.355]],.016,1,10,6)
 }

 // 4. Cute Signature Mini Meituan Yellow-Black Rider Visor Cap perched neatly between his tall upright kangaroo ears!
 orb(head,black,0,.35,.04,.27,.11,.26)
 const brim=box(head,toyMat(0x1b1d22,60),0,.33,.29,.34,.036,.19,.016)
 brim.rotation.x=.18
 box(head,toyMat(0xffd100,50),0,.37,.22,.16,.065,.06,.02)

 // 5. Tall Plump Upright Meituan Kangaroo Ears (yellow outer + soft peach-pink inner + signature jet-black ear tips!)
 const ears=[]
 for(const s of [-1,1]){
  const ear=group(head,s*.24,.35,-.02,s*.14)
  ear.rotation.z=-s*.20
  orb(ear,fur,0,.24,0,.118,.28,.068)
  orb(ear,pink,0,.21,.038,.065,.185,.034)
  orb(ear,black,0,.44,0,.082,.082,.052)
  ears.push(ear)
 }

 // 6. Short chubby plush arms & paws gripping the wheel/handlebars cleanly!
 for(const s of [-1,1]){
  if(!riding){
   sweep(body,fur,[[s*.20,.05,-.06],[s*.24,.14,.36],[s*.23,.05,.62]],.155,1,14,10)
   orb(body,furWarm,s*.23,.06,.72,.135,.10,.19)
  }
  sweep(body,vestYellow,[[s*.38,.74,.04],[s*.48,.58,.18],[s*.42,.44,.39],[s*.31,.43,.56]],t=>.142-.044*t,1,20,10)
  orb(body,fur,s*.295,.43,.63,.102,.096,.098)
 }

 // 7. Iconic Yellow "美团外卖 · 拼好饭" Thermal Delivery Box strapped cleanly on upper back!
 const dbox=group(body,0,.72,-.50)
 box(dbox,toyMat(0xffd100,40),0,0,0,.64,.56,.36,.055)
 box(dbox,black,0,.24,0,.66,.09,.38,.03)
 for(const s of [-1,1])box(dbox,black,s*.25,.06,.21,.06,.48,.06,.02)
 face(dbox,mat(meituanBoxTex),0,0,-.185,.56,.50,PI)

 // 8. Thick plump bouncy kangaroo tail curving cleanly behind!
 const tail=group(body,0,.16,-.35)
 sweep(tail,fur,[[0,0,0],[0,.02,-.32],[0,.18,-.62],[0,.36,-.76]],t=>.175-.090*t,.92,16,10)

 function animate(t,lean,boost,pose=0,greet=0){
  head.rotation.set(.025*sin(t*2.8)+.08*boost+.10*pose,.20*lean+.34*greet+.18*pose,-.10*lean-.08*greet,'YXZ')
  head.position.y=1.38+.014*sin(t*3.8)+.022*abs(sin(t*7))*pose
  ears.forEach((e,i)=>{
   const side=i?1:-1
   e.rotation.z=-side*.20+sin(t*(boost||greet?12:3.4)+i)*.09*(boost||greet?2.2:1)
   e.rotation.x=-.08-(boost?.26:0)+.06*sin(t*4+i)
  })
  tail.rotation.y=sin(t*(boost?14:4.5))*(boost?.36:.18)
  tail.rotation.x=.06*sin(t*6)
 }
 return {body,head,animate}
}

// === 4. 牛来（2026现象级抽象低模 3D 小黄牛：“妈妈——！有小绳头！”）===
const niulaiTagTex=texture(128,128,(g,w,h)=>{
 g.fillStyle='#dc2020';g.fillRect(0,0,w,h)
 g.strokeStyle='#ffde59';g.lineWidth=10;g.strokeRect(8,8,w-16,h-16)
 g.fillStyle='#ffeb78';g.font='1000 54px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
 g.fillText('牛来',w/2,h/2+4)
})

const niulaiTorsoRows=[
 [-.04,.02,-.06,-.04],[.06,.34,-.28,.28],[.28,.41,-.33,.35],
 [.56,.39,-.32,.34],[.82,.34,-.28,.30],[.98,.26,-.22,.23],[1.06,.02,-.02,.02]
]

export function niulai(parent,detail=true,riding=false){
 const body=group(parent,0,.63,-.155),head=group(body,0,1.37,.05)
 // Deliberately authentic 2026《牛来》earthy-yellow low-poly flat-shaded 3D calf materials!
 const hide=lowPolyMat(0xd9a242,0x241706)
 const hideDark=lowPolyMat(0xb27b26,0x1a1004)
 const belly=lowPolyMat(0xf1d798,0x241c0e)
 const snoutMat=lowPolyMat(0xe8bc92,0x26180e)
 const hoof=lowPolyMat(0x3a2414,0x0c0704)
 const hornBud=lowPolyMat(0x94704a,0x181008)
 const whiteEye=new T.MeshPhongMaterial({color:0xfaf6ec,emissive:0x32302c,specular:0x222222,shininess:22,flatShading:true})
 const blackPupil=new T.MeshBasicMaterial({color:0x0a0a0d})

 // 1. Faceted low-poly upright "两足站立小牛" torso (8-sided sculpted calf silhouette!)
 surface(body,hide,8,6,(u,v)=>{
  const a=tau*(u-.5),y=mix(-.04,1.06,v),[w,back,tip]=profile(niulaiTorsoRows,y)
  return [w*sin(a),y,mix(back,tip,(1+cos(a))*.5)]
 })
 // Lighter tan low-poly calf belly & dorsal ridge tuft
 mesh(body,new T.CylinderGeometry(.25,.32,.66,7),belly,0,.44,.16)
 // Small cow shoulder hump + lumpy neck
 mesh(body,new T.CylinderGeometry(.23,.28,.32,7),hide,0,.97,.02)

 // Lucky Red "牛来" Amulet hanging cleanly on chest
 const ropePts=Array.from({length:17},(_,i)=>{const a=tau*i/16;return [.28*sin(a),.90,.28*cos(a)]})
 sweep(body,0xd82424,ropePts,.022,1,16,6)
 box(body,0xdc2020,0,.74,.38,.27,.22,.05,.01)
 face(body,mat(niulaiTagTex),0,.74,.412,.23,.18)

 // 2. Authentically Sculpted Low-Poly Calf Head (tapered cow bridge + beveled chunky cow muzzle — unmistakably a calf, NOT a sheep!)
 const cranium=mesh(head,new T.IcosahedronGeometry(.39,1),hide,0,.09,-.03)
 cranium.scale.set(1.00,.92,1.12)
 // Slightly tapered mid-bridge leading smoothly into the broad cow muzzle
 const bridge=mesh(head,new T.CylinderGeometry(.24,.30,.28,6),hide,0,-.02,.24)
 bridge.rotation.x=PI/2
 // Iconic broad low-poly fleshy calf muzzle/snout!
 const snout=mesh(head,new T.IcosahedronGeometry(.28,1),snoutMat,0,-.12,.41)
 snout.scale.set(1.12,.72,.82)
 // Two wide-spaced dark cow nostrils + iconic deadpan straight/slightly crooked "蜜汁微笑" mouth!
 for(const s of [-1,1]){
  const nos=mesh(head,new T.CylinderGeometry(.042,.048,.05,6),hoof,s*.14,-.075,.61)
  nos.rotation.set(PI/2,0,s*.25)
 }
 box(head,hoof,0,-.205,.585,.22,.024,.04)
 // Little low-poly calf chin jaw
 orb(head,snoutMat,0,-.235,.43,.18,.075,.16)

 // 3. Iconic "万年面瘫 + 呆滞迷离" Glazed Wide-Set Calf Eyes with Heavy Flat-Shaded Eyelids!
 const pupils=[]
 for(const s of [-1,1]){
  const eye=group(head,s*.245,.125,.315)
  mesh(eye,new T.IcosahedronGeometry(.115,1),whiteEye,0,0,0)
  // Heavy half-drooping deadpan upper eyelid (signature《牛来》vacant staring expression!)
  const lid=box(eye,hideDark,0,.072,.045,.20,.068,.12,.01)
  lid.rotation.z=-s*.10
  // Tiny slightly-unfocused staring pupils!
  const pup=mesh(eye,new T.SphereGeometry(.040,8,8),blackPupil,s*.018,-.008,.098)
  pupils.push(pup)
 }

 // 4. Cupped Drooping Horizontal Low-Poly Calf Ears (classic floppy cow ears!)
 const ears=[]
 for(const s of [-1,1]){
  const ear=group(head,s*.35,.19,-.03)
  ear.rotation.set(.08,s*.16,s*.08)
  const eOut=mesh(ear,new T.ConeGeometry(.13,.38,5),hide,s*.17,-.02,0)
  eOut.rotation.z=-s*1.75
  eOut.scale.set(1,1,.46)
  const eIn=mesh(ear,new T.ConeGeometry(.07,.24,5),snoutMat,s*.16,-.03,.032)
  eIn.rotation.z=-s*1.75
  eIn.scale.set(1,1,.34)
  ears.push(ear)
 }

 // 5. Tiny baby calf forehead tuft + teeny barely-sprouted horn bumps (protagonist 牛来 hasn't grown big horns!)
 mesh(head,new T.ConeGeometry(.09,.15,5),hideDark,0,.43,.10).rotation.x=.35
 for(const s of [-1,1]){
  const hb=mesh(head,new T.ConeGeometry(.052,.10,5),hornBud,s*.19,.41,.01)
  hb.rotation.z=-s*.26
 }

 // 6. Stiff upright low-poly calf front legs/cloven hooves gripping wheel + rear hooves!
 for(const s of [-1,1]){
  if(!riding){
   sweep(body,hide,[[s*.17,.06,-.06],[s*.22,.16,.38],[s*.22,.06,.66]],.12,1,8,6)
   box(body,hoof,s*.22,.05,.73,.16,.13,.22,.02)
  }
  orb(body,hide,s*.34,.75,.02,.13,.13,.13)
  sweep(body,hide,[[s*.34,.75,.02],[s*.44,.58,.18],[s*.38,.43,.42],[s*.30,.43,.58]],.092,1,10,6)
  // Distinct cloven cow hoof gripping wheel
  box(body,hoof,s*.295,.43,.64,.14,.13,.15,.02)
 }

 // 7. Thin low-poly cow tail with dark brown tuft!
 const tail=group(body,0,.20,-.36)
 sweep(tail,hide,[[0,0,0],[0,-.06,-.24],[0,.06,-.46]],.038,1,8,5)
 mesh(tail,new T.ConeGeometry(.085,.20,5),hoof,0,.10,-.54).rotation.x=-1.1

 function animate(t,lean,boost,pose=0,greet=0){
  // Comically stiff low-poly stepped head tilt + terrified bug-eyed jitter when "小绳头" ult triggers!
  const jerk=Math.round(sin(t*3.2)*3)/3*.04
  head.rotation.set(.04*sin(t*2.2)+.10*boost+.14*pose,.18*lean+.30*greet+jerk,-.10*lean+.12*sin(t*6)*greet,'YXZ')
  head.position.y=1.37+.018*abs(sin(t*4.2))+.03*pose
  ears.forEach((e,i)=>{
   const s=i?1:-1
   e.rotation.z=s*.08+sin(t*(boost||greet||pose?16:4)+i*PI)*.16
  })
  pupils.forEach((p,i)=>{
   const s=i?1:-1
   const amp=pose?.036:boost?.024:.018
   p.position.x=s*.018+sin(t*(pose?24:boost?16:2.5)+i*2)*amp
   p.position.y=-.008+cos(t*(pose?20:boost?14:2.1)+i)*amp*.8
  })
  tail.rotation.y=sin(t*(boost||pose?18:5))*.42
 }
 return {body,head,animate}
}

// === 5. 牢大（Kobe 24）: True 1:1 Zero-Distortion Kobe Bryant Athletic Skull + Sleek Purple-Gold Mamba Sunglasses + Wrinkled LAKERS #24 / BRYANT #24 Jersey ===
const kobeSkull=[
 [-.415,.002,.185,.200],[-.398,.116,.066,.316],[-.362,.198,-.014,.362],
 [-.286,.248,-.102,.386],[-.184,.282,-.208,.376],[-.088,.300,-.294,.364],
 [.024,.322,-.352,.344],[.106,.314,-.360,.334],[.208,.308,-.342,.308],
 [.304,.282,-.292,.278],[.380,.210,-.216,.204],[.426,.122,-.132,.124],[.445,.001,-.008,.001]
]
const kobeAlbedo=paint(kobeRgb,112,176,(i,j)=>{
 const y=(84-j)/172,w=profile(kobeSkull,y)[0]
 return min((w*158-abs(i-56))/11,(j-7)/14,(168-j)/8)
})
const kobeSkin=new T.MeshPhongMaterial({color:0x8c553b,emissive:0x321a0f,specular:0x422b1e,shininess:22})
const kobeJerseyTex=texture(1024,512,(g,w,h)=>{
 g.fillStyle='#ffcb18';g.fillRect(0,0,w,h)
 g.fillStyle='#ffeb758c'
 for(let y=0;y<h;y+=7)for(let x=0;x<w;x+=7)g.fillRect(x+y%2*3,y,3,3)
 g.fillStyle='#532484'
 g.fillRect(0,0,44,h);g.fillRect(468,0,88,h);g.fillRect(980,0,44,h)
 g.fillStyle='#fff9ef'
 g.fillRect(44,0,10,h);g.fillRect(458,0,10,h);g.fillRect(556,0,10,h);g.fillRect(970,0,10,h)
 g.textAlign='center';g.textBaseline='middle';g.lineJoin='round'
 function label(x,y,text,font,stroke){
  g.font=font;g.strokeStyle='#fff9ef';g.lineWidth=stroke;g.strokeText(text,x,y)
  g.fillStyle='#512482';g.fillText(text,x,y)
 }
 label(256,148,'LAKERS','italic 1000 56px Georgia',6)
 label(768,112,'BRYANT','bold 50px Arial',5)
 for(const [x,y] of [[256,264],[768,254]])label(x,y,'24','1000 174px Arial',11)
})
const kobeJerseyMat=new T.MeshPhongMaterial({map:kobeJerseyTex,specular:0x2c2212,shininess:16})
const kobeChest=[[0,.31,.18],[.114,.35,.216],[.243,.394,.247],[.441,.358,.223],[.652,.399,.258],[.804,.437,.267],[.946,.392,.219],[1.022,.219,.168]]

function mambaShades(head){
 const shades=group(head,0,.068,0)
 const lensMat=new T.MeshPhongMaterial({color:0x0a0912,emissive:0x1a0b2e,specular:0xe0b8ff,shininess:150,side:T.DoubleSide})
 const frameMat=new T.MeshPhongMaterial({color:0x17141f,specular:0x8870b8,shininess:90})
 const goldTrim=new T.MeshPhongMaterial({color:0xffca24,emissive:0x362400,specular:0xfff6c4,shininess:120})
 for(const s of [-1,1]){
  surface(shades,lensMat,14,10,(u,v)=>{
   const a=s*mix(.10,.82,u)
   const topY=.070-.016*u+.010*sin(PI*u)
   const botY=-.062+.022*u*u-.012*sin(PI*u)
   const y=mix(botY,topY,v)
   const rad=.378+.026*sin(PI*u)*sin(PI*v)
   return [rad*sin(a),y,rad*cos(a)+.012]
  },s<0)
  const topRim=Array.from({length:11},(_,i)=>{
   const u=i/10,a=s*mix(.08,.85,u),y=.072-.016*u+.010*sin(PI*u)
   return [.382*sin(a),y,.382*cos(a)+.014]
  })
  const botRim=Array.from({length:11},(_,i)=>{
   const u=i/10,a=s*mix(.08,.85,u),y=-.064+.022*u*u-.012*sin(PI*u)
   return [.380*sin(a),y,.380*cos(a)+.014]
  })
  sweep(shades,frameMat,topRim,.013,1,16,8)
  sweep(shades,frameMat,botRim,.010,1,16,8)
  sweep(shades,frameMat,[
   [s*.296,.050,.262],[s*.326,.040,.132],[s*.324,.018,.006],[s*.304,-.020,-.072]
  ],.012,1,16,8)
  box(shades,goldTrim,s*.316,.045,.202,.017,.017,.070,.005)
 }
 sweep(shades,goldTrim,[[-.044,.064,.390],[0,.070,.398],[.044,.064,.390]],.010,1,10,8)
 sweep(shades,goldTrim,[[-.040,.022,.390],[0,.030,.398],[.040,.022,.390]],.009,1,10,8)
}

export function kobe(parent,detail=true,riding=false){
 const body=group(parent,0,.63,-.155),head=group(body,0,1.43,.035)
 const gold=0xffc222,purple=0x532484,white=0xfff9ee
 const headMat=complexion(kobeAlbedo,{value:new T.Vector2(-1,-1)},.40)
 headMat.specular.setHex(0x36241a)
 const baseBrown=new T.Color(0x90583d)
 surface(head,headMat,detail?132:54,detail?88:42,(u,v)=>{
  const a=(u-.5)*tau,y=mix(-.415,.445,v),[w,back,nose]=profile(kobeSkull,y)
  const x=w*sin(a),s=abs(x),f=max(0,cos(a)),z=mix(back,nose,(1+cos(a))*.5)
  const cheek=.024*bell((s-.18)/.092)*bell((y+.02)/.062)
  const bridge=.042*bell(x/.046)*bell((y+.012)/.096)
  const tip=.054*bell(x/.062)*bell((y+.112)/.038)+.028*bell((s-.070)/.028)*bell((y+.126)/.022)
  const eyeSock=bell((s-.132)/.088)*(.024*bell((y-.130)/.034)-.026*bell((y-.064)/.048)+.012*bell((y-.062)/.022))
  const lip=y+.248+.012*(x/.112)**2
  const lips=bell((x/.126)**2)*(.014*bell((lip-.020)/.019)+.017*bell((lip+.025)/.020)-.008*bell(lip/.008))
  const jawShade=clamp((-y-.06)*.42,0,.20)
  const col=baseBrown.clone().multiplyScalar(1-.14*(1-f)-jawShade)
  const relief=min(1,f*3)*(cheek+bridge+tip+eyeSock+lips)
  return [x,y,z+relief,col,f?(56+162*x)/112:(a<0?0:1),(84-y*172)/176]
 })
 for(const s of [-1,1]){
  const ear=group(head,s*.316,.010,-.012,s*.96)
  orb(ear,kobeSkin,0,0,0,.080,.114,.052)
  orb(ear,0x522e20,0,0,.021,.048,.076,.041)
  sweep(ear,kobeSkin,[[-.039*s,.054,.023],[.008*s,.086,.032],[.054*s,.046,.029],[.020*s,-.052,.038],[-.007*s,-.046,.041]],.015,1,16,8)
 }
 mambaShades(head)

 surface(body,kobeJerseyMat,detail?84:42,detail?40:20,(u,v)=>{
  const a=tau*u-PI/2,y=v*1.022,[w,d]=profile(kobeChest,y)
  const fold=(.008*sin(21*a+5*v)+.005*sin(42*a-3*v))*(1-v)
  return [(w+fold)*sin(a),y,(d+fold)*cos(a)]
 })
 orb(body,kobeSkin,0,.985,0,.232,.269,.201)
 for(let k of [0,1,2]){
  let pts=Array.from({length:33},(_,i)=>{
   let a=tau*i/32
   return [.254*sin(a),.984+.015*k-.13*max(0,cos(a))**3,.244*cos(a)]
  })
  sweep(body,[purple,white,gold][k],pts,.013,1,40,8)
 }
 for(const s of [-1,1]){
  if(!riding){
   sweep(body,gold,[[s*.174,.052,-.09],[s*.219,.168,.392],[s*.22,.104,.541]],.165,1,16,10)
   sweep(body,s===1?purple:kobeSkin,[[s*.215,.116,.484],[s*.209,.049,.731]],.097,1,14,10)
   box(body,purple,s*.217,.053,.742,.195,.171,.312,.065)
  }
  const arm=group(body)
  orb(arm,kobeSkin,s*.442,.813,.016,.166,.171,.204)
  sweep(arm,kobeSkin,[[s*.422,.853,.021],[s*.524,.657,.068],[s*.49,.447,.217],[s*.414,.418,.413],[s*.305,.427,.633]],
   t=>.128+.034*bell((t-.29)/.125)+.031*bell((t-.62)/.135)-.057*t,1,24,10)
  for(let i=0;i<2;i++){
   sweep(body,i?white:purple,[[s*(.358+.017*i),.943,-.106],[s*(.36+.017*i),.946,.113],[s*(.38+.017*i),.792,.183],[s*(.405+.017*i),.626,.058]],.014,1,18,8)
  }
  if(s===-1)sweep(arm,purple,[[-.524,.615,.091],[-.49,.447,.217],[-.414,.418,.413],[-.321,.425,.588]],t=>.158-.075*t+.015*sin(t*PI),1,22,10)
  else sweep(arm,gold,[[.35,.421,.538],[.332,.425,.581]],.091,1,5,8)
  orb(arm,kobeSkin,s*.295,.429,.646,.091,.102,.085)
  orb(arm,kobeSkin,s*.225,.492,.664,.061,.039,.049)
  for(let j=0;j<4;j++)orb(arm,kobeSkin,s*.289,.371+.042*j,.708,.067,.026,.039)
 }

 function animate(t,lean,boost,pose=0,greet=0){
  head.rotation.set(.018*sin(2*t)+.08*boost-.073*greet+.11*pose,.183*lean+.453*greet+.14*pose,-.08*lean+.059*greet,'YXZ')
  head.position.y=1.43+.008*sin(3*t)+.016*cos(13*t)*pose
 }
 return {body,head,animate}
}

// === ZERO-CLIPPING 3D Ultimate VFX Rig (All 6 Drivers across Kart / Bike / Scooter) ===
export function attachUltFx(parent,id,seatOffset=0){
 const fx=group(parent,0,0,0)
 fx.visible=false
 let parts={}
 const headTop=[2.30,2.30,2.82,2.92,2.70,2.68][id]+seatOffset

 if(id===0){
  const rings=[]
  for(let i=0;i<3;i++){
   const r=mesh(fx,new T.TorusGeometry(1.85+i*.32,.06,8,32),new T.MeshBasicMaterial({color:i%2?0x4bff88:0xd9ff3b,transparent:true,opacity:.75}),0,.26,0)
   r.rotation.x=PI/2;rings.push(r)
  }
  const haTex=texture(128,128,g=>{
   g.fillStyle='rgba(26,198,161,0.90)';g.beginPath();g.arc(64,64,56,0,PI*2);g.fill()
   g.fillStyle='#ffef4d';g.font='1000 74px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
   g.fillText('哈',64,68)
  })
  const has=[-1,1].map(e=>{
   const sp=new T.Sprite(new T.SpriteMaterial({map:haTex,transparent:true}))
   sp.position.set(e*1.45,headTop+.25,0);sp.scale.set(.78,.78,1);fx.add(sp);return sp
  })
  parts={rings,has}
 }else if(id===1){
  const holo=new T.MeshBasicMaterial({color:0xff8c14,transparent:true,opacity:.60,depthWrite:false})
  const holoBelly=new T.MeshBasicMaterial({color:0xfff2a6,transparent:true,opacity:.72,depthWrite:false})
  const holoCar=new T.MeshBasicMaterial({color:0xff6600,transparent:true,opacity:.52,depthWrite:false})
  const holoWheel=new T.MeshBasicMaterial({color:0x4a2008,transparent:true,opacity:.65,depthWrite:false})
  const clones=[-1,1].map(e=>{
   const c=group(fx,e*1.95,.24,-.15)
   box(c,holoCar,0,.28,0,.86,.24,1.35,.07)
   box(c,holoBelly,0,.60,-.60,.96,.08,.22,.03)
   for(let sx of [-1,1])for(let sz of [-1,1])cyl(c,holoWheel,sx*.48,.20,sz*.44,.18,.16).rotation.z=PI/2
   orb(c,holo,0,.74,-.04,.40,.44,.38)
   orb(c,holoBelly,0,.68,.18,.27,.30,.24)
   orb(c,holo,0,1.32,.06,.41,.38,.40)
   for(let sx of [-1,1])orb(c,mat(0xffffff,true),sx*.16,1.36,.38,.07,.08,.04)
   mesh(c,new T.ConeGeometry(.12,.34,5),holo,0,.64,-.52).rotation.x=-1.15
   orb(c,new T.MeshBasicMaterial({color:0xff3b00,transparent:true,opacity:.80}),0,.30,-.88,.22,.22,.62)
   return {c,e}
  })
  parts={clones}
 }else if(id===2){
  const boxMat=new T.MeshBasicMaterial({color:0x00d8ff,transparent:true,opacity:.20,depthWrite:false,side:T.DoubleSide})
  const marquee=group(fx,0,.86,4.95)
  box(marquee,boxMat,0,0,0,3.6,1.45,1.25)
  marquee.add(new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(3.62,1.47,1.27)),new T.LineBasicMaterial({color:0x66f2ff})))
  const anchorMat=mat(0xffffff,true)
  for(let sx of [-1,1])for(let sy of [-1,1])for(let sz of [-1,1])box(marquee,anchorMat,sx*1.81,sy*.74,sz*.64,.14,.14,.14)
  const eraser=box(marquee,mat(0xff8ec8,true),0,0,0,.36,1.35,1.14)
  parts={marquee,eraser}
 }else if(id===3){
  // 美团袋鼠 Ult: 《你胆子真是肥嘟嘟的啊！》 - Imperial-yellow "黄袍加身" aura rings + orbiting "拼好饭" bento boxes + viral meme banner!
  const rings=[
   mesh(fx,new T.TorusGeometry(1.90,.085,8,36),new T.MeshBasicMaterial({color:0xffd100,transparent:true,opacity:.88}),0,.26,0),
   mesh(fx,new T.TorusGeometry(2.16,.070,8,36),new T.MeshBasicMaterial({color:0xff5500,transparent:true,opacity:.80}),0,.48,0)
  ]
  rings.forEach(r=>r.rotation.x=PI/2)
  const memeTex=texture(320,96,(g,w,h)=>{
   g.fillStyle='#ffd100';g.beginPath();g.roundRect(6,6,w-12,h-12,24);g.fill()
   g.strokeStyle='#1b1d22';g.lineWidth=8;g.stroke()
   g.fillStyle='#1b1d22';g.font='1000 32px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
   g.fillText('胆子真是肥嘟嘟的!',w/2,h/2+2)
  })
  const badge=new T.Sprite(new T.SpriteMaterial({map:memeTex,transparent:true}))
  badge.position.set(0,headTop+.24,-.10);badge.scale.set(2.05,.62,1);fx.add(badge)
  const bentos=[]
  for(let i=0;i<3;i++){
   const b=group(fx,0,1.25+seatOffset*.4,0)
   box(b,mat(0xfffef4,true),0,0,0,.38,.18,.30,.03)
   box(b,mat(0xff4238,true),0,.10,0,.40,.05,.32,.02)
   box(b,mat(0xffd100,true),0,.13,0,.18,.025,.33,.01)
   bentos.push(b)
  }
  parts={rings,badge,bentos}
 }else if(id===4){
  // 牛来 Ult: 《妈妈——！有小绳头！》 - Low-poly wiggly green snake ("小绳头") chasing behind + PPT-style "妈妈——！有小绳头!" Sprite + orbiting "牛来" Red K-lines & golden spotted "豹拉" guardian!
  const rings=[]
  for(let i=0;i<3;i++){
   const r=mesh(fx,new T.TorusGeometry(1.88+i*.34,.065,8,32),new T.MeshBasicMaterial({color:i%2?0xffd23f:0xff2e2e,transparent:true,opacity:.82}),0,.24,0)
   r.rotation.x=PI/2;rings.push(r)
  }
  const tickTex=texture(320,96,(g,w,h)=>{
   g.fillStyle='#d91c1c';g.beginPath();g.roundRect(6,6,w-12,h-12,20);g.fill()
   g.strokeStyle='#ffde59';g.lineWidth=8;g.stroke()
   g.fillStyle='#ffef82';g.font='1000 32px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
   g.fillText('妈妈—! 有小绳头!',w/2,h/2+2)
  })
  const ticker=new T.Sprite(new T.SpriteMaterial({map:tickTex,transparent:true}))
  ticker.position.set(0,headTop+.30,-.10);ticker.scale.set(2.0,.60,1);fx.add(ticker)
  // Wiggly low-poly green snake ("小绳头") chasing right behind the vehicle!
  const snake=group(fx,0,.36,-1.85)
  const snMat=lowPolyMat(0x45c838,0x0c3408)
  const segs=[]
  for(let i=0;i<5;i++){
   const seg=mesh(snake,new T.IcosahedronGeometry(.14-i*.015,0),snMat,0,0,-i*.24)
   segs.push(seg)
  }
  orb(snake,mat(0xffffff,true),-.07,.06,.08,.04)
  orb(snake,mat(0xffffff,true),.07,.06,.08,.04)
  orb(snake,mat(0x111111,true),-.07,.06,.11,.02)
  orb(snake,mat(0x111111,true),.07,.06,.11,.02)
  box(snake,mat(0xff2b2b,true),0,-.02,.18,.04,.02,.14)
  // 2 rising Red K-lines + 1 low-poly spotted golden "豹拉" guardian head orbiting outside!
  const candles=[]
  for(let i=0;i<2;i++){
   const c=group(fx,0,1.1+seatOffset*.4,0)
   box(c,mat(0xff2626,true),0,0,0,.22,.70,.22,.02)
   box(c,mat(0xffd23f,true),0,0,0,.05,1.10,.05)
   candles.push(c)
  }
  const baola=group(fx,0,1.35+seatOffset*.4,0)
  mesh(baola,new T.IcosahedronGeometry(.22,0),lowPolyMat(0xf2b938,0x302006),0,0,0)
  for(const s of [-1,1]){
   mesh(baola,new T.ConeGeometry(.07,.13,4),lowPolyMat(0xf2b938),s*.15,.20,0)
   orb(baola,mat(0x281808,true),s*.08,.04,.18,.04)
  }
  parts={rings,ticker,snake,segs,candles,baola}
 }else{
  const rings=[
   mesh(fx,new T.TorusGeometry(1.86,.085,8,36),new T.MeshBasicMaterial({color:0xffca18,transparent:true,opacity:.84}),0,.26,0),
   mesh(fx,new T.TorusGeometry(2.06,.075,8,36),new T.MeshBasicMaterial({color:0x7632d6,transparent:true,opacity:.78}),0,.48,0)
  ]
  rings.forEach(r=>r.rotation.x=PI/2)
  const badgeTex=texture(128,128,g=>{
   g.fillStyle='#532294';g.beginPath();g.arc(64,64,58,0,PI*2);g.fill()
   g.strokeStyle='#ffca18';g.lineWidth=8;g.stroke()
   g.fillStyle='#ffca18';g.font='1000 66px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('24',64,68)
  })
  const badge=new T.Sprite(new T.SpriteMaterial({map:badgeTex,transparent:true}))
  badge.position.set(0,headTop+.42,-.18);badge.scale.set(.82,.82,1);fx.add(badge)
  parts={rings,badge}
 }

 function update(t,ult,wallGap=4){
  const active=ult>0
  fx.visible=active
  if(!active)return
  if(id===0){
   parts.rings.forEach((r,i)=>{
    const ph=(t*3.2+i*.33)%1
    r.scale.setScalar(1.0+ph*1.35);r.position.y=.24+ph*.55;r.material.opacity=(1-ph)*.85
   })
   parts.has.forEach((h,i)=>{h.position.y=headTop+.20+.26*abs(sin(t*14+i));h.material.rotation=.20*sin(t*16+i)})
  }else if(id===1){
   const spread=clamp(wallGap-.85,1.45,2.05)
   parts.clones.forEach(({c,e},i)=>{
    c.position.x=e*spread
    c.position.y=.22+.10*sin(t*14+i*PI)
    c.position.z=-.15+.30*sin(t*7+i*PI)
   })
  }else if(id===2){
   parts.eraser.position.x=sin(t*14)*1.52
   parts.marquee.position.z=4.95+.18*sin(t*9)
  }else if(id===3){
   parts.rings[0].scale.setScalar(1+.12*sin(t*16))
   parts.rings[1].scale.setScalar(1.05+.12*cos(t*16))
   parts.badge.position.y=headTop+.24+.10*sin(t*14)
   const orbitR=clamp(wallGap-.55,1.65,2.08)
   parts.bentos.forEach((b,i)=>{
    const a=t*5.0+i*tau/3
    b.position.set(cos(a)*orbitR,1.25+seatOffset*.4+.20*sin(t*9+i),sin(a)*orbitR)
    b.rotation.y=t*5+i
   })
  }else if(id===4){
   parts.rings.forEach((r,i)=>{
    const ph=(t*3.6+i*.33)%1
    r.scale.setScalar(1.0+ph*1.40);r.material.opacity=(1-ph)*.86
   })
   parts.ticker.position.y=headTop+.30+.12*sin(t*12)
   // Wiggly "小绳头" snake slithering furiously right behind 牛来!
   parts.snake.position.x=sin(t*14)*.42
   parts.segs.forEach((seg,i)=>{seg.position.x=sin(t*18-i*1.1)*.18})
   const orbitR=clamp(wallGap-.55,1.68,2.10)
   parts.candles.forEach((c,i)=>{
    const a=t*4.0+i*PI
    const lift=.85+.42*abs(sin(t*6+i))
    c.scale.y=lift
    c.position.set(cos(a)*orbitR,1.05+seatOffset*.4+.22*lift,sin(a)*orbitR)
    c.rotation.y=-a
   })
   const ba=t*4.0+PI*.5
   parts.baola.position.set(cos(ba)*orbitR,1.45+seatOffset*.4+.18*sin(t*8),sin(ba)*orbitR)
   parts.baola.rotation.y=-ba
  }else{
   parts.rings[0].scale.setScalar(1+.12*sin(t*14))
   parts.rings[1].scale.setScalar(1.04+.12*cos(t*14))
   parts.rings[0].rotation.z=t*5;parts.rings[1].rotation.z=-t*5
   parts.badge.position.y=headTop+.42+.12*sin(t*10)
  }
 }
 return {fx,update}
}
