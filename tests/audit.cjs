const fs=require('fs'),path=require('path'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url')
const ROOT=path.resolve(__dirname,'..')

function findBrowser(){
 const list=[
  process.env.BROWSER_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
 ].filter(Boolean)
 return list.find(p=>fs.existsSync(p))
}

;(async()=>{
 const exe=findBrowser()
 const b=await chromium.launch(exe?{executablePath:exe,args:['--enable-unsafe-swiftshader']}:{channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:900,height:540}})
  p.on('pageerror',e=>{console.error('PAGEERROR:',e);process.exitCode=1})
  await p.goto(pathToFileURL(path.join(ROOT,'北邮飞车.html'))+'#qa')
  for(let index of [0,1,2,3]){
   const blocks=await p.evaluate(i=>{
    qa.home();qa.load(i);let {c,T,env}=qa,blocks=[],m=new T.Matrix4()
    env.p.updateMatrixWorld();env.p.traverse(o=>{
     if(!o.isMesh)return
     if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
     let bb=o.geometry.boundingBox.clone()
     if(bb.max.y-bb.min.y<.02)return
     function chk(mx){
      let bounds=bb.clone().applyMatrix4(mx)
      if(bounds.max.y<.35||bounds.min.y>2.2||bounds.max.x-bounds.min.x>220)return
      let a=mx.clone().invert(),minD=1000,at=0,pt=new T.Vector3()
      for(let j=0;j<c.length;j++){
       let v=c.at(j)
       if(bounds.min.x>v.x+10||bounds.max.x<v.x-10||bounds.min.z>v.z+10||bounds.max.z<v.z-10)continue
       for(let k=-7;k<=7;k++){
        let q=c.at(j,k)
        if(bb.containsPoint(pt.set(q.x,1+q.y,q.z).applyMatrix4(a))&&Math.abs(k)<minD){minD=Math.abs(k);at=j}
       }
      }
      if(minD<c.width-.15)blocks.push([at,minD,bounds.getCenter(pt).toArray().map(Math.round),bounds.getSize(pt).toArray().map(Math.round)])
     }
     if(o.isInstancedMesh){for(let j=0;j<o.count;j++){o.getMatrixAt(j,m);chk(m.premultiply(o.matrixWorld))}}else chk(o.matrixWorld)
    })
    return blocks
   },index)
   console.log('Track',index,'obstructions:',blocks.length)
   if(blocks.length)throw Error('Obstructions on track '+index+': '+JSON.stringify(blocks.slice(0,8)))
  }
  console.log('AUDIT PASSED: Zero track obstructions across both BUPT campuses!')
 }finally{await b.close()}
})()
