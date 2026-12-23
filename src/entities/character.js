import {T,V,PI,tau,sin,cos,abs,max,min,mix,clamp,mesh,orb,box,group,texture} from '../core/engine'

export const bell=x=>Math.exp(-x*x), sqrt=Math.sqrt
// Cubic interpolation of measured cross-sections, using height as the first coordinate.
export function profile(rows,y){
 let i=1
 while(i<rows.length-1 && rows[i][0]<y)i++
 const a=rows[max(0,i-2)],b=rows[i-1],c=rows[i],d=rows[min(i+1,rows.length-1)]
 const h=c[0]-b[0],t=clamp((y-b[0])/h,0,1),s=1-t
 return b.slice(1).map((v,j)=>{
  let k=j+1
  return mix(v,c[k],t*t*(3-2*t))+t*s*h*(s*(c[k]-a[k])/(c[0]-a[0])-t*(d[k]-v)/(d[0]-b[0]))
 })
}
export function surface(p,material,n,m,sample,reverse=false){
 const pos=[],uv=[],colors=[],idx=[],g=new T.BufferGeometry()
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const u=i/n,v=j/m,[x,y,z,c,s=u,t=v]=sample(u,v)
  pos.push(x,y,z);uv.push(s,t)
  if(c)colors.push(c.r,c.g,c.b)
  if(i<n&&j<m){
   const a=j*(n+1)+i,b=a+1,d=a+n+1,e=d+1
   if(reverse)idx.push(a,d,b,b,d,e)
   else idx.push(a,b,d,d,b,e)
  }
 }
 g.setIndex(idx)
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 if(colors.length)g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.computeVertexNormals()
 return mesh(p,g,material)
}
// Variable-width sections perpendicular to a curved spine.
export function sweep(parent,mat,points,width,depth=1,n=24,sides=12){
 const curve=new T.CatmullRomCurve3(points.map(a=>new V(...a)))
 const {normals,binormals}=curve.computeFrenetFrames(n,false)
 return surface(parent,mat,sides,n,(u,v)=>{
  const k=Math.round(n*v),r=typeof width==='number'?width:width(v)
  return curve.getPointAt(v).addScaledVector(normals[k],r*cos(tau*u))
    .addScaledVector(binormals[k],depth*r*sin(tau*u)).toArray()
 })
}

// Project colour from a front view onto the sculpt. The temples and the back
// of the skull use the vertex colours. Keep the light response on both.
export function paint(rgb,w,h,mask){
 const rgba=new Uint8Array(w*h*4)
 for(let i=0;i<w*h;i++){
  rgba.set(rgb.subarray(3*i,3*i+3),4*i)
  rgba[4*i+3]=Math.round(255*clamp(mask(i%w,Math.floor(i/w)),0,1))
 }
 const map=new T.DataTexture(rgba,w,h)
 map.colorSpace=T.SRGBColorSpace
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 return map
}
export function complexion(map,eyes,ambient=.45){
 const mat=new T.MeshPhongMaterial({map,vertexColors:true,specular:0x221917,shininess:25})
 mat.onBeforeCompile=shader=>{
  shader.uniforms.shut=eyes
  shader.fragmentShader='uniform vec2 shut;\n'+shader.fragmentShader
   .replace('#include <map_fragment>', '')
   .replace('#include <color_fragment>', `
    #include <color_fragment>
    vec2 uvFace=vMapUv;
    ${eyes.value.x<0?'':`
    // Close the lids from the upper orbital fold, leaving a curved lash line.
    float side=step(.5,uvFace.x);
    vec2 center=mix(vec2(.247,.499),vec2(.749,.52),side);
    float blink=mix(shut.x,shut.y,side);
    vec2 d=(uvFace-center)/vec2(.17,.117);
    float region=1.-smoothstep(.93,1.19,length(d));
    float arc=.07+.29*d.x*d.x;
    float q=d.y-arc;
    float fold=clamp(q/max(.08,1.-blink),-1.,1.);
    uvFace.y+=region*blink*(fold-q)*.09;
    `}
    vec4 pigment=texture2D(map,uvFace);
    ${eyes.value.x<0?'':`
    vec3 eyelid=mix(vec3(.94,.53,.395),vec3(1.,.593,.486),smoothstep(-.6,.85,d.y));
    float lash=1.-smoothstep(.035,.125,abs(q));
    eyelid=mix(eyelid,vec3(.04,.012,.009),lash);
    pigment.rgb=mix(pigment.rgb,eyelid,region*smoothstep(.37,.87,blink));
    `}
    diffuseColor.rgb=mix(diffuseColor.rgb,pigment.rgb,pigment.a);
   `)
   .replace('#include <opaque_fragment>',`
     outgoingLight=mix(outgoingLight,diffuseColor.rgb,${ambient.toFixed(3)});
     #include <opaque_fragment>
   `)
 }
 mat.customProgramCacheKey=()=>eyes.value.x<0?'armourSkin':'softSkin'
 return mat
}
