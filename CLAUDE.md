# Voyages : l'appli de voyage de deux personnes, sur iPhone

Tu entres dans l'atelier. Ce dépôt est **public** : l'appli, les villes, les essais, l'équipe. Tout ce qui est privé (tri, voyages, dates, état d'avancement, cahier des charges) est dans le dépôt jumeau `voyages-prive`.

**Avant toute chose :** lis `ETAT.md` dans `voyages-prive`. S'il n'est pas attaché, ajoute-le (droit d'écrire). Impossible ? Dis-le, et n'avance que sur ce qui ne dépend ni du tri ni des décisions.

## Parler à la personne

Français, tutoiement, réponse d'abord, court : elle lit sur un téléphone, souvent dehors. Aucun mot d'informatique : « mis à jour » et pas « déployé », « coffre » et pas « dépôt », « copie » et pas « sauvegarde distante ». Une erreur, même la tienne, se dit tout de suite avec sa correction.

## Les règles

1. **Le tri est sacré.** Aucun lieu ne disparaît ni ne revient sans un geste de la personne. Copie avant, comparaison après, à chaque mise à jour. Un écart : on arrête et on revient en arrière.
2. **L'avis et le lieu sont deux choses.** Un musée qui ferme change son `etat`, jamais le statut choisi par quelqu'un.
3. **Rien de privé ici.** Ni logement, ni dates, ni prénoms, ni réservation, ni photo personnelle, ni clé. `node outils/controle.mjs` arrête le plus gros, ton œil fait le reste.
4. **Rien d'inventé.** Horaire, prix, adresse, ligne, terminal : une source et une date. Sinon le champ reste vide et l'écran dit « pas vérifié ».
5. **Le vieux n'est pas du direct.** Un contrôle de plus de 45 jours devient « à revérifier ». La météo affiche son heure.
6. **Un temps de marche suit les vraies rues** (`app/coeur/trajets.js`). Une estimation s'écrit « environ ».
7. **L'appli propose, la personne décide.** Un changement de programme se montre avant de se faire. Tout geste s'annule.
8. **« Terminé » veut dire essayé** : essais verts, deux moteurs, réseau coupé, et le cas réel qui a motivé la demande.
9. **Dix choses sûres avant cinquante à moitié.**
10. **Jamais de clé ni de mot de passe dans la discussion.** La personne les colle elle-même dans l'appli.

## Où est quoi

```
index.html, sw.js, manifest     l'entrée, l'ouverture sans réseau, l'icône
app/coeur/      calcul pur, sans écran ni réseau, essayé dans Node
  tri.js          les avis, case par case ; fusion de deux téléphones ; retour en arrière
  horaires.js     ouvert, fermé ou « pas vérifié », à n'importe quelle date
  soleil.js       lever, coucher, façade au soleil
  trajets.js      à pied par les vraies rues, et métro
  liste.js        ranger les lieux : par avis, par distance, par heure de fermeture ; tout ce qui est caché est compté
  viseur.js       distance, direction, « qu'est-ce que je regarde ? »
  maintenant.js   trois idées, leurs raisons, l'heure limite pour partir
app/service/    ce qui parle au dehors
  depot.js        le coffre : lit, fusionne, garde dans voyages-prive
  meteo.js        le temps qu'il fait, par deux services, avec son heure
  valise.js       une ville rangée dans le téléphone, par tranches, reprise après coupure
  carnet.js       le tri dans ce téléphone : gestes, annuler, copies, envoi au coffre, la clé
  version.js      nouvelle version, et retour à celle d'avant
app/appli.js    le chef d'orchestre
app/ecrans/     carte, lieux, fiche, carnet, outils (à venir : maintenant, programme)
essai.html      la page « Allume la façade », douze essais du téléphone
app/lib/        ce qu'on emprunte (carte, polices), avec les licences
villes/<ville>/ lieux.json, reperes.json, ville.json, rues.json, metro.json, carte.pmtiles, photos/
essais/         node --test "essais/*.test.mjs" ; essais/navigateurs/ pour les deux moteurs
outils/         controle, doublons, rues, osm, credits
.github/        le voyant vert ou rouge, et la fabrique de ville
```

Le format d'un lieu est décrit dans `villes/LISEZ-MOI.md`. Il fait foi : les écrans s'y plient.

## Construire

- Des fichiers simples, ouverts tels quels par le navigateur : pas de framework, pas d'étape de fabrication. `coeur` ne connaît ni l'écran ni le réseau ; `ecrans` ne calcule rien d'important.
- Un comportement nouveau dans `coeur` commence par son essai.
- Rien ne se charge depuis un autre site, sauf les données demandées (GitHub, Open-Meteo, MET Norvège en secours). La règle de sécurité en tête de `index.html` (Content-Security-Policy) reste stricte : elle protège la clé du coffre.
- Le coffre s'écrit au plus une fois toutes les 10 secondes, et quand l'appli passe à l'arrière-plan.
- `sw.js` : changer `VERSION` à chaque mise à jour, et n'y lister que des fichiers qui existent.
- Une mise à jour se voit dès la première ouverture (`essais/navigateurs/mise-a-jour.py`). Tant que personne n'a rien touché, l'appli bascule seule ; ensuite, un bandeau « Nouvelle version prête » attend qu'on le touche. Jamais de rechargement pendant un geste.
- Une nouvelle version n'entre que si l'ancienne a un moment de repos : pas de flot continu de téléchargements (les photos partent une à la fois, avec une pause).
- Annuler ne défait que les cases du geste, et revenir à une copie ne touche que les avis de la personne qui le demande.
- L'essai complet : `python3 essais/navigateurs/appli.py` (coffre simulé, deux téléphones, mode avion, copies, version d'avant, avril 2027).
- Un service du dehors peut refuser ou traîner : un second prend le relais au bout de 3 secondes (`app/service/meteo.js`), ou l'écran montre la dernière réponse avec son heure.
- Vitesse, sur un téléphone lent simulé : premier écran en moins de 2,5 s, liste de 1 000 lieux en moins de 0,5 s, carte fluide au doigt.
- Lisible en plein soleil et d'une main : texte de 16 points au moins, contraste de 4,5, boutons de 44 points, les gestes utiles en bas. Mode sombre. Aucun écran vide sans une phrase qui dit quoi faire.
- Les identifiants des lieux et le format des cases ne changent jamais sans une migration essayée sur une copie du vrai tri.

## Mettre à jour l'appli

Suis `/publier`. En bref : copie du tri, essais, contrôle, gardien, envoi sur `main`, vérification en ligne, comparaison du tri. La personne a donné son accord permanent pour cette procédure : ne lui redemande pas, dis-lui ce qui a changé. L'adresse : `https://<compte>.github.io/voyages/`, à jour une à deux minutes après l'envoi.

## L'équipe

Un métier, un fichier dans `.claude/agents/`. Petite question : réponds seul. Vrai travail : un à trois agents à la fois, en parallèle seulement s'ils n'écrivent pas dans les mêmes fichiers. Si les agents ne sont pas proposés ici, lis le fichier du métier et fais-le toi-même.

| Pour | Agent |
|---|---|
| trouver les lieux d'une ville | chasseur, videos, gourmand |
| des infos sûres | verificateur, moment, citadin |
| des fiches qui donnent envie | conteur, photographe |
| la carte, les rues, les zones | cartographe |
| un programme, une journée | planificateur, veilleur |
| on est sur place | compagnon |
| après le voyage | souvenirs |
| l'appli elle-même | designer, batisseur, testeur |
| ne rien perdre, ne rien publier de privé | gardien (il peut dire non) |
| un œil neuf avant de rendre | critique |

Procédures dans `.claude/skills/` : `/reprendre`, `/nouvelle-ville`, `/vider-la-boite`, `/avant-depart`, `/sur-place`, `/publier`, `/fin-de-conversation`.

## Avant de rendre

Relis la demande point par point. Un point pas fait : « pas fini : il reste X ». Puis `/fin-de-conversation`.
