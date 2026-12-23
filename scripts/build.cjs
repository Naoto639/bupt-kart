const fs=require('fs'),path=require('path'),es=require('esbuild')
const ROOT=path.resolve(__dirname,'..')
const body=es.buildSync({
 entryPoints:[path.join(ROOT,'src/main.js')],
 bundle:true,write:false,minify:true,
 loader:{'.jpg':'dataurl','.hdr':'binary','.rgb':'binary'},
 legalComments:'none',target:'es2020'
}).outputFiles[0].text
const license=fs.readFileSync(path.join(ROOT,'THREE-LICENSE.txt'),'utf8')
const html=fs.readFileSync(path.join(ROOT,'src/index.html'),'utf8')
 .replace('/*BUNDLE*/',()=>body.replace(/<\/script/gi,'<\\/script'))
 .replace('</body>',()=>'<script type="text/plain">'+license+'</script></body>')
const outHtml=path.join(ROOT,'北邮飞车.html')
fs.writeFileSync(outHtml,html)
fs.mkdirSync(path.join(ROOT,'docs'),{recursive:true})
fs.writeFileSync(path.join(ROOT,'docs/.nojekyll'),'')
fs.copyFileSync(outHtml,path.join(ROOT,'docs/index.html'))
console.log('Built 北邮飞车.html & docs/index.html:',(html.length/1024/1024).toFixed(2),'MB')
