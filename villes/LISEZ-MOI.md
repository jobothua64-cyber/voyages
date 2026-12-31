# Le format des villes

Ce fichier fait foi. `node outils/controle.mjs` arrête tout ce qui s'en écarte.

## Une ville

`villes/index.json` liste les villes : `id`, `nom`, `pays`, `fuseau`, `centre` [latitude, longitude], `cadre` [ouest, sud, est, nord], `langues`, `monnaie`.

| Fichier dans `villes/<ville>/` | Contenu | Qui l'écrit |
|---|---|---|
| `lieux.json` | les lieux, un par ligne | verificateur, conteur, moment, photographe |
| `reperes.json` | trouvés, pas encore contrôlés ni triés | chasseur, videos, gourmand |
| `ville.json` | transports, urgences, arnaques, jours fériés | citadin |
| `rues.json`, `metro.json` | de quoi calculer un trajet sans réseau | cartographe |
| `carte.pmtiles` | la carte en relief, un seul fichier | robot GitHub |
| `pratique.json`, `credits.json` | toilettes, eau, pharmacies ; auteurs des photos | robot GitHub |
| `commande.json` | l'envoyer lance le robot | cartographe |
| `balades.json`, `details.json`, `gouter.json`, `mots.json` | balades, chasse aux détails, spécialités, mots utiles | selon le métier |
| `photos/` | les photos, rangées comme dans `lieux.json` | photographe |

## Un lieu

```json
{"id":"sagrada","nom":"Sagrada Família","types":["gaudi","monument"],"pos":[41.40369,2.17433],"precision":"exacte",
 "adresse":"Carrer de Mallorca 401",
 "accroche":"La forêt de pierre de Gaudí, traversée de lumière.",
 "histoire":"…","sources":["https://…"],"regarder":["…","…","…"],"savoir":"…",
 "duree":90,"abri":true,"montee":false,"priorite":1,
 "prix":{"plein":26,"etudiant":24,"gratuit":false,"texte":"26 €, 24 € étudiant","source":"https://…","vu":"2027-01-10"},
 "horaires":{"type":"heures","regles":[{"du":"04-01","au":"09-30","jours":"lu-sa","h":["09:00-20:00"],"derniere":"19:30"}],
   "feries":[{"date":"12-25","h":["09:00-14:00"]}],"exceptions":[{"date":"2027-02-14","h":[]}],
   "eclaire":{"de":"coucher","a":"22:00"},"source":"https://…","vu":"2027-01-10"},
 "quand":{"mieux":"…","eviter":"…","facade":90,"monde":"…"},
 "jours":[{"quoi":"gratuit","quand":"1er dimanche du mois","h":"15:00-20:00","source":"https://…","vu":"2027-01-10"}],
 "pratique":{"entree":"…","file":"…","sac":"…","tenue":"…","toilettes":"…","paiement":"…","reserver":{"conseil":"…","lien":"https://…"}},
 "planB":[{"id":"santpau","raison":"…"}],
 "photos":[{"fichier":"img/sagrada.jpg","commons":"Sf gp.jpg"}],"cadrage":"50% 40%","lien":"https://…",
 "etat":{"ouvert":true,"note":"…","vu":"2027-01-10"},"aussi":["autre nom"],"origine":"…"}
```

**L'`id` ne change jamais** : le tri s'y accroche. Un lieu qui change de nom garde son `id` et reçoit `aussi`. Un lieu fermé pour toujours reste, avec `"etat":{"ouvert":false}`.

**Un champ inconnu est absent.** Jamais `"?"`, jamais une supposition. L'écran écrit « pas vérifié ».

### Les horaires

- `type` : `heures`, `dehors` (à toute heure) ou `inconnu`.
- Un créneau : `09:30-18:00`, `19:00-02:30` (finit après minuit), `11:00-?` (fermeture inconnue). Liste vide : fermé.
- `regles` : les heures habituelles. `du` et `au` en mois-jour, à cheval sur l'hiver si besoin (`11-01` à `03-31`). `jours` : `lu-di`, `ma-sa,di`. `derniere` : dernière entrée.
- `feries` : chaque année à cette date. `exceptions` : une seule date, elle gagne sur tout le reste.
- `eclaire` : façade éclairée la nuit. `de` vaut `coucher` ou une heure ; `mois` si ce n'est qu'une saison (`12-01>01-06`).
- `vu` : la date du contrôle. Passé 45 jours, l'appli écrit « à revérifier ».

Les horaires de décembre 2026 sont dans `exceptions`, date par date : ils ne disent rien des autres mois.

### Les textes

- `accroche` : 12 mots au plus, une image ou un fait, pas un compliment.
- `histoire` : 40 à 90 mots. `regarder` : 3 détails qu'on trouve des yeux, avec l'endroit. `savoir` : le conseil qui change la visite.
- Rien qui dépende d'un voyage : pas de « ce soir », pas de « mardi », pas de date. `"relire": true` marque les textes à reprendre pour cette raison.

## Un lieu repéré, pas encore contrôlé

```json
{"id":"font-del-gat","nom":"La Font del Gat","types":["manger"],"pourquoi":"terrasse sur Montjuïc","cite":"TikTok, @compte","lien":"https://…","controle":false,"vu":"2027-01-10"}
```

Il passe dans `lieux.json` quand sa position et son existence sont contrôlées. Son `id` reste le même.
