// Moteur sonore : musique en boucle, voix de Mehdy, bruitages. Tout passe par Web Audio.
const Son=(()=>{
  let ctx,gT,gM,gV,gS,gX,an,data,VOIX=null,cour=null,parle=null,jeton=0,suite=null,attendue=null;
  const cache=new Map(),octets=new Map();let muet=false;
  // chaque ambiance pioche dans sa liste ; ajouter un morceau = déposer le mp3 dans son/ et écrire son nom ici
  const LISTES={playlist:['m1','m2','m3','m4'],salon:['g1','g2','g3','g4','g5','g6','g7','g8','generique'],duel:['d1','d2','d3','d4'],roue:['u1'],mur:['u2','u3','u4']},ordre={};
  const duree={m1:36.9231,m2:41.7391,m3:33.1034,m4:39.1837,duel:31.4754,finale:28.2353,accueil:17.7778};
  const reg=Object.assign({voix:1,musique:.5,bruits:.8},(()=>{try{return JSON.parse(localStorage.getItem('12c-son'))}catch{}})()||{});
  function demarre(){
    if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
      MaMusique.session();
      ctx=new C();gM=ctx.createGain();gV=ctx.createGain();gS=ctx.createGain();an=ctx.createAnalyser();an.fftSize=512;data=new Uint8Array(512);
      const co=ctx.createDynamicsCompressor();gM.connect(co);gV.connect(an);an.connect(co);gS.connect(co);gX=ctx.createGain();gX.gain.value=1.6;gX.connect(co);gT=ctx.createGain();gT.gain.value=muet?0:1;co.connect(gT).connect(ctx.destination);regle()}
    if(ctx.state!='running')ctx.resume();
    if(attendue&&!cour)musique(attendue); // demandée avant le premier toucher : on la lance maintenant
  }
  // On sort du jeu puis on revient : l'iPhone laisse souvent le moteur audio coupé, même quand il se dit en marche.
  // Au retour on essaie de le relancer ; au premier toucher, on le refait à neuf si besoin (toujours sur iPhone).
  const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||/Mac/.test(navigator.platform||'')&&navigator.maxTouchPoints>1;let casse=false,veille=0;
  function verifie(){if(!ctx||document.hidden)return;const c=ctx,t=c.currentTime;clearTimeout(veille);veille=setTimeout(()=>{if(ctx==c&&!document.hidden&&(c.state!='running'||c.currentTime<=t))casse=true},700)}
  // une ronde toutes les 4 secondes : si le moteur s'est arrêté sans prévenir (appel, Siri, autre appli), le prochain toucher le refait
  setInterval(()=>{if(ctx&&!casse&&!document.hidden)verifie()},4000);
  function relance(){if(!ctx)return;try{const p=ctx.resume();p&&p.catch&&p.catch(()=>{casse=true})}catch{casse=true}verifie()}
  function refait(){casse=false;tais();const c=ctx;ctx=null;cour=null;cache.clear();clearTimeout(suite);try{const p=c.close();p&&p.catch&&p.catch(()=>{})}catch{}demarre()}
  addEventListener('mamusique',()=>niveauM(.2));
  function revient(){if(!ctx)return;if(IOS)casse=true;relance()}
  addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden){try{const p=ctx.suspend();p&&p.catch&&p.catch(()=>{})}catch{}}else revient()});
  addEventListener('pageshow',e=>{if(e.persisted)revient()});
  // sur iPhone, le son ne se débloque qu'au relâchement du doigt : on écoute aussi touchend et click
  for(const x of['touchend','click','keydown'])addEventListener(x,()=>{if(document.hidden)return;if(ctx&&casse)refait();else{demarre();if(ctx&&ctx.state!='running')verifie()}},true);
  function regle(o){Object.assign(reg,o||{});try{localStorage.setItem('12c-son',JSON.stringify(reg))}catch{}
    if(ctx){gV.gain.value=reg.voix*1.5;gS.gain.value=reg.bruits*.8;niveauM(.2)}}
  let file=Promise.resolve(),vocaux=0,enreg=false;
  function niveauM(t=.25){if(!ctx)return;const v=!MaMusique.jeu?0:reg.musique*(vocaux?.12:cour?.voulu=='duel'?(parle?.42:1.05):parle?.28:.75);gM.gain.cancelScheduledValues(ctx.currentTime);gM.gain.setTargetAtTime(v,ctx.currentTime,t/3)}
  const lit=u=>{if(!octets.has(u))octets.set(u,fetch(u).then(r=>{if(!r.ok)throw r.status;return r.arrayBuffer()}).catch(e=>{octets.delete(u);throw e}));return octets.get(u)};
  const decode=b=>new Promise((ok,ko)=>{const p=ctx.decodeAudioData(b,ok,ko);p&&p.catch&&p.catch(ko)});
  function tampon(n){if(!cache.has(n))cache.set(n,lit('son/'+n+'.mp3').then(b=>decode(b.slice(0))).catch(e=>{cache.delete(n);throw e}));return cache.get(n)}
  async function bruit(n,v=1){if(!ctx||!reg.bruits)return;try{const b=await tampon(n),s=ctx.createBufferSource(),g=ctx.createGain();g.gain.value=v;s.buffer=b;s.connect(g).connect(gS);s.start();return s}catch{}}
  const melange=n=>{if(!ordre[n]?.length)ordre[n]=[...LISTES[n]].sort(()=>Math.random()-.5)};
  // le prochain duel est téléchargé d'avance : il part à la seconde où ça passe au rouge
  const prevois=()=>{melange('duel');lit('son/'+ordre.duel.at(-1)+'.mp3').catch(()=>{})};
  // les morceaux ont un peu de marge de chaque côté pour boucler sans clic
  async function musique(n){
    if(n=='finale')n='duel'; // le dernier coup est aussi un duel : même musique
    attendue=n;if(!ctx||cour?.voulu==n)return;const moi={voulu:n};const avant=cour;cour=moi;clearTimeout(suite);
    if(avant?.s){avant.g.gain.setTargetAtTime(0,ctx.currentTime,.25);avant.s.stop(ctx.currentTime+1.5)}
    if(!n)return;
    let titre=n;if(LISTES[n]){melange(n);titre=ordre[n].pop()}
    const pre=/^g\d|^gene/.test(titre)&&n!='salon',court=n=='salon'||n=='mur'||n=='roue'||pre;
    try{const b=await Promise.race([tampon(titre),new Promise((_,ko)=>setTimeout(ko,9000))]);if(cour!=moi)return;
      const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;s.loop=!court;if(s.loop&&duree[titre]){s.loopStart=.1;s.loopEnd=.1+duree[titre]}
      g.gain.value=0;g.gain.setTargetAtTime(pre?1.9:1,ctx.currentTime,court?.01:.3);s.connect(g).connect(gM);s.start(0,s.loop&&duree[titre]?.1:0);moi.s=s;moi.g=g;
      if(n=='roue')s.onended=()=>{if(cour==moi){moi.voulu='';musique(n)}}; // la musique de la roue repart si la roue dure plus longtemps qu'elle
      for(const k of Object.values(LISTES).flat())if(k!=titre)cache.delete(k); // garde la mémoire légère sur téléphone
      if(LISTES[n]?.length>1&&n!='duel')suite=setTimeout(()=>{if(cour==moi){moi.voulu='';musique(n)}},court?b.duration*1000-150:duree[titre]*2000-600);moi.titre=titre;niveauM();if(n=='playlist')prevois()}
    catch{if(cour!=moi)return;cour=null;cache.delete(titre);setTimeout(()=>{if(attendue==n&&!cour)musique(n)},1200)} // morceau pas arrivé : on en essaie un autre
  }
  async function morceau([u,o,n]){const b=await lit(u);return decode(b.slice(o,o+n))}
  // joue une suite d'extraits de voix ; se termine quand Mehdy a fini de parler
  async function dis(l){
    tais();if(!ctx||ctx.state!='running'||!reg.voix||muet||!l.length)return null;const j=++jeton;
    try{const bs=await Promise.race([Promise.all(l.map(morceau)),new Promise((_,ko)=>setTimeout(ko,4500))]);if(j!=jeton)return false;
      let t=ctx.currentTime+.03;const ss=bs.map(b=>{const s=ctx.createBufferSource();s.buffer=b;s.connect(gV);s.start(t);t+=b.duration+.05;return s});
      parle={ss};niveauM();const moi=parle;
      await new Promise(f=>{moi.fin=f;ss[ss.length-1].onended=f;setTimeout(f,(t-ctx.currentTime)*1000+400)});
      if(parle==moi){parle=null;niveauM(.6)}return j==jeton}
    catch{return j==jeton?null:false}
  }
  function tais(){jeton++;if(parle){const p=parle;parle=null;p.ss.forEach(s=>{try{s.stop()}catch{}});p.fin&&p.fin();niveauM(.5)}}
  // un vocal d'un joueur (16 000 Hz) : ils passent l'un après l'autre, musique baissée
  function vocal(f){return file=file.then(()=>new Promise(ok=>{if(!ctx||muet||ctx.state!='running'){ok(false);return}
    const n=f.length,b=ctx.createBuffer(1,n*2,32000),d=b.getChannelData(0);for(let i=0;i<n;i++){d[2*i]=f[i];d[2*i+1]=(f[i]+(i+1<n?f[i+1]:0))/2}
    const s=ctx.createBufferSource();s.buffer=b;s.connect(gX);vocaux++;niveauM();let fait=false;const fin=()=>{if(fait)return;fait=true;vocaux--;niveauM(.6);ok(true)};s.onended=fin;setTimeout(fin,n/16+500);s.start()})).catch(()=>false)}
  // pendant qu'on enregistre : le jeu se fait tout petit, et l'iPhone doit autoriser le micro
  function micro(b){enreg=b;if(b)try{if(navigator.audioSession)navigator.audioSession.type='play-and-record'}catch{}else MaMusique.session();if(!ctx)return;gT.gain.setTargetAtTime(muet?0:b?.08:1,ctx.currentTime,.05);if(!b)relance()}
  function bouche(){if(!parle||!an)return 0;an.getByteTimeDomainData(data);let m=0;for(const v of data)m+=(v-128)**2;return Math.min(1,Math.sqrt(m/data.length)/44)}
  function silence(b){muet=b;if(gT)gT.gain.setTargetAtTime(b?0:enreg?.08:1,ctx.currentTime,.05)}
  const cle=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  let noms=null;
  function banque(v){VOIX=v;noms=new Map(Object.entries(v.noms).map(([k,x])=>[cle(k),x]))}
  return{silence,get muet(){return muet},demarre,regle,reg,bruit,musique,dis,tais,bouche,banque,vocal,micro,
    prenom:n=>{const x=noms&&(noms.get(cle(n))||noms.get(cle(n).split(/[ -]/)[0]));return x?['voix/noms2.mp3',...x]:null},
    ligne:(k,i)=>VOIX&&['voix/lignes2.mp3',...VOIX.lignes[k][i].slice(1)],
    question:(i,rep)=>{if(!VOIX)return null;const p=VOIX.q[i>>5];if(!p)return null;const k=(i&31)*2+(rep?1:0);let o=0;for(let a=0;a<k;a++)o+=p[a];return['voix/q'+String(i>>5).padStart(3,'0')+'.mp3',o,p[k]]},
    prepare:i=>{if(ctx&&reg.voix)lit('voix/q'+String(i>>5).padStart(3,'0')+'.mp3').catch(()=>{})},
    prechauffe:()=>{if(!ctx)return;['voix/lignes2.mp3','voix/noms2.mp3'].forEach(u=>lit(u).catch(()=>{}));['bon','faux','valide','orange','rouge','tic'].forEach(n=>tampon(n).catch(()=>{}))},
    joue:()=>cour?.s?cour.titre:null,etat:()=>ctx?ctx.state:'aucun'}
})();
