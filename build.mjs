// node build.mjs  把 src 合成一个可以直接打开或部署的 index.html
import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('./src/'+f,import.meta.url),'utf8');
const font='data:font/woff2;base64,'+fs.readFileSync(new URL('./src/head.woff2',import.meta.url)).toString('base64');
const js='(()=>{"use strict";\n'+['data.js','icons.js','scenes.js','planner.js','app.js'].map(read).join('\n')+'\n})();';
if(js.includes('</script'))throw new Error('脚本里不能出现 </script');
const html=read('index.html').replace('/*STYLE*/',()=>read('style.css').replace('/*FONT*/',()=>font)).replace('/*SCRIPT*/',()=>js);
fs.writeFileSync(new URL('./index.html',import.meta.url),html);
console.log('index.html',(html.length/1024).toFixed(0)+' KB');
