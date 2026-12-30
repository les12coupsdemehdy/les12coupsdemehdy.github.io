# La Trappe

Jeu à part entière : `latrappe.html`. Il partage seulement les comptes, les questions et le serveur avec les 12 coups.

- `latrappe.js` : les écrans et le déroulé. Les modes, trophées et niveaux sont tout en haut (`FORM`, `TROPHEES`, `GRADES`).
- `latrappe.css` : les couleurs sont sur la ligne `:root` (`--fluo`, `--noir`, `--or`, `--rouge`).
- `latrappe-son.js`, `son/lt-*.mp3`, `voix/latrappe.mp3`, `data/latrappe.json` : musiques, bruitages, répliques du présentateur.
- `lib/plateau3d.js` : le plateau 3D. Source lisible : `src/latrappe/plateau.src.js` (à recompiler avec esbuild et three).
- `serveur/13_latrappe.sql` : les règles côté serveur (nombre de questions, temps, bonus, trophées). Déjà installé.

Police Saira : licence OFL. Bibliothèque three.js : licence MIT.
