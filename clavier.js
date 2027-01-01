// Le clavier de l'iPhone décale la zone touchée par rapport à l'image quand un panneau est collé à l'écran (position:fixed).
// Ici, un panneau ouvert est posé dans la page (position:absolute), exactement sur la partie visible : ce qu'on voit est ce qu'on touche.
const Clavier=(()=>{
  const v=window.visualViewport,saisit=()=>{const a=document.activeElement;return!!a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&!/^(range|checkbox|radio|button)$/.test(a.type)};
  let calque=null,y0=0,ouvertA=0,fermeur=null,depuis=0;
  const haut=()=>window.pageYOffset||document.documentElement.scrollTop||0;
  function cale(){if(!calque)return;const t=saisit()&&v,h=t?v.height:window.innerHeight;calque.style.top=(t?v.pageTop:haut())+'px';calque.style.height=h+'px';calque.classList.toggle('ecrit',!!t&&h<window.innerHeight-90||saisit()&&!v)}
  // le clavier se ferme : la page reprend sa place, sinon les touches restent décalées
  function recale(){if(saisit())return;const y=calque?y0:Math.min(haut(),Math.max(0,document.documentElement.scrollHeight-window.innerHeight));window.scrollTo(0,y);document.body.scrollTop=document.body.scrollTop;cale()}
  document.addEventListener('focusin',()=>{depuis=Date.now();[0,120,350,700].forEach(t=>setTimeout(cale,t))});
  document.addEventListener('focusout',()=>[30,150,400,800].forEach(t=>setTimeout(recale,t)));
  if(v){v.addEventListener('resize',cale);v.addEventListener('scroll',cale)}window.addEventListener('scroll',cale,{passive:true});window.addEventListener('resize',cale);
  return{
    // pose le panneau dans un calque ; toucher à côté du panneau le ferme
    ouvre(pan,ferme){fermeur=ferme;let c=pan.parentNode;if(!c||!c.classList.contains('calque')){c=document.createElement('div');c.className='calque';document.body.append(c);c.append(pan);
        c.addEventListener('click',e=>{if(e.target==c&&Date.now()-ouvertA>350&&fermeur)fermeur()});
        // la page derrière ne bouge pas
        c.addEventListener('touchmove',e=>{if(e.target.closest&&!e.target.closest('[data-defile]')&&e.cancelable)e.preventDefault()},{passive:false})}
      y0=haut();ouvertA=Date.now();calque=c;c.hidden=false;cale()},
    ferme(pan){const c=pan.parentNode;if(!c||!c.classList.contains('calque')||c.hidden)return;c.hidden=true;c.classList.remove('ecrit');if(calque==c)calque=null;const y=y0,f=()=>{if(!calque&&!saisit())window.scrollTo(0,y)};f();setTimeout(f,120);setTimeout(f,420)},
    get calque(){return calque}}
})();
