import {T,V,PI,tau,sin,cos,abs,max,min,mix,clamp,group,mesh,orb,box,cyl,face,mat,texture} from '../core/engine'
import {bell,profile,surface,sweep,paint,complexion} from './character'
import kobeRgb from '../../assets/kobe.rgb'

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

// Soft Pixar vinyl-plush shader with procedural velvet grain, cheek blush, belly cream & soft crevice AO!
function meituanPlushMat(lowHex,highHex,rimHex=0xfff2a8,mode=0){
 // mode: 0 = plain plush, 1 = kangaroo face (blush + orbital AO + muzzle cream), 2 = kangaroo body (belly cream + jacket crease AO)
 return new T.ShaderMaterial({
  defines:{PMODE:mode},
  uniforms:{
   cLow:{value:new T.Color(lowHex)},
   cHigh:{value:new T.Color(highHex)},
   cRim:{value:new T.Color(rimHex)}
  },
  vertexShader:`
   varying vec3 vN,vEye,vPos;
   void main(){
    vN=normalMatrix*normal;
    vPos=position;
    vec4 mv=modelViewMatrix*vec4(position,1.);
    vEye=-mv.xyz;
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:`
   uniform vec3 cLow,cHigh,cRim;
   varying vec3 vN,vEye,vPos;
   float gmask(vec2 p){return exp(-dot(p,p));}
   void main(){
    vec3 N=normalize(vN),V=normalize(vEye);
    vec3 L=normalize(vec3(-.50,.80,.58));
    float diff=clamp(.48+.54*dot(N,L),0.,1.);
    float rim=pow(1.-max(0.,dot(N,V)),2.35);
    float spec=pow(max(0.,dot(N,normalize(V+L))),16.);
    vec3 col=mix(cLow,cHigh,diff);
    float ao=1.-.12*smoothstep(.12,.85,-N.y);
    #if PMODE == 1
     float front=smoothstep(.08,.30,vPos.z);
     vec2 fp=vec2(abs(vPos.x),vPos.y);
     // Soft cream lower snout/cheek cushion blended organically into yellow fur
     float muz=gmask((fp-vec2(0.,-.13))/vec2(.30,.19))*smoothstep(.24,.44,vPos.z);
     col=mix(col,mix(vec3(.88,.76,.56),vec3(1.,.96,.84),diff),clamp(muz*1.15,0.,1.));
     // Warm rosy chubby cheek blush
     float blush=gmask((fp-vec2(.30,-.11))/vec2(.13,.09))*front;
     col=mix(col,vec3(1.,.56,.54),blush*.52);
     // Subtle orbital socket shading behind eyes & under chin
     ao-=.26*gmask((fp-vec2(.185,.105))/vec2(.105,.105))*front;
     ao-=.16*smoothstep(-.34,-.44,vPos.y);
    #endif
    #if PMODE == 2
     // Organic cream plush kangaroo belly + warm under-collar & pouch crease AO
     vec2 bp=vec2(vPos.x,(vPos.y-.42));
     float belly=(1.-smoothstep(.88,1.06,length(bp/vec2(.41,.36))))*smoothstep(.14,.32,vPos.z);
     col=mix(col,mix(vec3(.86,.74,.54),vec3(1.,.96,.85),diff),belly);
     ao-=.16*smoothstep(.82,.98,vPos.y);
     ao-=.14*gmask((vec2(abs(vPos.x),vPos.y)-vec2(.36,.68))/vec2(.14,.22));
    #endif
    col+=cRim*(.18*rim+.11*spec);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    gl_FragColor=vec4(col*ao*(.975+.042*grain),1.);
    #include <colorspace_fragment>
   }`
 })
}

// Custom GLSL Glossy Cartoon Eye Shader (rich iris fibers, soft sclera shading, double catchlight & live gaze!)
function cartoonEyeMat(irisHex=0x4a240e,pupilR=.66,scleraTint=0xfefdfa){
 return new T.ShaderMaterial({
  uniforms:{
   look:{value:new T.Vector2()},
   iris:{value:new T.Color(irisHex)},
   sclera:{value:new T.Color(scleraTint)}
  },
  vertexShader:`
   varying vec3 p,n,vEye;
   void main(){
    p=position;n=normalMatrix*normal;
    vec4 mv=modelViewMatrix*vec4(position,1.);
    vEye=-mv.xyz;
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:`
   uniform vec2 look;
   uniform vec3 iris,sclera;
   varying vec3 p,n,vEye;
   void main(){
    vec2 u=(p.xy-look)*1.18;
    float r=length(u),th=atan(u.y,u.x);
    float fib=sin(th*42.+r*6.)*sin(th*25.-r*3.);
    vec3 c=mix(sclera*vec3(.78,.79,.84),sclera,smoothstep(-.88,.32,p.y));
    vec3 ir=iris*(.86+.16*fib-.34*u.y);
    ir=mix(ir,vec3(.04,.02,.01),smoothstep(.76,.98,r));
    c=mix(c,ir,1.-smoothstep(.92,.98,r));
    c=mix(c,vec3(.02,.015,.02),1.-smoothstep(${(pupilR-.05).toFixed(2)},${pupilR.toFixed(2)},r));
    c*=.76+.24*smoothstep(0.,.68,p.z);
    float sh=pow(max(0.,dot(normalize(n),normalize(normalize(vEye)+vec3(-.42,.68,.76)))),72.);
    c+=vec3(.24,.24,.26)*sh;
    c+=.92*(1.-smoothstep(.085,.135,length(u-vec2(-.24,.30))));
    c+=.48*(1.-smoothstep(.038,.075,length(u-vec2(.28,-.18))));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 })
}

// Sculpted warm calf-hide shader (preserves authentic earthy-yellow Niulai silhouette with fine organic plush/hide sheen!)
function calfHideMat(lowHex,highHex,isFace=false){
 return new T.ShaderMaterial({
  defines:{CFACE:isFace?1:0},
  uniforms:{
   cLow:{value:new T.Color(lowHex)},
   cHigh:{value:new T.Color(highHex)}
  },
  vertexShader:`
   varying vec3 vN,vEye,vPos;
   varying vec3 vCol;
   void main(){
    vN=normalMatrix*normal;
    vPos=position;
    #ifdef USE_COLOR
     vCol=color;
    #else
     vCol=vec3(1.);
    #endif
    vec4 mv=modelViewMatrix*vec4(position,1.);
    vEye=-mv.xyz;
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:`
   uniform vec3 cLow,cHigh;
   varying vec3 vN,vEye,vPos,vCol;
   void main(){
    vec3 N=normalize(vN),V=normalize(vEye);
    vec3 L=normalize(vec3(-.48,.82,.56));
    float diff=clamp(.46+.56*dot(N,L),0.,1.);
    float rim=pow(1.-max(0.,dot(N,V)),2.5);
    vec3 col=mix(cLow,cHigh,diff)*vCol;
    col+=vec3(1.,.90,.66)*rim*.13;
    float ao=1.-.14*smoothstep(.15,.88,-N.y);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    gl_FragColor=vec4(col*ao*(.972+.046*grain),1.);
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

// === 3. 肥嘟嘟美团袋鼠（高精手办级雕塑：“你胆子真是肥嘟嘟的啊！”）===
const meituanBoxTex=texture(512,512,(g,w,h)=>{
 g.fillStyle='#ffd100';g.fillRect(0,0,w,h)
 g.fillStyle='#1b1d22';g.fillRect(0,0,w,68);g.fillRect(0,h-48,w,48)
 // High-vis silver reflective safety stripe
 g.fillStyle='#d8e4f0';g.fillRect(0,68,w,14);g.fillRect(0,h-62,w,12)
 // Iconic cute chubby kangaroo emblem
 g.fillStyle='#1b1d22'
 g.beginPath();g.ellipse(w/2,174,64,50,0,0,PI*2);g.fill()
 g.beginPath();g.ellipse(w/2-28,104,16,40,-.18,0,PI*2);g.fill()
 g.beginPath();g.ellipse(w/2+28,104,16,40,.18,0,PI*2);g.fill()
 g.fillStyle='#ffd100'
 g.beginPath();g.arc(w/2-22,168,10,0,PI*2);g.arc(w/2+22,168,10,0,PI*2);g.fill()
 g.fillStyle='#1b1d22';g.beginPath();g.arc(w/2-20,168,4.5,0,PI*2);g.arc(w/2+20,168,4.5,0,PI*2);g.fill()
 g.textAlign='center';g.textBaseline='middle'
 g.fillStyle='#1b1d22';g.font='1000 92px "Microsoft YaHei",sans-serif';g.fillText('美团外卖',w/2,306)
 g.fillStyle='#1b1d22';g.fillRect(54,368,w-108,68)
 g.fillStyle='#ffd100';g.font='bold 46px "Microsoft YaHei",sans-serif';g.fillText('拼好饭  肥嘟嘟',w/2,404)
})
const meituanChestTex=texture(256,112,(g,w,h)=>{
 g.fillStyle='#1a1c22';g.fillRect(0,0,w,h)
 g.strokeStyle='#ffd100';g.lineWidth=8;g.strokeRect(5,5,w-10,h-10)
 g.fillStyle='#ffd100';g.font='1000 48px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
 g.fillText('美团外卖',w/2,h/2+3)
})

// Ultra-chubby pear-dumpling body profile (extra 肥嘟嘟 belly & squish!)
const meituanTorso=[
 [-.04,.02,-.06,-.04],[.05,.39,-.33,.33],[.20,.57,-.43,.54],
 [.42,.61,-.45,.60],[.64,.53,-.39,.50],[.84,.43,-.33,.37],
 [.98,.31,-.25,.28],[1.06,.02,-.02,.02]
]
// Sculpted pear-shaped chubby kangaroo head profile
const meituanHeadRows=[
 [-.44,.02,.02,.02],[-.40,.31,-.23,.29],[-.30,.47,-.37,.45],
 [-.16,.55,-.43,.50],[-.02,.53,-.44,.49],[.14,.46,-.41,.44],
 [.28,.38,-.36,.36],[.39,.26,-.24,.24],[.45,.02,-.02,.02]
]

export function meituan(parent,detail=true,riding=false){
 const body=group(parent,0,.63,-.155),head=group(body,0,1.38,.05)
 const fur=meituanPlushMat(0xd69600,0xffd814,0xfff7ba,0)
 const furFace=meituanPlushMat(0xd69600,0xffd814,0xfff7ba,1)
 const furBody=meituanPlushMat(0xd69600,0xffd814,0xfff7ba,2)
 const furWarm=meituanPlushMat(0xc47e00,0xffc200,0xffe890,0)
 const pink=meituanPlushMat(0xe26e68,0xffa69e,0xffd6d0,0)
 const black=clothMat(0x1b1d22,0x08090c)
 const vestYellow=clothMat(0xffd000,0x2a1f00)
 const silver=toyMat(0xd6e2ee,110)
 const darkBrown=toyMat(0x281409,95)
 const eyeMat=cartoonEyeMat(0x4a220c,.68,0xffffff)

 // 1. High-density sculpted plush "肥嘟嘟" pear-dumpling torso with organic cream belly & pouch seam!
 surface(body,furBody,detail?76:34,detail?44:20,(u,v)=>{
  const a=tau*(u-.5),y=mix(-.04,1.06,v),[w,back,tip]=profile(meituanTorso,y)
  const x=w*sin(a),f=max(0,cos(a))
  // Soft plump pouch bulge & shoulder fullness
  const pouchLip=.042*bell(x/.28)*bell((y-.30)/.09)*f
  const shoulder=.022*bell((abs(x)-.34)/.14)*bell((y-.74)/.12)
  return [x+Math.sign(x)*shoulder,y,mix(back,tip,(1+cos(a))*.5)+pouchLip]
 })
 // Sculpted curved kangaroo pouch rim & cozy interior holding "拼好饭" bento + boba milk tea!
 const pouchRimPts=Array.from({length:17},(_,i)=>{
  const t=i/16,ang=mix(-.72,.72,t)
  return [.31*sin(ang),.36-.045*cos(ang*2.1),.43+.14*cos(ang)]
 })
 sweep(body,furWarm,pouchRimPts,.034,1,24,8)
 // Detailed "拼好饭" double-layer bento box & pearl milk tea peeking out of pouch
 const bento=group(body,-.075,.41,.50)
 bento.rotation.set(.12,0,.14)
 box(bento,0xfffdf5,0,0,0,.16,.11,.11,.022)
 box(bento,0xff4c48,0,.056,0,.17,.028,.12,.012)
 box(bento,0xffd100,0,.072,0,.07,.014,.124,.005)
 const tea=group(body,.085,.42,.50)
 tea.rotation.set(.10,0,-.12)
 cyl(tea,0xffe4b8,0,0,0,.052,.12)
 cyl(tea,0xffffff,0,.062,0,.056,.016)
 cyl(tea,0x1d1f24,.012,.10,0,.009,.09).rotation.z=-.20
 // Tiny boba pearls visible near bottom of cup
 for(let bp=0;bp<4;bp++)orb(tea,0x2a180c,cos(bp*1.6)*.032,-.038,sin(bp*1.6)*.032,.015)

 // 2. Detailed Meituan Rider Zip Jacket (ribbed stand collar, center zipper pull, reflective chest piping & badge)
 const collarPts=Array.from({length:29},(_,i)=>{
  const a=tau*i/28
  return [.31*sin(a),.915-.055*max(0,cos(a)),.28*cos(a)]
 })
 sweep(body,black,collarPts,.054,1,32,8)
 // Reflective safety piping along jacket lapels & zipper placket
 for(const s of [-1,1]){
  sweep(body,black,[[s*.34,.84,-.04],[s*.40,.72,.08],[s*.32,.56,.34]],.068,1,16,8)
  sweep(body,silver,[[s*.26,.85,.24],[s*.28,.64,.42]],.012,1,12,6)
 }
 sweep(body,black,[[0,.86,.35],[0,.60,.51]],.018,1,12,6)
 box(body,silver,0,.82,.38,.03,.05,.02,.005)
 face(body,mat(meituanChestTex),0,.74,.49,.25,.11)

 // 3. High-Precision Sculpted "肥嘟嘟" Plush Kangaroo Head (92x54 anatomical relief!)
 surface(head,furFace,detail?92:38,detail?54:24,(u,v)=>{
  const a=tau*(u-.5),y=mix(-.44,.45,v),[w,back,tip]=profile(meituanHeadRows,y)
  const x=w*sin(a),s=abs(x),f=max(0,cos(a))
  // Sculpt plump chubby lower cheeks (肥嘟嘟 jowls), gentle brow arch, recessed eye sockets, cute tapered snout & smile dimples!
  const jowl=.058*bell((s-.32)/.16)*bell((y+.14)/.14)*smoothstep(0,.65,f+.25)
  const muzzle=.092*bell(x/.17)*bell((y+.035)/.115)*f
  const noseBridge=.042*bell(x/.085)*bell((y-.045)/.09)*f
  const eyeSock=-.032*bell((s-.185)/.095)*bell((y-.105)/.095)*f
  const brow=.020*bell((s-.18)/.11)*bell((y-.235)/.045)*f
  const dimple=-.018*bell((s-.135)/.04)*bell((y+.125)/.04)*f
  const relief=jowl+muzzle+noseBridge+eyeSock+brow+dimple
  return [x+Math.sign(x)*jowl*.42,y,mix(back,tip,(1+cos(a))*.5)+relief]
 })
 // Sculpted glossy dark-brown triangular kangaroo button nose + philtrum + cheeky "ω" smile!
 const nose=orb(head,darkBrown,0,.018,.585,.076,.050,.052)
 nose.rotation.x=-.12
 orb(head,mat(0xffffff,true),-.022,.038,.622,.018,.012,.010)
 sweep(head,darkBrown,[[0,-.028,.58],[0,-.082,.568]],.011,1,8,6)
 for(const s of [-1,1]){
  sweep(head,darkBrown,[
   [0,-.082,.568],[s*.048,-.122,.554],[s*.102,-.108,.528],[s*.138,-.078,.502]
  ],.014,1,14,6)
  // Glossy GLSL iris eyes + soft upper eyelashes + playful eyebrows + blink eyelids!
  const eye=group(head,s*.185,.105,.415)
  mesh(eye,new T.SphereGeometry(.116,detail?24:14,detail?18:10),eyeMat,0,0,0).scale.set(.96,1.06,.68)
  // Soft curved lash rim framing the eye naturally
  sweep(eye,darkBrown,[[-s*.095,.055,.042],[0,.112,.058],[s*.102,.048,.038]],.013,1,12,6)
  sweep(head,darkBrown,[[s*.105,.258,.415],[s*.185,.286,.408],[s*.262,.254,.376]],.015,1,12,6)
 }
 // Blink lids
 const lids=[-1,1].map(s=>{
  const l=mesh(head,new T.SphereGeometry(.120,16,12,0,tau,0,PI*.52),fur,s*.185,.105,.415)
  l.scale.set(.98,1.08,.72);l.rotation.x=-1.45;return l
 })

 // 4. Precision Mini Meituan Rider Visor Cap (curved crown, stitched brim edge, yellow front emblem & button)
 const cap=group(head,0,.35,.04)
 mesh(cap,new T.SphereGeometry(.265,detail?24:14,12,0,tau,0,PI*.54),black,0,-.02,0).scale.set(1.02,.52,1.04)
 orb(cap,toyMat(0xffd100,60),0,.12,0,.032,.020,.032)
 surface(cap,toyMat(0x1b1d22,68),detail?24:12,6,(u,v)=>{
  const a=mix(-1.05,1.05,u),r=mix(.18,.40,v)
  return [r*sin(a),.02-.045*v*v+.02*cos(a*1.4),r*cos(a)+.06]
 })
 box(cap,toyMat(0xffd100,65),0,.045,.23,.14,.062,.045,.018)

 // 5. Curved Sculpted Kangaroo Ears (true cupped outer/inner ear shells + black fur tips!)
 const ears=[]
 for(const s of [-1,1]){
  const ear=group(head,s*.235,.34,-.02,s*.15)
  ear.rotation.z=-s*.19
  // Outer yellow sculpted cupped ear shell
  surface(ear,fur,detail?24:12,detail?20:10,(u,v)=>{
   const ang=tau*(u-.5),h=v*.47
   const w=.125*sin(PI*Math.pow(v,.68))+.014*(1-v)
   const depth=.058*sin(PI*Math.pow(v,.72))+.012
   const cup=cos(ang)>0?-.026*sin(PI*v)*cos(ang):0
   const bendBack=-.055*v*v
   return [w*sin(ang),h,depth*cos(ang)+cup+bendBack]
  })
  // Recessed soft peach-pink inner ear lining
  surface(ear,pink,detail?16:8,detail?14:8,(u,v)=>{
   const ang=mix(-1.1,1.1,u),h=mix(.06,.37,v)
   const w=.072*sin(PI*v)
   return [w*sin(ang),h,.034+.012*cos(ang)-.048*v*v]
  })
  // Signature jet-black plush ear tip cap
  const tipCap=mesh(ear,new T.SphereGeometry(.072,14,10),black,0,.435,-.048)
  tipCap.scale.set(1.06,1.18,.72)
  ears.push(ear)
 }

 // 6. Chubby Plush Rider Arms, Jacket Cuffs & 4-Fingered Cute Kangaroo Paws!
 for(const s of [-1,1]){
  if(!riding){
   sweep(body,fur,[[s*.20,.05,-.06],[s*.24,.14,.36],[s*.23,.05,.62]],.155,1,16,10)
   orb(body,furWarm,s*.23,.06,.72,.135,.10,.19)
   for(let toe=-1;toe<=1;toe++)orb(body,fur,s*.23+toe*.045,.045,.86,.038,.038,.065)
  }
  sweep(body,vestYellow,[[s*.38,.74,.04],[s*.48,.58,.18],[s*.42,.44,.39],[s*.31,.43,.54]],t=>.145-.042*t+.012*sin(PI*t),1,22,12)
  // Ribbed black sleeve cuff
  sweep(body,black,[[s*.34,.435,.49],[s*.31,.43,.56]],.102,1,6,10)
  // Rounded paw + thumb & cute finger buds gripping steering wheel/handlebars!
  orb(body,fur,s*.295,.43,.625,.094,.088,.092)
  orb(body,furWarm,s*.235,.47,.64,.044,.052,.046)
  if(detail)for(let f=0;f<3;f++)orb(body,fur,s*(.285+.008*f),.385+.036*f,.69,.052,.026,.036)
 }

 // 7. High-Detail Yellow "美团外卖 / 拼好饭" Thermal Delivery Box (stitched lid, clasps, reflective strip & harness!)
 const dbox=group(body,0,.72,-.50)
 box(dbox,toyMat(0xffd100,45),0,0,0,.64,.56,.36,.055)
 box(dbox,black,0,.235,0,.66,.095,.38,.03)
 box(dbox,silver,0,-.22,-.182,.56,.035,.018,.006)
 for(const s of [-1,1]){
  box(dbox,black,s*.25,.06,.21,.06,.48,.06,.02)
  box(dbox,silver,s*.22,.18,-.185,.05,.07,.025,.006)
 }
 face(dbox,mat(meituanBoxTex),0,0,-.185,.58,.52,PI)

 // 8. Thick Plump Bouncy Multi-Taper Kangaroo Tail!
 const tail=group(body,0,.16,-.35)
 sweep(tail,fur,[[0,0,0],[0,.01,-.28],[0,.14,-.58],[0,.36,-.76]],t=>.185-.105*t+.018*sin(PI*t),.92,20,12)

 function animate(t,lean,boost,pose=0,greet=0){
  const blink=clamp((.09-abs(t%3.9-2.8))/.055,0,1)
  head.rotation.set(.025*sin(t*2.8)+.08*boost+.10*pose,.20*lean+.34*greet+.18*pose,-.10*lean-.08*greet,'YXZ')
  head.position.y=1.38+.014*sin(t*3.8)+.022*abs(sin(t*7))*pose
  eyeMat.uniforms.look.value.set(clamp(lean*.26+greet*.18,-.28,.28),.04*sin(t*2.1)+pose*.08)
  for(const l of lids)l.rotation.x=mix(-1.48,-.08,blink)
  ears.forEach((e,i)=>{
   const side=i?1:-1
   e.rotation.z=-side*.19+sin(t*(boost||greet?12:3.4)+i)*.09*(boost||greet?2.2:1)
   e.rotation.x=-.08-(boost?.26:0)+.06*sin(t*4+i)
  })
  tail.rotation.y=sin(t*(boost?14:4.5))*(boost?.36:.18)
  tail.rotation.x=.06*sin(t*6)
 }
 return {body,head,animate}
}

function smoothstep(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}

// === 4. 牛来（精雕手办级 3D 呆萌小黄牛：“妈妈——！有小绳头！”）===
const niulaiTagTex=texture(256,256,(g,w,h)=>{
 g.fillStyle='#cf1c1c';g.fillRect(0,0,w,h)
 g.strokeStyle='#ffde59';g.lineWidth=14;g.strokeRect(12,12,w-24,h-24)
 g.strokeStyle='#ff9a2e';g.lineWidth=4;g.strokeRect(24,24,w-48,h-48)
 g.fillStyle='#ffef84';g.font='1000 104px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
 g.fillText('牛来',w/2,h/2+6)
})

const niulaiTorsoRows=[
 [-.04,.02,-.06,-.04],[.06,.35,-.29,.29],[.28,.43,-.34,.37],
 [.56,.41,-.33,.36],[.82,.35,-.29,.31],[.98,.26,-.22,.23],[1.06,.02,-.02,.02]
]
const niulaiHeadRows=[
 [-.36,.02,.04,.04],[-.32,.27,-.18,.38],[-.22,.37,-.26,.54],
 [-.09,.40,-.33,.56],[.06,.39,-.36,.44],[.20,.37,-.36,.35],
 [.32,.30,-.31,.26],[.40,.19,-.20,.16],[.44,.02,-.02,.02]
]

export function niulai(parent,detail=true,riding=false){
 const body=group(parent,0,.63,-.155),head=group(body,0,1.38,.05)
 const hideMat=calfHideMat(0xb67d26,0xe2ad4c,false)
 hideMat.vertexColors=true
 const hidePlain=calfHideMat(0xb67d26,0xe2ad4c,false)
 const hideDark=calfHideMat(0x8c5a18,0xb8802c,false)
 const snoutMat=calfHideMat(0xc8956e,0xf2c8a2,false)
 const hoofMat=toyMat(0x362012,72)
 const hornMat=toyMat(0xa6825a,58)
 const calfEyeMat=cartoonEyeMat(0x22160c,.82,0xfdf9ee)
 const amuletRed=clothMat(0xd41e1e,0x2a0404)
 const goldMat=toyMat(0xffd842,95)

 // 1. High-Precision Sculpted Upright Calf Torso (vertex-colored creamy belly, dorsal hump & warm flank shading!)
 const cBase=new T.Color(0xffffff),cBelly=new T.Color(0xfff1cc),cBack=new T.Color(0xd2a878)
 surface(body,hideMat,detail?64:28,detail?38:18,(u,v)=>{
  const a=tau*(u-.5),y=mix(-.04,1.06,v),[w,back,tip]=profile(niulaiTorsoRows,y)
  const x=w*sin(a),f=max(0,cos(a)),bk=max(0,-cos(a))
  // Authentic calf shoulder hump & plump belly contour
  const hump=.045*bell(x/.20)*bell((y-.84)/.14)*bk
  const chest=.034*bell(x/.28)*bell((y-.50)/.24)*f
  const bellyMask=bell(x/.27)*bell((y-.46)/.28)*smoothstep(.15,.65,f)
  const dorsalMask=bell(x/.22)*bell((y-.62)/.36)*smoothstep(.25,.85,bk)
  const col=cBase.clone().lerp(cBelly,bellyMask*.85).lerp(cBack,dorsalMask*.42)
  return [x,y,mix(back,tip,(1+cos(a))*.5)+chest-hump,col]
 })
 // Smooth muscular calf neck bridging torso to sculpted head
 sweep(body,hidePlain,[[0,.94,-.01],[0,1.12,.02],[0,1.26,.04]],t=>.245-.035*t,1,12,16)

 // Lucky Red "牛来" Brocade Amulet (braided red cord, beveled pouch, gold trim & hanging tassel!)
 const ropePts=Array.from({length:25},(_,i)=>{const a=tau*i/24;return [.27*sin(a),.92-.05*max(0,cos(a)),.27*cos(a)]})
 sweep(body,amuletRed,ropePts,.022,1,24,8)
 const tag=group(body,0,.74,.385)
 tag.rotation.x=-.08
 box(tag,amuletRed,0,0,0,.27,.23,.058,.018)
 box(tag,goldMat,0,.12,0,.08,.032,.042,.008)
 face(tag,mat(niulaiTagTex),0,0,.032,.23,.19)
 // Hanging gold silk tassel under amulet
 cyl(tag,goldMat,0,-.15,0,.022,.07)
 for(let ts=-1;ts<=1;ts++)cyl(tag,0xdc2020,ts*.016,-.21,0,.011,.08)

 // 2. Seamless High-Precision Sculpted Calf Head (78x48 unified skull -> tapered bridge -> broad fleshy cow muzzle!)
 const cSnout=new T.Color(0xffdfc2),cBrow=new T.Color(0xe6c89a)
 surface(head,hideMat,detail?78:34,detail?48:22,(u,v)=>{
  const a=tau*(u-.5),y=mix(-.36,.44,v),[w,back,tip]=profile(niulaiHeadRows,y)
  const x=w*sin(a),s=abs(x),f=max(0,cos(a))
  // Broad fleshy cow muzzle cushions + raised brow ridge + recessed eye sockets + soft cheeks + lower jaw!
  const muzzlePad=.068*bell(x/.25)*bell((y+.145)/.115)*smoothstep(.15,.75,f)
  const nostrilRim=.024*bell((s-.135)/.065)*bell((y+.095)/.055)*f
  const nostrilPit=-.026*bell((s-.135)/.034)*bell((y+.098)/.028)*f
  const eyeSock=-.028*bell((s-.235)/.092)*bell((y-.115)/.085)*smoothstep(.05,.65,f)
  const browArch=.028*bell((s-.22)/.12)*bell((y-.23)/.055)*f
  const cheekBone=.028*bell((s-.32)/.11)*bell((y+.05)/.11)
  const lipGroove=-.014*bell(x/.14)*bell((y+.215)/.018)*f
  const relief=muzzlePad+nostrilRim+nostrilPit+eyeSock+browArch+cheekBone+lipGroove
  const snoutBlend=smoothstep(.26,.54,mix(back,tip,(1+cos(a))*.5)+relief)*smoothstep(.02,-.14,y)
  const col=cBase.clone().lerp(cSnout,clamp(snoutBlend*1.15,0,1)).lerp(cBrow,bell((s-.22)/.12)*bell((y-.22)/.08)*f*.35)
  return [x+Math.sign(x)*cheekBone*.35,y,mix(back,tip,(1+cos(a))*.5)+relief,col]
 })
 // Sculpted dark curved cow nostrils + deadpan slightly crooked "蜜汁淡定" calf smile
 for(const s of [-1,1]){
  const nos=orb(head,hoofMat,s*.135,-.095,.595,.038,.026,.024)
  nos.rotation.set(.15,s*.35,-s*.32)
 }
 sweep(head,hoofMat,[[-.125,-.212,.568],[-.03,-.222,.582],[.06,-.218,.578],[.132,-.204,.558]],.012,1,14,6)

 // 3. Iconic "万年面瘫 + 呆滞迷离" Glazed Wide-Set Calf Eyes with Sculpted Curved Heavy Eyelids!
 const lids=[]
 for(const s of [-1,1]){
  const eye=group(head,s*.235,.118,.312)
  mesh(eye,new T.SphereGeometry(.112,detail?22:12,detail?16:10),calfEyeMat,0,0,0).scale.set(1.02,.96,.78)
  // Smooth curved drooping upper eyelid wrapping cleanly over the eyeball (zero hard box clipping!)
  const upperLid=mesh(eye,new T.SphereGeometry(.119,18,12,0,tau,0,PI*.52),hideDark,0,.004,0)
  upperLid.scale.set(1.04,.98,.82)
  upperLid.rotation.set(-.34,0,-s*.14)
  // Subtle lower eye-bag crescent
  const lowerLid=mesh(eye,new T.SphereGeometry(.116,16,10,0,tau,PI*.68,PI*.32),hidePlain,0,-.004,0)
  lowerLid.scale.set(1.03,.96,.80)
  lids.push(upperLid)
 }

 // 4. True Cupped Drooping Sculpted Calf Ears (curved leafy cow-ear shell + inner fleshy ear + soft rim!)
 const ears=[]
 for(const s of [-1,1]){
  const ear=group(head,s*.34,.185,-.03)
  ear.rotation.set(.06,s*.16,s*.10)
  surface(ear,hidePlain,detail?24:12,detail?18:10,(u,v)=>{
   const ang=tau*(u-.5),len=v*.40
   const hRad=.128*sin(PI*Math.pow(v,.65))+.016*(1-v)
   const zRad=.052*sin(PI*Math.pow(v,.7))+.014
   const cup=cos(ang)>0?-.026*sin(PI*v)*cos(ang):0
   const droop=-.085*v*v
   return [s*len,hRad*sin(ang)+droop,zRad*cos(ang)+cup]
  })
  surface(ear,snoutMat,detail?16:8,detail?12:6,(u,v)=>{
   const ang=mix(-1.05,1.05,u),len=mix(.06,.32,v)
   const hRad=.075*sin(PI*v)
   return [s*len,hRad*sin(ang)-.07*v*v,.026+.012*cos(ang)]
  })
  ears.push(ear)
 }

 // 5. Sculpted Forehead Cowlick Tuft (3 soft locks) + Smooth Curved Baby Calf Horn Buds with Base Rings!
 for(const [ox,oz,rz,h] of [[-.04,.12,.22,.14],[0,.14,0,.17],[.045,.11,-.24,.13]]){
  sweep(head,hideDark,[[ox,.39,oz],[ox+rz*.08,.39+h*.65,oz+.04],[ox+rz*.16,.39+h,oz+.09]],t=>.044*(1-t*.82),1,10,8)
 }
 for(const s of [-1,1]){
  // Base keratin ring + gently inward-curved baby calf horn bud!
  const hRing=mesh(head,new T.TorusGeometry(.052,.016,8,16),hideDark,s*.185,.385,.01)
  hRing.rotation.set(PI/2,-s*.22,0)
  sweep(head,hornMat,[
   [s*.185,.385,.01],[s*.215,.445,.02],[s*.205,.495,.035]
  ],t=>.050*(1-t*.78),1,12,10)
 }

 // 6. Sculpted Upright Calf Limbs & True Cloven Hooves (Split Two-Toe Keratin Hooves!)
 const clovenHoof=(pGrp,x,y,z,scale=1)=>{
  const hg=group(pGrp,x,y,z)
  hg.scale.setScalar(scale)
  // Soft fetlock cuff above hoof
  cyl(hg,hideDark,0,.065,0,.076,.065)
  // Distinct left & right split cloven cow hoof toes!
  for(const e of [-1,1]){
   const toe=box(hg,hoofMat,e*.038,0,.018,.066,.11,.145,.024)
   toe.rotation.y=e*.08
  }
 }
 for(const s of [-1,1]){
  if(!riding){
   sweep(body,hidePlain,[[s*.17,.06,-.06],[s*.22,.16,.38],[s*.22,.06,.64]],t=>.128-.028*t,1,16,10)
   clovenHoof(body,s*.22,.05,.72,1.15)
  }
  orb(body,hidePlain,s*.34,.75,.02,.135,.135,.135)
  sweep(body,hidePlain,[[s*.34,.75,.02],[s*.44,.58,.18],[s*.38,.43,.42],[s*.30,.43,.57]],t=>.102-.022*t+.012*sin(PI*t),1,18,10)
  clovenHoof(body,s*.295,.43,.635,.92)
 }

 // 7. Curved Calf Tail with Layered Sculpted Dark-Brown Tail Tuft Brush!
 const tail=group(body,0,.20,-.36)
 sweep(tail,hidePlain,[[0,0,0],[0,-.06,-.24],[0,.06,-.46]],t=>.042-.012*t,1,14,8)
 surface(tail,hoofMat,detail?16:8,detail?12:6,(u,v)=>{
  const a=tau*u,len=v*.22
  const r=.088*sin(PI*Math.pow(v,.62))+.014*(1-v)
  return [r*sin(a),.07+len*.28+r*cos(a)*0.85,-.45-len]
 })

 function animate(t,lean,boost,pose=0,greet=0){
  // Comically deadpan stiff tilt normally, shifting into bug-eyed wide-open panic when "小绳头" ult triggers!
  const blink=pose?0:clamp((.09-abs(t%4.4-3.1))/.055,0,1)
  const jerk=Math.round(sin(t*3.2)*3)/3*.035
  head.rotation.set(.04*sin(t*2.2)+.10*boost+.14*pose,.18*lean+.30*greet+jerk,-.10*lean+.12*sin(t*6)*greet,'YXZ')
  head.position.y=1.38+.016*abs(sin(t*4.2))+.028*pose
  ears.forEach((e,i)=>{
   const s=i?1:-1
   e.rotation.z=s*.10+sin(t*(boost||greet||pose?16:4)+i*PI)*.16
  })
  const amp=pose?.22:boost?.12:.09
  calfEyeMat.uniforms.look.value.set(
   clamp(lean*.20+sin(t*(pose?22:2.4))*amp,-.28,.28),
   cos(t*(pose?19:2.0))*amp*.7
  )
  // Eyelids droop lazily normally, shoot wide open in terror during "妈妈——！有小绳头！" ult!
  const lidAngle=pose?-1.22:mix(-.34,.02,blink)
  for(const l of lids)l.rotation.x=lidAngle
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
