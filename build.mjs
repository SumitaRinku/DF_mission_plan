// node build.mjs  把 src 合成一个可以直接打开或部署的 index.html
import {core,season} from './season.mjs';
import fs from 'node:fs';
import {Script} from 'node:vm';
const read=f=>fs.readFileSync(new URL('./src/'+f,import.meta.url),'utf8');
const font='data:font/woff2;base64,'+fs.readFileSync(new URL('./src/head.woff2',import.meta.url)).toString('base64');
const art=fs.readdirSync(new URL('./src/art/',import.meta.url)).filter(f=>f.endsWith('.webp')).map(f=>{
  const bytes=fs.readFileSync(new URL('./src/art/'+f,import.meta.url));
  return '--'+f.slice(0,-5)+':url(data:image/webp;base64,'+bytes.toString('base64')+');';
}).join('');
const items=JSON.parse(read('items.json'));
const images={};
for(const [id,,,,note] of items){
  if(images[id]||note?.includes('原图缺失'))continue;
  const bytes=fs.readFileSync(new URL('./src/items/'+id+'.webp',import.meta.url));
  images[id]='data:image/webp;base64,'+bytes.toString('base64');
}
const js='(()=>{"use strict";\n'+'const ITEM_IMAGES='+JSON.stringify(images)+';const ITEMS='+JSON.stringify(items)+';\n'+core+'\n'+['icons.js','catalogue.js','preview.js','progress.js','run.js','app.js'].map(read).join('\n')+'\n})();';
new Script(js); // 检查多个模块合并后的语法和命名冲突
if(js.includes('</script'))throw new Error('脚本里不能出现 </script');
const embed=(file,type)=>'data:image/'+type+';base64,'+fs.readFileSync(new URL('./src/'+file,import.meta.url)).toString('base64');
const page={...season,logo:embed('logo.png','png'),favicon:embed('favicon.ico','x-icon')};
const html=read('index.html').replace(/{{(\w+)}}/g,(_,k)=>page[k]).replace('/*STYLE*/',()=>(':root{'+art+'}'+read('style.css')).replace('/*FONT*/',()=>font)).replace('/*SCRIPT*/',()=>js);
fs.writeFileSync(new URL('./index.html',import.meta.url),html);
console.log('index.html',(Buffer.byteLength(html)/1024).toFixed(0)+' KB');
