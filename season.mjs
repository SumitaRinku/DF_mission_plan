import fs from 'node:fs';
export const season=JSON.parse(fs.readFileSync(new URL('./src/season.json',import.meta.url),'utf8'));
if(!Number.isInteger(season.id)||season.id<1)throw Error('无效赛季编号');
export const core=`const SEASON=${JSON.stringify(season)};\n`+
  ['data',`seasons/s${season.id}`,'register','planner','campaign'].map(name=>
    fs.readFileSync(new URL(`./src/${name}.js`,import.meta.url),'utf8')).join('\n');
