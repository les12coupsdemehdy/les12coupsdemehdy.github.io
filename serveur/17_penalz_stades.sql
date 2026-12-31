-- PENALZ : un bon choix du gardien arrête toujours le tir, bonus de frappe parfaite, stades des clubs (252 à 258).
-- À lancer après 16_penalz_clubs.sql.
create or replace function penalz.resout(z int, k int, g int) returns text language sql immutable set search_path='' as $$
  select case when g<12 or g>92 then case when z in (3,4) then 'poteau' else 'dehors' end when z=k then 'arret' else 'but' end $$;
-- même club : on joue chez lui. Sinon, une fois sur deux dans le stade d'un des deux clubs
create or replace function penalz.stade(u1 uuid, u2 uuid) returns int language sql volatile set search_path='' as $$
  with x as (select c.rang from penalz.joueurs j join penalz.clubs c on c.id=j.club where j.joueur in (u1,u2)), n as (select count(*) t,count(distinct rang) d from x)
  select coalesce((select 251+x.rang from x,n where n.t=2 and n.d=1 or random()<.5 order by random() limit 1),floor(random()*259)::int) $$;
do $$ declare f text; a text; begin
  a:=pg_get_functiondef('public.pz_action(text,text,text,jsonb)'::regprocedure); f:=replace(a,'penalz.ent(p_a->>''i'',251)','penalz.ent(p_a->>''i'',258)'); if f=a then raise exception 'pz_action'; end if; execute f;
  a:=pg_get_functiondef('penalz.bot_choix(penalz.parties,int)'::regprocedure); f:=replace(a,'array[0,.22,.45]','array[0,.16,.34]'); if f=a then raise exception 'bot_choix'; end if; execute f;
  -- chaque but dans le doré rapporte 5 pièces, quand le match rapporte des pièces
  a:=pg_get_functiondef('penalz.paye(uuid,boolean,text,uuid,jsonb,int)'::regprocedure);
  f:=replace(replace(replace(a,'ar int; k text;','ar int; pf int:=0; k text;'),'  update penalz.joueurs set tirs=tirs+ti','  if pi>0 then select count(*) into pf from jsonb_array_elements(e->''tirs'') x where (x->>''t'')::int=s and x->>''r''=''but'' and (x->>''g'')::int between 66 and 74; pi:=pi+5*pf; end if;'||chr(10)||'  update penalz.joueurs set tirs=tirs+ti'),'''deja'',coalesce(deja,false)','''deja'',coalesce(deja,false),''parfaits'',pf');
  if f=a or f not like '%parfaits%' or f not like '%5*pf%' then raise exception 'paye'; end if; execute f; end $$;
-- ---------- prendre son temps ----------
-- entre amis et contre l'ordi : pas de chrono. En ligne : 45 s, en tournoi : 60 s
create function penalz.delai(g text) returns interval language sql immutable set search_path='' as $$ select case g when 'classe' then interval '45 seconds' when 'tournoi' then interval '60 seconds' else interval '15 minutes' end $$;
-- être lent ne fait plus jamais perdre : il faut avoir raté deux choix de suite ET ne plus avoir le jeu ouvert
create function penalz.parti(p penalz.parties, i int, ab jsonb) returns boolean language sql stable set search_path='' as $$
  select (ab->>i)::int>=2 and not p.etat->'j'->i ? 'bot' and not exists(select 1 from penalz.joueurs where joueur=case when i=0 then p.a else p.b end and vu>now()-interval '40 seconds') $$;
do $$ declare f text; a text; begin
  a:=pg_get_functiondef('penalz.tire(penalz.parties,boolean)'::regprocedure);
  f:=replace(a,'now()+case when p.genre=''bot'' then interval ''100 seconds'' else interval ''18400 milliseconds'' end','now()+interval ''6400 milliseconds''+penalz.delai(p.genre)');
  f:=replace(replace(f,'(ab->>0)::int>=2','penalz.parti(p,0,ab)'),'(ab->>1)::int>=2','penalz.parti(p,1,ab)');
  f:=replace(f,'''g'',20)','''g'',40)');
  if f not like '%delai%' or f like '%::int>=2%' or f not like '%''g'',40)%' then raise exception 'tire'; end if; execute f;
  a:=pg_get_functiondef('penalz.ouvre(text,uuid,uuid,jsonb,text,int[])'::regprocedure); f:=replace(a,'case when g=''bot'' then interval ''100 seconds'' else interval ''18 seconds'' end','interval ''6 seconds''+penalz.delai(g)'); if f=a then raise exception 'ouvre'; end if; execute f;
  a:=pg_get_functiondef('public.pz_rejoindre(text,text)'::regprocedure); f:=replace(a,'interval ''18 seconds''','interval ''6 seconds''+penalz.delai(p.genre)'); if f=a then raise exception 'rejoindre'; end if; execute f;
  a:=pg_get_functiondef('public.pz_action(text,text,text,jsonb)'::regprocedure); f:=replace(a,'case when p.genre=''bot'' then interval ''100 seconds'' else interval ''18 seconds'' end','interval ''6 seconds''+penalz.delai(p.genre)'); if f=a then raise exception 'revanche'; end if;
  -- l'autre ne répond plus depuis une minute : on peut arrêter sans que personne perde
  a:=f; f:=replace(f,'  elsif p_quoi=''revanche''','  elsif p_quoi=''arreter'' and p.genre=''amis'' and p.etat->>''phase''=''choix'' and (p.etat->''pret''->>s)::boolean and now()>p.fin-penalz.delai(p.genre)+interval ''60 seconds'' then'||chr(10)||'    p.etat:=p.etat||''{"phase":"fin","nul":true,"gagnant":null}''; p.fin:=null; p.secret:=''{}''; return penalz.garde(p,u);'||chr(10)||'  elsif p_quoi=''revanche'''); if f=a then raise exception 'arreter'; end if; execute f;
  a:=pg_get_functiondef('public.pz_lire(text,text)'::regprocedure); f:=replace(a,'return penalz.pour(p,u); end','if u is not null then update penalz.joueurs set vu=now() where joueur=u and vu<now()-interval ''8 seconds''; end if; return penalz.pour(p,u); end'); if f=a then raise exception 'lire'; end if; execute f;
  a:=pg_get_functiondef('public.pz_moi(text)'::regprocedure); f:=replace(a,'maj>now()-interval ''90 seconds''','(maj>now()-interval ''90 seconds'' or genre=''amis'' and fin>now())'); if f=a then raise exception 'moi'; end if; execute f; end $$;
revoke all on function penalz.delai(text),penalz.parti(penalz.parties,int,jsonb),penalz.tire(penalz.parties,boolean),penalz.ouvre(text,uuid,uuid,jsonb,text,int[]) from public;
revoke all on function penalz.resout(int,int,int),penalz.stade(uuid,uuid),penalz.bot_choix(penalz.parties,int),penalz.paye(uuid,boolean,text,uuid,jsonb,int) from public;
