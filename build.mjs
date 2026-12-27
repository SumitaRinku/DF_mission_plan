// node build.mjs  把 src 合成一个可以直接打开或部署的 index.html
import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('./src/'+f,import.meta.url),'utf8');
const font='data:font/woff2;base64,'+fs.readFileSync(new URL('./src/head.woff2',import.meta.url)).toString('base64');
const art=fs.readdirSync(new URL('./src/art/',import.meta.url)).filter(f=>f.endsWith('.webp')).map(f=>{
  const bytes=fs.readFileSync(new URL('./src/art/'+f,import.meta.url));
  return '--'+f.slice(0,-5)+':url(data:image/webp;base64,'+bytes.toString('base64')+');';
}).join('');
const js='(()=>{"use strict";\n'+['data.js','icons.js','planner.js','app.js'].map(read).join('\n')+'\n})();';
if(js.includes('</script'))throw new Error('脚本里不能出现 </script');
const html=read('index.html').replace('/*STYLE*/',()=>(':root{'+art+'}'+read('style.css')).replace('/*FONT*/',()=>font)).replace('/*SCRIPT*/',()=>js);
fs.writeFileSync(new URL('./index.html',import.meta.url),html);
console.log('index.html',(Buffer.byteLength(html)/1024).toFixed(0)+' KB');
