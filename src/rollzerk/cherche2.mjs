import {tryBuild} from './src/track.js';import {course} from './cherche.mjs';import fs from 'fs';
const [,,part,of]=process.argv.map(Number);let n=0;const out={};
for(const world of ['sable','neige','stade','f1','espace','foret'])for(const style of ['classique','spectacle']){if(n++%of!==part)continue;const key=[world,'circuit',style].join('-');out[key]=[];
 for(let variant=3;variant<8;variant++){const cand=[];let k=0;for(;k<6000&&cand.length<9;k++){const seed=(n*1e6+variant*50021+k*7919)>>>0;const t=tryBuild({world,format:'circuit',style,variant},seed);if(!t.ok||t.kmax>.24)continue;const a=course(t,1,3),b=course(t,1,8),fin=Math.min(a.fin,b.fin),f=a.falls+b.falls,T=(a.t+b.t)/2;cand.push({seed,sc:(a.ch+b.ch)/2+Math.min(6,a.lead+b.lead)*.8-f*.8-(12-fin)*6-(T>50?T-50:0),L:Math.round(t.L),T:+T.toFixed(1),f,fin,lead:a.lead+b.lead})}
  cand.sort((a,b)=>b.sc-a.sc);out[key].push(cand[0]||null);console.log(key,variant,'essais',k,'bons',cand.length,cand[0]&&[cand[0].L,cand[0].T,cand[0].f,cand[0].lead].join())}
 fs.writeFileSync(`/tmp/formes${part}.json`,JSON.stringify(out))}
console.log('fini')
