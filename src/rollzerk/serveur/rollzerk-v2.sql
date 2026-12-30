-- ROLLZERK, version 2 des pistes : 8 tracés par catégorie et plus d'obstacles.
-- Les temps de la version 1 restent en place ; ceux de la version 2 ont leur propre clé (« 2:... »). Rien du quiz n'est touché.
alter table rollzerk.parties add column v smallint not null default 1;
create function rollzerk.defi2(jour date) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('jour',jour,'piste',(array['sable','neige','stade','f1','espace','foret'])[1+get_byte(h,0)%6]||'-'||case when get_byte(h,1)%2=0 then 'circuit' else 'rallye' end||'-'||case when get_byte(h,2)%3=0 then 'classique' else 'spectacle' end||'-'||get_byte(h,3)%8,
    'tours',case when get_byte(h,1)%2=0 then 1+get_byte(h,4)%2 else 1 end,'billes',10,'graine',get_byte(h,5)*16777216::bigint+get_byte(h,6)*65536+get_byte(h,7)*256+get_byte(h,8))
  from (select extensions.digest(s||convert_to('v2:'||jour::text,'UTF8'),'sha256') h from rollzerk.secret) z $$;
drop function public.rz_defi(); drop function public.rz_depart(text,text,int,int,boolean); drop function public.rz_prendre(text,uuid); drop function public.rz_classement(text,text,text);
create function public.rz_defi(p_v int default 1) returns jsonb language sql stable security definer set search_path='' as $$ select (case when p_v=2 then rollzerk.defi2(rollzerk.jour()) else rollzerk.defi(rollzerk.jour()) end)-'graine' $$;
create function public.rz_depart(p_jeton text, p_piste text default null, p_tours int default 1, p_billes int default 10, p_defi boolean default false, p_v int default 1) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); d jsonb; g bigint; r uuid; jour date;
begin
  if u is null then return jeu.err('session'); end if;
  if not exists(select 1 from jeu.joueurs where id=u and cle is not null) then return jeu.err('compte'); end if;
  if (select count(*) from rollzerk.parties where joueur=u and depart>now()-interval '1 hour')>=80 then return jeu.err('Trop de courses d''un coup. Fais une pause.'); end if;
  if p_v is null or p_v not between 1 and 2 then return jeu.err('reglages'); end if;
  if p_defi then jour:=rollzerk.jour(); d:=case when p_v=1 then rollzerk.defi(jour) else rollzerk.defi2(jour) end; p_piste:=d->>'piste'; p_tours:=(d->>'tours')::int; p_billes:=(d->>'billes')::int; g:=(d->>'graine')::bigint;
  else
    if p_piste is null or p_piste !~ '^(sable|neige|stade|f1|espace|foret)-(circuit|rallye)-(classique|spectacle)-[0-7]$' or (p_v=1 and p_piste !~ '[0-2]$') or p_tours is null or p_tours not between 1 and 5 or p_billes is null or p_billes not between 8 and 12 then return jeu.err('reglages'); end if;
    g:=floor(random()*4294967296)::bigint; end if;
  delete from rollzerk.parties where depart<now()-interval '1 day';
  -- un compte supprimé dans le quiz disparaît aussi d'ici
  delete from rollzerk.scores s where not exists(select 1 from jeu.joueurs j where j.id=s.joueur); delete from rollzerk.chronos k where not exists(select 1 from jeu.joueurs j where j.id=k.joueur);
  insert into rollzerk.parties(joueur,piste,tours,billes,graine,defi,v) values(u,p_piste,p_tours,p_billes,g,jour,p_v) returning id into r;
  return jsonb_build_object('id',r,'piste',p_piste,'tours',p_tours,'billes',p_billes,'graine',g);
end $$;
create function public.rz_prendre(p_jeton text, p_id uuid, p_v int default 1) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p rollzerk.parties;
begin
  if u is null then return jeu.err('session'); end if;
  update rollzerk.parties set fini=now() where id=p_id and joueur=u and fini is null and v=p_v returning * into p;
  if p.id is null then return jeu.err('Course inconnue ou déjà envoyée.'); end if;
  return jsonb_build_object('piste',p.piste,'tours',p.tours,'billes',p.billes,'graine',p.graine,'reel',extract(epoch from p.fini-p.depart));
end $$;
create or replace function public.rz_valider(p_id uuid, p_temps numeric, p_tour numeric, p_place int) returns jsonb language plpgsql security definer set search_path='' as $$
declare x text; p rollzerk.parties; c text; t numeric; av numeric; rg int; nb int;
begin
  update rollzerk.parties set valide=true where id=p_id and fini is not null and not valide returning * into p; if p.id is null then return jeu.err('Course inconnue.'); end if;
  x:=case when p.v>1 then p.v||':' else '' end;
  insert into rollzerk.scores as s(joueur,courses,victoires,podiums) values(p.joueur,1,(p_place=1)::int,(p_place<=3)::int)
    on conflict(joueur) do update set courses=s.courses+1,victoires=s.victoires+excluded.victoires,podiums=s.podiums+excluded.podiums,maj=now();
  if p.defi is not null then c:=x||'defi:'||p.defi; t:=p_temps;
    insert into rollzerk.chronos as k(piste,joueur,temps) values(c,p.joueur,t) on conflict(piste,joueur) do update set temps=excluded.temps,quand=now() where excluded.temps<k.temps; end if;
  insert into rollzerk.chronos as k(piste,joueur,temps) values(x||p.piste,p.joueur,coalesce(p_tour,p_temps)) on conflict(piste,joueur) do update set temps=excluded.temps,quand=now() where excluded.temps<k.temps;
  c:=coalesce(c,x||p.piste); select temps into av from rollzerk.chronos where piste=c and joueur=p.joueur;
  select 1+count(*) into rg from rollzerk.chronos where piste=c and temps<av; select count(*) into nb from rollzerk.chronos where piste=c;
  return jsonb_build_object('ok',true,'defi',p.defi is not null,'temps',p_temps,'tour',p_tour,'place',p_place,'rang',rg,'sur',nb);
end $$;
create function public.rz_classement(p_quoi text, p_piste text default null, p_jeton text default null, p_v int default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); l jsonb; c text;
begin
  if p_quoi in ('victoires','podiums','courses') then
    select jsonb_agg(jsonb_build_object('rang',rang,'nom',pseudo,'v',v,'moi',moi) order by rang) into l from (
      select row_number() over(order by z.v desc,z.maj) rang,z.pseudo,z.v,z.joueur is not distinct from u moi from (
        select j.pseudo,s.joueur,s.maj,case p_quoi when 'victoires' then s.victoires when 'podiums' then s.podiums else s.courses end v from rollzerk.scores s join jeu.joueurs j on j.id=s.joueur) z where z.v>0) y where rang<=100 or moi;
  elsif p_quoi in ('chronos','defi') then
    c:=case when p_v>1 then p_v||':' else '' end||case when p_quoi='defi' then 'defi:'||rollzerk.jour() else p_piste end;
    select jsonb_agg(jsonb_build_object('rang',rang,'nom',pseudo,'v',temps,'moi',moi) order by rang) into l from (
      select row_number() over(order by k.temps,k.quand) rang,j.pseudo,k.temps,k.joueur is not distinct from u moi from rollzerk.chronos k join jeu.joueurs j on j.id=k.joueur where k.piste=c) y where rang<=100 or moi;
  else return jeu.err('quoi'); end if;
  return jsonb_build_object('l',coalesce(l,'[]'));
end $$;
revoke all on function rollzerk.defi2(date),public.rz_defi(int),public.rz_depart(text,text,int,int,boolean,int),public.rz_prendre(text,uuid,int),public.rz_valider(uuid,numeric,numeric,int),public.rz_classement(text,text,text,int) from public,anon,authenticated;
grant execute on function public.rz_defi(int),public.rz_depart(text,text,int,int,boolean,int),public.rz_classement(text,text,text,int) to anon;
grant execute on function public.rz_prendre(text,uuid,int),public.rz_valider(uuid,numeric,numeric,int) to service_role;
