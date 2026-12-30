// Discussion pendant la partie : bulles qui passent à l'écran, réactions rapides et messages.
const Tchat=(()=>{
  const EMOJIS=['😂','👏','🔥','😱','🤔','😭','🤯','😎','🥳','🙈','👀','😡','💸','🤞','💪','😴','🫣','❤️'],PHRASES=['GG !','Bien joué !','La chance !','Trop facile','Dépêche-toi !','Noooon !','Je le savais !','Aïe aïe aïe !','On est riches !','J\'ai tout perdu…','Même pas peur','Salut !','Bonne chance !','On en refait une ?'];
  const MIC='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  let code=null,ecran=false,jeton,moi,etat,l=[],vus=new Set(),lus=0,dernier=0,sonde=0,ouvert=false,pliee='',zone,panneau,caches=new Set(),rec=null;
  const net=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const emoji=t=>t.length<=8&&!/[\wÀ-ÿ!?.,:;()'"-]/.test(t);
  const perso=s=>{const r=etat&&etat(),j=r&&r.e.j.find(x=>x.id==s);return j?`<span class="tav">${avatar(j.p,'joie')}</span>`:''};
  const mien=s=>{const m=moi&&moi();return !ecran&&!!m&&m.sieges.includes(s)};
  const nonLus=()=>l.filter(m=>m.id>lus&&!mien(m.s)).length;
  function pastille(){const n=nonLus();document.querySelectorAll('[data-tchat] i').forEach(i=>{i.textContent=n>9?'9+':n;i.hidden=!n})}
  function bouton(tv){const n=code?nonLus():0;return tv?'':`<button type="button" class="rond tbouton" data-tchat aria-label="Discussion"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H11l-5 4v-4H4Z"/><path d="M8 9.5h8M8 12.5h5"/></svg><i ${n?'':'hidden'}>${n>9?'9+':n}</i></button>`}
  function cree(){
    if(zone)return;zone=document.createElement('div');zone.id='tbulles';zone.setAttribute('aria-live','polite');
    panneau=document.createElement('section');panneau.id='tpanneau';panneau.hidden=true;panneau.setAttribute('aria-label','Discussion');
    panneau.innerHTML=`<header><h2>Discussion</h2><button type="button" class="rond" id="tferme" aria-label="Fermer la discussion"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header><div id="tliste"></div><p id="tfaute" role="alert"></p><div id="trapide"><div>${EMOJIS.map(t=>`<button type="button" class="e">${t}</button>`).join('')}</div><div>${PHRASES.map(t=>`<button type="button">${t}</button>`).join('')}</div></div><form id="tform"><input id="ttexte" maxlength="120" autocomplete="off" enterkeyhint="send" placeholder="Écris un message" aria-label="Ton message"><button type="button" class="tmic" data-micro aria-label="Enregistrer un vocal">${MIC}<b></b></button><button class="btn petit">Envoyer</button></form>`;
    document.body.append(zone,panneau);
    panneau.querySelector('#tferme').onclick=()=>ferme();
    panneau.querySelector('#tliste').onclick=e=>{const b=e.target.closest('[data-masque]');if(!b)return;const s=b.dataset.masque;caches.add(s);l=l.filter(m=>m.s!=s);liste();panneau.querySelector('#tfaute').textContent='Tu ne verras plus les messages de ce joueur.'};
    panneau.querySelector('#trapide').onclick=e=>{const b=e.target.closest('button');if(b)envoie(b.textContent)};
    panneau.querySelector('#tform').onsubmit=e=>{e.preventDefault();const i=panneau.querySelector('#ttexte'),t=i.value.trim();if(!t)return;i.value='';envoie(t).then(ok=>{if(!ok&&!i.value)i.value=t})};
    // garde le champ visible au-dessus du clavier de l'iPhone
    const v=window.visualViewport;if(v){const cale=()=>{panneau.style.bottom=Math.max(0,innerHeight-v.height-v.offsetTop)+'px'};v.addEventListener('resize',cale);v.addEventListener('scroll',cale)}
  }
  document.addEventListener('click',e=>{const c=q=>e.target.closest(q),v=c('[data-vocal]'),r=c('[data-reac]');
    if(c('[data-tchat]'))ouvert?ferme():ouvre();else if(c('[data-micro]'))micro();else if(v){if(Son.muet)dit('Le son est coupé sur ton téléphone.');else ecoute(+v.dataset.vocal)}
    else if(r&&code){r.classList.remove('hop');void r.offsetWidth;r.classList.add('hop');cree();envoie(r.textContent).then(ok=>{if(!ok&&!ouvert)dit(panneau.querySelector('#tfaute').textContent)})}});
  addEventListener('keydown',e=>{if(e.key=='Escape'&&ouvert)ferme()});
  function ligne(m){return`<div class="tmsg ${mien(m.s)?'soi':''} ${emoji(m.txt)&&!m.ms?'gros':''}">${perso(m.s)}<p><b>${net(m.nom)}${m.eq?' <small>à son équipe</small>':''}</b>${m.ms?`<button type="button" class="tvoc" data-vocal="${m.id}" aria-label="Écouter le vocal de ${net(m.nom)}">▶ Vocal, ${Math.max(1,Math.round(m.ms/1000))} s</button>`:net(m.txt)}</p>${mien(m.s)?'':`<button type="button" class="tmasque" data-masque="${net(m.s)}" aria-label="Masquer les messages de ${net(m.nom)}">Masquer</button>`}</div>`}
  function liste(){const d=panneau.querySelector('#tliste');d.innerHTML=l.length?l.map(ligne).join(''):'<p class="tvide">Dis bonjour à tout le monde !</p>';d.scrollTop=d.scrollHeight}
  // en duo, pendant une question, on parle seulement à son équipe
  const equipe=()=>{const r=etat&&etat();return!!r&&r.phase=='trappe_question'&&/duo|tous/.test(r.e.opt.equipe||'')};
  const cadre=()=>{if(!panneau)return;const t=equipe()?'Ton équipe':'Discussion',h=panneau.querySelector('h2');if(h.textContent!=t)h.textContent=t;const v=peutParler();document.querySelectorAll('[data-micro]').forEach(b=>{if(b.hidden==v)b.hidden=!v})};
  function ouvre(){if(!code)return;cree();cadre();ouvert=true;panneau.hidden=false;panneau.querySelector('#tfaute').textContent='';zone.innerHTML='';lus=dernier;pastille();liste()}
  function ferme(){ouvert=false;if(panneau){panneau.hidden=true;panneau.querySelector('#ttexte').blur()}lus=dernier;pastille()}
  async function envoie(t){
    const c=code,f=panneau.querySelector('#tfaute');f.textContent='';const r=await Reseau.appel('partie_message',{p_jeton:jeton(),p_code:c,p_t:t});if(c!=code)return true;
    if(r.erreur){f.textContent=r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur=='session'||r.erreur=='fini'?'Impossible d\'écrire ici.':r.erreur;return false}
    recoit(r.m);return true}
  // ---------- vocaux : 8 secondes au plus, en son compressé que tous les téléphones savent lire ----------
  const PAS=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767],SAUT=[-1,-1,-1,-1,2,4,6,8];
  const borne=(v,a,b)=>v<a?a:v>b?b:v;
  function pas4(e,c){const p=PAS[e.i];let d=p>>3;if(c&4)d+=p;if(c&2)d+=p>>1;if(c&1)d+=p>>2;e.v=borne(e.v+(c&8?-d:d),-32768,32767);e.i=borne(e.i+SAUT[c&7],0,88)}
  function serre(f){const e={v:0,i:0},o=new Uint8Array(Math.ceil(f.length/2));for(let k=0;k<f.length;k++){let d=borne(f[k],-1,1)*32767-e.v,c=0,p=PAS[e.i];if(d<0){c=8;d=-d}if(d>=p){c|=4;d-=p}if(d>=p/2){c|=2;d-=p/2}if(d>=p/4)c|=1;pas4(e,c);o[k>>1]|=k&1?c<<4:c}
    let s='';for(let k=0;k<o.length;k+=4096)s+=String.fromCharCode.apply(null,o.subarray(k,k+4096));return btoa(s)}
  function ouvreSon(t){const s=atob(t),e={v:0,i:0},f=new Float32Array(s.length*2);for(let k=0;k<f.length;k++){const x=s.charCodeAt(k>>1);pas4(e,k&1?x>>4:x&15);f[k]=e.v/32768}return f}
  const dit=t=>{const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),3200)};
  const peutParler=()=>{const r=etat&&etat();return!!(code&&!ecran&&r&&r.e.opt.equipe&&!r.e.opt.enligne&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&(window.AudioContext||window.webkitAudioContext))};
  const sons=new Map();
  async function ecoute(id){const c=code;if(!sons.has(id)){const r=await Reseau.appel('partie_ecouter',{p_code:c,p_id:id});if(c!=code)return;if(r.erreur){dit(r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur);return}sons.set(id,ouvreSon(r.son))}
    document.querySelectorAll(`[data-vocal="${id}"]`).forEach(b=>b.classList.add('joue'));await Son.vocal(sons.get(id));document.querySelectorAll(`[data-vocal="${id}"]`).forEach(b=>b.classList.remove('joue'))}
  const boutons=()=>document.querySelectorAll('[data-micro]').forEach(b=>{b.classList.toggle('rec',!!rec);b.setAttribute('aria-label',rec?'Envoyer le vocal':'Enregistrer un vocal');b.querySelector('b').textContent=rec&&rec.t0?Math.max(0,8-Math.floor((Date.now()-rec.t0)/1000)):''});
  async function micro(){
    if(rec){if(rec.t0)arrete(true);return}if(!peutParler())return;const r=rec={l:[],n:0},c=code,C=window.AudioContext||window.webkitAudioContext;Son.micro(true);boutons();
    try{r.x=new C();r.x.resume();r.s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});if(rec!=r||code!=c){coupe(r);return}
      const p=r.x.createScriptProcessor(4096,1,1),g=r.x.createGain();g.gain.value=0;p.onaudioprocess=e=>{const f=new Float32Array(e.inputBuffer.getChannelData(0));r.l.push(f);r.n+=f.length};
      r.x.createMediaStreamSource(r.s).connect(p);p.connect(g).connect(r.x.destination);r.p=p;r.t0=Date.now();if(navigator.vibrate)navigator.vibrate(30);boutons();dit('Parle ! Touche encore le micro pour envoyer.')}
    catch(e){coupe(r);dit(e&&e.name=='NotAllowedError'?'Autorise le micro pour envoyer un vocal.':'Le micro ne répond pas sur ce téléphone.')}}
  function coupe(r){if(r.s)r.s.getTracks().forEach(t=>t.stop());if(r.p)r.p.onaudioprocess=null;try{const p=r.x.close();p&&p.catch&&p.catch(()=>{})}catch{}if(rec==r){rec=null;Son.micro(false);boutons()}}
  async function arrete(envoyer){
    const r=rec;if(!r)return;const taux=r.x?r.x.sampleRate:48000,c=code;coupe(r);if(!envoyer||!c)return;
    const k=taux/16000,n=Math.min(Math.floor(r.n/k),16000*8),t=new Float32Array(r.n),f=new Float32Array(n);let o=0,max=0;for(const x of r.l){t.set(x,o);o+=x.length}
    for(let i=0;i<n;i++){const a=Math.floor(i*k),b=Math.max(a+1,Math.floor((i+1)*k));let s=0;for(let j=a;j<b;j++)s+=t[j];f[i]=s/(b-a);max=Math.max(max,Math.abs(f[i]))}
    if(n<8000){dit('Trop court ! Touche le micro, parle, puis touche encore.');return}if(max<.004){dit('Je n\'ai rien entendu. Réessaie plus près du micro.');return}
    const v=Math.min(8,.85/max);for(let i=0;i<n;i++)f[i]*=v;
    const z=await Reseau.appel('partie_vocal',{p_jeton:jeton(),p_code:c,p_son:serre(f),p_ms:Math.round(n/16)});if(c!=code)return;if(z.erreur){dit(z.erreur=='reseau'?'Connexion perdue. Réessaie.':z.erreur);return}sons.set(z.m.id,f);recoit(z.m)}
  // la rangée de réactions, à un doigt, dans La Trappe
  const reactions=()=>{const r=etat&&etat();return!code||ecran||!r||r.e.j.length<2?'':`<div class="reacs">${peutParler()?`<button type="button" class="tmic ${rec?'rec':''}" data-micro aria-label="Enregistrer un vocal">${MIC}<b></b></button>`:''}${EMOJIS.map(t=>`<button type="button" data-reac>${t}</button>`).join('')}</div>`};
  const mesEq=()=>{const r=etat&&etat();return r?r.e.j.filter(j=>mien(j.id)).map(j=>String(j.eq??j.id)):[]};
  function recoit(m,ancien){
    if(!code||!m||vus.has(m.id))return;vus.add(m.id);if(caches.has(m.s)||m.eq!=null&&!mesEq().includes(String(m.eq))){dernier=Math.max(dernier,m.id);return}l.push(m);l.sort((a,b)=>a.id-b.id);l=l.slice(-60);dernier=Math.max(dernier,m.id);
    if(ancien===true){lus=dernier;return}
    if(ouvert){lus=dernier;liste()}else{bulle(m);pastille()}
    if(!mien(m.s)){if(m.ms){if(!Son.muet)ecoute(m.id)}else Son.bruit('clic',.6)}}
  function bulle(m){cree();const d=document.createElement('div');d.innerHTML=ligne(m);const b=d.firstChild;zone.append(b);while(zone.children.length>3)zone.firstChild.remove();setTimeout(()=>b.remove(),emoji(m.txt)&&!m.ms?3200:4800+(m.ms||0))}
  async function relit(ancien){const c=code,r=await Reseau.appel('partie_messages',{p_code:c,p_depuis:dernier});if(c==code&&r.l)r.l.forEach(m=>recoit(m,ancien))}
  function fin(){arrete(false);sons.clear();code=null;ouvert=false;if(zone){zone.innerHTML='';panneau.hidden=true;panneau.querySelector('#ttexte').value=''}}
  return{bouton,reactions,recoit:m=>recoit(m),
    debut(c,tv,j,m,e){fin();code=c;ecran=tv;jeton=j;moi=m;etat=e;l=[];vus=new Set();caches=new Set();lus=dernier=0;pliee='';sonde=Date.now();cree();relit(true).then(pastille)},
    fin,
    // c'est à toi de jouer : la discussion se range (ton brouillon reste)
    replie(cle){if(cle!=pliee){pliee=cle;if(ouvert)ferme()}},
    // si le temps réel ne passe pas, on relit de temps en temps
    tic(){cadre();if(rec&&rec.t0){boutons();if(Date.now()-rec.t0>8000)arrete(true)}if(code&&Date.now()-sonde>(Reseau.direct?15000:2500)){sonde=Date.now();relit()}}};
})();
