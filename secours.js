// Pour les téléphones anciens : ajoute ce qui leur manque, et dit ce qui coince au lieu de rester bloqué.
(function(){
  if(typeof globalThis==='undefined')window.globalThis=window;
  function ajoute(o,n,f){if(!o[n])Object.defineProperty(o,n,{value:f,writable:true,configurable:true})}
  ajoute(Array.prototype,'at',function(i){i=Math.trunc(i)||0;return this[i<0?this.length+i:i]});
  ajoute(Array.prototype,'flat',function(){return this.reduce(function(a,x){return a.concat(x)},[])});
  ajoute(Array.prototype,'flatMap',function(f){return this.map(f).flat()});
  ajoute(Object,'fromEntries',function(l){var o={};Array.from(l).forEach(function(x){o[x[0]]=x[1]});return o});
  if(typeof AbortController==='undefined')window.AbortController=function(){this.signal=undefined;this.abort=function(){}};
  var souci='',dit=false,ios=/OS (\d+)_/.exec(navigator.userAgent);
  // trace technique (erreur et type de téléphone seulement), envoyée uniquement quand le jeu ne démarre pas ou sur un ancien iPhone
  function trace(t){try{var x=new XMLHttpRequest();x.open('GET','https://zblduxtmgeryuvjlaxho.supabase.co/rest/v1/?souci='+encodeURIComponent(t.slice(0,300)));x.send()}catch(e){}}
  function note(t){if(!souci&&document.querySelector('.chargement')){souci=t;setTimeout(montre,1500)}}
  addEventListener('error',function(e){var c=e.target;if(c&&c.src&&c!==window){if(/\.js/.test(c.src))note('fichier non recu : '+c.src.split('/').pop())}else if(e.message)note(e.message+' ('+String(e.filename||'').split('/').pop()+':'+(e.lineno||0)+')')},true);
  addEventListener('unhandledrejection',function(e){note('promesse : '+String(e.reason&&e.reason.message||e.reason))});
  function montre(){
    var p=document.querySelector('.chargement');if(!p||dit)return;dit=true;trace(souci||'lent');
    p.textContent=souci?'Ce téléphone a du mal à ouvrir le jeu.':'La connexion est lente. Passe en Wi-Fi ou réessaie.';
    var b=document.createElement('button');b.className='btn';b.textContent='Réessayer';b.style.cssText='display:block;margin:16px auto';b.onclick=function(){location.replace(location.pathname+'?r='+Date.now())};p.parentNode.appendChild(b);
    var s=document.createElement('small');s.style.cssText='display:block;font-size:13px;text-align:center;word-break:break-word';s.textContent=(souci||'attente trop longue')+(ios?' | iOS '+ios[1]:'');p.parentNode.appendChild(s);
  }
  if(ios&&+ios[1]<17)setTimeout(function(){trace('ios '+ios[1]+(document.querySelector('.chargement')?' bloque':' ok'))},5000);
  setTimeout(montre,10000);
})();
