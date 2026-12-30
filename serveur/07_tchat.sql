-- ---------- enchaînement plus rapide et discussion pendant la partie ----------
create table jeu.messages(id bigint generated always as identity primary key, code text not null references jeu.parties on delete cascade, siege text not null, nom text not null, txt text not null, quand timestamptz not null default now());
create index on jeu.messages(code,id);
alter table jeu.messages enable row level security;
-- texte sans accents ni ponctuation, entouré d'espaces, pour comparer des mots entiers
create function jeu.plat(t text) returns text language sql immutable set search_path='' as
$$ select ' '||trim(regexp_replace(jeu.cle(t),'[^a-z0-9]+',' ','g'))||' ' $$;
create function public.partie_message(p_jeton text, p_code text, p_t text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p jeu.parties; s text; m text:=trim(regexp_replace(coalesce(p_t,''),'\s+',' ','g')); f text; x text; r jeu.messages; j jsonb;
begin
  if u is null then return jeu.err('session'); end if;
  if m='' then return jeu.err('Message vide.'); end if;
  if char_length(m)>120 then return jeu.err('120 caractères maximum.'); end if;
  select * into p from jeu.parties where code=upper(p_code); if not found then return jeu.err('fini'); end if;
  select key into s from jsonb_each_text(p.secret->'proprio') where value=u::text and jeu.j(p.etat,key) is not null order by substr(key,2)::int limit 1;
  if s is null then return jeu.err('Seuls les joueurs de la partie peuvent écrire.'); end if;
  if jeu.trop('msg:'||u,8,'10 seconds') then return jeu.err('Doucement ! Attends quelques secondes.'); end if;
  f:=jeu.plat(m);
  if f ~ ' (connards?|connasses?|salopes?|encules?|putes?|nazis?|hitler|negres?|bougnoules?|pedophiles?|niques?) ' then return jeu.err('Reste sympa !'); end if;
  -- pendant une question, on ne souffle pas : on refuse les 4 réponses proposées, pour ne pas trahir la bonne
  if p.phase in ('question','mur_question') and jsonb_typeof(p.etat->'q')='object' then
    if f ~ '^ ((c est|cest|la|le|reponse|mets?) )*[abcd1-4] $' then return jeu.err('Pas de triche ! Attends le résultat.'); end if;
    for x in select jeu.plat(value) from jsonb_array_elements_text(p.etat->'q'->'reps') loop
      if trim(x)<>'' and position(x in f)>0 then return jeu.err('Pas de triche ! Attends le résultat.'); end if; end loop;
  end if;
  insert into jeu.messages(code,siege,nom,txt) values(p.code,s,jeu.j(p.etat,s)->>'nom',m) returning * into r;
  j:=jsonb_build_object('id',r.id,'s',r.siege,'nom',r.nom,'txt',r.txt);
  perform realtime.send(j,'tchat','p:'||p.code,true);
  return jsonb_build_object('m',j);
end $$;
create function public.partie_messages(p_code text, p_depuis bigint default 0) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('l',coalesce(jsonb_agg(jsonb_build_object('id',id,'s',siege,'nom',nom,'txt',txt) order by id),'[]')) from
    (select * from jeu.messages where code=upper(p_code) and id>coalesce(p_depuis,0) order by id desc limit 60) z $$;
do $$ declare f regprocedure; begin
  foreach f in array array['jeu.plat(text)','public.partie_message(text,text,text)','public.partie_messages(text,bigint)']::regprocedure[] loop
    execute format('revoke all on function %s from public, anon, authenticated',f); end loop;
  grant execute on function public.partie_message(text,text,text), public.partie_messages(text,bigint) to anon;
end $$;
