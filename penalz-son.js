// PENALZ : les deux musiques de Mehdy (Suno), l'ambiance du public et les bruitages.
const Son=(()=>{
  let x=null,sortie,gm,gs,gf,reg={musique:true,sons:true,volume:.5},veut=null,cour=null,foule=null,veutF=0,casse=false,rate=0,avant=-1,essais=0;
  const DUREE={'pz-menu':80.70662,'pz-match':104.44800,'pz-foule':12},octets={},buf={},FX=['but','oh','frappe','poteau','gant','filet','sifflet','fin','pack'];
  const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||/Mac/.test(navigator.platform||'')&&navigator.maxTouchPoints>1;
  const lit=n=>octets[n]||(octets[n]=fetch('son/'+n+'.mp3').then(r=>{if(!r.ok)throw r.status;return r.arrayBuffer()}).catch(e=>{delete octets[n];throw e})),decode=b=>new Promise((ok,ko)=>{const p=x.decodeAudioData(b.slice(0),ok,ko);p&&p.catch&&p.catch(ko)});
  function cree(){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
    x=new C();cour=foule=null;avant=-1;for(const k in buf)delete buf[k];sortie=x.createDynamicsCompressor();sortie.connect(x.destination);gm=x.createGain();gs=x.createGain();gf=x.createGain();gm.connect(sortie);gs.connect(sortie);gf.connect(sortie);const c=x;x.onstatechange=()=>{if(c==x&&!document.hidden&&x.state!='running'&&x.state!='closed')casse=true};niveaux(.001);for(const f of FX)lit('pz-'+f).then(decode).then(b=>{if(c==x)buf[f]=b}).catch(()=>{})}
  function niveaux(t=.15){if(!x)return;const n=x.currentTime;gm.gain.setTargetAtTime(reg.musique?reg.volume*(veut=='pz-match'?.5:.85):0,n,t);gs.gain.setTargetAtTime(reg.sons?1:0,n,.02);gf.gain.setTargetAtTime(reg.sons?veutF*.5:0,n,.5)}
  async function boucle(n,vers,moi){const c=x,b=await decode(await lit(n));if(c!=x||moi.mort)return;const s=x.createBufferSource(),g=x.createGain();s.buffer=b;s.loop=true;s.loopStart=.1;s.loopEnd=.1+DUREE[n];g.gain.value=0;g.gain.setTargetAtTime(1,x.currentTime,.4);s.connect(g);g.connect(vers);s.start(0,.1);moi.s=s;moi.g=g}
  const stoppe=m=>{if(!m)return;m.mort=1;if(m.s)try{m.g.gain.setTargetAtTime(0,x.currentTime,.25);m.s.stop(x.currentTime+1.5)}catch{}};
  function lance(){if(!x)return;niveaux();if(veut&&(!cour||cour.n!=veut)){stoppe(cour);const m=cour={n:veut};boucle(veut,gm,m).then(()=>{essais=0}).catch(()=>{if(cour==m){cour=null;setTimeout(lance,Math.min(8000,900*++essais))}})}if(veutF&&!foule){const m=foule={};boucle('pz-foule',gf,m).catch(()=>{foule=null})}if(!veutF&&foule){stoppe(foule);foule=null}}
  const relance=()=>{try{const p=x.resume();p&&p.catch&&p.catch(()=>{casse=true})}catch{casse=true}};
  // une ronde surveille le moteur audio : l'iPhone peut le couper sans prévenir
  setInterval(()=>{if(!x||document.hidden)return;if(x.state!='running'||x.currentTime<=avant){if(++rate>1)casse=true;relance()}else rate=0;avant=x.currentTime;if(!cour&&veut)lance()},1000);
  function refait(){casse=false;rate=0;const v=x;x=null;if(v){v.onstatechange=null;try{const p=v.close();p&&p.catch&&p.catch(()=>{})}catch{}}cree();if(x){relance();lance()}}
  function touche(){if(document.hidden)return;if(!x){cree();if(x){relance();lance()}return}if(casse)return refait();if(x.state!='running')relance()}
  for(const t of['touchend','click','keydown'])document.addEventListener(t,touche,true);
  const revient=()=>{if(!x)return;if(IOS)casse=true;relance()};document.addEventListener('visibilitychange',()=>{if(!x)return;if(document.hidden){try{const p=x.suspend();p&&p.catch&&p.catch(()=>{})}catch{}}else revient()});addEventListener('pageshow',e=>{if(e.persisted)revient()});
  function clic(f=900,d=.05,v=.12){if(!x||x.state!='running'||!reg.sons)return;const t=x.currentTime,o=x.createOscillator(),g=x.createGain();o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.6,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(gs);o.start(t);o.stop(t+d+.02)}
  return{joue(n,v=1,r=1){if(!x||x.state!='running'||!buf[n])return;const s=x.createBufferSource(),g=x.createGain();s.buffer=buf[n];s.playbackRate.value=r;g.gain.value=v;s.connect(g);g.connect(gs);s.start()},clic,musique(n,f=0){veut=n;veutF=f;lance()},regle(r){reg={...reg,...r};niveaux()},etat:()=>x?x.state:'rien',_t:{get x(){return x},joue:()=>cour&&cour.s?cour.n:null}};
})();
