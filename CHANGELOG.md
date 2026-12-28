# Historique des versions

Une version publiée par ligne, avec son commit. Pour revenir en arrière : `git revert`, puis augmenter `VERSION` dans `sw.js`.

## 2.0.0, 28 décembre 2026
Nouvelle interface d'une journée, thème Forêt. Le format des données ne change pas.
- Trois onglets : Plan, En route, Bilan. L'app ouvre celui qui convient au moment.
- En route : la ligne du jour, à l'échelle du temps. Trait plein pour ce qui est fait, tirets pour ce qui reste, demi-tour, coucher du soleil et nuit. Un point sans heure calculable n'y est pas placé.
- Plan : l'itinéraire sur le même ruban, avec les heures attendues. Chaque section fermée montre ce qu'elle contient.
- Bilan : prévu et réel sur une bande. Sur ordinateur, cette bande est en haut et les trois volets sont visibles.
- Relevé météo : rose des vents, relevé précédent à côté des champs, boutons + et - pour la température.
- L'heure de demi-tour est dans l'itinéraire, pour toutes les activités, et dans le PDF même sans ski.
- Calculs de la ligne dans `js/ligne.js`, testés à part.

## 1.8.0, 27 décembre 2026 (560055c)
Revue de l'interface.
- Texte agrandi à 200 % : les boutons du bas passent sur deux rangs et l'en-tête ne déborde plus.
- Ordinateur : la barre de saisie rapide est sous la colonne de gauche et ne cache plus le formulaire.
- Téléphone couché : la barre passe sur le côté, le prochain point reste visible.
- Relevé météo : température, ciel, vent et pression d'abord, le reste replié avec un résumé. « Terminé » reste toujours visible dans toutes les fiches.
- Itinéraire : chaque segment tient sur une ligne et s'ouvre au toucher.
- Les sections ouvertes suivent ce qui est déjà noté, pas seulement l'heure.
- Page d'une sortie : les jours d'abord. Accueil : la journée en cours est le bouton principal.
- Flèches pour changer de jour, « Aucun point prévu » plus discret, unités qui ne se séparent plus de leur nombre, pas de « Sauvegarder » sans sortie.

## 1.7.2, 26 décembre 2026 (6383c3b)
- La section Randonnée suit la même règle que les autres.
- Chaque section d'activité peut être retirée. Ses données sont gardées et reviennent si on la rajoute.
- « Ajouter une section » est maintenant au bas de la journée.

## 1.7.1, 26 décembre 2026 (2990678)
- La section Ski et neige apparaît seulement selon l'activité, si elle contient des données, ou si on l'ajoute.

## 1.7.0, 26 décembre 2026 (6ef67e8)
- Section Mer : observations, marées téléchargées (Service hydrographique du Canada), phase de la lune, courants.
- Section Rivière et lac : rapides, portages, débit écrit à la main.
- Limites de vent et de vagues du groupe, échappatoires, vêtements.
- Temps estimé sur l'eau avec courant, et en portage avec plusieurs trajets.
- Sauvegardes au format 3.

## 1.6.0, 26 décembre 2026 (446babd)
- Import d'un tracé GPX ou CalTopo (GeoJSON) : segments, distances, dénivelés, azimuts magnétiques et coordonnées UTM, avec aperçu et choix des points.

## 1.5.0, 26 décembre 2026 (1fe930c)
- Synchronisation entre le téléphone et l'ordinateur avec un compte Google (Firebase). Fusion champ par champ, fonctionne sans réseau.

## 1.4.2, 26 décembre 2026 (af2eb40)
- Le lien « Accueil » revient en haut de chaque page.

## 1.4.1, 26 décembre 2026 (fbcbd07)
- Récupération des anciennes sorties une fiche à la fois, avec la progression affichée.
- « Continuer sans elles » cache l'avis sans rien effacer.
- La deuxième copie utilise une base neuve, jamais bloquée par l'ancienne.

## 1.4.0, 26 décembre 2026 (5932cdb)
- Nouveau stockage : chaque frappe est enregistrée aussitôt dans localStorage, qui fait démarrer l'app. IndexedDB devient une deuxième copie, en arrière-plan. Une base bloquée n'empêche plus l'app de s'ouvrir.
- Les anciennes sorties sont recopiées dès que la base répond.

## 1.3.6, 26 décembre 2026 (b677757)
- Corrigé : page verte avec seulement « Réglages ». Une autre copie de l'app (vieil onglet en veille) retenait la base de données, et l'app attendait sans fin.
- Une copie cachée libère maintenant la base, et relit les données à son retour à l'écran.
- Si les données tardent, l'app l'explique au lieu d'afficher une page vide ou une liste faussement vide.

## 1.3.5, 26 décembre 2026 (0ca3d71)
- Retour à la version 1.3.0, à la demande de Raoul. Les changements 1.3.1 à 1.3.4 sont retirés (ils restent dans l'historique).
- Seul ajout : glisser vers le bas ne recharge plus la page.

## 1.3.4, 26 décembre 2026 (969aa95)
- Glisser vers le bas ne recharge plus la page (cause du blocage sur Android toujours inconnue).
- « Mettre à jour » rouvre l'app au lieu de la recharger.
- « Copier le diagnostic » et « Tester un rechargement » dans les réglages.

## 1.3.3, 26 décembre 2026 (f00b749)
- Lien « Accueil » en haut de chaque page, qui mène directement à la liste des sorties.

## 1.3.2, 26 décembre 2026 (c07e224)
- Rechargement bloqué sur certains téléphones (cause pas encore confirmée) : la base est libérée avant de quitter la page, redemandée si elle ne répond pas, et l'app relance seule une ouverture neuve après 3 secondes.
- Chaque frappe est aussi copiée immédiatement : rien n'est perdu même en rechargeant en pleine frappe.
- Les étapes du démarrage sont notées pour trouver la cause.

## 1.3.1, 26 décembre 2026 (e62ac44)
- Corrigé : recharger la liste des sorties après le bouton Retour ouvrait la journée en cours.
- Mise à jour tout ou rien : chaque fichier est vérifié par son empreinte avant l'installation.
- Message et réparation à la place d'un écran vide si l'app ne démarre pas.
- Numéro de version et « Vérifier les mises à jour » dans les réglages.

## 1.3.0, 26 décembre 2026 (9724db6)
- Section Ski et neige : bulletin, danger par étage, problèmes, demi-tour, observations, tests du manteau, retour. Aucune cote de stabilité.
- Fiche des symboles, tendances, Beaufort et zones AEQ.
- Calculs hors ligne : déclinaison (WMM2025), temps estimé selon la règle du guide, tendances de température et de pression, conversion UTM et latitude/longitude.
- Sauvegardes au format 2 (les fichiers de format 1 s'importent toujours).
- Tests navigateur ajoutés au dépôt.

## 1.2.0, 26 décembre 2026 (9d7babb)
- PDF de la journée et de la sortie, créé hors ligne.

## 1.1.1, 26 décembre 2026 (a89bc4c)
- Sélecteur d'heure intégré à l'app.

## 1.1.0, 26 décembre 2026 (044577c)
- Date du jour corrigée, choix de l'heure, lever et coucher du soleil, position GPS.

## 1.0.0, 26 décembre 2026 (4872fc9)
- Sorties, itinéraire, randonnée, météo et notes, hors ligne, avec sauvegarde.
