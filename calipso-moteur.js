// CALIPSO : les règles du jeu et l'ordinateur. Aucun affichage ici, tout se teste tout seul.
// Une pyramide = 14 cases, de haut en bas : 2, 3, 4 puis 5 cartes. Une case vaut 0 tant que la carte est cachée.
const Moteur=(()=>{
  const RANGS=[[0,1],[2,3,4],[5,6,7,8],[9,10,11,12,13]],RANG=[0,0,1,1,1,2,2,2,2,3,3,3,3,3],TOTAL=90,CASES=14,MANCHES=4;
  const couleur=v=>v%5;                       // 5 couleurs de 18 cartes : selon le dernier chiffre
  const ETOILES=(()=>{const t=new Array(91).fill(0),m=(a,b,n)=>{for(let v=a;v<=b;v++)t[v]=n};m(6,10,1);m(26,30,1);m(61,65,1);m(81,85,1);m(16,20,2);m(36,40,2);m(51,55,2);m(71,75,2);return t})();
  const NIVEAUX={facile:'Facile',normal:'Normal',difficile:'Difficile',expert:'Expert'};

  // ---------- le compte des points ----------
  // etat d'une ligne : 'ok' complète et croissante, 'non' ratée, 'encours' sinon
  function ligne(s,r,variante){
    const v=RANGS[r].map(p=>s[p]);let avant=0,vide=0,rate=false;
    v.forEach(x=>{if(!x){vide++;return}if(x-avant<=vide)rate=true;avant=x;vide=0});if(vide&&TOTAL-avant<vide)rate=true;
    const complet=v.every(x=>x);
    if(rate)return{etat:'non',pts:0};if(!complet)return{etat:'encours',pts:0};
    const unie=v.every(x=>couleur(x)==couleur(v[0])),et=v.reduce((a,x)=>a+ETOILES[x],0),parite=!!variante&&v.every(x=>x%2==v[0]%2);
    return{etat:'ok',base:v.length,unie:unie?v.length:0,etoiles:et,parite:parite?v.length:0,pts:v.length*(1+unie+parite)+et};
  }
  function points(j,variante){const l=RANGS.map((_,r)=>ligne(j.s,r,variante)),bonus=j.et?3:0;
    return{lignes:l,bonus,total:l.reduce((a,x)=>a+x.pts,0)+bonus,etoiles:j.s.reduce((a,x)=>a+(x?ETOILES[x]:0),0)}}

  // ---------- une partie ----------
  function melange(rnd){const t=Array.from({length:TOTAL},(_,i)=>i+1);for(let i=t.length-1;i>0;i--){const k=Math.floor(rnd()*(i+1));[t[i],t[k]]=[t[k],t[i]]}return t}
  // e = ce que tout le monde voit ; sec = les cartes cachées et la pioche
  function creer(joueurs,opt={},rnd=Math.random){
    const e={opt:{variante:!!opt.variante,tournoi:!!opt.tournoi},manche:0,sens:-1,premier:Math.floor(rnd()*joueurs.length),n:0,
      j:joueurs.map(x=>({nom:x.nom,bot:x.bot||null,total:0,manches:[]}))},sec={};
    distribue(e,sec,rnd);return{e,sec}}
  function distribue(e,sec,rnd=Math.random){
    const t=melange(rnd);e.manche++;e.sens=-e.sens;sec.caches=e.j.map(()=>t.splice(0,CASES));e.centre=t.splice(0,2);sec.pioche=t;
    if(e.manche>1)e.premier=(e.premier+1)%e.j.length;
    e.j.forEach(j=>{j.s=new Array(CASES).fill(0);j.et=true;j.fait=false});e.tour=e.premier;e.phase='jeu';e.main=0;e.reste=t.length;e.n++;e.dernier={t:'donne'}}
  const suivant=e=>(e.tour+e.sens+e.j.length)%e.j.length;
  function poser(e,sec,c,p){
    const j=e.j[e.tour];if(e.phase!='jeu'||!(c==0||c==1)||!(p>=0&&p<CASES)||j.s[p])return false;
    const v=e.centre[c],r=sec.caches[e.tour][p];j.s[p]=v;sec.caches[e.tour][p]=0;e.centre[c]=r;e.n++;e.dernier={t:'pose',j:e.tour,c,p,v,r};
    e.tour=suivant(e);if(e.j.every(x=>x.s.every(Boolean))){e.phase='etoile';e.tour=e.premier}return true}
  function decide(e){const j=e.j[e.tour];j.fait=true;e.main=0;e.phase='etoile';if(e.j.every(x=>x.fait))compte(e);else e.tour=suivant(e)}
  function garder(e){if(e.phase!='etoile')return false;e.n++;e.dernier={t:'garde',j:e.tour};decide(e);return true}
  function tirer(e,sec){if(e.phase!='etoile')return false;
    if(e.centre.length){sec.pioche.push(...e.centre);e.centre=[]}   // les deux cartes du centre passent sous la pioche
    e.j[e.tour].et=false;e.main=sec.pioche.shift();e.reste=sec.pioche.length;e.phase='derniere';e.n++;e.dernier={t:'tire',j:e.tour,v:e.main};return true}
  function finir(e,p){if(e.phase!='derniere')return false;const j=e.j[e.tour],v=e.main;
    if(p==null)e.dernier={t:'jette',j:e.tour,v};else{if(!(p>=0&&p<CASES))return false;e.dernier={t:'change',j:e.tour,p,v,r:j.s[p]};j.s[p]=v}
    e.n++;decide(e);return true}
  function compte(e){e.j.forEach(j=>{const x=points(j,e.opt.variante);j.total+=x.total;j.etoiles=(j.etoiles||0)+x.etoiles;j.manches.push(x.total)});e.phase=e.opt.tournoi&&e.manche<MANCHES?'manche':'fin'}
  // classement : le total, puis le plus d'étoiles sur ses cartes en cas d'égalité
  function classement(e){const l=e.j.map((j,i)=>({i,total:j.total,etoiles:j.etoiles||0,parti:!!j.parti})).sort((a,b)=>a.parti-b.parti||b.total-a.total||b.etoiles-a.etoiles);
    l.forEach((x,k)=>x.rang=k&&l[k-1].parti==x.parti&&l[k-1].total==x.total&&l[k-1].etoiles==x.etoiles?l[k-1].rang:k+1);return l}

  // ---------- l'ordinateur ----------
  // Il ne regarde que les cartes visibles : jamais la pioche ni les cartes cachées.
  let P={a:1.66,b:1.08,g:1.05,c:.485,d:.6};
  function inconnues(e){const vu=new Uint8Array(91);e.j.forEach(j=>j.s.forEach(v=>vu[v]=1));e.centre.forEach(v=>vu[v]=1);if(e.main)vu[e.main]=1;const l=[];for(let v=1;v<=TOTAL;v++)if(!vu[v])l.push(v);return l}
  function cumul(l){const c=new Uint8Array(92);let k=0;for(let v=1;v<=TOTAL;v++){if(l[k]==v)k++;c[v]=k}c[91]=k;return c}
  // valeur espérée d'une ligne, sachant qu'il reste h tours à ce joueur
  function espoir(s,r,h,cu,variante){
    const l=RANGS[r];let av=0,k=0,p=1,trous=0,et=0,co=-1,unie=true,pa=-1,meme=true;const u=cu[91]||1,pw=P.a*Math.pow(h,P.b);
    const trou=(hi)=>{const m=cu[hi-1]-cu[av];if(m<k)return false;const f=Math.min(.97,m*P.g/(k+(k>1?.35*k:0))/u);p*=Math.pow(1-Math.pow(1-f,pw),k);return true};
    for(const q of l){const v=s[q];if(!v){k++;trous++;continue}if(v<=av)return 0;if(k&&!trou(v))return 0;av=v;k=0;et+=ETOILES[v];const c=v%5;if(co<0)co=c;else if(c!=co)unie=false;if(pa<0)pa=v%2;else if(v%2!=pa)meme=false}
    if(k&&!trou(91))return 0;const n=l.length;
    return p*(n+et+.66*trous+(unie?n*Math.pow(P.c,trous-(co<0?1:0)):0)+(variante&&meme?n*Math.pow(P.d,trous-(pa<0?1:0)):0))}
  function coups(s,centre,h,cu,variante){const base=RANGS.map((_,r)=>espoir(s,r,h,cu,variante)),l=[];
    // après ce coup il restera h-1 tours
    const ap=RANGS.map((_,r)=>espoir(s,r,h-1||1,cu,variante)),somme=ap[0]+ap[1]+ap[2]+ap[3];
    for(let c=0;c<centre.length;c++)for(let p=0;p<CASES;p++)if(!s[p]){const r=RANG[p];s[p]=centre[c];l.push({c,p,x:somme-ap[r]+espoir(s,r,h-1||1,cu,variante)});s[p]=0}
    return l}
  const mieux=l=>{let m=l[0];for(const x of l)if(x.x>m.x)m=x;return m};
  const reel=(s,va)=>{let t=0;for(let r=0;r<4;r++)t+=ligne(s,r,va).pts;return t};
  // gain moyen si on lâche l'étoile pour tirer une dernière carte
  function gainTirage(s,l,va){const b=[0,1,2,3].map(r=>ligne(s,r,va).pts);let t=0;for(const v of l){let g=0;for(let p=0;p<CASES;p++){const a=s[p];s[p]=v;const d=ligne(s,RANG[p],va).pts-b[RANG[p]];s[p]=a;if(d>g)g=d}t+=g}return l.length?t/l.length:0}
  function meilleurEchange(s,v,va){let m={p:null,g:0};for(let p=0;p<CASES;p++){const a=s[p],b=ligne(s,RANG[p],va).pts;s[p]=v;const g=ligne(s,RANG[p],va).pts-b;s[p]=a;if(g>m.g)m={p,g}}return m}
  // l'expert joue la fin de sa partie des centaines de fois dans sa tête avant de choisir
  function simule(s,c,p,centre,inc,cu,nb,va,rnd){
    const t=s.slice();t[p]=centre[c];let h=0;for(const x of t)if(!x)h++;const l=inc.slice();let n=l.length;
    const pioche=()=>{const k=Math.floor(rnd()*n),v=l[k];l[k]=l[--n];l[n]=v;return v};
    const ce=[0,0];ce[c]=pioche();ce[1-c]=nb<4&&rnd()<1.1/nb?centre[1-c]:pioche();
    while(h){const m=mieux(coups(t,ce,h,cu,va));t[m.p]=ce[m.c];h--;ce[m.c]=pioche();if(rnd()>1.1/nb)ce[1-m.c]=pioche()}
    let g=0;for(let i=0;i<5;i++)g+=meilleurEchange(t,pioche(),va).g;return reel(t,va)+Math.max(3,g/5)}
  function choisit(e,niveau,rnd=Math.random,budget=350){
    const j=e.j[e.tour],s=j.s.slice(),va=e.opt.variante,inc=inconnues(e),cu=cumul(inc);
    if(e.phase=='etoile'){const g=gainTirage(s,inc,va);if(niveau=='facile')return{a:rnd()<.3?'tirer':'garder'};return{a:g>(niveau=='normal'?4:3)?'tirer':'garder'}}
    if(e.phase=='derniere'){const m=meilleurEchange(s,e.main,va);return{a:'finir',p:niveau=='facile'&&rnd()<.4?null:m.p}}
    const h=s.filter(x=>!x).length,l=coups(s,e.centre,h,cu,va);
    if(niveau=='facile'&&rnd()<.35)return{a:'poser',...l[Math.floor(rnd()*l.length)]};
    const bruit=niveau=='facile'?2.4:niveau=='normal'?1.8:niveau=='difficile'?.7:0;if(bruit)l.forEach(x=>x.x+=(rnd()+rnd()-1)*bruit);
    if(niveau!='expert'||h<2)return{a:'poser',...mieux(l)};
    l.sort((a,b)=>b.x-a.x);let cand=l.slice(0,12).map(x=>({...x,t:0,k:0}));const t0=Date.now();
    // on simule les coups prometteurs, puis on garde la moitié la meilleure, et ainsi de suite
    for(let tour=0;tour<4&&cand.length>1;tour++){const fin=t0+budget*(tour+1)/4;let k=0;
      do{for(const x of cand){x.t+=simule(s,x.c,x.p,e.centre,inc,cu,e.j.length,va,rnd);x.k++}k++}while(Date.now()<fin&&k<400);
      cand.sort((a,b)=>b.t/b.k-a.t/a.k);cand=cand.slice(0,Math.ceil(cand.length/2))}
    return{a:'poser',c:cand[0].c,p:cand[0].p}}
  function applique(e,sec,o){return o.a=='poser'?poser(e,sec,o.c,o.p):o.a=='garder'?garder(e):o.a=='tirer'?tirer(e,sec):finir(e,o.p)}
  return{RANGS,RANG,ETOILES,NIVEAUX,MANCHES,TOTAL,CASES,couleur,ligne,points,creer,distribue,poser,garder,tirer,finir,classement,choisit,applique,inconnues,gainTirage,_P:x=>P={...P,...x}};
})();
if(typeof module!='undefined')module.exports=Moteur;
