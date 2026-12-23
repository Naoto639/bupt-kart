// Four-wheel / two-wheel suspension physics for BUPT mixed campus roads
// (asphalt, plaza brick seams, rubber speed bumps, and manhole covers).
const profiles=[
 {heave:52,tilt:46,damping:.64,width:.119}, // kart
 {heave:35,tilt:38,damping:.42,width:.033}, // campus bike
 {heave:16,tilt:14,damping:.62,width:.072}  // electric scooter
]
const {min,max,abs,exp,floor}=Math
const bound=(x,r)=>max(-r,min(r,x))
function spring(axis,target,frequency,damping,dt){
 axis.speed+=((target-axis.value)*frequency-2*damping*axis.speed)*frequency*dt
 axis.value+=dt*axis.speed
}
function axle(){return {value:0,speed:0}}
export function suspension(c,wheels,mode){
 const profile=profiles[mode],heave=axle(),pitch=axle(),roll=axle(),seat=axle(),bars=axle()
 const feedback={frontHit:0,rearHit:0,bumpHit:0,height:0,pitch:0,roll:0,rider:0,shake:0,steer:0,load:0,update}
 let prevS,prevD,airborne=false
 const halfLength=abs(wheels[0].position.z)
 function road(s,d){
  const w=profile.width
  return max(c.surface(s,d),c.surface(s,d-w),c.surface(s,d+w))
 }
 function update(k,dt){
  const {s,d,v}=k,ds=s-prevS
  const reset=prevS===undefined||ds<0||ds>c.joint*3
  const speed=min(1,v/13)
  // Airborne (jump pad or Frog laughing jump) or Smooth-Override (Big Fat Fish / Doubao P-flat)
  if(k.jump||k.ignoreBumps){
   airborne=!!k.jump
   feedback.frontHit=feedback.rearHit=feedback.bumpHit=0
   feedback.shake=feedback.rider=feedback.steer=feedback.load=feedback.roll=feedback.pitch=0
   if(k.ignoreBumps){
    for(const wheel of wheels)wheel.userData.road=.02
    feedback.height=.02
   }
   prevS=s;prevD=d
   return
  }
  let mean=0,fore=0,side=0,frontHit=0,rearHit=0,bumpHit=0,split=0,nudge=0
  for(const wheel of wheels){
   const {x,z}=wheel.position,along=s+z,across=d-x
   const y=road(along,across)
   wheel.userData.road=y
   mean+=y;fore+=y*Math.sign(z);side+=y*Math.sign(x)
   if(reset||airborne||!speed)continue
   // Check rubber speed bump crossing for a crisp axle kick
   const curBump=c.bumpAt?c.bumpAt(along,across):0
   const prevBump=c.bumpAt?c.bumpAt(prevS+z,prevD-x):0
   if(curBump>.022&&prevBump<=.022){
    const bHit=speed*1.35
    bumpHit+=bHit
    if(z>0)frontHit+=bHit
    else rearHit+=bHit
   }
   // Swept road joint test for brick seams & manhole edges
   const edge=floor(along/c.joint)*c.joint
   if(edge<=prevS+z)continue
   const lane=d-(d-prevD)*(along-edge)/ds-x
   const before=road(edge-.082,lane),after=road(edge+.082,lane)
   const depth=(before+after)*.5-c.surface(edge,lane)
   const hit=speed*min(1.25,max(0,depth*11+abs(after-before)*9))
   if(z>0)frontHit+=hit
   else rearHit+=hit
   if(mode===0)split+=Math.sign(x)*hit
   if(mode===1&&z>0){
    const slope=c.surface(edge+.09,lane-.044)-c.surface(edge+.09,lane+.044)
    nudge=bound(slope*38+(after-before)*13,1)*hit
   }
  }
  mean/=wheels.length;fore/=wheels.length;side/=wheels.length
  if(mode===0){frontHit*=.5;rearHit*=.5;bumpHit*=.5}
  if(reset||airborne||v<.05){
   for(const a of [heave,roll,pitch,bars,seat])a.value=a.speed=0
   heave.value=mean;roll.value=side/.805;pitch.value=-fore/halfLength
   feedback.shake=feedback.load=feedback.bumpHit=0
   if(airborne&&speed){heave.speed=-[.8,.94,.65][mode];rearHit=.95}
   airborne=false
  }
  const hit=frontHit+rearHit
  feedback.frontHit=frontHit
  feedback.rearHit=rearHit
  feedback.bumpHit=bumpHit
  feedback.load=max(feedback.load*exp(-dt*14),min(1,hit))
  if(mode===0){
   heave.speed+=hit*.62
   roll.speed+=split*.96
   bars.speed+=split*1.45
   seat.speed+=hit*.48
  }else if(mode===1){
   heave.speed+=hit*.38
   pitch.speed+=.95*(rearHit-frontHit)
   bars.speed+=nudge*3.15
   seat.speed+=rearHit*1.10-frontHit*.24
  }else{
   heave.speed+=.08*frontHit+.12*rearHit
   pitch.speed+=.20*(rearHit-frontHit)
   seat.speed-=.07*rearHit
  }
  spring(heave,mean,profile.heave,profile.damping,dt)
  spring(pitch,-fore/halfLength,profile.tilt,profile.damping,dt)
  spring(roll,side/.805,profile.tilt,profile.damping,dt)
  spring(bars,0,mode===1?27:46,.47,dt)
  spring(seat,0,[39,23,13][mode],mode===1?.38:.58,dt)
  feedback.height=mean+bound(heave.value-mean,.095)
  feedback.pitch=bound(pitch.value,.11)
  feedback.steer=bound(bars.value,.074)
  feedback.roll=bound(roll.value+(mode===1?bars.value*.86:0),.085)
  feedback.rider=bound(seat.value+(mean-heave.value)*[.67,.82,.12][mode],.082)
  feedback.shake=bound([.8,.63,.34][mode]*(heave.value-.04)+feedback.rider*.42,.044)*speed
  prevS=s;prevD=d
 }
 return feedback
}
