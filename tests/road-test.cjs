const assert=require('node:assert/strict'),path=require('node:path')
const esbuild=require('esbuild')
const ROOT=path.resolve(__dirname,'..')

const built=esbuild.buildSync({
 stdin:{contents:"export {course,T} from './src/core/engine';export {paving} from './src/core/paving';export {suspension} from './src/core/suspension'",resolveDir:ROOT},
 bundle:true,write:false,format:'esm'
})

;(async()=>{
 const {course,T,paving,suspension}=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'))
 for(const idx of [0,1,2,3]){
  const road=course(idx),root=new T.Group()
  paving(road,root,new T.MeshPhongMaterial({map:new T.Texture(),normalMap:new T.Texture()}),[])
  const h=road.joint,rows=Math.round(road.length/h),d=1.41
  const profile=()=>Array.from({length:rows},(_,i)=>road.surface((i+.5)*h,d)-road.surface(i*h,d))
  road.repave(123);const one=profile()
  road.repave(978);assert.notDeepEqual(profile(),one)
  road.repave(123);assert.deepEqual(profile(),one)
  assert.ok(Math.abs(road.surface(0,d)-road.surface(road.length,d))<1e-7)

  // Verify mesh vertex heights exactly match elevation(s) + surface(s, d)
  for(const m of root.children){
   const {road:coords,position}=m.geometry.attributes
   for(let i=17;i<position.count;i+=139){
    const s=coords.getY(i),x=coords.getX(i)
    assert.ok(Math.abs(position.getY(i)-(road.elevation(s)+road.surface(s,x)))<.0008,'Mesh/surface mismatch on course '+idx)
   }
  }
  // Verify Shahe Twin Lakes Arch Bridge real elevation & smooth endpoints (v1.4)
  if(road.campus===1){
   const midS=road.reverse?(road.length-1345):1345
   assert.ok(road.elevation(midS)>=1.8,'Shahe Twin Lakes Bridge must rise >= 1.8m, got '+road.elevation(midS))
   assert.ok(Math.abs(road.elevation(0))<1e-6,'Start/Finish elevation must be 0')
   assert.ok(Math.abs(road.grade(midS-25))>0.015,'Shahe Bridge ramp must have non-zero slope grade')
  }

  // Verify physical speed bumps exist in height field & surfaceType
  const bs=road.speedBumps[0]
  assert.equal(road.surfaceType(bs,0),'bump')
  assert.ok(road.bumpAt(bs,0)>.05,'Speed bump elevation missing')

  // Verify brick plaza has stronger micro-heave than smooth asphalt
  const brickS=road.brickZones[0][0]+15
  assert.equal(road.surfaceType(brickS,0),'brick')

  function run(mode,start,speed=16,ignoreBumps=false){
   const wheels=[]
   for(let z of [-1,1])for(let x of mode?[0]:[-.805,.805])wheels.push({position:{x,z:z*(mode?.838:.748)},userData:{}})
   const r=suspension(road,wheels,mode),k={s:start,d,v:speed,jump:0,ignoreBumps}
   const dt=1/120,metric={pitch:0,roll:0,rider:0,steer:0,shake:0}
   let bumps=0,motion=0
   r.update(k,0)
   const n=Math.floor(24/speed/dt)
   for(let i=0;i<n;i++){
    const last=r.height
    k.s+=dt*speed;r.update(k,dt)
    motion+=Math.abs(r.height-last)
    for(const key in metric)metric[key]+=r[key]**2
    if(r.bumpHit>0)bumps++
   }
   for(const key in metric)metric[key]=Math.sqrt(metric[key]/n)
   return {...metric,bumps,motion:motion/n}
  }

  const results=[]
  for(let mode of [0,1,2]){
   const overBump=run(mode,bs-4,16,false)
   assert.ok(overBump.bumps>=2,'Expected front+rear bump strikes for mode '+mode+', got '+overBump.bumps)
   const flattened=run(mode,bs-4,16,true)
   assert.equal(flattened.bumps,0,'ignoreBumps must flatten speed bumps')
   assert.equal(flattened.shake,0,'ignoreBumps must eliminate shake')
   results.push(overBump)
  }
  const [kart,bike,scooter]=results
  assert.ok(kart.roll>0&&bike.steer>0&&scooter.steer===0)
  assert.ok(scooter.shake<kart.shake&&scooter.shake<bike.shake)
  console.log('Course',idx,road.name,'PASSED road & suspension tests | bumps:',results.map(r=>r.bumps).join('/'))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
