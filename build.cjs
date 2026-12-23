const fs=require('fs'),es=require('esbuild')
const body=es.buildSync({
 entryPoints:['main.js'],
 bundle:true,write:false,minify:true,
 loader:{'.jpg':'dataurl','.hdr':'binary','.rgb':'binary'},
 legalComments:'none',target:'es2020'
}).outputFiles[0].text
const license=fs.readFileSync('THREE-LICENSE.txt','utf8')
const html=fs.readFileSync('index.html','utf8')
 .replace('/*BUNDLE*/',()=>body.replace(/<\/script/gi,'<\\/script'))
 .replace('</body>',()=>'<script type="text/plain">'+license+'</script></body>')
fs.writeFileSync('奶蛙飞车-北邮版.html',html)
fs.mkdirSync('docs',{recursive:true})
fs.writeFileSync('docs/.nojekyll','')
fs.copyFileSync('奶蛙飞车-北邮版.html','docs/index.html')
console.log('Built 奶蛙飞车-北邮版.html & docs/index.html:',(html.length/1024/1024).toFixed(2),'MB')
