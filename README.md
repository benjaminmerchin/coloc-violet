# Comptes de la coloc

Une page unique, protégée par mot de passe, servie par GitHub Pages depuis `docs/`.
Les chiffres sont chiffrés (AES-256-GCM, clé dérivée du mot de passe par PBKDF2, 600 000 itérations) : sans le mot de passe, la page publiée ne contient rien de lisible.

## Fichiers

- `data.json` : les chiffres en clair. **Jamais publié** (dans `.gitignore`).
- `mot-de-passe.txt` : le mot de passe du site. **Jamais publié** (dans `.gitignore`).
- `template.html` : la page (mise en page, calculs, déchiffrement).
- `build.mjs` : chiffre `data.json` et écrit `docs/index.html`.
- `salt.txt` : sel de chiffrement, pas secret. Le garder permet à « Rester connecté » de survivre aux mises à jour.

## Ajouter un remboursement

1. Dans `data.json`, ajouter une ligne dans `repayments` :
   ```json
   { "period": "15 janv. 2027", "amount": 50 }
   ```
   et changer `updated` pour la date du jour.
2. `node build.mjs`
3. `git commit -am "Remboursement" && git push`

Tous les totaux (dette au départ, reste, graphique) sont recalculés à partir des lignes.

## Changer le mot de passe

Modifier `mot-de-passe.txt`, puis `node build.mjs` et push. Les anciennes versions restent dans l'historique git, chiffrées avec l'ancien mot de passe.

## Aperçu local

```sh
python3 -m http.server 8791 --bind 127.0.0.1 -d docs
```
puis ouvrir http://localhost:8791 (le déchiffrement demande `https` ou `localhost`).
