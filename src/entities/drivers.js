import {T,V,PI,tau,sin,cos,clamp,mix,mesh,orb,group,mat} from '../core/engine'

const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const mixPoint=(a,b,f)=>a.map((v,i)=>mix(v,b[i],f))
const skinCache=new Map()

// Plush surface shader for Frog (奶蛙) and Dragon (奶龙)
function skin(frog,part){
 const key=Number(frog)+part
 if(skinCache.has(key))return skinCache.get(key)
 const m=new T.ShaderMaterial({
  defines:{FROG:Number(frog),BODY:Number(part.includes('body')),FACE:Number(part.includes('face'))},
  vertexShader:`
    varying vec3 n,rest,eye;
    attribute vec3 sculpt;
    void main(){
      n=normalMatrix*normal;
      rest=sculpt;
      vec4 p=modelViewMatrix*vec4(position,1.);
      eye=-p.xyz;
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader:`
    varying vec3 n,rest,eye;
    float mask(vec2 p){return exp(-dot(p,p));}
    void main(){
      vec3 N=normalize(n),V=normalize(eye);
      vec3 L=normalize(vec3(-.53,.79,.59));
      float diffuse=clamp(.49+.54*dot(N,L),0.,1.);
      float rim=pow(1.-max(0.,dot(N,V)),2.4);
      float glow=pow(max(0.,dot(N,normalize(V+L))),12.);
      vec3 low=FROG==1?vec3(.48,.174,.019):vec3(.76,.216,.016);
      vec3 high=FROG==1?vec3(1.,.618,.068):vec3(1.,.57,.025);
      vec3 col=mix(low,high,diffuse);
      col+=vec3(.12,.136,.047)*smoothstep(.36,1.,N.y);
      col+=vec3(.11,.09,.05)*glow+vec3(.14,.118,.054)*rim;
      float ao=1.-.106*smoothstep(.15,.85,-N.y);
      #if BODY == 1
        vec3 r=rest;
        vec2 b=(r.xy-vec2(0.,FROG==1?.614:.471))/(FROG==1?vec2(.432,.406):vec2(.386,.381));
        float bib=(1.-smoothstep(.918,1.035,length(b)))*smoothstep(.095,.245,r.z);
        vec3 cream=mix(vec3(.70,.386,.15),vec3(1.,.875,.625),diffuse);
        col=mix(col,cream,bib);
        ao-=.135*mask((vec2(abs(r.x),r.y)-vec2(.39,.62))/vec2(.136,.35))*smoothstep(.04,.35,r.z);
        #if FROG == 0
          ao-=.48*smoothstep(.68,.96,r.y);
        #endif
      #endif
      #if FACE == 1
        vec2 fp=vec2(abs(rest.x),rest.y);
        vec2 center=FROG==1?vec2(.172,1.517):vec2(.244,.068);
        vec2 d=(fp-center)/(FROG==1?vec2(.088,.09):vec2(.119,.115));
        float front=smoothstep(.10,.29,rest.z);
        ao-=.455*mask(d)*front;
        col+=vec3(.066,-.033,.009)*mask((fp-center-vec2(.046,-.128))/.115)*front;
      #endif
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      gl_FragColor=vec4(col*ao*(.982+.036*grain),1.);
      #include <colorspace_fragment>
    }`
 })
 skinCache.set(key,m)
 return m
}

const pear=[
 [-.09,.01,-.08,-.06],[-.04,.298,-.331,.24],[.085,.479,-.444,.423],
 [.258,.567,-.504,.541],[.49,.586,-.519,.607],[.668,.556,-.492,.576],
 [.84,.505,-.439,.487],[1.02,.43,-.366,.371],[1.17,.352,-.276,.318],
 [1.28,.286,-.214,.347],[1.356,.267,-.167,.411],[1.394,.269,-.143,.435],
 [1.458,.266,-.107,.419],[1.541,.247,-.081,.411],[1.612,.204,-.038,.378],
 [1.664,.135,.037,.317],[1.692,.06,.108,.239],[1.699,.001,.176,.178]
]
const torso=[
 [-.083,.01,-.04,-.02],[-.034,.358,-.293,.276],[.075,.511,-.402,.38],
 [.28,.559,-.443,.465],[.484,.537,-.428,.495],[.687,.508,-.393,.453],
 [.87,.505,-.365,.392],[.981,.422,-.323,.325],[1.045,.258,-.227,.248],[1.09,.001,0,.003]
]
const cheeks=[
 [-.521,.002,.035,.039],[-.5,.205,-.157,.27],[-.434,.373,-.303,.426],
 [-.315,.494,-.408,.519],[-.172,.543,-.47,.559],[-.024,.54,-.483,.55],
 [.13,.516,-.478,.507],[.286,.472,-.433,.449],[.411,.391,-.355,.364],
 [.5,.261,-.233,.24],[.549,.127,-.117,.119],[.563,.002,-.002,.002]
]
function section(profile,y){
 let i=0
 while(i<profile.length-2&&y>profile[i+1][0])i++
 const a=profile[Math.max(0,i-1)],b=profile[i],c=profile[i+1],d=profile[Math.min(i+2,profile.length-1)]
 const span=c[0]-b[0],t=clamp((y-b[0])/span,0,1)
 return b.map((v,j)=>mix(v,c[j],t*t*(3-2*t))+span*t*(1-t)*((1-t)*(c[j]-a[j])/(c[0]-a[0])-t*(d[j]-v)/(d[0]-b[0])))
}
function front(profile,x,y){
 let [,w,back,tip]=section(profile,y)
 return (back+tip)*.5+(tip-back)*.5*Math.sqrt(Math.max(.01,1-x*x/w/w))
}
function sculpt(parent,profile,material,sides){
 const verts=[],indices=[]
 for(let i=0;i<=(profile.length-1)*4;i++){
  const j=Math.min(profile.length-2,Math.floor(i/4))
  const y=mix(profile[j][0],profile[j+1][0],i/4-j)
  const [,width,back,tip]=section(profile,y)
  for(let s=0;s<sides;s++){
   const a=s*tau/sides,n=i*sides+s,m=i*sides+(s+1)%sides
   verts.push(sin(a)*width,y,(back+tip)/2+(tip-back)*cos(a)/2)
   if(i)indices.push(n-sides,m-sides,n,m-sides,m,n)
  }
 }
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 g.setAttribute('sculpt',g.attributes.position.clone())
 g.setIndex(indices);g.computeVertexNormals()
 mesh(parent,g,material)
 return g
}

function eyeMaterial(frog){
 return new T.ShaderMaterial({
  uniforms:{look:{value:new T.Vector2()},iris:{value:new T.Color(frog?0x95b959:0x53a42f)}},
  vertexShader:`
    varying vec3 p,n,view;
    void main(){
      p=position;
      n=normalMatrix*normal;
      vec4 v=modelViewMatrix*vec4(position,1.);
      view=-v.xyz;
      gl_Position=projectionMatrix*v;
    }`,
  fragmentShader:`
    uniform vec2 look;
    uniform vec3 iris;
    varying vec3 p,n,view;
    void main(){
      vec2 u=(p.xy-look)*1.16;
      float r=length(u),theta=atan(u.y,u.x);
      float fibres=sin(theta*64.+r*8.)*sin(theta*39.-r*4.);
      vec3 c=mix(vec3(.53,.51,.37),vec3(.99,1.,1.),smoothstep(-.94,.3,p.y));
      vec3 green=iris*(.85+.14*fibres-.36*u.y);
      green=mix(green,vec3(.011,.039,.012),smoothstep(.80,.99,r));
      c=mix(c,green,1.-smoothstep(.972,1.02,r));
      c=mix(c,vec3(.003,.005,.009),1.-smoothstep(.634,.701,r));
      c*=.72+.28*smoothstep(0.,.7,p.z);
      float shine=pow(max(0.,dot(normalize(n),normalize(normalize(view)+vec3(-.45,.68,.75)))),76.);
      c+=vec3(.21,.23,.26)*shine;
      c+=.89*(1.-smoothstep(.091,.131,length(u-vec2(-.235,.316))));
      c+=.44*(1.-smoothstep(.04,.078,length(u-vec2(.299,-.125))));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
 })
}

function expression(head,frog,open){
 const p=group(head),profile=frog?pear:cheeks
 const smile=open==='wave'
 const width=frog?(open?.159:.098):(open?.249:.09)
 const y=frog?(open?1.375:1.39):(open?-.16:-.128)
 function patch(cols,rows,calc,shade){
  let pts=[],idx=[],colors=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   let u=i/cols*2-1,v=j/rows,k=pts.length/3
   let [x,h,d]=calc(u,v)
   pts.push(x,h,front(profile,x,h)+d)
   colors.push(...shade(u,v))
   if(i&&j)idx.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
  }
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(idx)
  mesh(p,g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 }
 function lip(u,v){
  let edge=Math.sqrt(Math.max(0,1-u*u))
  if(smile)return [.089*u,-.174+.03*u*u-.01*edge*v,.003]
  let up=open?(frog?.069:.09)*edge:.006*edge
  let bottom=(open?(frog?.15:.246):frog?.011:.056)*edge
  return [u*width,y+mix(up,-bottom,v)+(!open&&frog?.002*u*u:0),.004]
 }
 patch(30,16,lip,(u,v)=>smile?[.72,.302,.041]:[.035+v*v*.071,.004+v*.005,.004+v*.006])
 if(smile)return p
 if(open||!frog){
  patch(32,4,(u,v)=>{
   let [x,h]=lip(u*(frog?.69:.86),open?.042+v*(frog?.122:.172):.045+v*.126)
   return [x,h,.006]
  },(u,v)=>{
   let value=(.84-.19*u*u-.25*(1-v))*(open?.9+.1*Math.cos(u*16):1)
   return [value,value*.928,value*.808]
  })
 }
 if(open){
  patch(28,14,(u,v)=>{
   let t=(frog?.039:.163)*Math.sqrt(1-u*u)
   let f=frog?.003:.08
   let x=u*width*(frog?.56:.74)*(1-.15*v)
   let h=y-(frog?.089:.202)+t*(.51-1.34*v)
   let curl=frog?0:Math.max(0,front(profile,x,-.225)-front(profile,x,h))
   return [x,h,.012+f*v*(2-v)*(1-u*u)+.013*(1-u*u)+curl]
  },(u,v)=>{let g=(.56+v*.44)*(1-.26*u*u-.119*Math.exp(-u*u*87));return [.57*g,.093*g,.128*g]})
 }
 return p
}

function arm(body,frog,e,gold,detail){
 const cocoa=new T.MeshPhongMaterial({color:frog?0x624427:0x93502e,specular:0x24170c,shininess:13})
 let hand=group(body),digits=group(hand),finger=frog?cocoa:gold
 orb(hand,finger,0,0,0,.109,.111,.093)
 for(let i=-1;i<=1;i++){
  let x=-e*(frog?.055:.038),y=i*.063
  let tip=orb(digits,frog?cocoa:gold,x,y,.058,frog?.091:.064,.036,.044)
  tip.rotation.z=e*i*.095
  if(!frog)orb(digits,cocoa,-e*.075,y,.086,.036,.029,.033)
 }
 orb(hand,finger,-e*.057,.085,-.02,.048,.057,.061)
 let a=new V(),b=new V(),q=new V(),d=new V(),end=new V()
 const path=new T.CatmullRomCurve3([a,b,q,d,end])
 const rings=detail?18:11,sides=detail?16:10,g=new T.BufferGeometry(),idx=[]
 const pos=new T.BufferAttribute(new Float32Array((rings+1)*sides*3),3)
 g.setAttribute('position',pos)
 for(let i=1;i<=rings;i++)for(let j=0;j<sides;j++){
  let k=i*sides+j,l=i*sides+(j+1)%sides
  idx.push(k-sides,l-sides,k,l-sides,l,k)
 }
 g.setIndex(idx)
 const armMesh=mesh(body,g,gold)
 armMesh.frustumCulled=false
 const up=new V(0,1,0),U=new V(),W=new V(),direction=new V(),mid=new V()
 let last=NaN,previousWave=0
 return function pose(f,wave){
  let w=e===1?wave:0
  if(f===last&&previousWave===w)return
  last=f;previousWave=w
  const choose=(v,s,t)=>v.fromArray(mixPoint(s,t,f)).multiply(new V(e,1,1))
  choose(a,[.319,.792,.019],[.319,.786,.014])
  choose(b,[.477,.71,.132],frog?[.508,.653,.093]:[.555,.664,.113])
  choose(q,[.572,.531,.336],frog?[.548,.566,.303]:[.635,.693,.377])
  choose(d,[.446,.455,.536],frog?[.395,.631,.457]:[.511,.837,.556])
  choose(end,[.294,.436,.647],frog?[.138,.699,.533]:[.336,1.032,.666])
  if(w>0){
   b.lerp(new V(.522,.76,.114),w)
   q.lerp(new V(.708,.816,.28),w)
   d.lerp(new V(.717,1.008,.39),w)
   end.lerp(new V(.635,1.165,.443),w)
  }
  hand.position.copy(end)
  hand.rotation.set(-f*.2,e*(.21-.36*f),e*(frog?-.18:.18)*f)
  if(!frog)digits.rotation.z=-e*f*1.18-w*1.05
  for(let i=0;i<=rings;i++){
   let t=i/rings
   path.getPoint(t,mid);path.getTangent(t,direction)
   U.crossVectors(up,direction).normalize()
   W.crossVectors(direction,U).normalize()
   let r=(frog?.125:.14)+.017*sin(t*PI)-.036*smooth(.65,1,t)
   for(let j=0;j<sides;j++){
    let x=cos(j*tau/sides)*r,y=sin(j*tau/sides)*r
    pos.setXYZ(i*sides+j,mid.x+x*U.x+y*W.x,mid.y+x*U.y+y*W.y,mid.z+x*U.z+y*W.z)
   }
  }
  pos.needsUpdate=true;g.computeVertexNormals()
 }
}

export function driver(parent,frog,detail,riding=false){
 const body=group(parent,0,.63,-.155),sides=detail?64:32
 const gold=skin(frog,'limb'),face=skin(frog,'face')
 const trunk=sculpt(body,frog?pear:torso,skin(frog,frog?'bodyface':'body'),sides)
 const pivot=group(body,0,frog?1.05:1.16,frog?.116:.082)
 const head=frog?group(pivot,0,-1.05,-.116):pivot
 if(!frog)sculpt(head,cheeks,face,sides)
 let eyes=[],arms=[]
 const openMouth=expression(head,frog,true),mouth=expression(head,frog,false)
 const smile=frog?null:expression(head,false,'wave')
 const eyelid=mat(0x5b3218)
 for(let e of [-1,1]){
  let x=e*(frog?.165:.244),y=frog?1.517:.068
  let z=front(frog?pear:cheeks,x,y)
  const eye=group(head,x,y,z-.009,e*(frog?.643:.42)),r=frog?.068:.094
  eye.rotation.x=frog?-.19:-.142
  let glass=eyeMaterial(frog)
  let pupil=orb(eye,glass,0,0,0,r,r*1.034,r*.422)
  let edges=[]
  for(let j=-4;j<=4;j++)edges.push(new V(r*j/4,r*.29*(1-(j/4)**2),.014-.009*(j/4)**2))
  let lid=mesh(eye,new T.TubeGeometry(new T.CatmullRomCurve3(edges),14,.009,8,false),eyelid)
  eyes.push({pupil,lid,glass,e})
  arms.push(arm(body,frog,e,gold,detail))
  if(!riding)orb(body,gold,e*.315,.085,.349,.178,.19,.279)
 }
 const pt=new V(),norm=new V(),rest=trunk.attributes.sculpt,baseNormals=trunk.attributes.normal.clone()
 function bendNeck(){
  const pos=trunk.attributes.position,n=trunk.attributes.normal
  for(let i=rest.count-1;i>=0;i--){
   const w=smooth(.87,1.32,rest.getY(i))
   if(!w)break
   pt.fromBufferAttribute(rest,i).sub(pivot.position).applyQuaternion(pivot.quaternion).add(pivot.position)
   norm.fromBufferAttribute(baseNormals,i).applyQuaternion(pivot.quaternion)
   pos.setXYZ(i,mix(rest.getX(i),pt.x,w),mix(rest.getY(i),pt.y,w),mix(rest.getZ(i),pt.z,w))
   n.setXYZ(i,mix(baseNormals.getX(i),norm.x,w),mix(baseNormals.getY(i),norm.y,w),mix(baseNormals.getZ(i),norm.z,w))
  }
  pos.needsUpdate=n.needsUpdate=true
 }
 function animate(t,lean,boost,gesture,wave=0){
  const f=clamp(Number(gesture),0,1),squint=f>.47,grin=boost||squint
  body.rotation.z=-lean*.201+.014*sin(t*3.6)+(frog?-.107:.04)*f+.054*wave
  pivot.rotation.y=-lean*.294+.084*sin(t*1.68)
  pivot.rotation.x=(frog?.021:.033)*sin(t*3.55)+(frog?.442+.077*sin(t*18):-.062+.024*cos(t*13))*f
  pivot.rotation.z=(frog?-.164:.096)*f-.14*wave
  if(frog)bendNeck()
  openMouth.visible=!!grin;mouth.visible=!grin&&wave<.35
  if(smile)smile.visible=wave>=.35
  for(let pose of arms)pose(f,wave)
  const blink=f>.015||wave>.05?0:1-smooth(.015,.096,Math.abs(t%3.83-2.52))
  for(let {pupil,lid,glass,e} of eyes){
   let closed=frog&&squint||blink>.83
   lid.visible=closed;pupil.visible=!closed
   pupil.scale.y=(frog?.070:.097)*(1-blink*.91)
   glass.uniforms.look.value.set(.037*sin(t*1.74)-.067*e-.095*lean-(frog?0:f*.31*e),.031*cos(t*2.7)+(frog?0:f*e*.25))
  }
 }
 return {body,animate}
}
