-- ---------- en ligne aussi, on écrit ce qu'on veut ----------
-- Avec des inconnus, on garde seulement un garde-fou : pas d'insultes, de liens, d'adresses ni de numéros de téléphone.
do $$ declare d text:=pg_get_functiondef('public.partie_message(text,text,text)'::regprocedure); n text; begin
  n:=regexp_replace(d,'  if p\.etat->''opt''->>''enligne''=''true'' and m<>all[^\n]*\n',
    $r$  if p.etat->'opt'->>'enligne'='true' then
    if m ~* '(https?:|www\.|@|[a-z0-9-]+\.(com|fr|net|org|gg|io|me|tv|be|ch|app|link|co|ly)\M)' or char_length(regexp_replace(m,'[^0-9]','','g'))>=8 then return jeu.err('En ligne, pas de lien, d''adresse ni de numéro de téléphone.'); end if;
    if jeu.plat(m) ~ ' (fdp|ntm|pd|pedes?|tapettes?|batards?|enfoires?|suicide toi|sales? (noirs?|arabes?|juifs?|blancs?)) ' then return jeu.err('Reste sympa !'); end if;
  end if;
$r$);
  if n=d or n like '%tout prêt%' then raise exception 'partie_message'; end if; execute n; end $$;
