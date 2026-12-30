// Discussion pendant la partie : bulles qui passent à l'écran, réactions rapides et messages.
const Tchat=(()=>{
  const RAPIDES=['😂','👏','🔥','😱','🤔','😭','GG !','Trop facile','La chance !','Dépêche-toi !','Salut !','Bonne chance !','Bien joué !','On en refait une ?'];
  let code=null,ecran=false,jeton,moi,etat,l=[],vus=new Set(),lus=0,dernier=0,sonde=0,ouvert=false,pliee='',zone,panneau,caches=new Set();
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
    panneau.innerHTML=`<header><h2>Discussion</h2><button type="button" class="rond" id="tferme" aria-label="Fermer la discussion"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header><div id="tliste"></div><p id="tfaute" role="alert"></p><div id="trapide">${RAPIDES.map(t=>`<button type="button" class="${emoji(t)?'e':''}">${t}</button>`).join('')}</div><form id="tform"><input id="ttexte" maxlength="120" autocomplete="off" enterkeyhint="send" placeholder="Écris un message" aria-label="Ton message"><button class="btn petit">Envoyer</button></form>`;
    document.body.append(zone,panneau);
    panneau.querySelector('#tferme').onclick=()=>ferme();
    panneau.querySelector('#tliste').onclick=e=>{const b=e.target.closest('[data-masque]');if(!b)return;const s=b.dataset.masque;caches.add(s);l=l.filter(m=>m.s!=s);liste();panneau.querySelector('#tfaute').textContent='Tu ne verras plus les messages de ce joueur.'};
    panneau.querySelector('#trapide').onclick=e=>{const b=e.target.closest('button');if(b)envoie(b.textContent)};
    panneau.querySelector('#tform').onsubmit=e=>{e.preventDefault();const i=panneau.querySelector('#ttexte'),t=i.value.trim();if(!t)return;i.value='';envoie(t).then(ok=>{if(!ok&&!i.value)i.value=t})};
    // garde le champ visible au-dessus du clavier de l'iPhone
    const v=window.visualViewport;if(v){const cale=()=>{panneau.style.bottom=Math.max(0,innerHeight-v.height-v.offsetTop)+'px'};v.addEventListener('resize',cale);v.addEventListener('scroll',cale)}
  }
  document.addEventListener('click',e=>{if(e.target.closest('[data-tchat]'))ouvert?ferme():ouvre()});
  addEventListener('keydown',e=>{if(e.key=='Escape'&&ouvert)ferme()});
  function ligne(m){return`<div class="tmsg ${mien(m.s)?'soi':''} ${emoji(m.txt)?'gros':''}">${perso(m.s)}<p><b>${net(m.nom)}</b>${net(m.txt)}</p>${mien(m.s)?'':`<button type="button" class="tmasque" data-masque="${net(m.s)}" aria-label="Masquer les messages de ${net(m.nom)}">Masquer</button>`}</div>`}
  function liste(){const d=panneau.querySelector('#tliste');d.innerHTML=l.length?l.map(ligne).join(''):'<p class="tvide">Dis bonjour à tout le monde !</p>';d.scrollTop=d.scrollHeight}
  function ouvre(){if(!code)return;cree();ouvert=true;panneau.hidden=false;panneau.querySelector('#tfaute').textContent='';zone.innerHTML='';lus=dernier;pastille();liste()}
  function ferme(){ouvert=false;if(panneau){panneau.hidden=true;panneau.querySelector('#ttexte').blur()}lus=dernier;pastille()}
  async function envoie(t){
    const c=code,f=panneau.querySelector('#tfaute');f.textContent='';const r=await Reseau.appel('partie_message',{p_jeton:jeton(),p_code:c,p_t:t});if(c!=code)return true;
    if(r.erreur){f.textContent=r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur=='session'||r.erreur=='fini'?'Impossible d\'écrire ici.':r.erreur;return false}
    recoit(r.m);return true}
  function recoit(m,ancien){
    if(!code||!m||vus.has(m.id))return;vus.add(m.id);if(caches.has(m.s)){dernier=Math.max(dernier,m.id);return}l.push(m);l.sort((a,b)=>a.id-b.id);l=l.slice(-60);dernier=Math.max(dernier,m.id);
    if(ancien===true){lus=dernier;return}
    if(ouvert){lus=dernier;liste()}else{bulle(m);pastille()}
    if(!mien(m.s))Son.bruit('clic',.6)}
  function bulle(m){cree();const d=document.createElement('div');d.innerHTML=ligne(m);const b=d.firstChild;zone.append(b);while(zone.children.length>3)zone.firstChild.remove();setTimeout(()=>b.remove(),emoji(m.txt)?3200:4800)}
  async function relit(ancien){const c=code,r=await Reseau.appel('partie_messages',{p_code:c,p_depuis:dernier});if(c==code&&r.l)r.l.forEach(m=>recoit(m,ancien))}
  function fin(){code=null;ouvert=false;if(zone){zone.innerHTML='';panneau.hidden=true;panneau.querySelector('#ttexte').value=''}}
  return{bouton,recoit:m=>recoit(m),
    debut(c,tv,j,m,e){fin();code=c;ecran=tv;jeton=j;moi=m;etat=e;l=[];vus=new Set();caches=new Set();lus=dernier=0;pliee='';sonde=Date.now();cree();relit(true).then(pastille)},
    fin,
    // c'est à toi de jouer : la discussion se range (ton brouillon reste)
    replie(cle){if(cle!=pliee){pliee=cle;if(ouvert)ferme()}},
    // si le temps réel ne passe pas, on relit de temps en temps
    tic(){if(code&&Date.now()-sonde>(Reseau.direct?15000:2500)){sonde=Date.now();relit()}}};
})();
