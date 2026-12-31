-- PENALZ : le championnat du monde dure un an, du 1er janvier au 31 décembre à minuit (heure de Paris). À lancer après 17_penalz_stades.sql.
create table penalz.saisons(an int primary key, pre boolean not null default false, fini boolean not null default false, champion jsonb, club jsonb, top jsonb not null default '[]', clubs jsonb not null default '[]', clos timestamptz);
alter table penalz.saisons enable row level security;
alter table penalz.joueurs add column sem0 date, add column sem1 date;
create function penalz.annee() returns int language sql stable set search_path='' as $$ select extract(year from now() at time zone 'Europe/Paris')::int $$;
insert into penalz.saisons(an,pre) values(penalz.annee(),penalz.annee()=2026);
update penalz.joueurs set sem1=penalz.semaine() where apport>0;
-- au premier appel de la nouvelle année : on sacre les champions, on archive, tout le monde repart à zéro
create function penalz.nouvel_an() returns void language plpgsql set search_path='' as $$
declare a int:=penalz.annee(); s penalz.saisons; t jsonb; c jsonb; begin
  if exists(select 1 from penalz.saisons where an>=a) then return; end if;
  perform pg_advisory_xact_lock(7816); if exists(select 1 from penalz.saisons where an>=a) then return; end if;
  select * into s from penalz.saisons where not fini order by an desc limit 1;
  if found then
    select coalesce(jsonb_agg(x order by x.r),'[]') into t from (select row_number() over (order by p.pts desc,p.v desc,p.d,p.buts desc,p.joueur) r,p.joueur id,k.pseudo nom,p.pts,p.v,p.d,b.blason,b.nom club from penalz.joueurs p join jeu.joueurs k on k.id=p.joueur left join penalz.clubs b on b.id=p.club where p.pts>0 order by 1 limit 10) x;
    select coalesce(jsonb_agg(x order by x.r),'[]') into c from (select row_number() over (order by pts desc,v desc,d,rang) r,id,nom,blason,pts,v,d from penalz.clubs) x;
    update penalz.saisons set fini=true,clos=now(),top=t,clubs=c,champion=t->0,club=case when (c->0->>'pts')::int>0 then c->0 end where an=s.an;
    if not s.pre then
      update penalz.joueurs j set packs=j.packs||jsonb_build_object('legende',coalesce((j.packs->>'legende')::int,0)+case when (x->>'r')::int=1 then 3 else 1 end) from jsonb_array_elements(t) x where j.joueur=(x->>'id')::uuid and (x->>'r')::int<=3;
      update penalz.joueurs set packs=packs||jsonb_build_object('legende',coalesce((packs->>'legende')::int,0)+1) where (c->0->>'pts')::int>0 and club=(c->0->>'id')::uuid and apport>0;
    end if;
    update penalz.joueurs set pts=0,v=0,d=0,serie=0,apport=0 where pts>0 or v>0 or d>0 or serie>0 or apport>0; update penalz.clubs set pts=0,v=0,d=0;
  end if;
  insert into penalz.saisons(an) values(a); end $$;
create or replace function penalz.moi(u uuid) returns void language plpgsql set search_path='' as $$ begin perform penalz.nouvel_an(); insert into penalz.joueurs(joueur) values(u) on conflict(joueur) do update set vu=now(); end $$;
create function penalz.titres(i uuid) returns jsonb language sql stable set search_path='' as $$ select coalesce(jsonb_agg(an order by an),'[]') from penalz.saisons where fini and not pre and (champion->>'id'=i::text or club->>'id'=i::text) $$;
create function penalz.saison_vue() returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('an',s.an,'pre',s.pre,'fin',extract(epoch from make_timestamptz(s.an+1,1,1,0,0,0,'Europe/Paris'))*1000,'t',extract(epoch from now())*1000,'dernier',(select jsonb_build_object('an',d.an,'pre',d.pre,'champion',d.champion,'club',d.club) from penalz.saisons d where d.fini order by d.an desc limit 1)) from penalz.saisons s where not s.fini order by s.an desc limit 1 $$;
create function public.pz_palmares() returns jsonb language plpgsql security definer set search_path='' as $$ begin perform penalz.nouvel_an();
  return penalz.saison_vue()||jsonb_build_object('palmares',(select coalesce(jsonb_agg(jsonb_build_object('an',an,'pre',pre,'champion',champion,'club',club,'top',top) order by an desc),'[]') from penalz.saisons where fini)); end $$;
do $$ declare f text; a text; begin
  a:=pg_get_functiondef('penalz.fiche(uuid)'::regprocedure); f:=replace(a,'''coupes'',coalesce(p.coupes,0)','''coupes'',coalesce(p.coupes,0),''titres'',penalz.titres(j.id)'); if f=a then raise exception 'fiche'; end if; execute f;
  a:=pg_get_functiondef('public.pz_moi(text)'::regprocedure); f:=replace(replace(a,'''prime'',w>0','''prime'',w>0,''saison'',penalz.saison_vue()'),'club=penalz.champion() and apport>0','club=penalz.champion() and (sem0=penalz.semaine()-7 or sem1=penalz.semaine()-7)');
  if f not like '%saison_vue%' or f not like '%sem0=%' then raise exception 'moi'; end if; execute f;
  -- quelle semaine le joueur a-t-il marqué pour son club ?
  a:=pg_get_functiondef('penalz.paye(uuid,boolean,text,uuid,jsonb,int)'::regprocedure); f:=replace(a,'pieces=pieces+pi where joueur=u','pieces=pieces+pi,sem0=case when clt and gagne and club is not null and sem1 is distinct from penalz.semaine() then sem1 else sem0 end,sem1=case when clt and gagne and club is not null then penalz.semaine() else sem1 end where joueur=u'); if f=a then raise exception 'paye'; end if; execute f;
  a:=pg_get_functiondef('public.pz_club(text,text,jsonb)'::regprocedure); f:=replace(a,'apport=0','apport=0,sem0=null,sem1=null'); if f=a then raise exception 'club'; end if; execute f;
  a:=pg_get_functiondef('public.pz_classement(text,text)'::regprocedure); f:=replace(replace(a,'c.id=penalz.champion() champion','c.id=penalz.champion() champion,penalz.titres(c.id) titres'),'p.record,c.tag','p.record,penalz.titres(p.joueur) titres,c.tag'); if f not like '%titres(c.id)%' or f not like '%titres(p.joueur)%' then raise exception 'classement'; end if; execute f;
  a:=pg_get_functiondef('penalz.club_vue(uuid,uuid)'::regprocedure); f:=replace(a,'''champion'',c.id=penalz.champion()','''champion'',c.id=penalz.champion(),''titres'',penalz.titres(c.id)'); if f=a then raise exception 'club_vue'; end if; execute f; end $$;
revoke all on all functions in schema penalz from public;
revoke all on function public.pz_palmares() from public, authenticated; grant execute on function public.pz_palmares() to anon;
