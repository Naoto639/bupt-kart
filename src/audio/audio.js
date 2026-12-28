let ctx,gain,bgmGain,bgmFilter,menuGain,engine,engineSub,volume,subVol,driftSrc,driftFilter,driftGain,windSrc,windFilter,windGain,on=true,bgmEnabled=true
let bgmTimer=null,bgmStep=0,bgmRunning=false,bgmFast=false,bgmNight=false,bgmSunset=false
let menuTimer=null,menuStep=0,menuRunning=false,menuNight=false

export function activate(){
 if(!ctx){
  ctx=new AudioContext()
  gain=ctx.createGain();gain.gain.value=on?.28:0;gain.connect(ctx.destination)
  bgmGain=ctx.createGain();bgmGain.gain.value=.0001
  bgmFilter=ctx.createBiquadFilter?.()
  if(bgmFilter){
   bgmFilter.type='lowpass';bgmFilter.frequency.value=2600;bgmFilter.Q.value=1.15
   bgmGain.connect(bgmFilter).connect(gain)
  }else bgmGain.connect(gain)
  menuGain=ctx.createGain();menuGain.gain.value=bgmEnabled?.16:.0001;menuGain.connect(gain)
  engine=ctx.createOscillator();engine.type='triangle'
  volume=ctx.createGain();volume.gain.value=0
  engine.connect(volume).connect(gain);engine.start()
  // Sub-harmonic warm layer for richer kart/scooter rumble
  engineSub=ctx.createOscillator();engineSub.type='sine'
  subVol=ctx.createGain();subVol.gain.value=0
  engineSub.connect(subVol).connect(gain);engineSub.start()
  // Filtered white-noise tire scrub layer for continuous drift audio (guarded for test mocks)
  if(typeof ctx.createBuffer==='function'&&typeof ctx.createBufferSource==='function'&&ctx.createBiquadFilter){
   const len=Math.max(4096,Math.floor((ctx.sampleRate||44100)*1.2))
   const buf=ctx.createBuffer(1,len,ctx.sampleRate||44100)
   const ch=buf.getChannelData(0)
   for(let i=0;i<len;i++)ch[i]=Math.random()*2-1
   driftSrc=ctx.createBufferSource();driftSrc.buffer=buf;driftSrc.loop=true
   driftFilter=ctx.createBiquadFilter();driftFilter.type='bandpass';driftFilter.frequency.value=1100;driftFilter.Q.value=1.8
   driftGain=ctx.createGain();driftGain.gain.value=0
   driftSrc.connect(driftFilter).connect(driftGain).connect(gain);driftSrc.start()
   // Surface texture (brick/grass) + high-speed aerodynamic wind noise bus
   windSrc=ctx.createBufferSource();windSrc.buffer=buf;windSrc.loop=true
   windFilter=ctx.createBiquadFilter();windFilter.type='bandpass';windFilter.frequency.value=520;windFilter.Q.value=0.9
   windGain=ctx.createGain();windGain.gain.value=0
   windSrc.connect(windFilter).connect(windGain).connect(gain);windSrc.start()
  }
 }
 if(ctx.state==='suspended')ctx.resume()
}
export function mute(){
 activate();on=!on;gain.gain.value=on?.28:0
 if(on){
  if(bgmRunning&&bgmEnabled&&!bgmTimer){rampGain(bgmGain,.22,.08);bgmTick()}
  if(menuRunning&&bgmEnabled&&!menuTimer){rampGain(menuGain,.16,.08);menuBgmTick()}
 }else{
  if(bgmTimer){clearTimeout(bgmTimer);bgmTimer=null}
  if(menuTimer){clearTimeout(menuTimer);menuTimer=null}
 }
 return on
}
export function toggleBgm(){
 activate();bgmEnabled=!bgmEnabled
 if(!bgmEnabled){
  if(bgmTimer){clearTimeout(bgmTimer);bgmTimer=null}
  if(menuTimer){clearTimeout(menuTimer);menuTimer=null}
  rampGain(bgmGain,.0001,.10);rampGain(menuGain,.0001,.10)
 }else if(on){
  if(bgmRunning&&!bgmTimer){rampGain(bgmGain,.22,.10);bgmTick()}
  if(menuRunning&&!menuTimer){rampGain(menuGain,.16,.10);menuBgmTick()}
 }
 return bgmEnabled
}
export function isBgmOn(){return bgmEnabled}

// Distinct drivetrain voice per vehicle:
// 0 Kart: warm dual-osc racing rumble | 1 Campus Bike: quiet breeze whisper | 2 E-Scooter: clean electric turbine
export function motor(speed,boost,mode=0){
 if(!ctx)return
 const now=ctx.currentTime
 if(mode===1){
  volume.gain.setTargetAtTime(0,now,.04)
  if(subVol)subVol.gain.setTargetAtTime(speed?minVol(.022,speed*.0008):0,now,.05)
  if(engineSub)engineSub.frequency.setTargetAtTime(190+speed*4.5,now,.06)
  return
 }
 const pitch=mode===2?(135+speed*5.4):(46+speed*3.3+Math.sin(now*47)*2.8)
 engine.type=mode===2?'sine':'triangle'
 engine.frequency.setTargetAtTime(pitch+(boost?(mode===2?55:34):0),now,.035)
 volume.gain.setTargetAtTime(speed?(mode===2?.36:.88)*(.08+speed*.0030):0,now,.05)
 if(engineSub&&subVol){
  engineSub.frequency.setTargetAtTime(pitch*.5,now,.04)
  subVol.gain.setTargetAtTime(speed?(mode===2?.14:.42)*(.06+speed*.002):0,now,.05)
 }
}
function minVol(a,b){return a<b?a:b}

// Continuous filtered tire scrub feedback during arcade drift
export function driftAudio(intensity=0,tier=0){
 if(!ctx||!driftGain||!driftFilter)return
 const now=ctx.currentTime
 const active=on&&intensity>0.05
 driftGain.gain.setTargetAtTime(active?Math.min(.16,.05+intensity*.09):0,now,.04)
 if(active)driftFilter.frequency.setTargetAtTime(920+tier*340+intensity*260,now,.05)
}

// Surface-aware rumble (brick plazas vs off-road grass vs rain spray) + high-speed wind rush (>100 km/h)!
export function surfaceAudio(surfaceType='asphalt',speed=0,offRoad=false,rain=false){
 if(!ctx||!windGain||!windFilter)return
 const now=ctx.currentTime
 if(!on||speed<5){windGain.gain.setTargetAtTime(0,now,.06);return}
 let targetVol=0,freq=520
 if(offRoad){targetVol=Math.min(.11,.03+speed*.003);freq=680}
 else if(surfaceType==='brick'){targetVol=Math.min(.065,.015+speed*.0016);freq=340+speed*6}
 else if(rain){targetVol=Math.min(.075,.02+speed*.0018);freq=1400+speed*14}
 if(speed>26){targetVol=Math.max(targetVol,Math.min(.085,(speed-25)*.005));freq=Math.max(freq,820+speed*16)}
 windGain.gain.setTargetAtTime(targetVol,now,.06)
 windFilter.frequency.setTargetAtTime(freq,now,.07)
}

// 3-2-1 Countdown Live Engine Revving & Early-Throttle Backfire
export function revCountdown(throttling,early,mode=0){
 if(!ctx||!on)return
 const now=ctx.currentTime
 if(!throttling||mode===1){volume.gain.setTargetAtTime(0,now,.06);if(subVol)subVol.gain.setTargetAtTime(0,now,.06);return}
 const base=mode===2?220:(early?88+Math.sin(now*38)*18:105+Math.sin(now*26)*8)
 engine.type=mode===2?'sine':'triangle'
 engine.frequency.setTargetAtTime(base,now,.03)
 volume.gain.setTargetAtTime(early?.14:.11,now,.04)
 if(engineSub&&subVol){engineSub.frequency.setTargetAtTime(base*.5,now,.04);subVol.gain.setTargetAtTime(.05,now,.04)}
}

// Mobile Haptic Vibration Helper (gracefully no-ops on desktop / unsupported browsers)
export function haptic(pattern){
 try{if(typeof navigator!=='undefined'&&typeof navigator.vibrate==='function')navigator.vibrate(pattern)}catch{}
}

function tone(freq,t,dur,type='triangle',vol=.32,endFreq=0,dest=null){
 const osc=ctx.createOscillator(),v=ctx.createGain()
 osc.type=type;osc.frequency.setValueAtTime(freq,t)
 if(endFreq)osc.frequency.exponentialRampToValueAtTime(endFreq,t+dur)
 osc.connect(v).connect(dest||gain)
 v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.001,t+dur)
 osc.start(t);osc.stop(t+dur+.03)
}

// Upbeat 64-step A/B campus funk-synth BGM (Day) + Driving A-Minor Synthwave Night Drift BGM (Night)
const leadNotes=[
 523,0,659,784, 880,0,784,659, 587,0,659,784, 659,0,523,0,
 698,0,880,1046, 988,0,880,784, 659,784,880,988, 1046,0,784,0,
 1046,0,988,880, 784,0,659,784, 880,0,1046,988, 784,0,659,0,
 698,880,1046,880, 784,988,1175,988, 1046,988,880,784, 880,0,784,0
]
const bassNotes=[
 131,131,196,131, 147,147,220,147, 165,165,247,165, 196,196,147,196,
 175,175,262,175, 196,196,294,196, 165,196,220,247, 262,196,165,131,
 175,175,262,175, 165,165,247,165, 147,147,220,147, 131,131,196,131,
 175,175,262,175, 196,196,294,196, 220,196,165,147, 196,196,147,131
]
const dayChords={
 0:[261.6,329.6,392],8:[293.7,349.2,440],16:[329.6,392,493.9],24:[261.6,329.6,392],
 32:[349.2,440,523.3],40:[293.7,349.2,440],48:[349.2,440,523.3],56:[392,493.9,587.3]
}
const nightLead=[
 440,0,523,659, 784,0,659,523, 587,0,659,523, 440,0,392,0,
 698,0,659,587, 523,0,659,784, 880,784,659,587, 523,0,440,0,
 880,0,784,659, 587,0,659,784, 659,0,587,523, 440,0,523,0,
 698,0,880,784, 659,0,587,659, 784,659,587,523, 494,0,523,0
]
const nightBass=[
 110,110,220,110, 110,110,196,110, 87,87,175,87, 98,98,196,98,
 131,131,262,131, 147,147,294,147, 165,165,330,165, 147,131,110,98,
 87,87,175,87, 98,98,196,98, 110,110,220,110, 131,131,262,131,
 147,147,294,147, 165,165,330,165, 175,165,147,131, 165,165,131,110
]
const nightChords={
 0:[220,261.6,329.6],8:[174.6,220,261.6],16:[261.6,329.6,392],24:[293.7,349.2,440],
 32:[174.6,220,261.6],40:[220,261.6,329.6],48:[293.7,349.2,440],56:[246.9,329.6,392]
}
// Shahe Sunset Warm City-Pop / Funk BGM (Fmaj7 -> G7 -> Em7 -> Am9)
const sunsetLead=[
 698,0,880,1046, 988,0,880,784, 784,0,659,587, 659,0,523,0,
 659,0,784,880, 1046,0,988,880, 784,880,988,880, 784,0,659,0,
 880,0,1046,1175, 1046,0,880,784, 659,0,784,880, 784,0,659,0,
 698,784,880,1046, 988,880,784,659, 880,0,784,659, 698,0,659,0
]
const sunsetBass=[
 175,175,262,175, 196,196,294,196, 165,165,247,165, 220,220,165,220,
 147,147,220,147, 196,196,294,196, 131,165,196,247, 262,196,165,147,
 175,175,262,175, 196,196,294,196, 165,165,247,165, 220,196,175,165,
 147,147,220,147, 196,196,294,196, 220,196,175,165, 196,196,165,175
]
const sunsetChords={
 0:[349.2,440,523.3,659.3],8:[392,493.9,587.3,698.5],16:[329.6,392,493.9,587.3],24:[220,261.6,329.6,392],
 32:[293.7,349.2,440,523.3],40:[392,493.9,587.3,698.5],48:[261.6,329.6,392,493.9],56:[293.7,392,440,523.3]
}

function syncBgmFilter(){
 if(bgmFilter&&ctx)bgmFilter.frequency.setTargetAtTime(bgmFast?4000:(bgmNight?2200:bgmSunset?2900:2600),ctx.currentTime,.12)
}

function playFinalLapCue(){
 if(!ctx||!on)return
 const t=ctx.currentTime,notes=bgmNight?[440,523.3,659.3,880,1046.5]:[523.3,659.3,784,1046.5,1174.7]
 notes.forEach((f,i)=>tone(f,t+i*.065,i===4?.28:.12,'triangle',.24,i===4?f*1.03:0,gain))
}

function bgmTick(){
 if(!bgmRunning||!ctx||!on||!bgmEnabled){bgmTimer=null;return}
 const now=ctx.currentTime,shift=bgmFast?1.0595:1
 const step=bgmStep%64
 const lead=(bgmNight?nightLead:bgmSunset?sunsetLead:leadNotes)[step]
 const bass=(bgmNight?nightBass:bgmSunset?sunsetBass:bassNotes)[step]
 const chord=(bgmNight?nightChords:bgmSunset?sunsetChords:dayChords)[step]
 const stepDur=bgmFast?.112:(bgmNight?.124:bgmSunset?.136:.132)
 if(chord)for(const f of chord)tone(f*shift,now,stepDur*2.4,bgmSunset?'sine':'triangle',bgmSunset?.052:.045,0,bgmGain)
 if(lead){
  tone(lead*shift,now,stepDur*.86,bgmNight?'sawtooth':bgmSunset?'triangle':'square',bgmNight?.11:bgmSunset?.15:.13,0,bgmGain)
  if(bgmFast&&step%4===2)tone(lead*shift*2,now,stepDur*.48,'triangle',.055,0,bgmGain)
 }
 if(bass)tone(bass*shift,now,stepDur*.80,bgmNight?'sawtooth':'triangle',bgmNight?.20:.25,0,bgmGain)
 if(step%4===0)tone(bgmNight?124:138,now,.075,'sine',.32,42,bgmGain)
 if(step%8===4){
  tone(230,now,.052,'triangle',.15,110,bgmGain)
  tone(bgmNight?2800:2400,now,.030,'square',.06,1100,bgmGain)
 }else if(bgmFast||step%2===1)tone(bgmNight?4200:3400,now,.020,'square',bgmFast?.042:.036,1800,bgmGain)
 bgmStep++
 bgmTimer=setTimeout(bgmTick,Math.round(stepDur*1000))
}

export function bgm(active,finalLap=false,night=false,sunset=false){
 if(!active){
  bgmRunning=false;bgmFast=false;bgmSunset=false
  if(bgmTimer){clearTimeout(bgmTimer);bgmTimer=null}
  rampGain(bgmGain,.0001,.12)
  return
 }
 const wasFast=bgmFast
 bgmFast=!!finalLap;bgmNight=!!night;bgmSunset=!!sunset&&!night
 if(!ctx)activate()
 syncBgmFilter()
 if(bgmRunning){
  if(!wasFast&&bgmFast&&on)playFinalLapCue()
  return
 }
 bgmRunning=true;bgmStep=0
 if(bgmEnabled)rampGain(bgmGain,.22,.14)
 if(bgmFast&&on)playFinalLapCue()
 if(on&&bgmEnabled)bgmTick()
}

export function getBgmState(){
 return {running:bgmRunning,fast:bgmFast,night:bgmNight,sunset:bgmSunset,step:bgmStep,menuRunning,on,bgmOn:bgmEnabled,filterHz:bgmFilter?bgmFilter.frequency.value:0}
}

// Dual-track Acid-Jazz & Midnight Lo-Fi Menu BGM:
// Day/Sunset: Stylish urban Acid-Jazz electric piano (Fmaj7 -> Em7 -> Dm9 -> Cmaj7/G9sus4)
// Night: Deep midnight Lo-Fi lounge (Am9 -> Fmaj7 -> Dm9 -> E7#9) with glassy chimes
const menuDayChords={
 0:[349.2,440,523.3,659.3],6:[349.2,440,523.3,659.3],
 8:[329.6,392,493.9,587.3],14:[329.6,392,493.9,587.3],
 16:[293.7,349.2,440,523.3,659.3],22:[293.7,349.2,440,523.3],
 24:[261.6,329.6,392,493.9],30:[293.7,392,440,523.3]
}
const menuDayBass=[
 87.3,0,0,110,130.8,0,110,0, 82.4,0,0,98,123.5,0,98,0,
 73.4,0,0,87.3,110,0,87.3,0, 65.4,0,82.4,0,98,0,110,0
]
const menuDayMelody=[
 0,0,880,0,784,0,659.3,0, 0,0,587.3,0,659.3,0,493.9,0,
 0,0,523.3,0,659.3,0,784,0, 0,0,659.3,587.3,523.3,0,493.9,0
]
const menuNightChords={
 0:[220,261.6,329.6,392,493.9],6:[220,261.6,329.6,392],
 8:[174.6,220,261.6,329.6],14:[174.6,220,261.6,329.6],
 16:[146.8,220,261.6,329.6],22:[146.8,220,261.6,329.6],
 24:[164.8,207.7,293.7,392],30:[164.8,207.7,293.7,329.6]
}
const menuNightBass=[
 55,0,0,0,65.4,0,55,0, 43.7,0,0,0,55,0,49,0,
 73.4,0,0,0,65.4,0,55,0, 41.2,0,0,49,55,0,49,0
]
const menuNightChime=[
 0,0,0,987.8,0,0,880,0, 0,0,0,659.3,0,0,784,0,
 0,0,0,1046.5,0,0,880,0, 0,0,0,784,0,659.3,0,0
]

function epChord(freqs,t,dur,vol){
 for(const f of freqs){
  const osc=ctx.createOscillator(),v=ctx.createGain()
  osc.type='sine';osc.frequency.setValueAtTime(f,t)
  osc.connect(v).connect(menuGain)
  v.gain.setValueAtTime(.001,t)
  v.gain.linearRampToValueAtTime(vol,t+.024)
  v.gain.exponentialRampToValueAtTime(.001,t+dur)
  osc.start(t);osc.stop(t+dur+.04)
 }
}

function menuBgmTick(){
 if(!menuRunning||!ctx||!on||!bgmEnabled){menuTimer=null;return}
 const now=ctx.currentTime,step=menuStep%32
 const stepDur=menuNight?.305:.265
 const chord=(menuNight?menuNightChords:menuDayChords)[step]
 const bass=(menuNight?menuNightBass:menuDayBass)[step]
 const mel=(menuNight?menuNightChime:menuDayMelody)[step]
 if(chord)epChord(chord,now,stepDur*3.2,menuNight?.095:.085)
 if(bass)tone(bass,now,stepDur*1.65,'sine',menuNight?.28:.24,0,menuGain)
 if(mel)tone(mel,now,stepDur*1.35,menuNight?'sine':'triangle',menuNight?.075:.085,0,menuGain)
 if(step%8===0||step%8===5)tone(menuNight?96:112,now,.09,'sine',.20,42,menuGain)
 if(step%2===1)tone(menuNight?3600:4600,now,.018,'triangle',.032,1900,menuGain)
 menuStep++
 menuTimer=setTimeout(menuBgmTick,Math.round(stepDur*1000))
}

function rampGain(node,target,dur){
 if(!ctx||!node)return
 const t=ctx.currentTime
 node.gain.cancelScheduledValues(t)
 node.gain.setValueAtTime(Math.max(.0001,node.gain.value),t)
 node.gain.linearRampToValueAtTime(target,t+dur)
}

export function menuBgm(active,night=false){
 if(!active){
  menuRunning=false
  if(menuTimer){clearTimeout(menuTimer);menuTimer=null}
  rampGain(menuGain,.0001,.16)
  return
 }
 menuNight=!!night
 if(!ctx)activate()
 if(bgmEnabled)rampGain(menuGain,.16,.22)
 if(menuRunning)return
 menuRunning=true;menuStep=0
 if(on&&bgmEnabled)menuBgmTick()
}

const CUE_SFX={
 uiNav:[[1120,0,.055,'triangle',.14,1480]],
 uiConfirm:[[880,0,.075,'triangle',.17,920],[1318,.045,.12,'sine',.18,1360]],
 uiBack:[[740,0,.085,'sine',.15,490]],
 uiWipe:[[420,0,.14,'sine',.11,1240],[840,.02,.12,'sine',.09,1680]],
 shutterReveal:[[320,0,.14,'sawtooth',.08,1180],[680,.02,.18,'triangle',.14,1560],[1318,.08,.22,'sine',.16,1760]],
 cutInSlash:[[140,0,.20,'sawtooth',.22,58],[1680,0,.09,'triangle',.18,520],[988,.04,.16,'sine',.17,1568],[1976,.06,.18,'sine',.12,2349]],
 ultChime:[[1568,0,.12,'sine',.13,1760],[2093,.03,.11,'sine',.10,2349]],
 bell:[[2280,0,.14,'sine',.24,2260],[2280,.09,.18,'sine',.22,2260]],
 drift1:[[660,0,.11,'triangle',.22,880]],
 drift2:[[784,0,.10,'triangle',.25,1046],[988,.06,.12,'sine',.22,1175]],
 warn:[[1320,0,.07,'square',.18,990],[1320,.10,.07,'square',.18,990]],
 blueWarn:[[1680,0,.07,'sawtooth',.24,1180],[1680,.09,.07,'sawtooth',.24,1180]],
 blueBoom:[[160,0,.52,'sawtooth',.36,38],[420,0,.24,'square',.22,90]],
 lightning:[[1400,0,.09,'sawtooth',.32,260],[220,.06,.56,'sawtooth',.34,42],[880,.12,.22,'square',.18,180]],
 bullet:[[120,0,.45,'sawtooth',.30,420],[360,.12,.38,'triangle',.28,720]],
 busDraft:[[330,0,.14,'triangle',.26,660],[660,.09,.22,'sine',.28,990]],
 ult1:[[220,0,.42,'sawtooth',.24,660],[227,.05,.42,'sawtooth',.24,680],[440,.16,.36,'triangle',.28,880]],
 ult2:[[980,0,.14,'sine',.28,420],[659,.11,.15,'triangle',.26,1318],[1046,.21,.22,'sine',.28,1568]],
 ult4_beat:[[659,0,.12,'triangle',.26,880],[988,.08,.18,'sine',.28,1318]],
 bump:[[115,0,.075,'sine',.18,62]],
 land:[[92,0,.11,'sine',.22,44],[180,.01,.06,'triangle',.10,72]],
 horn:[[440,0,.14,'sawtooth',.16,440],[554,0,.14,'sawtooth',.14,554]],
 medal:[[659,0,.10,'triangle',.22,659],[880,.07,.12,'triangle',.24,880],[1046,.14,.16,'sine',.25,1046],[1318,.22,.28,'sine',.26,1330]],
 kobeWave:[[165,0,.22,'sawtooth',.26,82],[523,.03,.18,'triangle',.22,784]],
 jiaziBell:[[196,0,.95,'sine',.30,194],[392,0,.72,'triangle',.16,390],[588,.02,.52,'sine',.10,584],[784,.04,.35,'sine',.07,780]],
 coin:[[1046,0,.06,'sine',.20,1174],[1568,.045,.12,'triangle',.22,1620]],
 meow:[[780,0,.11,'triangle',.20,1040],[1020,.08,.16,'sine',.22,680]],
 whoosh:[[460,0,.18,'sine',.14,160],[920,.02,.14,'triangle',.08,280]],
 throwLeaf:[[520,0,.09,'triangle',.18,980]],
 shutter:[[1800,0,.03,'square',.16,600],[1200,.04,.05,'triangle',.14,420]],
 elimTick:[[1046,0,.055,'triangle',.16,880]],
 elimOut:[[240,0,.36,'sawtooth',.24,58],[620,.04,.22,'triangle',.17,220],[1480,.02,.12,'sine',.10,980]]
}

export function sound(key){
 if(!ctx||!on)return
 const t=ctx.currentTime
 if(key==='firework'){
  // Restrained celebratory NYE firework whistle + warm burst pop + crystalline sparkle chimes (peak <= 0.16)
  tone(420+Math.random()*140,t,.15,'sine',.052,1180+Math.random()*260)
  tone(128+Math.random()*24,t+.11,.19,'sine',.135,48)
  const sp=[1660,2217,2637,3136]
  for(let i=0;i<3;i++){
   const f=sp[(i+Math.floor(Math.random()*4))%4]
   tone(f,t+.13+i*.045,.13,'sine',.045,f*.86)
  }
  if(driftSrc?.buffer&&typeof ctx.createBufferSource==='function'&&ctx.createBiquadFilter){
   const src=ctx.createBufferSource(),flt=ctx.createBiquadFilter(),env=ctx.createGain()
   src.buffer=driftSrc.buffer
   flt.type='bandpass';flt.frequency.setValueAtTime(1650,t+.11);flt.Q.value=1.1
   env.gain.setValueAtTime(.001,t+.11)
   env.gain.linearRampToValueAtTime(.11,t+.125)
   env.gain.exponentialRampToValueAtTime(.001,t+.36)
   src.connect(flt).connect(env).connect(gain)
   src.start(t+.11);src.stop(t+.38)
  }
  return
 }
 if(CUE_SFX[key]){for(const [f,dt,d,tp,v,ef] of CUE_SFX[key])tone(f,t+dt,d,tp,v,ef);return}
 if(key==='drift3'){[880,1175,1568].forEach((f,i)=>tone(f,t+i*.045,.16,'triangle',.26,f*1.08));return}
 if(key==='roulette'){tone(940+Math.random()*280,t,.04,'triangle',.14);return}
 if(key==='shortcut'){[587,880,1175,1568].forEach((f,i)=>tone(f,t+i*.045,.18,'triangle',.28,f*1.06));return}
 if(key==='perfectStart'){[523,659,784,1046,1318].forEach((f,i)=>tone(f,t+i*.045,.22,'triangle',.30,f*1.06));return}
 if(key==='ult0'){[360,520,440,580,490,660,780].forEach((f,i)=>tone(f,t+i*.07,.09,'triangle',.34,f*1.28));return}
 if(key==='ult3'){[784,1046,1318,1568].forEach((f,i)=>tone(f,t+i*.065,.18,'sine',.30,f*1.03));tone(220,t+.24,.38,'triangle',.26,520);return}
 if(key==='ult4'){tone(155,t,.42,'sawtooth',.24,118);[523,659,784,1046].forEach((f,i)=>tone(f,t+.26+i*.07,.16,'triangle',.28,f*1.05));return}
 if(key==='ult5'){[261.6,329.6,392,523.2,659.3].forEach((f,i)=>tone(f,t+i*.05,.38,'triangle',.28,f*1.04));return}
 const notes={go:[880,1174],tick:[533],boost:[165,330,494,660],hit:[92,47],finish:[392,494,587,784,987,1174,1568],item:[784,1047],click:[659,880]}[key]
 if(!notes)return
 notes.forEach((f,i)=>{
  let at=t+i*(key==='finish'?.115:.064)
  tone(f,at,.31,key==='hit'?'sawtooth':'triangle',.35,key==='boost'?f*2:key==='hit'?f*.42:0)
 })
}
