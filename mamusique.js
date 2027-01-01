// Les jeux ne coupent jamais Deezer, Spotify… : sur iPhone, la session audio "ambient" se mélange aux autres applis ("playback" les coupe).
// « Musique du jeu » est un seul réglage pour tous les jeux : coupée ici, on n'entend plus que sa propre musique, avec les bruitages.
const MaMusique=(()=>{
  const lit=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
  let on=lit('12c-musique');if(on==null)on=!(lit('pz-mus')===false||(lit('zigu-reglages')||{}).musique===false); // ceux qui l'avaient déjà coupée la gardent coupée
  const session=()=>{try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch(e){}};session();
  return{get jeu(){return on},session,TITRE:'Musique du jeu',NOTE:'Ta musique (Deezer, Spotify…) ne se coupe jamais. Éteins celle du jeu pour n\'entendre que la tienne.',
    regle(v){on=!!v;try{localStorage.setItem('12c-musique',JSON.stringify(on))}catch(e){}dispatchEvent(new Event('mamusique'))}};
})();
