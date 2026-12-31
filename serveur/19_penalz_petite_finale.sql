-- PENALZ : les perdants des demi-finales jouent la petite finale pour la 3e place. À lancer après 18_penalz_championnat.sql.
create or replace function penalz.tcase(t penalz.tournois, r int, i int, g int, sc jsonb) returns penalz.tournois language plpgsql set search_path='' as $$
declare e jsonb:=t.etat; w int; l int; m jsonb; nb int:=jsonb_array_length(e->'tours'); ua uuid; deux boolean:=jsonb_array_length(e->'tours'->(nb-1))>1; begin
  m:=e->'tours'->r->i; w:=(m->case when g=0 then 'a' else 'b' end)::int; l:=(m->case when g=0 then 'b' else 'a' end)::int; e:=jsonb_set(e,array['tours',r::text,i::text],m||jsonb_build_object('w',w,'s',sc));
  if r+1>=nb then
    if i=0 then e:=e||jsonb_build_object('gagnant',w); else e:=e||jsonb_build_object('troisieme',w); end if;
    if e ? 'gagnant' and (not deux or e ? 'troisieme') then e:=e||'{"phase":"fin"}'; end if; t.etat:=e; ua:=penalz.tqui(t,w);
    if ua is not null and i=0 then update penalz.joueurs set coupes=coupes+1,pieces=pieces+(e->>'taille')::int*40,packs=packs||case when (e->>'taille')::int=8 then jsonb_build_object('legende',coalesce((packs->>'legende')::int,0)+1) else jsonb_build_object('pro',coalesce((packs->>'pro')::int,0)+1) end where joueur=ua;
    elsif ua is not null then update penalz.joueurs set pieces=pieces+(e->>'taille')::int*10,packs=packs||jsonb_build_object('rue',coalesce((packs->>'rue')::int,0)+1) where joueur=ua; end if; return t; end if;
  e:=jsonb_set(e,array['tours',(r+1)::text,(i/2)::text,case when i%2=0 then 'a' else 'b' end],to_jsonb(w));
  if r+2=nb and deux then e:=jsonb_set(e,array['tours',(r+1)::text,'1',case when i=0 then 'a' else 'b' end],to_jsonb(l)); end if;
  t.etat:=e; t:=penalz.tlance(t,r+1,i/2); if r+2=nb and deux then t:=penalz.tlance(t,r+1,1); end if; return t; end $$;
do $$ declare f text; a text; begin
  a:=pg_get_functiondef('penalz.tdepart(penalz.tournois)'::regprocedure); f:=replace(a,'q:=q/2; end loop;','q:=q/2; end loop; l:=jsonb_set(l,array[(jsonb_array_length(l)-1)::text],''[{},{}]'');'); if f=a then raise exception 'tdepart'; end if; execute f; end $$;
revoke all on function penalz.tcase(penalz.tournois,int,int,int,jsonb),penalz.tdepart(penalz.tournois) from public;
