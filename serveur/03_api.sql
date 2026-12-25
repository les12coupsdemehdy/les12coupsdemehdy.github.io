-- Seules ces fonctions sont appelables depuis un navigateur. Elles renvoient {"erreur": "..."} au lieu de planter.
create function jeu.err(m text) returns jsonb language sql immutable set search_path='' as $$ select jsonb_build_object('erreur',m) $$;
create function jeu.cle(p text) returns text language sql immutable set search_path='' as
$$ select translate(lower(regexp_replace(trim(p),'\s+',' ','g')),'àâäãéèêëîïíôöóûüùúçñ','aaaaeeeeiiiooouuuucn') $$;
create function jeu.ip() returns text language plpgsql stable set search_path='' as $$
declare h jsonb; begin h:=nullif(current_setting('request.headers',true),'')::jsonb;
  return encode(extensions.digest(coalesce(h->>'cf-connecting-ip',h->>'x-real-ip','?')||'12coups','sha256'),'hex'); exception when others then return '?'; end $$;
-- compte les essais : vrai si la limite est dépassée
create function jeu.trop(c text, maxi int, duree interval) returns boolean language plpgsql set search_path='' as $$
begin if (select count(*) from jeu.essais where cle=c and quand>now()-duree)>=maxi then return true; end if;
  insert into jeu.essais(cle) values(c); if random()<.02 then delete from jeu.essais where quand<now()-interval '1 day'; end if; return false; end $$;
create function jeu.qui(jeton text) returns uuid language sql stable set search_path='' as
$$ select joueur from jeu.sessions where sessions.jeton=extensions.digest(qui.jeton,'sha256') and expire>now() and char_length(qui.jeton)=64 $$;
create function jeu.ouvre(u uuid) returns text language plpgsql set search_path='' as $$
declare j text:=encode(extensions.gen_random_bytes(32),'hex'); begin insert into jeu.sessions(jeton,joueur) values(extensions.digest(j,'sha256'),u); return j; end $$;
create function jeu.pseudo_ok(p text) returns text language sql immutable set search_path='' as $$
  select case when p is null or char_length(trim(p))<2 or char_length(trim(p))>14 then 'Le pseudo doit faire entre 2 et 14 caractères.'
    when trim(p) !~ '^[[:alnum:]À-ÿ _.''-]+$' then 'Utilise seulement des lettres, des chiffres, espaces, points ou tirets.'
    when jeu.cle(p) ~ '(connard|connasse|salope|encule|pute|nazi|hitler|negre|bougnoul|pedophil|bite|nique)' then 'Choisis un autre pseudo.' end $$;
create function jeu.borne(v text, m int) returns int language sql immutable set search_path='' as $$ select case when v ~ '^[0-9]$' then least(v::int,m) else 0 end $$;
create function jeu.mot(v text) returns text language sql immutable set search_path='' as $$ select case when v ~ '^[a-z]{2,12}$' then v else 'rien' end $$;
create function jeu.perso_ok(p jsonb) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('g',case when p->>'g'='f' then 'f' else 'h' end,
    'peau',jeu.borne(p->>'peau',5),'yeux',jeu.borne(p->>'yeux',5),'chev',jeu.borne(p->>'chev',7),'tissu',jeu.borne(p->>'tissu',7),
    'coiffe',jeu.mot(p->>'coiffe'),'habit',jeu.mot(p->>'habit'),'extra',jeu.mot(p->>'extra'),'barbe',jeu.mot(p->>'barbe')) $$;
create function jeu.profil(u uuid) returns jsonb language sql stable set search_path='' as
$$ select jsonb_build_object('pseudo',pseudo,'compte',cle is not null,'perso',perso,'victoires',victoires,'victoires_mur',victoires_mur,'parties',parties,'bonnes',bonnes,'reponses',reponses) from jeu.joueurs where id=u $$;

-- ---------- comptes ----------
create function public.compte_creer(p_pseudo text, p_passe text, p_perso jsonb default '{}', p_jeton text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare m text:=jeu.pseudo_ok(p_pseudo); u uuid:=jeu.qui(p_jeton); h text; j text;
begin
  if m is not null then return jeu.err(m); end if;
  if p_passe is null or char_length(p_passe)<6 then return jeu.err('Le mot de passe doit faire au moins 6 caractères.'); end if;
  if octet_length(p_passe)>72 then return jeu.err('Ce mot de passe est trop long.'); end if;
  if jeu.trop('creer:'||jeu.ip(),40,'1 hour') then return jeu.err('Trop de créations de compte d''un coup. Réessaie dans un moment.'); end if;
  if exists(select 1 from jeu.joueurs where cle=jeu.cle(p_pseudo)) then return jeu.err('Ce pseudo est déjà pris.'); end if;
  h:=extensions.crypt(p_passe,extensions.gen_salt('bf',10));
  begin
    if u is not null and exists(select 1 from jeu.joueurs where id=u and cle is null) then -- l'invité garde ses victoires
      update jeu.joueurs set pseudo=trim(p_pseudo),cle=jeu.cle(p_pseudo),hash=h,perso=jeu.perso_ok(p_perso),vu=now() where id=u; j:=p_jeton;
    else insert into jeu.joueurs(pseudo,cle,hash,perso) values(trim(p_pseudo),jeu.cle(p_pseudo),h,jeu.perso_ok(p_perso)) returning id into u; j:=jeu.ouvre(u); end if;
  exception when unique_violation then return jeu.err('Ce pseudo est déjà pris.'); end;
  return jsonb_build_object('jeton',j,'profil',jeu.profil(u));
end $$;
create function public.compte_ouvrir(p_pseudo text, p_passe text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r record;
begin
  if p_pseudo is null or p_passe is null or char_length(p_pseudo)>40 or octet_length(p_passe)>72 then return jeu.err('Pseudo ou mot de passe incorrect.'); end if;
  if jeu.trop('ip:'||jeu.ip(),60,'15 minutes') or jeu.trop('pseudo:'||jeu.cle(p_pseudo),10,'15 minutes') then return jeu.err('Trop d''essais. Attends 15 minutes puis réessaie.'); end if;
  select id,hash into r from jeu.joueurs where cle=jeu.cle(p_pseudo);
  if extensions.crypt(p_passe,coalesce(r.hash,'$2a$10$abcdefghijklmnopqrstuuZ6ZQm4sQ3rGJw1m0nq5yHkP8d0bC1Ke')) is distinct from r.hash then return jeu.err('Pseudo ou mot de passe incorrect.'); end if;
  delete from jeu.essais where cle='pseudo:'||jeu.cle(p_pseudo);
  return jsonb_build_object('jeton',jeu.ouvre(r.id),'profil',jeu.profil(r.id));
end $$;
create function public.invite_creer(p_pseudo text, p_perso jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare m text:=jeu.pseudo_ok(p_pseudo); u uuid;
begin
  if m is not null then return jeu.err(m); end if;
  if jeu.trop('invite:'||jeu.ip(),150,'1 hour') then return jeu.err('Trop de joueurs d''un coup. Réessaie dans un moment.'); end if;
  insert into jeu.joueurs(pseudo,perso) values(trim(p_pseudo),jeu.perso_ok(p_perso)) returning id into u;
  return jsonb_build_object('jeton',jeu.ouvre(u),'profil',jeu.profil(u));
end $$;
create function public.profil_lire(p_jeton text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); begin if u is null then return jeu.err('session'); end if; update jeu.joueurs set vu=now() where id=u; return jsonb_build_object('profil',jeu.profil(u)); end $$;
create function public.profil_maj(p_jeton text, p_perso jsonb, p_pseudo text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); m text;
begin
  if u is null then return jeu.err('session'); end if;
  if p_pseudo is not null then m:=jeu.pseudo_ok(p_pseudo); if m is not null then return jeu.err(m); end if;
    update jeu.joueurs set pseudo=trim(p_pseudo) where id=u and cle is null; end if; -- un compte garde son pseudo
  update jeu.joueurs set perso=jeu.perso_ok(p_perso),vu=now() where id=u; return jsonb_build_object('profil',jeu.profil(u));
end $$;
create function public.compte_fermer(p_jeton text) returns jsonb language plpgsql security definer set search_path='' as
$$ begin delete from jeu.sessions where jeton=extensions.digest(p_jeton,'sha256'); return '{"ok":true}'; end $$;
create function public.compte_supprimer(p_jeton text, p_passe text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); h text;
begin
  if u is null then return jeu.err('session'); end if; select hash into h from jeu.joueurs where id=u;
  if h is not null then
    if jeu.trop('suppr:'||u,10,'15 minutes') then return jeu.err('Trop d''essais. Attends 15 minutes puis réessaie.'); end if;
    if p_passe is null or octet_length(p_passe)>72 or extensions.crypt(p_passe,h) is distinct from h then return jeu.err('Mot de passe incorrect.'); end if; end if;
  delete from jeu.joueurs where id=u; return '{"ok":true}';
end $$;
create function public.classement() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('joueurs',coalesce(jsonb_agg(to_jsonb(z) order by rang),'[]')) from (
    select row_number() over(order by victoires+victoires_mur desc,bonnes desc,cree) rang,pseudo,perso,victoires,victoires_mur,parties,bonnes,reponses
    from jeu.joueurs where cle is not null and victoires+victoires_mur>0 order by victoires+victoires_mur desc,bonnes desc,cree limit 50) z $$;

-- ---------- parties ----------
create function jeu.moi(p jeu.parties, u uuid) returns jsonb language plpgsql stable set search_path='' as $$
declare s text:=p.etat->'mur'->>'solo'; pr jsonb:=null; m jsonb:=p.secret->'prive'; rp jsonb:=p.secret->'reponses'; mes jsonb;
begin
  select coalesce(jsonb_agg(key),'[]') into mes from jsonb_each_text(coalesce(p.secret->'proprio','{}')) where value=u::text;
  if p.phase in ('mur_question','mur_suspense') then
    pr:=jsonb_build_object('reponses',(select coalesce(jsonb_object_agg(key,value->'c'),'{}') from jsonb_each(rp) where mes ? key));
    if s is not null and mes ? s then
      pr:=pr||jsonb_build_object('masque',coalesce(m->'masque','[]'));
      if m ? 'public' then pr:=pr||jsonb_build_object('public',(select jsonb_agg((select count(*) from jsonb_each(rp) z where z.key<>s and (z.value->>'c')::int=i)) from generate_series(0,3) i)); end if;
      if m ? 'ami' then pr:=pr||jsonb_build_object('ami',jsonb_build_object('siege',m->>'ami','c',rp->(m->>'ami')->'c')); end if;
    end if;
  end if;
  return jsonb_build_object('sieges',mes,'hote',p.hote is not null and p.hote=u,'prive',pr);
end $$;
create function jeu.reponse(p jeu.parties, u uuid) returns jsonb language sql stable set search_path='' as $$ select jeu.vue(p)||jsonb_build_object('moi',jeu.moi(p,u)) $$;
create function jeu.siege_hote(p jeu.parties) returns jsonb language sql stable set search_path='' as
$$ select to_jsonb((select x->>'id' from jsonb_array_elements(p.etat->'j') x where p.secret->'proprio'->>(x->>'id')=p.hote::text and not coalesce((x->>'local')::boolean,false) limit 1)) $$;
create function jeu.assoit(p jeu.parties, u uuid, nom text, perso jsonb, junior boolean, loc boolean) returns jeu.parties language plpgsql set search_path='' as $$
declare s text; n int:=coalesce((p.secret->>'num')::int,0)+1; nm text:=trim(nom); k int:=2;
begin
  while exists(select 1 from jsonb_array_elements(p.etat->'j') x where jeu.cle(x->>'nom')=jeu.cle(nm)) loop nm:=left(trim(nom),12)||' '||k; k:=k+1; end loop;
  s:='j'||n; p.secret:=jsonb_set(p.secret||jsonb_build_object('num',n),array['proprio',s],to_jsonb(u::text));
  p.etat:=jsonb_set(p.etat,'{j}',(p.etat->'j')||jsonb_build_array(jsonb_build_object('id',s,'nom',nm,'p',perso,'etat',0,'vivant',true,'junior',coalesce(junior,false),'local',loc)));
  return p;
end $$;
create function jeu.options(o jsonb) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('temps',case when o->>'temps' in ('10','20','30') then (o->>'temps')::int else 20 end,'rythme',case when o->>'rythme'='rapide' then 'rapide' else 'classique' end,'piece',coalesce(o->>'piece','true')<>'false') $$;

create function public.partie_creer(p_jeton text, p_mode text default 'coups', p_options jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); c text; p jeu.parties; al text:='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int; b bytea; r jeu.joueurs;
begin
  if u is null then return jeu.err('session'); end if;
  if jeu.trop('partie:'||u,30,'1 hour') then return jeu.err('Trop de parties créées. Réessaie dans un moment.'); end if;
  delete from jeu.parties where maj<now()-interval '18 hours'; delete from jeu.sessions where expire<now(); delete from jeu.joueurs where cle is null and vu<now()-interval '30 days';
  loop b:=extensions.gen_random_bytes(5); c:=''; for i in 0..4 loop c:=c||substr(al,1+get_byte(b,i)%32,1); end loop; exit when not exists(select 1 from jeu.parties where code=c); end loop;
  select * into r from jeu.joueurs where id=u;
  p.code:=c; p.hote:=u; p.phase:='salon'; p.version:=1; p.debut:=now(); p.maj:=now(); p.vues:='{}';
  p.etat:=jsonb_build_object('mode',case when p_mode='mur' then 'mur' else 'coups' end,'opt',jeu.options(p_options),'j','[]'::jsonb); p.secret:='{"proprio":{}}';
  p:=jeu.assoit(p,u,r.pseudo,r.perso,false,false); p.etat:=p.etat||jsonb_build_object('hote','j1');
  insert into jeu.parties select (p).*; return jeu.reponse(p,u);
end $$;
create function public.partie_rejoindre(p_jeton text, p_code text, p_ecran boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p jeu.parties; r jeu.joueurs;
begin
  if jeu.trop('code:'||jeu.ip(),400,'10 minutes') then return jeu.err('Trop d''essais. Attends un peu puis réessaie.'); end if;
  if u is null and not p_ecran then return jeu.err('session'); end if;
  select * into p from jeu.parties where code=upper(trim(p_code)) for update;
  if not found then return jeu.err('Aucune partie avec ce code. Vérifie les 5 caractères.'); end if;
  if p_ecran or p.phase<>'salon' or exists(select 1 from jsonb_each_text(p.secret->'proprio') where value=u::text) then return jeu.reponse(p,u); end if;
  if jsonb_array_length(p.etat->'j')>=100 then return jeu.err('La partie est complète : 100 joueurs !'); end if;
  select * into r from jeu.joueurs where id=u; p:=jeu.assoit(p,u,r.pseudo,r.perso,false,false); p:=jeu.garde(p); return jeu.reponse(p,u);
end $$;
create function public.partie_lire(p_code text, p_jeton text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p jeu.parties; n uuid;
begin
  if u is not null then update jeu.joueurs set vu=now() where id=u and vu<now()-interval '8 seconds'; end if;
  select * into p from jeu.parties where code=upper(p_code); if not found then return jeu.err('fini'); end if;
  if u is not null and p.hote is distinct from u and p.secret->'proprio' @? '$.*' and not exists(select 1 from jeu.joueurs where id=p.hote and vu>now()-interval '50 seconds')
     and exists(select 1 from jsonb_each_text(p.secret->'proprio') where value=u::text) then -- l'hôte a disparu : un joueur présent prend le relais
    select * into p from jeu.parties where code=upper(p_code) for update; p.hote:=u; p.etat:=p.etat||jsonb_build_object('hote',jeu.siege_hote(p)); p:=jeu.garde(p);
  end if;
  return jeu.reponse(p,u);
end $$;
-- n'importe quel téléphone peut faire avancer la partie, mais seulement une fois le temps écoulé
create function public.partie_avancer(p_code text, p_jeton text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare p jeu.parties; begin
  select * into p from jeu.parties where code=upper(p_code) for update; if not found then return jeu.err('fini'); end if;
  if p.fin is not null and clock_timestamp()>=p.fin and not coalesce((p.etat->>'pause')::boolean,false) then p:=jeu.garde(jeu.suite(p)); end if;
  return jeu.reponse(p,jeu.qui(p_jeton));
end $$;
create function public.partie_action(p_jeton text, p_code text, p_quoi text, p_a jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p jeu.parties; s text:=p_a->>'siege'; mien boolean; chef boolean; c int; t int; e jsonb; x text; av boolean; r jeu.joueurs; k text;
begin
  if u is null then return jeu.err('session'); end if;
  select * into p from jeu.parties where code=upper(p_code) for update; if not found then return jeu.err('fini'); end if;
  e:=p.etat; chef:=p.hote=u; mien:=coalesce(p.secret->'proprio'->>s=u::text,false);
  if coalesce((e->>'pause')::boolean,false) and p_quoi not in ('reprise','quitter') then return jeu.reponse(p,u); end if;
  if p_quoi='repondre' then
    c:=(p_a->>'c')::int; if c is null or c<0 or c>3 or not mien or p.fin is null or clock_timestamp()>p.fin+interval '900 milliseconds' then return jeu.reponse(p,u); end if;
    if p.phase='question' and e->>'actif'=s and jsonb_typeof(e->'choix')='null' then
      p.etat:=e||jsonb_build_object('choix',c);
      if coalesce((e->>'finale')::boolean,false) then
        t:=greatest(0,floor(extract(epoch from clock_timestamp()-p.debut)*1000)-500-(e->'q'->>'duree')::int);
        p.etat:=jsonb_set(p.etat,array['chronos',s],to_jsonb(greatest(0,(e->'chronos'->>s)::int-t))); p.phase:='suspense'; p:=jeu.suite(p);
      else p:=jeu.va(p,'suspense',case when jsonb_typeof(e->'duel')='object' then 3000 else 1100 end); end if;
      p:=jeu.garde(p);
    elsif p.phase='mur_question' and not (p.secret->'reponses' ? s) and p_a->>'q'=e->'q'->>'id' and not (s=e->'mur'->>'solo' and coalesce(p.secret->'prive'->'masque','[]') @> to_jsonb(c)) then
      p.secret:=jsonb_set(p.secret,array['reponses',s],jsonb_build_object('c',c,'t',greatest(0,floor(extract(epoch from clock_timestamp()-p.debut)*1000))));
      p.etat:=jsonb_set(e,'{repondu}',(e->'repondu')||to_jsonb(s)); av:=false;
      if s=e->'mur'->>'solo' then p.etat:=jsonb_set(p.etat,'{mur,solo_pret}','true'); p.fin:=least(p.fin,clock_timestamp()+interval '8 seconds'); end if;
      if p.secret->'reponses' ? (e->'mur'->>'solo') and not exists(select 1 from unnest(jeu.mur(e)) y where not (p.secret->'reponses' ? y) and not coalesce((jeu.j(e,y)->>'parti')::boolean,false)) then
        p:=jeu.va(p,'mur_suspense',3000); av:=true; end if;
      c:=jsonb_array_length(p.etat->'repondu');
      if av or s=e->'mur'->>'solo' or jsonb_array_length(e->'j')<=16 or c%5=0 then p:=jeu.garde(p); -- évite d'inonder tout le monde à 100 joueurs
      else update jeu.parties set etat=p.etat,secret=p.secret,fin=p.fin,maj=now() where code=p.code; end if;
    end if;
  elsif p_quoi='adversaire' then
    if p.phase='adversaire' and mien and e->>'actif'=s and p_a->>'cible'=any(jeu.vivants(e)) and p_a->>'cible'<>s then
      p.etat:=jsonb_set(e,'{duel,contre}',p_a->'cible'); p:=jeu.garde(jeu.suite(p)); end if;
  elsif p_quoi='theme' then
    if p.phase='theme' and mien and e->>'actif'=s and exists(select 1 from jeu.themes where id=(p_a->>'t')::int) and not (e->'pris' ? (p_a->>'t')) then
      p.etat:=jsonb_set(e,'{duel,theme}',to_jsonb((p_a->>'t')::int)); p:=jeu.garde(jeu.suite(p)); end if;
  elsif p_quoi='joker' then
    k:=p_a->>'k';
    if p.phase='mur_question' and mien and s=e->'mur'->>'solo' and not (p.secret->'reponses' ? s) and k in ('moitie','public','ami','changer','chance') and coalesce((e->'mur'->'jokers'->>k)::boolean,false) then
      if k='ami' and (p_a->>'cible' is null or jeu.j(e,p_a->>'cible') is null or p_a->>'cible'=s) then return jeu.reponse(p,u); end if;
      p.etat:=jsonb_set(jsonb_set(e,array['mur','jokers',k],'false'),'{mur,joker}',to_jsonb(k)); p.fin:=p.fin+interval '10 seconds';
      if k='moitie' then p.secret:=jsonb_set(p.secret,'{prive,masque}',(select jsonb_agg(i) from (select i from generate_series(0,3) i where i<>(p.secret->>'bonne')::int and not coalesce(p.secret->'prive'->'masque','[]') @> to_jsonb(i) order by random() limit 2) z));
      elsif k='public' then p.secret:=jsonb_set(p.secret,'{prive,public}','true');
      elsif k='ami' then p.secret:=jsonb_set(p.secret,'{prive,ami}',p_a->'cible');
      elsif k='chance' then p.etat:=jsonb_set(p.etat,'{mur,chance}','true');
      else p.etat:=jsonb_set(p.etat,'{mur,n}',to_jsonb((e->'mur'->>'n')::int-1)); av:=(e->'mur'->>'chance')::boolean; p:=jeu.mur_q(p); p.etat:=jsonb_set(jsonb_set(p.etat,'{mur,joker}','"changer"'),'{mur,chance}',to_jsonb(av)); end if;
      p:=jeu.garde(p);
    end if;
  elsif p_quoi='local' then -- quelqu'un sans téléphone joue sur celui-ci
    if p.phase<>'salon' then return jeu.reponse(p,u); end if; x:=jeu.pseudo_ok(p_a->>'nom'); if x is not null then return jeu.err(x); end if;
    if (select count(*) from jsonb_each_text(p.secret->'proprio') where value=u::text)>=12 or jsonb_array_length(e->'j')>=100 then return jeu.err('Trop de joueurs sur ce téléphone.'); end if;
    p:=jeu.garde(jeu.assoit(p,u,p_a->>'nom',jeu.perso_ok(p_a->'perso'),(p_a->>'junior')='true',true));
  elsif p_quoi='retirer' then
    if p.phase='salon' and (chef or mien) then
      p.etat:=jsonb_set(e,'{j}',(select coalesce(jsonb_agg(y),'[]') from jsonb_array_elements(e->'j') y where y->>'id'<>s)); p.secret:=p.secret #- array['proprio',s]; p:=jeu.garde(p);
    elsif chef and p.phase<>'fin' then p:=jeu.part(p,s); p:=jeu.garde(p); end if;
  elsif p_quoi='quitter' then
    if p.phase in ('salon','fin') then
      p.etat:=jsonb_set(e,'{j}',case when p.phase='fin' then e->'j' else (select coalesce(jsonb_agg(y),'[]') from jsonb_array_elements(e->'j') y where p.secret->'proprio'->>(y->>'id')<>u::text) end);
      if p.phase='fin' then for x in select key from jsonb_each_text(p.secret->'proprio') where value=u::text loop p.etat:=jeu.mj(p.etat,x,'{"parti":true}'); end loop;
      else p.secret:=jsonb_set(p.secret,'{proprio}',(select coalesce(jsonb_object_agg(key,value),'{}') from jsonb_each_text(p.secret->'proprio') where value<>u::text)); end if;
    else for x in select key from jsonb_each_text(p.secret->'proprio') where value=u::text loop p:=jeu.part(p,x); end loop; end if;
    if chef then select (value)::uuid into p.hote from jsonb_each_text(p.secret->'proprio') join jeu.joueurs q on q.id=value::uuid where value<>u::text order by q.vu desc limit 1;
      p.etat:=p.etat||jsonb_build_object('hote',jeu.siege_hote(p)); end if;
    if p.hote is null then delete from jeu.parties where code=p.code; else p:=jeu.garde(p); end if;
    return '{"ok":true}';
  elsif not chef then return jeu.reponse(p,u);
  elsif p_quoi='options' and p.phase='salon' then
    p.etat:=e||jsonb_build_object('mode',case when p_a->>'mode'='mur' then 'mur' else 'coups' end,'opt',jeu.options(p_a)); p:=jeu.garde(p);
  elsif p_quoi='passer' and p.phase in ('generique','accueil','mur_intro','finale_intro') then p:=jeu.garde(jeu.suite(p));
  elsif p_quoi='pause' and p.fin is not null and not coalesce((e->>'pause')::boolean,false) then
    p.secret:=p.secret||jsonb_build_object('reste',greatest(1500,extract(epoch from p.fin-clock_timestamp())*1000)::int,'ecoule',(extract(epoch from clock_timestamp()-p.debut)*1000)::bigint); p.etat:=e||'{"pause":true}'; p.fin:=null; p:=jeu.garde(p);
  elsif p_quoi='reprise' and coalesce((e->>'pause')::boolean,false) then
    p.fin:=clock_timestamp()+(p.secret->>'reste')::int*interval '1 millisecond'; p.debut:=clock_timestamp()-(p.secret->>'ecoule')::bigint*interval '1 millisecond'; p.etat:=e||'{"pause":false}'; p:=jeu.garde(p);
  elsif p_quoi='lancer' and p.phase='salon' then
    if jsonb_array_length(e->'j')<2 then return jeu.err('Il faut au moins 2 joueurs.'); end if;
    t:=floor(random()*9)::int;
    p.etat:=jsonb_build_object('mode',e->'mode','opt',e->'opt','hote',e->'hote','gene',t,'nb',0,'tour',-1,'pris','{}'::jsonb,'sorties','[]'::jsonb,'finale',false,'duel',null,'adieu',null,'actif',null,'q',null,'choix',null,'pause',false,
      'j',(select jsonb_agg((y-'tombe_a'-'parti')||'{"etat":0,"vivant":true}' order by random()) from jsonb_array_elements(e->'j') y));
    p.secret:=jsonb_build_object('proprio',p.secret->'proprio','num',p.secret->'num','dernier',p.secret->'dernier','score','{}'::jsonb,'cats','[]'::jsonb,'reponses','{}'::jsonb,'prive','{}'::jsonb);
    if e->>'mode'='mur' then
      select y->>'id' into x from jsonb_array_elements(e->'j') y order by (y->>'id'=coalesce(p.secret->>'dernier','')),random() limit 1;
      p.secret:=p.secret||jsonb_build_object('dernier',x);
      p.etat:=p.etat||jsonb_build_object('mur',jsonb_build_object('solo',x,'n',0,'gains',0,'joker',null,'chance',false,'seconde',false,'solo_pret',false,'tombes','[]'::jsonb,'jokers','{"moitie":true,"public":true,"ami":true,"changer":true,"chance":true}'::jsonb));
    end if;
    p:=jeu.garde(jeu.va(p,'generique',(array[15715,23700,19350,17200,21800,21200,16900,19750,22150])[t+1]+200));
  elsif p_quoi='rejouer' and p.phase='fin' then
    p.etat:=jsonb_build_object('mode',e->'mode','opt',e->'opt','j',(select coalesce(jsonb_agg((y-'tombe_a')||'{"etat":0,"vivant":true}'),'[]') from jsonb_array_elements(e->'j') y where not coalesce((y->>'parti')::boolean,false)));
    p.secret:=p.secret||jsonb_build_object('proprio',(select coalesce(jsonb_object_agg(key,value),'{}') from jsonb_each_text(p.secret->'proprio') where jeu.j(p.etat,key) is not null));
    p.etat:=p.etat||jsonb_build_object('hote',jeu.siege_hote(p)); p:=jeu.garde(jeu.va(p,'salon',null));
  end if;
  return jeu.reponse(p,u);
end $$;
-- un joueur quitte en pleine partie : on n'attend plus après lui
create function jeu.part(p jeu.parties, s text) returns jeu.parties language plpgsql set search_path='' as $$
begin
  if jeu.j(p.etat,s) is null then return p; end if; p.etat:=jeu.mj(p.etat,s,'{"parti":true}');
  if p.fin is not null and p.phase in ('question','adversaire','theme','mur_question') and (p.etat->>'actif'=s) then p.fin:=least(p.fin,clock_timestamp()+interval '1 second'); end if;
  return p;
end $$;

-- ---------- droits : rien par défaut, puis uniquement les fonctions publiques ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure n, ns.nspname from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname='jeu' or (ns.nspname='public' and p.proname ~ '^(compte_|invite_|profil_|partie_|classement)') loop
    execute format('revoke all on function %s from public',f.n);
    execute format('revoke all on function %s from anon, authenticated',f.n);
    if f.nspname='public' then execute format('grant execute on function %s to anon',f.n); end if;
  end loop; end $$;
-- temps réel : les joueurs écoutent leur partie, personne ne peut émettre à la place du serveur
create policy "ecouter une partie" on realtime.messages for select to anon using (realtime.messages.extension='broadcast' and realtime.topic() ~ '^p:[A-Z0-9]{5}$');
