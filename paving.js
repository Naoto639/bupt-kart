import {T,mesh,wrap,clamp,mix,sin,cos,abs,PI} from './engine'

// BUPT mixed campus paving:
// 1. Dark campus asphalt with crisp white lane lines & center dashes
// 2. Red/gray patterned plaza brick sections (Main Bldg Ginkgo Ave & Shahe Library/Lakes)
// 3. Physical yellow-black rubber speed bumps & circular cast-iron manhole covers
function markings(stone,c,pads){
 const shd=c.shade||null
 const shdTint=shd?(shd.night?'vec3(0.70,0.76,0.88)':shd.sunset?'vec3(0.60,0.52,0.66)':'vec3(0.49,0.56,0.70)'):'vec3(1.0)'
 stone.vertexColors=true
 stone.customProgramCacheKey=()=>'bupt_paving_'+c.index+(shd?'_ao':'')
 const brickChecks=c.brickZones.map(([a,b])=>`(s>=${a.toFixed(2)}&&s<=${b.toFixed(2)})`).join('||')||'false'
 const bumpChecks=c.speedBumps.map(bs=>`{float db=abs(s-${bs.toFixed(2)});if(db<0.44&&abs(d)<W-0.25){float stripe=step(0.5,fract((d*1.35+s*0.9)));paint=mix(vec3(0.08,0.09,0.11),vec3(1.0,0.82,0.08),stripe);mixAmt=0.96;}}`).join('\n')
 const holeChecks=c.manholes.map(({s:ms,d:md})=>`{float r=length(vec2(d-(${md.toFixed(2)}),s-${ms.toFixed(2)}));if(r<0.52){float ring=smoothstep(0.42,0.50,r);float grid=step(0.82,fract(d*8.0))+step(0.82,fract(s*8.0));paint=mix(vec3(0.24,0.27,0.31),vec3(0.14,0.16,0.19),min(1.0,ring+grid*0.35));mixAmt=0.92;}}`).join('\n')
 stone.onBeforeCompile=shader=>{
  if(shd){
   shader.uniforms.uShade={value:shd.map}
   shader.uniforms.uShadeBox={value:new T.Vector3(shd.cx,shd.cz,shd.span)}
  }
  shader.vertexShader='attribute vec2 road; varying vec2 vRoad; varying vec2 vShadeXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vRoad=road; vShadeXZ=(modelMatrix*vec4(transformed,1.0)).xz;')
  shader.fragmentShader=(shd?'uniform sampler2D uShade; uniform vec3 uShadeBox;\n':'')+'varying vec2 vRoad; varying vec2 vShadeXZ;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float d=vRoad.x, s=vRoad.y, W=${c.width.toFixed(2)}, L=${c.length.toFixed(4)};
   float fromStart=s>L*.5?s-L:s;
   bool isBrick=(${brickChecks});
   bool isNight=${c.night?'true':'false'};
   vec3 baseCol;
   if(isBrick){
    float bx=floor(d*2.2), bs=floor(s*2.2);
    float checker=mod(bx+bs,2.0);
    float seam=step(0.92,fract(d*2.2))+step(0.92,fract(s*2.2));
    vec3 redBrick=isNight?vec3(0.32,0.22,0.34):vec3(0.58,0.34,0.28);
    vec3 grayBrick=isNight?vec3(0.24,0.28,0.38):vec3(0.52,0.51,0.49);
    baseCol=mix(grayBrick,redBrick,checker)*diffuseColor.rgb*(isNight?1.12:1.25);
    baseCol*=1.0-0.28*min(1.0,seam);
   }else{
    // Realistic campus asphalt (sleek wet-look dark midnight asphalt on night tracks!)
    float grain=fract(sin(dot(floor(vec2(d,s)*22.0),vec2(12.9898,78.233)))*43758.5453);
    vec3 aLo=isNight?vec3(0.10,0.12,0.18):vec3(0.21,0.23,0.27);
    vec3 aHi=isNight?vec3(0.15,0.19,0.27):vec3(0.27,0.29,0.34);
    baseCol=mix(aLo,aHi,grain)*(.72+.36*diffuseColor.rgb);
   }
   vec3 paint=baseCol;
   float mixAmt=1.0;
   float emissiveMark=0.0;
   // Crisp white road edges (glowing neon cyan strips on night tracks!)
   if(abs(d)>W-.18&&abs(d)<W+.05){paint=isNight?vec3(0.16,0.95,1.0):vec3(0.96,0.97,0.99);mixAmt=0.95;if(isNight)emissiveMark=1.0;}
   // Center dashed lane divider on asphalt
   if(!isBrick&&abs(d)<0.10&&mod(s,8.0)<4.2){paint=isNight?vec3(1.0,0.36,0.82):vec3(0.98,0.88,0.32);mixAmt=0.86;if(isNight)emissiveMark=0.85;}
   // Start/Finish checkered line
   if(abs(fromStart)<1.22){
    float tile=mod(floor(d/.64)+floor(fromStart/.61),2.);
    paint=mix(isNight?vec3(.08,.04,.24):vec3(.04,.09,.22),isNight?vec3(.32,.96,1.):vec3(1.),tile);mixAmt=0.96;
   }
   // Starting grid boxes
   if(abs(abs(d)-2.)<1.25 && fromStart < -5.8 && fromStart > -16.2 && abs(mod(fromStart+6.5,5.)-.5)<.09){
    paint=isNight?vec3(.32,.96,1.):vec3(1.,.92,.45);mixAmt=0.92;
   }
   // Speed bumps & manhole covers
   ${bumpChecks}
   ${holeChecks}
   // Boost & Jump chevron pads
   ${pads.map(({s,off,jump})=>`{
    vec2 local=vec2(d-(${off.toFixed(2)}),s-${s.toFixed(4)});
    if(abs(local.x)<1.7&&abs(local.y)<2.5){
     float chevron=step(.55,fract((local.y+.49*abs(local.x)+.5)*.64));
     paint=mix(vec3(${jump?'0.98,0.16,0.48':(c.night?'0.06,0.85,1.0':'0.06,0.52,0.98')}),vec3(1.,.94,.36),chevron);
     mixAmt=0.96;emissiveMark=0.8;
    }
   }`).join('\n')}
   vec3 colOut=mix(baseCol,paint,mixAmt);
   ${shd?`vec2 _suv=(vShadeXZ-uShadeBox.xy)/uShadeBox.z+0.5;
   float _inBox=step(0.002,_suv.x)*step(_suv.x,0.998)*step(0.002,_suv.y)*step(_suv.y,0.998);
   float _ao=mix(1.0,texture2D(uShade,clamp(_suv,0.0,1.0)).r,_inBox);
   colOut*=mix(${shdTint},vec3(1.0),mix(_ao,1.0,emissiveMark));`:''}
   diffuseColor.rgb=colOut;
  `)
 }
}

export function paving(c,root,stone,pads){
 const cols=c.campus?16:14,rows=Math.round(c.length/(c.campus?.68:.62))
 const w=(c.width+.9)*2/cols,h=c.length/rows
 function noise(i,j){let x=Math.imul(i+42863,745943)^Math.imul(wrap(j,rows)+1723,14357161);x=Math.imul(x^(x>>>16),15790321);return ((x^(x>>>15))&65535)/65535}
 const part=[0,.065,.935,1],chunks=[]
 const slabs=new Float32Array(rows*cols*3),base=new Float32Array(rows),wear=new Float32Array(rows*cols)

 function inBrick(s){
  const u=wrap(s,c.length)
  return c.brickZones.some(([a,b])=>u>=a&&u<=b)
 }
 function bumpHeight(s,d){
  if(abs(d)>c.width-.22)return 0
  const u=wrap(s,c.length)
  for(const bs of c.speedBumps){
   let delta=abs(u-bs)
   if(delta>c.length*.5)delta=c.length-delta
   if(delta<.44){
    const t=1-delta/.44
    return .068*sin(t*PI*.5)
   }
  }
  return 0
 }
 function manholeDip(s,d){
  const u=wrap(s,c.length)
  for(const mh of c.manholes){
   let ds=abs(u-mh.s)
   if(ds>c.length*.5)ds=c.length-ds
   if(ds<.54&&abs(d-mh.d)<.54){
    const r=Math.hypot(ds,d-mh.d)
    if(r<.52)return -.022*(1-r/.52)
   }
  }
  return 0
 }
 function height(i,j,u,v,s,d){
  const k=(j*cols+i)*3,bevel=clamp(Math.min(u,1-u,v,1-v)/.065,0,1)
  return mix(base[j],base[(j+1)%rows],v)+(slabs[k]+(u-.5)*slabs[k+1]+(v-.5)*slabs[k+2])*bevel+bumpHeight(s,d)+manholeDip(s,d)
 }

 c.joint=h
 c.bumpAt=(s,d)=>bumpHeight(s,d)
 c.surfaceType=(s,d)=>{
  if(bumpHeight(s,d)>.012)return 'bump'
  if(manholeDip(s,d)<-.004)return 'manhole'
  return inBrick(s)?'brick':'asphalt'
 }
 c.surface=(s,d)=>{
  const ws=wrap(s,c.length)
  const X=clamp(d/w+cols*.5,0,cols-1e-6),Y=Math.min(rows-1e-7,ws/h),i=Math.floor(X),j=Math.floor(Y)
  return height(i,j,X-i,Y-j,ws,d)
 }

 markings(stone,c,pads)
 stone.map.repeat.set(1,1);stone.normalMap.repeat.set(1,1);stone.side=T.DoubleSide
 for(let start=0;start<rows;start+=42){
  const pos=[],uv=[],idx=[],road=[],end=Math.min(rows,start+42)
  for(let j=start;j<end;j++)for(let v of part){
   const sCoord=(j+v)*h,a=c.at(sCoord)
   for(let i=0;i<cols;i++)for(let u of part){
    const d=(i+u-cols*.5)*w
    pos.push(a.x-d*a.dz,a.y,a.z+d*a.dx);uv.push(.098+(i+u)/5,(j+v)/5)
    road.push(d,sCoord)
    if(u&&v){let k=pos.length/3-1,n=4*cols;idx.push(k-n-1,k-n,k-1,k-1,k-n,k)}
   }
  }
  const g=new T.BufferGeometry()
  for(const [name,arr,n] of [['position',pos,3],['color',new Float32Array(pos.length),3],['uv',uv,2],['road',road,2]])g.setAttribute(name,new T.Float32BufferAttribute(arr,n))
  g.setIndex(idx)
  mesh(root,g,stone).receiveShadow=true
  chunks.push({g,start,end})
 }

 function repave(seed=Math.floor(Math.random()*4294967296)){
  let state=seed>>>0
  function random(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
  const zones=[],groups=Math.max(2,Math.round(c.length/220))
  let total=0
  for(let n=0;n<groups;n++){
   const bag=[.18+.08*random(),.34+.1*random(),.52+.14*random(),.78+.14*random()]
   while(bag.length){
    const size=34+random()*46
    zones.push({start:total,size,level:bag.splice(Math.floor(random()*bag.length),1)[0],side:random()<.5?-1:1})
    total+=size
   }
  }
  const offset=random()*total
  for(let j=0;j<rows;j++){
   const sRow=(j+.5)*h
   const brick=inBrick(sRow)
   const s=(j/rows*total+offset)%total
   let n=zones.findIndex(z=>s<z.start+z.size)
   if(n<0)n=0
   const here=zones[n],prev=zones[(n+zones.length-1)%zones.length]
   const t=clamp((s-here.start)/11,0,1),blend=t*t*(3-2*t)
   const level=mix(prev.level,here.level,blend),side=mix(prev.side,here.side,blend)
   const a=2*PI*j/rows
   // Brick plazas have crisp block micro-heave; asphalt is smoother with subtle crown & patches
   const scale=brick?1.0:0.46
   base[j]=.025-.012*level*scale+(.002+.009*level*scale)*(sin(a*Math.round(rows/9))+.5*sin(a*Math.round(rows/15)))
   for(let i=0;i<cols;i++){
    const k=j*cols+i,x=2*(i+.5)/cols-1
    const r=clamp(level*(.88+.26*side*x+.1*sin(a*43+x*2)),.18,1)
    wear[k]=r*scale
    slabs[3*k]=(.010+.014*r+(.002+.038*r)*random())*scale
    slabs[3*k+1]=(.002+.020*r)*(random()-.5)*scale
    slabs[3*k+2]=(.002+.024*r)*(random()-.5)*scale
   }
  }
  for(const {g,start,end} of chunks){
   const {position,color}=g.attributes
   let k=0
   for(let j=start;j<end;j++)for(const v of part){
    const sCoord=(j+v)*h,y=c.elevation(sCoord)
    const brick=inBrick(sCoord)
    for(let i=0;i<cols;i++){
     const r=wear[j*cols+i],tone=.95+(.07+.18*r)*(noise(i+44,j)-.5)
     for(const u of part){
      const d=(i+u-cols*.5)*w
      const edge=u===0||v===0||u===1||v===1
      const value=edge?(brick?.64-.28*r:.84-.12*r):tone
      position.setY(k,y+height(i,j,u,v,sCoord,d));color.setXYZ(k,value,value,value);k++
     }
    }
   }
   position.needsUpdate=color.needsUpdate=true
   g.computeVertexNormals();g.computeBoundingSphere()
  }
 }
 c.repave=repave
 repave()
}
