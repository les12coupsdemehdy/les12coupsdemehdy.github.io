// CALIPSO : musiques en boucle (son/cp-*.mp3) et bruitages fabriqués ici, note par note. Rien à payer, rien d'emprunté.
const Audio_=(()=>{
  let x=null,sortie,gm,gs,an,reg={musique:true,sons:true,volume:.5},veut=null,cour=null,casse=false,rate=0,muets=0,avant=0,essais=0;
  const hz=n=>440*Math.pow(2,(n-69)/12),octets={},LISTES={menu:['cp-menu'],jeu:['cp-jeu1','cp-jeu2']},DUREE={'cp-menu':38.4,'cp-jeu1':33.1034,'cp-jeu2':30.9677};
  const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||/Mac/.test(navigator.platform||'')&&navigator.maxTouchPoints>1;
  function cree(){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
    x=new C();cour=null;br=null;avant=-1;muets=0;sortie=x.createDynamicsCompressor();sortie.connect(x.destination);gm=x.createGain();gs=x.createGain();an=x.createAnalyser();an.fftSize=1024;gm.connect(an);an.connect(sortie);gs.connect(sortie);
    const e=x.createDelay(.5),f=x.createGain(),d=x.createGain();e.delayTime.value=.17;f.gain.value=.3;d.gain.value=.22;gs.connect(d);d.connect(e);e.connect(f);f.connect(e);e.connect(sortie);  // petit écho sur les bruitages
    const c=x;x.onstatechange=()=>{if(c==x&&!document.hidden&&x.state!='running'&&x.state!='closed')casse=true};niveaux(0)}
  function niveaux(t=.12){if(!x)return;const n=x.currentTime;gm.gain.cancelScheduledValues(n);gm.gain.setTargetAtTime(reg.musique?reg.volume*1.1:0,n,t||.001);gs.gain.setTargetAtTime(reg.sons?.8:0,n,.02)}
  // ---------- la musique ----------
  const lit=n=>octets[n]||(octets[n]=fetch('son/'+n+'.mp3').then(r=>{if(!r.ok)throw r.status;return r.arrayBuffer()}).catch(e=>{delete octets[n];throw e}));
  const decode=b=>new Promise((ok,ko)=>{const p=x.decodeAudioData(b,ok,ko);p&&p.catch&&p.catch(ko)});
  let dernier='';
  async function lance(){if(!x||!veut||cour&&cour.voulu==veut)return;const c=x,moi={voulu:veut},l=LISTES[veut].filter(n=>LISTES[veut].length<2||n!=dernier),n=l[Math.floor(Math.random()*l.length)],vieux=cour;cour=moi;
    try{const b=await decode((await lit(n)).slice(0));if(c!=x)return;if(cour!=moi)return;const s=x.createBufferSource(),g=x.createGain();s.buffer=b;s.loop=true;s.loopStart=.1;s.loopEnd=.1+DUREE[n];g.gain.value=0;g.gain.setTargetAtTime(1,x.currentTime,.35);s.connect(g);g.connect(gm);s.start(0,.1);moi.s=s;moi.g=g;dernier=n;essais=0;
      s.onended=()=>{if(cour==moi){cour=null;lance()}}}   // une boucle ne finit jamais : si ça arrive, on repart
    catch{if(c==x&&cour==moi){cour=null;setTimeout(lance,Math.min(8000,800*++essais))}}
    if(vieux&&vieux.s){vieux.s.onended=null;try{vieux.g.gain.setTargetAtTime(0,c.currentTime,.25);vieux.s.stop(c.currentTime+1.5)}catch{}}}
  // ---------- ne jamais perdre le son ----------
  // L'iPhone peut couper le moteur audio (appel, Siri, autre appli, écran verrouillé), parfois en le disant encore en marche.
  // Une ronde le surveille chaque seconde ; au premier toucher qui suit une coupure, on le refait à neuf.
  const relance=()=>{try{const p=x.resume();p&&p.catch&&p.catch(()=>{casse=true})}catch{casse=true}};
  function ronde(){if(!x||document.hidden)return;if(x.state!='running'||x.currentTime<=avant){if(++rate>1)casse=true;relance();avant=x.currentTime;return}rate=0;avant=x.currentTime;
    if(!cour)lance();
    if(cour&&cour.s&&reg.musique&&reg.volume>.02){const d=new Uint8Array(1024);an.getByteTimeDomainData(d);let m=0;for(const v of d)m=Math.max(m,Math.abs(v-128));if(m<1){if(++muets>4){muets=0;const v=cour;cour=null;v.s.onended=null;try{v.s.stop()}catch{}niveaux();lance()}}else muets=0}}
  setInterval(ronde,1000);
  function refait(){casse=false;rate=0;const v=x;x=null;cour=null;if(v){v.onstatechange=null;try{const p=v.close();p&&p.catch&&p.catch(()=>{})}catch{}}cree();if(x){relance();lance()}}
  function touche(){if(document.hidden)return;if(!x){cree();if(!x)return;relance();lance();return}if(casse)return refait();if(x.state!='running')relance();lance()}
  for(const t of['touchend','click','keydown'])document.addEventListener(t,touche,true);
  const revient=()=>{if(!x)return;if(IOS)casse=true;relance()};
  document.addEventListener('visibilitychange',()=>{if(!x)return;if(document.hidden){try{const p=x.suspend();p&&p.catch&&p.catch(()=>{})}catch{}}else revient()});addEventListener('pageshow',e=>{if(e.persisted)revient()});addEventListener('focus',()=>{if(x&&x.state!='running'&&!document.hidden)revient()});
  // ---------- les bruitages ----------
  function note(f,t,d,v,type,vers,glisse){const o=x.createOscillator(),g=x.createGain();o.type=type||'triangle';o.frequency.setValueAtTime(f,t);if(glisse)o.frequency.exponentialRampToValueAtTime(glisse,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g);g.connect(vers||gs);o.start(t);o.stop(t+d+.05)}
  let br;function souffle(t,d,v,f,vers,vf){if(!br){br=x.createBuffer(1,x.sampleRate*.6,x.sampleRate);const a=br.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
    const s=x.createBufferSource(),b=x.createBiquadFilter(),g=x.createGain();s.buffer=br;b.type='bandpass';b.frequency.setValueAtTime(f,t);if(vf)b.frequency.exponentialRampToValueAtTime(vf,t+d);b.Q.value=.8;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(b);b.connect(g);g.connect(vers||gs);s.start(t);s.stop(t+d)}
  const cloche=(n,t,d,v)=>{note(hz(n),t,d,v,'sine');note(hz(n+12),t,d*.5,v*.35,'sine');note(hz(n)*3.01,t,d*.18,v*.18,'sine')},accord=(l,t,d,v)=>l.forEach(n=>{note(hz(n),t,d,v,'sawtooth');note(hz(n)*1.006,t,d,v*.7,'sawtooth')});
  const S={clic:t=>{note(1150,t,.05,.13,'sine',null,1700);souffle(t,.02,.12,5000)},prend:t=>{souffle(t,.09,.22,1800,null,4200);note(hz(76),t,.12,.16,'sine',null,hz(83))},vole:t=>souffle(t,.26,.26,700,null,3200),pose:t=>{souffle(t,.07,.5,1100);note(170,t,.16,.75,'sine',null,58);note(hz(74),t+.01,.16,.1)},retourne:t=>{souffle(t,.08,.28,3800);note(hz(86),t,.07,.07,'sine')},
    ligne:t=>{[69,72,76,81,84].forEach((n,i)=>cloche(n,t+i*.065,.6,.2));note(90,t,.3,.45,'sine',null,45)},unie:t=>{[69,73,76,81,85,88,93].forEach((n,i)=>cloche(n,t+i*.055,.8,.2));accord([57,64,69,73],t+.36,.9,.07);note(80,t+.36,.5,.6,'sine',null,38);souffle(t,.5,.16,900,null,7000)},rate:t=>{note(210,t,.3,.2,'sawtooth',null,80);souffle(t,.22,.25,300)},tour:t=>{cloche(81,t,.2,.17);cloche(88,t+.09,.35,.17)},
    etoile:t=>[86,90,93,98,102].forEach((n,i)=>cloche(n,t+i*.05,.5,.12)),tambour:t=>{for(let i=0;i<9;i++)souffle(t+i*.06,.06,.12+i*.045,240+i*30);note(60,t,.55,.3,'sine',null,150)},gagne:t=>{[[62,66,69],[62,66,69],[67,71,74],[69,73,76],[74,78,81]].forEach((a,i)=>accord(a,t+[0,.14,.28,.46,.7][i],i==4?1.5:.2,.08));[86,90,93,98,102,105].forEach((n,i)=>cloche(n,t+.75+i*.08,.8,.1));note(75,t+.7,.7,.6,'sine',null,36)},perdu:t=>[69,67,64,60].forEach((n,i)=>note(hz(n),t+i*.2,.5,.2)),refus:t=>{note(190,t,.09,.2,'square');note(150,t+.1,.12,.2,'square')}};
  return{bruit(n){if(!x||x.state!='running'||!reg.sons)return;S[n](x.currentTime+.01)},regle(r){reg={...reg,...r};niveaux()},musique(n){if(veut==n)return;veut=n;lance()},etat:()=>x?x.state:'rien',
    _test:{get x(){return x},casse:()=>casse,joue:()=>cour&&cour.s?dernier:null,niveau(){const d=new Uint8Array(1024);an.getByteTimeDomainData(d);let m=0;for(const v of d)m=Math.max(m,Math.abs(v-128));return m},perd(){const s=cour.s;s.onended=null;s.disconnect();cour.g.disconnect()}}};
})();
