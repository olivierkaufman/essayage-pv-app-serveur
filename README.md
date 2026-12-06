# Essayage Paule Vasseur — serveur

API du salon d'essayage virtuel. Elle sert l'app mobile (`essayage-pv-app-native`) et servira plus tard le module web de paule-vasseur.com.

- Catalogue des vêtements (fichier `data/vetements.json` pour l'instant, MySQL ensuite).
- Essayage par IA via **FASHN** (`tryon-v1.6`). La clé API reste sur le serveur.
- La photo de la cliente reste en mémoire le temps de l'envoi : elle n'est jamais enregistrée.
- Garde-fous : clé partagée avec l'app, limite d'essayages par client et par jour.
- **Mode démo** : sans clé FASHN, aucun appel payant, le résultat simulé est la photo du vêtement.

## API

| Méthode | Adresse | Rôle |
|---|---|---|
| GET | `/api/sante` | Vérifier que le serveur tourne (et s'il est en mode démo) |
| GET | `/api/vetements` | Liste des vêtements avec l'URL de leur photo |
| POST | `/api/essayages` | Lancer un essayage : champs `photo` (fichier) et `vetementId` |
| GET | `/api/essayages/:id` | Suivre un essayage : `en_cours`, `termine` (avec `image`) ou `echec` |

Toutes les adresses sauf `/api/sante` demandent l'en-tête `X-App-Key` si `APP_KEY` est défini.

## En local

```bash
npm install
cp .env.example .env   # puis renseigner les valeurs
npm run dev
npm test
```

## Mise en ligne sur Hostinger

Même méthode que SAPHIR et SlideDeck :

1. hPanel → Sites web → Ajouter une application Node.js, depuis GitHub : `olivierkaufman/essayage-pv-app-serveur`, branche `main`.
2. Fichier de démarrage : `server.js`. Version de Node : 20 ou plus.
3. Variables d'environnement : celles de `.env.example` (`FASHN_API_KEY`, `APP_KEY`, limites).
4. Sous-domaine proposé : `api-essayage.paule-vasseur.com`.
5. Vérifier : `https://api-essayage.paule-vasseur.com/api/sante` doit répondre `{"ok":true,...}`.

## Ajouter un vêtement

1. Déposer la photo dans `public/vetements/` (JPEG, environ 800 × 1200 px).
2. Ajouter une entrée dans `data/vetements.json` : `id`, `nom`, `categorie` (`haut`, `bas`, `robe`, `veste`), `photo` (nom du fichier), `urlFiche`.
