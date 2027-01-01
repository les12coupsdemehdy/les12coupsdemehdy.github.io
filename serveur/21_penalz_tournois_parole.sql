-- PENALZ : tournois à 16 et 32, tournois à date fixe, club obligatoire, 4 nouveaux clubs, 45 secondes pour jouer, nouveaux objets,
-- et discussion pendant les matchs (aussi pour CALIPSO).
-- À lancer après 20_penalz_reparation_nouvel_an.sql.
-- ---------- la discussion : une seule boîte pour tous les jeux à code ----------
create table jeu.paroles(id bigint generated always as identity primary key, code text not null, siege text not null, joueur uuid references jeu.joueurs on delete cascade, nom text not null, txt text not null, ms int, son text, quand timestamptz not null default now());
create index on jeu.paroles(code,id); create index on jeu.paroles(quand); create index on jeu.paroles(joueur); alter table jeu.paroles enable row level security; revoke all on jeu.paroles from public,anon,authenticated;
create function penalz.ouvert_a_tous(t penalz.tournois) returns boolean language sql immutable set search_path='' as $$ select t.genre='enligne' or t.genre='rdv' and coalesce((t.etat->>'public')::boolean,false) $$;
-- où est-on, qui parle, et joue-t-on avec des inconnus ?
create function jeu.place(u uuid, c text, out siege text, out nom text, out inconnus boolean) language plpgsql stable set search_path='' as $$
declare p penalz.parties; t penalz.tournois; z zigu.parties; s int; begin inconnus:=false;
  select * into p from penalz.parties where code=c; if found then s:=penalz.siege(p,u); if s is null or p.genre='bot' then return; end if; siege:=s; nom:=p.etat->'j'->s->>'nom'; inconnus:=p.genre='classe' or exists(select 1 from penalz.tournois x where x.code=p.tournoi and penalz.ouvert_a_tous(x)); return; end if;
  select * into t from penalz.tournois where code=c; if found then s:=(t.secret->'j'->>u::text)::int; if s is null then return; end if; siege:=s; nom:=t.etat->'j'->s->>'nom'; inconnus:=penalz.ouvert_a_tous(t); return; end if;
  select * into z from zigu.parties where code=c; if found then s:=zigu.siege(z,u); if s is null then return; end if; siege:=s; nom:=z.etat->'j'->s->>'nom'; end if; end $$;
create function public.parole_dire(p_jeton text, p_code text, p_t text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); l record; c text:=upper(p_code); m text:=trim(regexp_replace(coalesce(p_t,''),'\s+',' ','g')); f text; r jeu.paroles; j jsonb; begin
  if u is null then return jeu.err('session'); end if; if m='' then return jeu.err('Message vide.'); end if; if char_length(m)>120 then return jeu.err('120 caractères maximum.'); end if;
  select * into l from jeu.place(u,c); if l.siege is null then return jeu.err('Seuls les joueurs de la partie peuvent écrire.'); end if;
  if jeu.trop('msg:'||u,8,'10 seconds') then return jeu.err('Doucement ! Attends quelques secondes.'); end if; f:=jeu.plat(m);
  if l.inconnus and (m ~* '(https?:|www\.|@|[a-z0-9-]+\.(com|fr|net|org|gg|io|me|tv|be|ch|app|link|co|ly)\M)' or char_length(regexp_replace(m,'[^0-9]','','g'))>=8) then return jeu.err('En ligne, pas de lien, d''adresse ni de numéro de téléphone.'); end if;
  if f ~ ' (connards?|connasses?|salopes?|encules?|putes?|nazis?|hitler|negres?|bougnoules?|pedophiles?|niques?) ' or l.inconnus and f ~ ' (fdp|ntm|pd|pedes?|tapettes?|batards?|enfoires?|suicide toi|sales? (noirs?|arabes?|juifs?|blancs?)) ' then return jeu.err('Reste sympa !'); end if;
  if random()<.02 then delete from jeu.paroles where quand<now()-interval '2 days'; end if;
  insert into jeu.paroles(code,siege,joueur,nom,txt) values(c,l.siege,u,coalesce(l.nom,'Joueur'),m) returning * into r; j:=jsonb_build_object('id',r.id,'s',r.siege,'nom',r.nom,'txt',r.txt);
  perform realtime.send(j,'tchat','p:'||c,true); return jsonb_build_object('m',j); end $$;
-- un vocal de 8 secondes au plus, seulement entre gens qui se connaissent
create function public.parole_vocal(p_jeton text, p_code text, p_son text, p_ms int) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); l record; c text:=upper(p_code); r jeu.paroles; j jsonb; begin
  if u is null then return jeu.err('session'); end if; select * into l from jeu.place(u,c); if l.siege is null then return jeu.err('Seuls les joueurs de la partie peuvent parler.'); end if; if l.inconnus then return jeu.err('Les vocaux marchent seulement entre amis.'); end if;
  if p_ms is null or p_ms not between 300 and 8600 or p_son is null or char_length(p_son) not between 100 and 95000 or p_son !~ '^[A-Za-z0-9+/]+=*$' then return jeu.err('Ce vocal ne passe pas. Réessaie.'); end if;
  if jeu.trop('voc:'||u,6,'1 minute') then return jeu.err('Doucement ! Attends un peu avant le prochain vocal.'); end if; update jeu.paroles set son=null where son is not null and quand<now()-interval '1 hour';
  insert into jeu.paroles(code,siege,joueur,nom,txt,ms,son) values(c,l.siege,u,coalesce(l.nom,'Joueur'),'Vocal',p_ms,p_son) returning * into r; j:=jsonb_build_object('id',r.id,'s',r.siege,'nom',r.nom,'txt',r.txt,'ms',r.ms);
  perform realtime.send(j,'tchat','p:'||c,true); return jsonb_build_object('m',j); end $$;
create function public.parole_lire(p_code text, p_depuis bigint default 0) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('l',coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',id,'s',siege,'nom',nom,'txt',txt,'ms',ms)) order by id),'[]')) from (select * from jeu.paroles where code=upper(p_code) and id>coalesce(p_depuis,0) and quand>now()-interval '1 day' order by id desc limit 60) z $$;
create function public.parole_ecouter(p_code text, p_id bigint) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce((select jsonb_build_object('son',son) from jeu.paroles where id=p_id and code=upper(p_code) and son is not null),jeu.err('Ce vocal a été effacé.')) $$;
-- ---------- tournois à 4, 8, 16 ou 32 ----------
create function penalz.taille(a jsonb) returns int language sql immutable set search_path='' as $$ select case when a->>'taille' in ('8','16','32') then (a->>'taille')::int else 4 end $$;
-- la récompense des très gros tournois demande au moins 4 vrais joueurs : sinon elle vaut celle d'un tournoi à 8
create function penalz.palier(t penalz.tournois) returns int language sql immutable set search_path='' as $$ select case when (t.etat->>'taille')::int>8 and (select count(*) from jsonb_object_keys(t.secret->'j'))<4 then 8 else (t.etat->>'taille')::int end $$;
do $$ declare a text; f text; begin
  a:=pg_get_functiondef('public.pz_creer(text,text,jsonb)'::regprocedure); f:=replace(a,'case when p_a->>''taille''=''8'' then 8 else 4 end','penalz.taille(p_a)');
  f:=replace(f,'now()+interval ''40 seconds''','now()+case when n>8 then interval ''75 seconds'' else interval ''40 seconds'' end');
  f:=replace(f,'  if p_quoi=''bot'' then','  if (select club from penalz.joueurs where joueur=u) is null then return jeu.err(''Choisis d''''abord ton club.''); end if;'||E'\n'||'  if p_quoi=''bot'' then');
  if f=a or f like '%=''8''%' or f not like '%75 seconds%' or f not like '%abord ton club%' then raise exception 'pz_creer'; end if; execute f;
  a:=pg_get_functiondef('public.pz_rejoindre(text,text)'::regprocedure); f:=replace(a,'perform penalz.moi(u); if jeu.trop(','perform penalz.moi(u); if (select club from penalz.joueurs where joueur=u) is null then return jeu.err(''Choisis d''''abord ton club.''); end if; if jeu.trop('); if f=a then raise exception 'pz_rejoindre'; end if; execute f;
  a:=pg_get_functiondef('public.pz_chercher(text)'::regprocedure); f:=replace(a,'perform penalz.moi(u); perform pg_advisory','perform penalz.moi(u); if (select club from penalz.joueurs where joueur=u) is null then return jeu.err(''Choisis d''''abord ton club.''); end if; perform pg_advisory'); if f=a then raise exception 'pz_chercher'; end if; execute f;
  -- on change de club, on n'en sort plus
  a:=pg_get_functiondef('public.pz_club(text,text,jsonb)'::regprocedure); f:=regexp_replace(a,'elsif p_quoi=''quitter'' then .*?return ''\{"aucun":true\}''; end if;','elsif p_quoi=''quitter'' then return jeu.err(''Il faut toujours un club pour jouer. Choisis-en un autre à la place.''); end if;'); if f=a or f not like '%toujours un club%' then raise exception 'pz_club'; end if; execute f;
  a:=pg_get_functiondef('penalz.tcase(penalz.tournois,integer,integer,integer,jsonb)'::regprocedure);
  f:=replace(a,'pieces=pieces+(e->>''taille'')::int*40,packs=packs||case when (e->>''taille'')::int=8 then jsonb_build_object(''legende'',coalesce((packs->>''legende'')::int,0)+1)','pieces=pieces+penalz.palier(t)*40,packs=packs||case when penalz.palier(t)>=8 then jsonb_build_object(''legende'',coalesce((packs->>''legende'')::int,0)+case penalz.palier(t) when 32 then 3 when 16 then 2 else 1 end)');
  f:=replace(f,'pieces=pieces+(e->>''taille'')::int*10','pieces=pieces+penalz.palier(t)*10'); if f=a or f like '%taille%' then raise exception 'tcase'; end if; execute f;
end $$;
-- deux bots du même tournoi n'ont jamais le même nom
do $$ declare a text; f text; begin a:=pg_get_functiondef('penalz.tdepart(penalz.tournois)'::regprocedure); f:=replace(a,'loop e:=jsonb_set(e,''{j}'',(e->''j'')||penalz.robot(1+floor(random()*3)::int)); end loop;','loop b:=penalz.robot(1+floor(random()*3)::int); i:=coalesce(i,0)+1; if i<400 and exists(select 1 from jsonb_array_elements(e->''j'') x where x->>''nom''=b->>''nom'') then continue; end if; e:=jsonb_set(e,''{j}'',(e->''j'')||b); end loop;'); f:=replace(f,'q int; i int; begin','q int; i int; b jsonb; begin'); if f=a or f not like '%b jsonb%' or f not like '%continue%' then raise exception 'tdepart'; end if; execute f; end $$;
do $$ declare f regprocedure; begin
  foreach f in array array['jeu.place(uuid,text)','penalz.ouvert_a_tous(penalz.tournois)','penalz.taille(jsonb)','penalz.palier(penalz.tournois)','penalz.robot(integer)','public.parole_dire(text,text,text)','public.parole_vocal(text,text,text,int)','public.parole_lire(text,bigint)','public.parole_ecouter(text,bigint)']::regprocedure[] loop execute format('revoke all on function %s from public, anon, authenticated',f); end loop;
  grant execute on function public.parole_dire(text,text,text),public.parole_vocal(text,text,text,int),public.parole_lire(text,bigint),public.parole_ecouter(text,bigint) to anon; end $$;

-- ---------- 4 nouveaux clubs : 11 au total ----------
insert into penalz.clubs(id,nom,cle,tag,blason,kit,ouvert,rang) select ('c1b00000-0000-4000-8000-'||lpad(r::text,12,'0'))::uuid,upper(f),'club-'||f,g,jsonb_build_object('logo',f),jsonb_build_object('forme',f),true,r from (values(8,'vektor','VKTR'),(9,'divinas','DVNS'),(10,'shadow','SHDW'),(11,'kakaos','KAKA')) v(r,f,g) on conflict do nothing;
create or replace function penalz.stade(u1 uuid, u2 uuid) returns int language sql volatile set search_path='' as $$
  with x as (select c.rang from penalz.joueurs j join penalz.clubs c on c.id=j.club where j.joueur in (u1,u2)), n as (select count(*) t,count(distinct rang) d from x)
  select coalesce((select 251+x.rang from x,n where n.t=2 and n.d=1 or random()<.5 order by random() limit 1),floor(random()*263)::int) $$;
-- ---------- les objets : 10 550, avec un nouveau genre (w : le dos) ----------
create or replace function penalz.genres() returns jsonb language sql immutable set search_path='' as $$ select '{"m":2400,"s":1300,"b":1000,"c":1300,"g":1000,"t":900,"h":30,"a":600,"w":400,"o":1200,"f":400,"d":20}'::jsonb $$;
-- club d'un objet (1 à 11) ou null : même calcul que penalz-objets.js. 2e série : 7 clubs ; 3e série : 11 clubs, les 4 derniers comptent double
create or replace function penalz.objet_club(g text, i int) returns int language sql immutable set search_path='' as $$
  select case when i>=n1 and n%4=3 then case when i<n2 then 1+((n-3)/4)%7 else 1+case when ((n-3)/4)%15<11 then ((n-3)/4)%15 else ((n-3)/4)%15-4 end end end from (select n1,n2,case when i%10<5 then d*5+i%10 when i%10<8 then d*3+i%10-5 else d end n from (select n1,n2,i/10-case when i<n2 then n1 else n2 end/10 d from (select
    ('{"m":70,"s":40,"b":30,"c":40,"g":40,"t":40,"h":30,"a":30,"o":50,"f":20,"d":20,"w":10}'::jsonb->>g)::int n1,('{"m":900,"s":500,"b":400,"c":500,"g":400,"t":240,"h":30,"a":120,"o":400,"f":120,"d":20,"w":10}'::jsonb->>g)::int n2) a) b) c $$;
create or replace function penalz.robot(niv int) returns jsonb language plpgsql set search_path='' as $$
declare t jsonb:='{}'; k text; n int; c penalz.clubs; begin
  for k,n in select key,value::text::int from jsonb_each(penalz.genres()) loop t:=t||jsonb_build_object(k,k||case when k='w' and random()<.5 then 0 else floor(random()*n)::int end); end loop; select * into c from penalz.clubs order by random() limit 1;
  return jsonb_build_object('bot',greatest(1,least(3,niv)),'nom','Bot '||(array['Rocco','Zoé','Malik','Nina','Enzo','Lina','Tony','Kenza','Diego','Yuki','Sacha','Moussa','Ines','Tom','Aya','Luca','Maya','Ibra','Lou','Nils','Salma','Hugo','Anouk','Kenji','Lola','Samir','Eva','Bruno','Chloé','Omar','Jade','Milo','Rita','Yanis','Nora','Pablo','Zélie','Idris','Alma','Victor','Suki','Marco'])[1+floor(random()*42)::int],
    'club',jsonb_build_object('id',c.id,'nom',c.nom,'tag',c.tag,'blason',c.blason,'kit',c.kit),'T',t||jsonb_build_object('peau',floor(random()*10)::int,'tif',floor(random()*15)::int,'num',1+floor(random()*99)::int,'club',random()<.85)); end $$;
-- ---------- 45 secondes sans jouer : défaite ----------
create or replace function penalz.delai(g text) returns interval language sql immutable set search_path='' as $$ select case g when 'bot' then interval '15 minutes' else interval '45 seconds' end $$;
create or replace function penalz.tire(p penalz.parties, retard boolean) returns penalz.parties language plpgsql set search_path='' as $$
declare e jsonb:=p.etat; n int:=(e->>'n')::int; t int:=((e->>'premier')::int+n)%2; i int; c jsonb; z int; k int; g int; r text; w int; x0 boolean; x1 boolean; begin
  for i in 0..1 loop if e->'j'->i ? 'bot' and not (e->'pret'->>i)::boolean then p:=penalz.choisit(p,i,penalz.bot_choix(p,i)); end if; end loop; e:=p.etat; x0:=not (e->'pret'->>0)::boolean; x1:=not (e->'pret'->>1)::boolean;
  if x0 or x1 then
    if not retard then return p; end if;
    if p.genre<>'bot' then
      -- personne n'a joué : match nul, sauf en tournoi où il faut un vainqueur
      if x0 and x1 and p.tournoi is null then p.etat:=e||'{"phase":"fin","nul":true,"gagnant":null,"abandon":true,"inactif":2}'; p.fin:=null; p.secret:='{}'; return p; end if;
      w:=case when x0 and x1 then floor(random()*2)::int when x0 then 1 else 0 end; p.etat:=e||jsonb_build_object('abandon',true,'inactif',case when x0 and x1 then 2 when x0 then 0 else 1 end); return penalz.finit(p,w); end if;
    for i in 0..1 loop if not (e->'pret'->>i)::boolean then p:=penalz.choisit(p,i,case when i=t then jsonb_build_object('z',floor(random()*5)::int,'g',40) else '{"z":2}'::jsonb end); end if; end loop; end if;
  c:=p.secret->'choix'; z:=(c->(t::text)->>'z')::int; g:=coalesce((c->(t::text)->>'g')::int,50); k:=(c->((1-t)::text)->>'z')::int; r:=penalz.resout(z,k,g);
  e:=e||jsonb_build_object('n',n+1,'tirs',(e->'tirs')||jsonb_build_object('t',t,'z',z,'k',k,'g',g,'r',r),'pret','[false,false]'::jsonb,'debut',extract(epoch from now()+interval '6400 milliseconds')*1000);
  if r='but' then e:=jsonb_set(e,array['score',t::text],to_jsonb((e->'score'->>t)::int+1)); end if;
  p.etat:=e; p.secret:=p.secret-'choix'-'absent'; p.fin:=now()+interval '6400 milliseconds'+penalz.delai(p.genre);
  w:=penalz.gagnant(e); if w is not null then p:=penalz.finit(p,w); end if; return p; end $$;
drop function penalz.parti(penalz.parties,int,jsonb);
-- au premier tir d'un tournoi, le temps d'arriver : 30 secondes de plus, et 2 minutes si le rendez-vous vient de sonner
create or replace function penalz.ouvre(g text, u1 uuid, u2 uuid, bot jsonb default null, t text default null, pl int[] default null) returns penalz.parties language plpgsql set search_path='' as $$
declare p penalz.parties; begin
  if random()<.05 then delete from penalz.parties where maj<now()-interval '1 day'; delete from penalz.tournois where maj<now()-interval '2 days' and not (genre='rdv' and etat->>'phase'='salon' and (etat->>'depart')::float>extract(epoch from now()-interval '1 hour')*1000); end if;
  insert into penalz.parties(code,genre,a,b,tournoi,place,fin,etat) values(penalz.code(),g,u1,u2,t,pl,now()+interval '6 seconds'+penalz.delai(g)+case when g<>'tournoi' then interval '0' when pl[1]=0 and exists(select 1 from penalz.tournois x where x.code=t and x.genre='rdv') then interval '120 seconds' else interval '30 seconds' end,
    penalz.demarre(jsonb_build_object('stade',penalz.stade(u1,u2),'j',jsonb_build_array(penalz.fiche(u1),coalesce(bot,penalz.fiche(u2)))))) returning * into p; return p; end $$;
-- ---------- les tournois sur rendez-vous ----------
create index on penalz.tournois((etat->>'phase')) where genre='rdv';
create function penalz.rdv_ligne(t penalz.tournois, u uuid) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('code',t.code,'titre',t.etat->>'titre','taille',(t.etat->>'taille')::int,'n',jsonb_array_length(t.etat->'j'),'depart',(t.etat->>'depart')::float,'phase',t.etat->>'phase','public',(t.etat->>'public')::boolean,'hote',coalesce((select pseudo from jeu.joueurs where id=t.hote),''),'moi',t.secret->'j' ? u::text,'mien',coalesce(t.hote=u,false)) $$;
create function public.pz_rdv(p_jeton text, p_quoi text default 'liste', p_a jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); t penalz.tournois; ti text:=trim(regexp_replace(coalesce(p_a->>'titre',''),'\s+',' ','g')); q timestamptz; n int:=penalz.taille(p_a); f text; begin
  if u is null then return jeu.err('session'); end if; perform penalz.moi(u);
  if p_quoi='creer' then
    if (select club from penalz.joueurs where joueur=u) is null then return jeu.err('Choisis d''abord ton club.'); end if;
    if coalesce(p_a->>'quand','') !~ '^[0-9]{12,14}$' then return jeu.err('Choisis un jour et une heure.'); end if; q:=to_timestamp((p_a->>'quand')::float/1000);
    if q<now()+interval '4 minutes' then return jeu.err('Choisis une heure dans au moins 5 minutes.'); end if; if q>now()+interval '60 days' then return jeu.err('60 jours à l''avance au maximum.'); end if;
    if ti='' then ti:='Tournoi de '||(select pseudo from jeu.joueurs where id=u); end if; if char_length(ti)>32 then return jeu.err('32 lettres maximum pour le nom.'); end if; f:=jeu.plat(ti);
    if f ~ ' (connards?|connasses?|salopes?|encules?|putes?|nazis?|hitler|negres?|bougnoules?|pedophiles?|niques?|fdp|ntm|pd|pedes?|batards?) ' or ti ~* '(https?:|www\.|@|[a-z0-9-]+\.(com|fr|net|org|gg|io|me|tv|link)\M)' then return jeu.err('Trouve un autre nom pour ton tournoi.'); end if;
    if (select count(*) from penalz.tournois x where x.genre='rdv' and x.hote=u and x.etat->>'phase'='salon')>=3 then return jeu.err('Tu as déjà 3 tournois prévus. Attends qu''un soit joué.'); end if;
    if jeu.trop('pzrdv:'||u,8,'1 day') then return jeu.err('8 tournois par jour au maximum.'); end if;
    insert into penalz.tournois(code,genre,hote,etat,secret) values(penalz.code(),'rdv',u,jsonb_build_object('phase','salon','taille',n,'titre',ti,'public',coalesce(p_a->>'public','true')<>'false','depart',round(extract(epoch from q)*1000),'j',jsonb_build_array(penalz.fiche(u))),jsonb_build_object('j',jsonb_build_object(u::text,0))) returning * into t; return penalz.tpour(t,u);
  elsif p_quoi='annuler' then delete from penalz.tournois x where x.code=upper(p_a->>'code') and x.genre='rdv' and x.hote=u and x.etat->>'phase'='salon' returning * into t; if not found then return jeu.err('Seul l''organisateur peut annuler, avant le début.'); end if;
    perform realtime.send('{"annule":true}'::jsonb,'etat','p:'||t.code,true); return '{"ok":true}'; end if;
  -- un rendez-vous où personne n'est venu s'efface au bout de 30 minutes
  delete from penalz.tournois x where x.genre='rdv' and x.etat->>'phase'='salon' and (x.etat->>'depart')::float<extract(epoch from now()-interval '30 minutes')*1000;
  return jsonb_build_object('t',extract(epoch from now())*1000,'l',(select coalesce(jsonb_agg(l),'[]') from (select penalz.rdv_ligne(x,u) l from penalz.tournois x where x.genre='rdv' and (x.etat->>'phase'='salon' and ((x.etat->>'public')::boolean or x.secret->'j' ? u::text) or x.etat->>'phase'='jeu' and x.secret->'j' ? u::text and x.maj>now()-interval '1 hour') order by (x.etat->>'depart')::float limit 40) z)); end $$;
-- entre deux bots, le score affiché donne enfin raison au vainqueur
do $$ declare a text; f text; begin a:=pg_get_functiondef('penalz.tlance(penalz.tournois,integer,integer)'::regprocedure); f:=regexp_replace(a,'return penalz\.tcase\(t,r,i,case when random\(\)<\.5 then 0 else 1 end,.*?\); end if;','if random()<.5 then return penalz.tcase(t,r,i,0,jsonb_build_array(x,y)); end if; return penalz.tcase(t,r,i,1,jsonb_build_array(y,x)); end if;'); if f=a or f not like '%build_array(y,x)%' then raise exception 'tlance'; end if; execute f; end $$;
do $$ declare a text; f text; begin
  a:=pg_get_functiondef('public.pz_tournoi(text,text,text)'::regprocedure);
  f:=replace(a,'if t.genre=''enligne'' and (t.etat->>''depart'')','if t.genre in (''enligne'',''rdv'') and (t.etat->>''depart'')'); f:=replace(f,'p_quoi=''lancer'' and t.hote=u then','p_quoi=''lancer'' and t.hote=u and t.genre<>''rdv'' then');
  if f=a or f not like '%enligne'',''rdv%' or f not like '%<>''rdv%' then raise exception 'pz_tournoi'; end if; execute f;
  -- au coup d'envoi, chacun joue avec son club et sa tenue du moment
  a:=pg_get_functiondef('penalz.tdepart(penalz.tournois)'::regprocedure); f:=replace(a,' begin'||E'\n',' begin if t.genre=''rdv'' then e:=jsonb_set(e,''{j}'',(select jsonb_agg(penalz.fiche(key::uuid) order by value::int) from jsonb_each_text(t.secret->''j''))); end if;'||E'\n'); if f=a then raise exception 'tdepart rdv'; end if; execute f;
  a:=pg_get_functiondef('public.pz_moi(text)'::regprocedure); f:=replace(a,'''enligne'',(select count(*)','''rdv'',(select coalesce(jsonb_agg(l),''[]'') from (select penalz.rdv_ligne(x,u) l from penalz.tournois x where x.genre=''rdv'' and x.secret->''j'' ? u::text and (x.etat->>''phase''=''salon'' and (x.etat->>''depart'')::float>extract(epoch from now()-interval ''30 minutes'')*1000 or x.etat->>''phase''=''jeu'' and x.maj>now()-interval ''10 minutes'') order by (x.etat->>''depart'')::float limit 3) z),''enligne'',(select count(*)'); if f=a then raise exception 'pz_moi'; end if; execute f;
  a:=pg_get_functiondef('public.pz_tenue(text,jsonb)'::regprocedure); f:=replace(a,'{1,3}$','{1,4}$'); if f=a then raise exception 'pz_tenue'; end if; execute f;
  a:=pg_get_functiondef('public.pz_action(text,text,text,jsonb)'::regprocedure); f:=replace(a,'penalz.ent(p_a->>''i'',258)','penalz.ent(p_a->>''i'',262)'); f:=regexp_replace(f,'elsif p_quoi=''arreter'' .*?return penalz.garde\(p,u\);\s*elsif','elsif'); f:=replace(f,'(p.etat-''gagnant''-''abandon'')','(p.etat-''gagnant''-''abandon''-''inactif''-''nul'')');
  if f=a or f like '%arreter%' or f not like '%262%' or f not like '%inactif%' then raise exception 'pz_action'; end if; execute f; end $$;
do $$ declare f regprocedure; begin
  foreach f in array array['penalz.stade(uuid,uuid)','penalz.genres()','penalz.objet_club(text,integer)','penalz.delai(text)','penalz.tire(penalz.parties,boolean)','penalz.ouvre(text,uuid,uuid,jsonb,text,integer[])','penalz.rdv_ligne(penalz.tournois,uuid)','public.pz_rdv(text,text,jsonb)']::regprocedure[] loop execute format('revoke all on function %s from public, anon, authenticated',f); end loop;
  grant execute on function public.pz_rdv(text,text,jsonb) to anon; end $$;
