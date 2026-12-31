---
name: publier
description: Mettre l'appli à jour sans toucher au tri, avec copie, essais, contrôle en ligne et retour possible. Pour toute modification visible sur le téléphone.
---
# Mettre à jour

La personne a donné son accord permanent. Ne lui redemande pas. Une étape rouge : on s'arrête.

1. **Copie.** Agent gardien, partie « avant ». Rien ne part sans une copie datée du tri.
2. **Essais.** Agent testeur. Les deux moteurs, réseau coupé, le cas réel, et `python3 essais/navigateurs/mise-a-jour.py` : la nouvelle version se voit dès la première ouverture.
3. **Contrôle.** `node outils/controle.mjs`. Rien de privé, taille sous 900 Mo.
4. **Version.** Change `VERSION` dans `sw.js`. Ajoute une ligne lisible dans `NOUVEAUTES.md` : ce que ça change pour eux.
5. **Retour possible.** Garde la version en ligne dans une branche avant d'envoyer : `git push origin origin/main:refs/heads/avant-<date>`. Pas d'étiquette (tag) : elles sont refusées depuis Claude, et le refus bloque aussi la branche envoyée avec.
6. **Envoi.** D'abord sur la branche `prochaine`. Voyant GitHub vert : envoie sur `main`. Rouge : corrige, rien ne part. Pas de voyant : ce sont tes essais de l'étape 2 qui comptent.
7. **En ligne.** Attends la nouvelle version (une à deux minutes), ouvre l'adresse si tu y as accès, vérifie l'écran modifié. Pas d'accès : dis à la personne quoi regarder.
8. **Après.** Agent gardien, partie « après ». Zéro différence dans le tri.

**Ça tourne mal ?** Remets la version gardée tout de suite, dis-le, cherche ensuite.

**Rends** : « mis à jour », ce qui change en une ou deux phrases, et le geste pour le voir.
