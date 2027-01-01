// La discussion de PENALZ et de CALIPSO : messages, réactions et vocaux de 8 secondes entre amis.
// Serveur : parole_dire, parole_vocal, parole_lire, parole_ecouter (serveur/21_penalz_tournois_parole.sql).
const Parole=(()=>{
  const EMOJIS=['😂','👏','🔥','😱','😭','🤯','😎','🥳','🙈','👀','😡','🤞','💪','😴','🫣','❤️','💩','👑'];
  const MIC='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',BULLE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H11l-5 4v-4H4Z"/><path d="M8 9.5h8M8 12.5h5"/></svg>',CROIX='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  let o=null,l=[],vus=new Set(),lus=0,dernier=0,sonde=0,ouvert=false,masques=new Set(),rec=null,bt,zone,pan,tour=0,loc=0,x=null,fileV=Promise.resolve();
  const $=q=>pan.querySelector(q),net=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),emoji=t=>t.length<=8&&!/[\wÀ-ÿ!?.,:;()'"-]/.test(t);
  const mien=m=>o&&String(m.s)===String(o.moi()),nonLus=()=>l.filter(m=>m.id>lus&&!mien(m)).length;
  const session=t=>{try{if(navigator.audioSession)navigator.audioSession.type=t}catch(e){}};
  function pastille(){if(!bt)return;const n=nonLus(),i=bt.querySelector('i');i.textContent=n>9?'9+':n;i.hidden=!n;bt.setAttribute('aria-label','Discussion'+(n?', '+n+' nouveaux messages':''))}
  function cree(){if(bt)return;bt=document.createElement('button');bt.type='button';bt.id='pbouton';bt.hidden=true;bt.innerHTML=BULLE+'<i hidden></i>';zone=document.createElement('div');zone.id='pbulles';zone.setAttribute('aria-live','polite');pan=document.createElement('section');pan.id='ppanneau';pan.hidden=true;pan.setAttribute('aria-label','Discussion');
    pan.innerHTML=`<header><h2>Discussion</h2><button type="button" id="pferme" aria-label="Fermer la discussion">${CROIX}</button></header><div id="pliste"></div><p id="pfaute" role="alert"></p><div class="prapide"><div>${EMOJIS.map(t=>`<button type="button" class="e">${t}</button>`).join('')}</div><div id="pphr"></div></div><form id="pform"><input id="ptexte" maxlength="120" autocomplete="off" enterkeyhint="send" placeholder="Écris un message" aria-label="Ton message"><button type="button" id="pmic" aria-label="Enregistrer un vocal">${MIC}<b></b></button><button id="penv">Envoyer</button></form>`;document.body.append(bt,zone,pan);
    bt.onclick=()=>ouvert?ferme():ouvre();$('#pferme').onclick=ferme;$('.prapide').onclick=e=>{const b=e.target.closest('button');if(!b)return;b.animate&&b.animate([{transform:'scale(1)'},{transform:'scale(1.3)'},{transform:'scale(1)'}],240);envoie(b.textContent)};
    $('#pliste').onclick=e=>{const v=e.target.closest('[data-vocal]'),b=e.target.closest('[data-masque]');if(v)return ecoute(+v.dataset.vocal);if(!b)return;masques.add(b.dataset.masque);l=l.filter(m=>String(m.s)!=b.dataset.masque);liste();faute('Tu ne verras plus les messages de ce joueur.')};
    zone.onclick=e=>{const v=e.target.closest('[data-vocal]');if(v)ecoute(+v.dataset.vocal)};$('#pmic').onclick=micro;
    $('#pform').onsubmit=e=>{e.preventDefault();const i=$('#ptexte'),t=i.value.trim();if(!t)return;i.value='';envoie(t).then(ok=>{if(!ok&&!i.value)i.value=t})};
    const v=window.visualViewport;if(v){const cale=()=>{pan.style.bottom=Math.max(0,innerHeight-v.height-v.offsetTop)+'px'};v.addEventListener('resize',cale);v.addEventListener('scroll',cale)}
    addEventListener('keydown',e=>{if(e.key=='Escape'&&ouvert)ferme()});document.addEventListener('visibilitychange',()=>{if(document.hidden)arrete(false)});
    setInterval(()=>{if(!o)return;if(rec&&rec.t0){boutons();if(Date.now()-rec.t0>8000)arrete(true)}if(!document.hidden&&o.code&&Date.now()-sonde>(Reseau.direct?15000:2600)){sonde=Date.now();relit()}},300)}
  const faute=t=>{$('#pfaute').textContent=t||''};
  const ligne=m=>{const c=o.couleur&&o.couleur(m.s);return`<div class="pmsg ${mien(m)?'soi':''} ${emoji(m.txt)&&!m.ms?'gros':''}"${c?` style="--qui:${c}"`:''}><p><b>${net(m.nom)}</b>${m.ms?`<button type="button" class="pvoc" data-vocal="${m.id}" aria-label="Écouter le vocal de ${net(m.nom)}">▶ Vocal, ${Math.max(1,Math.round(m.ms/1000))} s</button>`:net(m.txt)}</p>${mien(m)?'':`<button type="button" class="pmasque" data-masque="${net(m.s)}" aria-label="Masquer les messages de ${net(m.nom)}">Masquer</button>`}</div>`};
  function liste(){const d=$('#pliste');d.innerHTML=l.length?l.map(ligne).join(''):'<p class="pvide">Lance la discussion !</p>';d.scrollTop=d.scrollHeight}
  const vocalOk=()=>!!(o&&o.code&&o.vocal&&o.vocal()&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&(window.AudioContext||window.webkitAudioContext));
  function ouvre(){if(!o)return;ouvert=true;$('#pphr').innerHTML=(o.phrases||[]).map(t=>`<button type="button">${net(t)}</button>`).join('');$('#pmic').hidden=!vocalOk();pan.hidden=false;faute('');zone.innerHTML='';lus=dernier;pastille();liste()}
  function ferme(){ouvert=false;if(pan){pan.hidden=true;$('#ptexte').blur()}lus=dernier;pastille()}
  async function envoie(t){const k=o;if(!k)return false;faute('');if(!k.code){recoit({id:++loc,s:k.moi(),nom:k.nom(),txt:t});k.reponse&&k.reponse(t);return true}
    const r=await Reseau.appel('parole_dire',{p_jeton:k.jeton(),p_code:k.code,p_t:t});if(k!=o)return true;if(r.erreur){const e=r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur=='session'||r.erreur=='fini'?'Impossible d\'écrire ici.':r.erreur;faute(e);if(!ouvert)dit(e);return false}recoit(r.m);return true}
  function dit(t){const d=document.createElement('div');d.className='pdit';d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),3200)}
  function recoit(m,ancien){if(!o||!m||vus.has(m.id))return;vus.add(m.id);dernier=Math.max(dernier,m.id);if(masques.has(String(m.s)))return;l.push(m);l.sort((a,b)=>a.id-b.id);l=l.slice(-60);if(ancien===true){lus=dernier;return}
    if(ouvert){lus=dernier;liste()}else{bulle(m);pastille()}if(!mien(m)){if(m.ms){if(!o.muet||!o.muet())ecoute(m.id)}else o.bruit&&o.bruit()}}
  function bulle(m){const t=document.createElement('div');t.innerHTML=ligne(m);const b=t.firstChild;zone.append(b);while(zone.children.length>2)zone.firstChild.remove();setTimeout(()=>b.remove(),emoji(m.txt)&&!m.ms?3000:4400+(m.ms||0))}
  async function relit(ancien){const k=o,r=await Reseau.appel('parole_lire',{p_code:k.code,p_depuis:dernier});if(k==o&&r.l)r.l.forEach(m=>recoit(m,ancien))}
  // ---------- vocaux ----------
  const PAS=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767],SAUT=[-1,-1,-1,-1,2,4,6,8];
  const borne=(v,a,b)=>v<a?a:v>b?b:v;
  function pas4(e,c){const p=PAS[e.i];let d=p>>3;if(c&4)d+=p;if(c&2)d+=p>>1;if(c&1)d+=p>>2;e.v=borne(e.v+(c&8?-d:d),-32768,32767);e.i=borne(e.i+SAUT[c&7],0,88)}
  function serre(f){const e={v:0,i:0},o=new Uint8Array(Math.ceil(f.length/2));for(let k=0;k<f.length;k++){let d=borne(f[k],-1,1)*32767-e.v,c=0,p=PAS[e.i];if(d<0){c=8;d=-d}if(d>=p){c|=4;d-=p}if(d>=p/2){c|=2;d-=p/2}if(d>=p/4)c|=1;pas4(e,c);o[k>>1]|=k&1?c<<4:c}
    let s='';for(let k=0;k<o.length;k+=4096)s+=String.fromCharCode.apply(null,o.subarray(k,k+4096));return btoa(s)}
  function ouvreSon(t){const s=atob(t),e={v:0,i:0},f=new Float32Array(s.length*2);for(let k=0;k<f.length;k++){const x=s.charCodeAt(k>>1);pas4(e,k&1?x>>4:x&15);f[k]=e.v/32768}return f}
  const sons=new Map(),ctx=()=>{const C=window.AudioContext||window.webkitAudioContext;if(!x||x.state=='closed')x=new C();if(x.state!='running')try{const p=x.resume();p&&p.catch&&p.catch(()=>{})}catch(e){}return x};
  // le premier toucher ouvre le son : ensuite les vocaux reçus se jouent tout seuls
  document.addEventListener('pointerup',()=>{if(o&&o.code&&o.vocal&&o.vocal())try{ctx()}catch(e){}},true);
  const joue=f=>fileV=fileV.then(()=>new Promise(ok=>{let c;try{c=ctx()}catch(e){return ok()}if(c.state!='running')return ok();const b=c.createBuffer(1,f.length,16000);b.getChannelData(0).set(f);const s=c.createBufferSource(),g=c.createGain();g.gain.value=1.25;s.buffer=b;s.connect(g).connect(c.destination);s.onended=ok;s.start();setTimeout(ok,f.length/16+900)}));
  async function ecoute(id){const k=o;if(!sons.has(id)){const r=await Reseau.appel('parole_ecouter',{p_code:k.code,p_id:id});if(k!=o)return;if(r.erreur){dit(r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur);return}sons.set(id,ouvreSon(r.son))}const q=`[data-vocal="${id}"]`;document.querySelectorAll(q).forEach(b=>b.classList.add('joue'));await joue(sons.get(id));document.querySelectorAll(q).forEach(b=>b.classList.remove('joue'))}
  const boutons=()=>{const b=$('#pmic');b.classList.toggle('rec',!!rec);b.setAttribute('aria-label',rec?'Envoyer le vocal':'Enregistrer un vocal');b.querySelector('b').textContent=rec&&rec.t0?Math.max(0,8-Math.floor((Date.now()-rec.t0)/1000)):''};
  async function micro(){if(rec){if(rec.t0)arrete(true);return}if(!vocalOk())return;const r=rec={l:[],n:0},k=o,C=window.AudioContext||window.webkitAudioContext;session('play-and-record');boutons();
    try{r.x=new C();r.x.resume();r.s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});if(rec!=r||k!=o){coupe(r);return}const p=r.x.createScriptProcessor(4096,1,1),g=r.x.createGain();g.gain.value=0;p.onaudioprocess=e=>{const f=new Float32Array(e.inputBuffer.getChannelData(0));r.l.push(f);r.n+=f.length};r.x.createMediaStreamSource(r.s).connect(p);p.connect(g).connect(r.x.destination);r.p=p;r.t0=Date.now();boutons();faute('Parle ! Touche encore le micro pour envoyer.')}
    catch(e){coupe(r);faute(e&&e.name=='NotAllowedError'?'Autorise le micro pour envoyer un vocal.':'Le micro ne répond pas sur ce téléphone.')}}
  function coupe(r){if(r.s)r.s.getTracks().forEach(t=>t.stop());if(r.p)r.p.onaudioprocess=null;try{const p=r.x.close();p&&p.catch&&p.catch(()=>{})}catch(e){}if(rec==r){rec=null;session('ambient');boutons()}}
  async function arrete(envoyer){const r=rec;if(!r)return;const taux=r.x?r.x.sampleRate:48000,k=o;coupe(r);if(!envoyer||!k)return;faute('');
    const q=taux/16000,n=Math.min(Math.floor(r.n/q),16000*8),t=new Float32Array(r.n),f=new Float32Array(n);let a0=0,max=0;for(const y of r.l){t.set(y,a0);a0+=y.length}for(let i=0;i<n;i++){const a=Math.floor(i*q),b=Math.max(a+1,Math.floor((i+1)*q));let s=0;for(let j=a;j<b;j++)s+=t[j];f[i]=s/(b-a);max=Math.max(max,Math.abs(f[i]))}
    if(n<8000)return faute('Trop court ! Touche le micro, parle, puis touche encore.');if(max<.004)return faute('Je n\'ai rien entendu. Réessaie plus près du micro.');const v=Math.min(8,.85/max);for(let i=0;i<n;i++)f[i]*=v;
    const z=await Reseau.appel('parole_vocal',{p_jeton:k.jeton(),p_code:k.code,p_son:serre(f),p_ms:Math.round(n/16)});if(k!=o)return;if(z.erreur)return faute(z.erreur=='reseau'?'Connexion perdue. Réessaie.':z.erreur);sons.set(z.m.id,f);recoit(z.m)}
  return{recoit:m=>recoit(m),get code(){return o?o.code:undefined},get actif(){return!!o},
    // p : {code (null contre un bot), jeton(), moi(), nom(), vocal(), phrases, couleur(s), bruit(), muet(), reponse(texte)}
    debut(p){if(o&&o.code&&o.code==p.code){o=p;return}this.fin();o=p;l=[];vus=new Set();masques=new Set();lus=dernier=0;sonde=Date.now();cree();bt.hidden=false;if(o.code)relit(true).then(pastille);else pastille()},
    // un message qui ne passe pas par le serveur : les bots
    local(s,nom,txt){if(o&&!o.code)recoit({id:++loc,s,nom,txt})},
    fin(){if(!o)return;arrete(false);sons.clear();o=null;if(ouvert)ferme();bt.hidden=true;zone.innerHTML='';$('#ptexte').value=''},range(){if(ouvert&&!$('#ptexte').value)ferme()}};
})();
