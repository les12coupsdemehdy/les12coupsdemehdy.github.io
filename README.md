# Les 12 coups de Mehdy

Un jeu de quiz à jouer en famille ou entre amis, chacun sur son téléphone, avec un code de partie.

- **Les 12 coups** : chacun son tour, vert, orange, rouge, duel, puis finale au chrono.
- **Seul contre tous** : une roue désigne un joueur, qui affronte tout le mur avec 5 jokers.
- Comptes avec pseudo et mot de passe (sans e-mail), classement des Maîtres de Mehdy, écran télé.

## Comment c'est fait

| Dossier | Contenu |
|---|---|
| `index.html`, `app.js`, `style.css` | l'interface |
| `son.js`, `avatar.js`, `reseau.js` | le son, les personnages, le lien avec le serveur |
| `src/scene3d.src.js` | le décor 3D (three.js), compilé dans `lib/scene3d.js` |
| `serveur/` | le moteur du jeu, en SQL (Supabase) |

Le serveur décide de tout : questions, temps, bonnes réponses, victoires. Un téléphone ne reçoit la bonne réponse qu'une fois la réponse enregistrée. Les tables ne sont pas accessibles depuis le navigateur. Les questions sont chiffrées dans ce dépôt pour que personne ne lise les réponses.

## Crédits et droits

Code sous licence MIT. Le logo, le personnage de Mehdy, les génériques et les musiques de duel (créés avec Suno) ne sont pas couverts par cette licence.
Voix de synthèse : [Piper](https://github.com/OHF-Voice/piper1-gpl), corpus [UPMC Pierre](https://github.com/marytts/upmc-pierre-data), CC BY-SA 4.0. Police Outfit (OFL). three.js, supabase-js et qrcode-generator (MIT).
Jeu fait maison, sans lien avec une chaîne ou une émission de télévision.
