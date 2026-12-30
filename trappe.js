// La Trappe : chacun place son million sur les réponses, puis les mauvaises trappes s'ouvrent.
const Trappe=h=>{
  const PAS=25000,VOIX={intro:["Bienvenue dans la Trappe ! Un million d'euros, huit questions. Place ton argent sur les bonnes réponses.",0,35736],regle:['Attention : une trappe doit toujours rester vide.',35736,12643],place:['Place ton argent !',48379,4180],suspense:['Les trappes vont s\'ouvrir…',52559,5851],bon:['Ouf ! L\'argent est sauvé !',58410,8046],moyen:['Aïe ! Une partie de l\'argent vient de tomber.',66456,10240],perdu:['Oh non ! Tout l\'argent est tombé !',76696,9300],rep:['La bonne réponse était :',85996,6165],derniere:['Dernière question. Tout ou rien !',92161,16196],fin:['C\'est terminé ! Bravo, tu repars avec le magot !',108357,14106],rien:['La trappe a tout avalé ! On retente ?',122463,10971]};
  const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
  const dis=(...l)=>Son.dis(l.map(x=>typeof x=='string'?['voix/trappe.mp3',VOIX[x][1],VOIX[x][2]]:x).filter(Boolean));
  const eur=n=>String(n).replace(/\B(?=(\d{3})+$)/g,'\u00a0')+'\u00a0€';
  let m=[],qui=null,pas=100000,faites={},qid=null,envoi=false;
  const R=()=>h.R(),e=()=>R().e,J=s=>e().j.find(j=>j.id==s),somme=l=>l.reduce((a,b)=>a+b,0);
  const mises=()=>Object.assign({},h.moi()?.prive?.mises,faites);
  const mesSieges=()=>e().j.filter(j=>h.mien(j.id));
  // les équipes : en solo, chacun est la sienne
  const cle=j=>String(j.eq??j.id),enEquipe=()=>e().j.some(j=>j.eq!=null);
  const equipes=()=>{const g=new Map();e().j.forEach(j=>g.set(cle(j),[...(g.get(cle(j))||[]),j]));return[...g.values()]};
  const monEquipe=()=>{const k=mesSieges().map(cle);return e().j.filter(j=>k.includes(cle(j)))};
  const potes=()=>enEquipe()?monEquipe().filter(j=>!h.mien(j.id)):[];
  const noms=l=>l.length>3?'Toute l\'équipe':l.map(h.nomDe).join(l.length==2?' et ':', ');
  const suivant=()=>{const d=mises();return mesSieges().find(j=>j.vivant&&j.argent>0&&!(j.id in d)&&!e().repondu.includes(j.id))};
  const reste=()=>J(qui).argent-somme(m);
  const dit=t=>{const b=$('#bulle');if(b)b.textContent=t};
  // des piles de 10 liasses ; une liasse vaut 25 000 €
  const tas=(n,max)=>{const l=Math.ceil(n/PAS),k=max>4e6?Math.max(1,Math.ceil(max/4e6)):1;let r=Math.ceil(l/k),s='';while(r>0){s+=`<i style="--l:${Math.min(10,r)}"></i>`;r-=10}return s};
  const trappes=q=>`<div class="fosses n${q.reps.length}">${q.reps.map((x,c)=>`<div class="trap" data-c="${c}"><div class="porte pg"></div><div class="porte pd"></div><button type="button" class="pose" data-c="${c}"><span class="rt"><i>${'ABCD'[c]}</i><span>${h.esc(x)}</span></span><span class="tas"></span><b class="mt"></b></button><button type="button" class="moins" data-c="${c}" aria-label="Retirer de l'argent de la trappe ${'ABCD'[c]}" hidden>−</button></div>`).join('')}</div>`;
  function peint(l,actif){const max=somme(l);$$('.trap').forEach((t,c)=>{const v=l[c]||0,z=t.querySelector('.tas');if(z.dataset.v!=v){z.dataset.v=v;z.innerHTML=v?tas(v,max):''}t.querySelector('.mt').textContent=v?eur(v):'';t.classList.toggle('plein',!!v);t.querySelector('.moins').hidden=!actif||!v;t.querySelector('.pose').disabled=!actif})}
  // la rangée des joueurs : leur argent, et qui a déjà validé
  function rang(montant){let l=equipes();if(l.length==1)l=l[0].map(j=>[j]);if(l.length==1)return'';const n=30,som=u=>somme(u.map(montant)),vie=u=>u.some(j=>j.vivant);l.sort((a,b)=>som(b)-som(a)||vie(b)-vie(a));
    return`<div class="riches">${l.slice(0,n).map(u=>`<div class="${vie(u)?'':'mort'} ${u.some(j=>h.mien(j.id))?'soi':''} ${u.some(j=>e().repondu.includes(j.id))&&u.every(j=>!j.argent||j.parti||e().repondu.includes(j.id))?'pret':''} ${u.length>1?'duo':''}"><span>${u.slice(0,3).map(j=>h.tete(j.p,j.vivant?'joie':'triste')).join('')}</span><b>${noms(u)}</b><small>${eur(som(u))}</small></div>`).join('')}${l.length>n?`<p>et ${l.length-n} autres</p>`:''}</div>`}
  // ce que ton équipe a déjà placé
  function pote(){const z=$('#pote');if(!z)return;const d=mises(),l=potes().filter(j=>j.vivant&&j.argent>0);const t=l.map(j=>d[j.id]?`<b>${h.nomDe(j)}</b> a mis ${d[j.id].map((v,c)=>v?eur(v)+' sur '+'ABCD'[c]:'').filter(Boolean).join(', ')||'rien'}`:`<b>${h.nomDe(j)}</b> réfléchit…`).join('<br>');if(z.innerHTML!=t)z.innerHTML=t;z.hidden=!t}
  const bas=t=>{const z=$('#tbas');if(z)z.innerHTML=t};
  const total=()=>`Question ${e().trappe.n} sur ${e().trappe.total}`;
  function plateau(o={}){const q=e().q;h.plateau(`<div class="question"><small>${h.esc(q.cat)}</small><h2>${h.esc(q.q)}</h2></div>${trappes(q)}<div id="tbas"></div>`,{c:'cmur trappes',sansPup:1,t:total(),h:e().trappe.n==e().trappe.total?'or':'',...o})}
  const surPlace=()=>$('.trappes')&&h.rendue().split('|')[1]==String(e().q.id);

  // ---------- placer son argent ----------
  function tour(){
    const j=suivant();qui=j?j.id:null;
    if(!j){attente();return}
    m=e().q.reps.map(()=>0);pas=j.argent>400000?100000:PAS;
    bas(`<div class="mise"><p id="pote" hidden></p><div class="seg" id="pas">${[[PAS,'25\u00a0000'],[100000,'100\u00a0000'],[1e9,'Tout']].map(([v,t])=>`<button type="button" data-v="${v}" aria-pressed="${v==pas}">${t}</button>`).join('')}</div><button class="btn" id="valide" disabled></button></div>`);
    $('#pas').onclick=x=>{const b=x.target.closest('button');if(!b)return;pas=+b.dataset.v;$$('#pas button').forEach(y=>y.setAttribute('aria-pressed',y==b));Son.bruit('clic')};
    $('#valide').onclick=()=>valide();
    $$('.pose').forEach(b=>b.onclick=()=>pose(+b.dataset.c));$$('.moins').forEach(b=>b.onclick=()=>{const c=+b.dataset.c;m[c]=Math.max(0,m[c]-pas);Son.bruit('clic');maj()});
    pote();maj()}
  function refuse(c,t){const x=$$('.trap')[c];x.classList.remove('non');void x.offsetWidth;x.classList.add('non');h.vibre(60);h.toast(t)}
  function pose(c){
    if(!qui)return;const r=reste();
    if(!r)return refuse(c,'Tout est placé. Retire de l\'argent ailleurs avec −');
    if(!m[c]&&m.filter(x=>!x).length==1)return refuse(c,'Une trappe doit rester vide');
    m[c]+=Math.min(pas,r);Son.bruit('valide',.6);h.vibre(15);maj()}
  function maj(){
    const j=J(qui),r=reste(),b=$('#valide');peint(m,true);
    b.disabled=!!r;b.textContent=r?`Encore ${eur(r)} à placer`:'Valider';
    const nom=mesSieges().length>1?j.nom+', ':'';dit(r==j.argent?`${nom}${nom?'p':'P'}lace tes ${eur(j.argent)}`:r?'L\'argent pas placé est perdu !':'Tout est placé. Sûr de toi ?')}
  function valide(force){
    if(!qui||envoi||(!force&&reste()))return;const s=qui,l=[...m];envoi=true;faites[s]=l;qui=null;Son.tais();Son.bruit('valide');h.vibre(30);
    h.act('miser',{siege:s,m:l,q:String(e().q.id)}).then(r=>{envoi=false;if(r.erreur)delete faites[s];if(R()?.phase=='trappe_question')tour()});
    peint(l,false);const b=$('#valide');if(b)b.disabled=true}
  function attente(){
    qui=null;const l=mesSieges(),d=mises(),vu=monEquipe().filter(j=>d[j.id]);
    peint(e().q.reps.map((_,c)=>somme(vu.map(j=>d[j.id][c]))),false);
    const v=e().j.filter(j=>j.vivant&&j.argent>0&&!j.parti),rien=l.length&&l.some(j=>j.vivant)&&!l.some(j=>j.argent>0),n=v.filter(j=>e().repondu.includes(j.id)).length;
    dit(l.length&&!l.some(j=>j.vivant)?'Tout est tombé pour toi. Regarde la suite !':rien?`Il ne reste qu'un billet : ton équipe le joue pour vous !`:n<v.length?`${n} joueur${n>1?'s':''} sur ${v.length} ${n>1?'ont':'a'} validé`:'Tout le monde a validé !');bas(rang(j=>j.argent)+Tchat.reactions())}

  // ---------- les étapes ----------
  const phases={
    trappe_intro(neuf){h.jauge(null);window.Scene?.roule(0);Son.musique('mur');
      h.plateau(`<div class="scene"><p class="tlogo"><span>La</span>Trappe</p><p class="million" id="million">0</p><ul class="tregles"><li>Place tout ton argent sur les réponses.</li><li>Une trappe doit toujours rester vide.</li><li>Les mauvaises s'ouvrent : ce qui tombe est perdu.</li>${enEquipe()?'<li>En équipe, chacun place sa part du million !</li>':''}</ul></div>`,{h:'or',sansPup:1,t:'La Trappe',bulle:'Un million d\'euros, huit questions !'});h.passer();
      const t0=performance.now(),z=$('#million');(function f(t){if(!z.isConnected)return;const p=Math.min(1,Math.max(0,(t-t0)/1600));z.textContent=eur(Math.round(1e6*(1-(1-p)**3)/1000)*1000);if(p<1)requestAnimationFrame(f)})(t0);
      setTimeout(()=>{if(z.isConnected){Son.bruit('gong');window.Scene?.impact(2)}},1600);if(neuf)setTimeout(()=>R()?.phase=='trappe_intro'&&dis('intro','regle'),300)},
    trappe_question(neuf){
      const q=e().q,der=e().trappe.n==e().trappe.total;if(qid!=q.id){qid=q.id;faites={};envoi=false}
      Son.musique(der?'finale':'mur');Son.prepare(q.id);h.jauge({total:Math.max(5000,R().fin-R().debut-(der?4800:800)-q.duree),moi:mesSieges().some(j=>j.vivant)});
      plateau();tour();if(!h.moi()?.prive&&mesSieges().length)h.rafraichit();
      if(neuf)dis(der?'derniere':e().trappe.n==1?'place':null,Son.question(q.id))},
    trappe_suspense(neuf){
      if(!surPlace())plateau();h.jauge(null);$('.montre')?.classList.remove('urgent');attente();dit('Les trappes vont s\'ouvrir…');Son.tais();if(neuf)dis('suspense');Son.bruit('roulement');$('.fosses').classList.add('tremble')},
    trappe_verdict(neuf){
      if(!surPlace())plateau();h.jauge(null);const E=e(),t=E.trappe,b=E.bonne,moi=R().debut,vus=monEquipe().filter(j=>t.mises[j.id]),l=vus.length?vus:E.j.filter(j=>t.mises[j.id]);
      const tot=E.q.reps.map((_,c)=>somme(l.map(j=>t.mises[j.id][c]))),tous=E.q.reps.map((_,c)=>somme(Object.values(t.mises).map(x=>x[c])));
      peint(tot,false);bas(rang(j=>j.avant&&t.mises[j.id]?j.avant:j.argent)+Tchat.reactions());$('.fosses').classList.add('tremble');
      // les vides d'abord, la plus chargée des mauvaises en dernier
      const ordre=tot.map((_,c)=>c).filter(c=>c!=b).sort((x,y)=>tot[x]-tot[y]||tous[x]-tous[y]||x-y),ok=()=>$('.trappes')&&R()?.debut==moi&&R().phase=='trappe_verdict';
      const ouvre=(c,vite)=>{const x=$$('.trap')[c];if(!x)return;x.classList.add('ouverte');if(vite)return;Son.bruit('gong',tot[c]?1:.5);h.vibre(tot[c]?[80,40,160]:40);window.Scene?.impact(tot[c]?2:1);if(tot[c])billets(x,Math.min(26,6+tot[c]/40000))};
      const bout=()=>{$('.fosses').classList.remove('tremble');$$('.trap')[b].classList.add('sauve');bas(rang(j=>j.argent)+Tchat.reactions());
        const garde=somme(l.map(j=>j.argent)),av=somme(l.map(j=>j.avant)),a=vus.length;h.humeur(garde?'vert':'rouge');Son.bruit(garde?'bon':'faux');
        if(a)h.vibre(garde?[40,30,40]:300);dit(!a?`C'était : ${E.q.reps[b]}`:!garde?'Tout est tombé !':garde==av?`Rien n'est tombé : ${eur(garde)}`:`Il ${vus.length>1?'vous':'te'} reste ${eur(garde)}`);
        if(neuf){if(garde==av)Son.bruit('bravo');dis(garde==av?'bon':garde?'moyen':'perdu',garde?null:'rep',garde?null:Son.question(E.q.id,1))}};
      if(Reseau.heure()-moi>2600){ordre.forEach(c=>ouvre(c,true));neuf=false;bout();return}
      ordre.forEach((c,k)=>setTimeout(()=>ok()&&ouvre(c),900+k*1500));setTimeout(()=>ok()&&bout(),900+ordre.length*1500)}
  };
  function billets(x,n){const z=document.createElement('div');z.className='pluie';const r=x.getBoundingClientRect();z.style.left=r.left+'px';z.style.top=r.top+r.height*.4+'px';z.style.width=r.width+'px';
    for(let i=0;i<n;i++)z.insertAdjacentHTML('beforeend',`<i style="left:${Math.random()*88}%;--d:${Math.random()*.35}s;--x:${(Math.random()-.5)*160}px;--r:${(Math.random()-.5)*900}deg;--v:${1+Math.random()*.8}s"></i>`);document.body.append(z);setTimeout(()=>z.remove(),2400)}
  function fin(neuf){
    h.jauge(null);const E=e(),g=J(E.gagnant),chef=h.moi()?.hote&&!h.ecran(),u=E.j.filter(j=>cle(j)==cle(g)),so=l=>somme(l.map(j=>j.argent)),rien=!so(u),seul=equipes().length==1,moiU=u.some(j=>h.mien(j.id)),pl=u.length>1;window.Scene?.roule(1.5);Son.musique(null);h.humeur(rien?'rouge':'or');Son.bruit(rien?'gong':'victoire');if(!rien){Son.bruit('bravo');h.confettis();h.vibre([80,40,80,40,240])}
    const tb=l=>Math.max(...l.map(j=>j.tombe_a||0))||99,cl=[u,...equipes().filter(l=>cle(l[0])!=cle(g)).sort((a,b)=>so(b)-so(a)||tb(b)-tb(a)||somme(b.map(j=>j.avant||0))-somme(a.map(j=>j.avant||0)))];
    h.page(`<section class="plateau final trapfin"><div class="barre">${h.ico('menu','Menu','menu')}${Tchat.bouton(h.ecran())}<div></div><span>${h.esc(h.code())}</span></div><div class="scene"><div class="vedette ${pl?'plusieurs':''}">${u.slice(0,4).map(j=>h.tete({...j.p,extra:rien?j.p.extra:'couronne'},rien?'triste':'joie')).join('')}</div><h2>${rien?(seul?'Tout est tombé !':`Tout est tombé, mais ${noms(u)} ${pl&&u.length<4?'ont':'a'} tenu le plus longtemps`):`${seul&&moiU?(pl?'Vous repartez':'Tu repars'):noms(u)+(pl&&u.length<4?' repartent':' repart')} avec`}</h2>${rien?'':`<p class="million">${eur(so(u))}</p>`}<p id="record"></p></div>${seul?'':`<ol class="podium">${cl.slice(0,20).map((l,i)=>`<li><span>${i+1}</span><span class="tetes">${l.slice(0,3).map(j=>h.tete(j.p,i?'stress':'joie')).join('')}</span><span>${noms(l)}</span><small>${so(l)?eur(so(l)):`Tombé à la ${tb(l)==99?1:tb(l)}`}</small></li>`).join('')}</ol>`}<div class="bas">${chef?'<button class="btn" id="encore">Rejouer</button>':h.ecran()?'':'<p class="patiente"><i></i>L\'hôte peut relancer une partie</p>'}</div></section>`);
    $('#menu').onclick=h.menu;if(chef)$('#encore').onclick=()=>h.occupe($('#encore'),()=>h.act('rejouer'));
    if(neuf)setTimeout(()=>{if(R()?.phase!='fin')return;dis(rien?'rien':'fin');Son.musique('salon')},1500);
    const avant=h.profil()?.record_trappe||0;h.relit().then(p=>{const z=$('#record');if(z&&p&&p.record_trappe&&!h.ecran())z.textContent=p.record_trappe>avant&&neuf?'Nouveau record personnel !':'Ton record : '+eur(p.record_trappe)})}
  return{phases,fin,eur,
    maj(){if(R().phase=='trappe_question'){pote();const d=mises();if(potes().some(j=>e().repondu.includes(j.id)&&!d[j.id]))h.rafraichit()}if(R().phase=='trappe_question'&&!qui&&!envoi&&$('.trappes')){suivant()?tour():attente()}},
    // le temps est presque fini : ce qui est posé part tel quel, le reste est perdu
    tic(r){if(r!=null&&r<700&&qui&&R().phase=='trappe_question'&&R().fin&&!e().pause)valide(true)}};
};
