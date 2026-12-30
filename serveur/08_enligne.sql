-- ---------- jouer en ligne : voir qui est connecté, inviter, parties ouvertes ----------
-- On n'apparaît dans la liste que si on l'a choisi (bouton "Jouer en ligne").
alter table jeu.joueurs add column enligne boolean not null default false;
create index joueurs_enligne on jeu.joueurs(vu) where enligne;
create table jeu.invitations(id bigint generated always as identity primary key, de uuid not null references jeu.joueurs on delete cascade, pour uuid not null references jeu.joueurs on delete cascade, code text not null references jeu.parties on delete cascade, rep boolean, quand timestamptz not null default now());
create index on jeu.invitations(pour,quand); create index on jeu.invitations(de,quand); create index on jeu.invitations(code);
alter table jeu.invitations enable row level security;
-- "ouverte" : visible de tous dans la liste ; "enligne" : jouée avec des inconnus, donc chat limité aux messages tout prêts
create or replace function jeu.options(o jsonb) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('temps',case when o->>'temps' in ('10','20','30') then (o->>'temps')::int else 20 end,'rythme',case when o->>'rythme'='rapide' then 'rapide' else 'classique' end,'piece',coalesce(o->>'piece','true')<>'false',
    'ouverte',coalesce(o->>'ouverte','')='true','enligne',coalesce(o->>'enligne','')='true' or coalesce(o->>'ouverte','')='true') $$;
create function public.enligne_liste(p_jeton text default null, p_montre boolean default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); r jeu.joueurs; l jsonb; o jsonb; i jsonb; n int;
begin
  if u is not null then
    if p_montre is not null then update jeu.joueurs set enligne=p_montre,vu=now() where id=u;
    else update jeu.joueurs set vu=now() where id=u and vu<now()-interval '8 seconds'; end if;
    select * into r from jeu.joueurs where id=u;
  end if;
  select count(*) into n from jeu.joueurs where enligne and vu>now()-interval '30 seconds' and id is distinct from u;
  if u is null or not r.enligne then return jsonb_build_object('n',n,'visible',false,'l','[]'::jsonb,'o','[]'::jsonb,'i',null); end if;
  select coalesce(jsonb_agg(z order by z->>'jeu',z->>'nom'),'[]') into l from (
    select jsonb_build_object('id',j.id,'nom',j.pseudo,'p',j.perso,'v',j.victoires+j.victoires_mur,
      'jeu',exists(select 1 from jeu.parties p, jsonb_each_text(p.secret->'proprio') x where p.maj>now()-interval '3 minutes' and p.phase not in ('salon','fin') and x.value=j.id::text),
      'inv',(select case when v.rep then 'oui' when v.rep is null and v.quand>now()-interval '45 seconds' then 'attend' when v.rep=false then 'non' end from jeu.invitations v where v.de=u and v.pour=j.id and v.quand>now()-interval '2 minutes' order by v.id desc limit 1)) z
    from jeu.joueurs j where j.enligne and j.vu>now()-interval '30 seconds' and j.id<>u order by j.vu desc limit 60) t;
  select coalesce(jsonb_agg(z),'[]') into o from (
    select jsonb_build_object('code',p.code,'nom',h.pseudo,'p',h.perso,'mode',p.etat->>'mode','n',jsonb_array_length(p.etat->'j')) z
    from jeu.parties p join jeu.joueurs h on h.id=p.hote where p.phase='salon' and p.etat->'opt'->>'ouverte'='true' and h.vu>now()-interval '40 seconds' and p.hote<>u and jsonb_array_length(p.etat->'j')<100 order by p.maj desc limit 20) t;
  select jsonb_build_object('id',v.id,'nom',d.pseudo,'p',d.perso,'code',v.code,'mode',p.etat->>'mode') into i
    from jeu.invitations v join jeu.joueurs d on d.id=v.de join jeu.parties p on p.code=v.code where v.pour=u and v.rep is null and v.quand>now()-interval '45 seconds' and p.phase='salon' order by v.id desc limit 1;
  return jsonb_build_object('n',n,'visible',true,'l',l,'o',o,'i',i);
end $$;
create function public.enligne_inviter(p_jeton text, p_id uuid, p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p jeu.parties;
begin
  if u is null then return jeu.err('session'); end if;
  select * into p from jeu.parties where code=upper(p_code) for update; if not found then return jeu.err('fini'); end if;
  if p.phase<>'salon' then return jeu.err('La partie a déjà commencé.'); end if;
  if not exists(select 1 from jsonb_each_text(p.secret->'proprio') where value=u::text) then return jeu.err('Tu n''es pas dans cette partie.'); end if;
  if p_id=u or not exists(select 1 from jeu.joueurs where id=p_id and enligne and vu>now()-interval '40 seconds') then return jeu.err('Ce joueur n''est plus en ligne.'); end if;
  if exists(select 1 from jeu.invitations where de=u and pour=p_id and (rep is null and quand>now()-interval '45 seconds' or rep=false and quand>now()-interval '2 minutes')) then return jeu.err('Déjà invité. Laisse-lui un moment.'); end if;
  if jeu.trop('inv:'||u,12,'1 minute') then return jeu.err('Doucement ! Attends un peu avant d''inviter.'); end if;
  delete from jeu.invitations where quand<now()-interval '1 hour';
  insert into jeu.invitations(de,pour,code) values(u,p_id,p.code);
  if p.etat->'opt'->>'enligne' is distinct from 'true' then p.etat:=jsonb_set(p.etat,'{opt,enligne}','true'); p:=jeu.garde(p); end if;
  return '{"ok":true}';
end $$;
create function public.enligne_repondre(p_jeton text, p_id bigint, p_ok boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton);
begin
  if u is null then return jeu.err('session'); end if;
  update jeu.invitations set rep=coalesce(p_ok,false) where id=p_id and pour=u and rep is null; return '{"ok":true}';
end $$;
do $$ declare f regprocedure; d text; n text; begin
  foreach f in array array['public.enligne_liste(text,boolean)','public.enligne_inviter(text,uuid,text)','public.enligne_repondre(text,bigint,boolean)']::regprocedure[] loop
    execute format('revoke all on function %s from public, anon, authenticated',f); execute format('grant execute on function %s to anon',f); end loop;
  -- avec des inconnus, seulement les messages tout prêts
  d:=pg_get_functiondef('public.partie_message(text,text,text)'::regprocedure);
  n:=replace(d,'  f:=jeu.plat(m);','  if p.etat->''opt''->>''enligne''=''true'' and m<>all(array[''😂'',''👏'',''🔥'',''😱'',''🤔'',''😭'',''GG !'',''Trop facile'',''La chance !'',''Dépêche-toi !'',''Salut !'',''Bonne chance !'',''Bien joué !'',''On en refait une ?'']) then return jeu.err(''En ligne, choisis un message tout prêt.''); end if;'||E'\n'||'  f:=jeu.plat(m);');
  if n=d then raise exception 'partie_message'; end if; execute n;
end $$;
