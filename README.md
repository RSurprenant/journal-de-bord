# Journal de bord

Journal de bord de plein air pour téléphone et ordinateur. Fonctionne entièrement hors ligne une fois ouvert avec du réseau.

- Tous les champs acceptent du texte libre. Les symboles et boutons sont des raccourcis.
- Les données sont sur l'appareil. Si on se connecte, elles sont aussi synchronisées dans le projet Firebase privé du propriétaire. Rien n'est envoyé dans ce dépôt.
- La sauvegarde est un fichier JSON qu'on peut importer sur un autre appareil. L'import fusionne champ par champ.

Aucune compilation : ce sont des fichiers statiques. Tests des calculs : `npm test`. Tests navigateur : `tests/navigateur/`. Historique : `CHANGELOG.md`. À chaque publication, changer `VERSION` dans `sw.js`.

Polices Barlow et Barlow Condensed, licence SIL OFL (`fonts/OFL.txt`).

PDF : [pdf-lib](https://github.com/Hopding/pdf-lib) et [@pdf-lib/fontkit](https://github.com/Hopding/fontkit), licence MIT (`vendor/`).

Déclinaison : modèle magnétique mondial WMM2025 (NOAA/NCEI et British Geological Survey), valide jusqu'à la fin de 2029.
