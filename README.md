# Backend API — KODAN Groupe d'Intervention

Backend REST complet (Node.js + Express + TypeScript + Zod), volontairement **découplé** du frontend par défaut afin que vous puissiez le lancer et le tester en local, le pousser sur **GitHub**, puis le déployer sur **Vercel** quand vous le souhaitez.

---

## 1. Lancer et tester en local

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Le serveur démarre sur `http://localhost:4000`.
Vérifiez son bon fonctionnement :

```bash
curl http://localhost:4000/api/health
```

Les données locales sont enregistrées automatiquement dans `backend/data/kodan-db.json`.

---

## 2. Connecter le frontend au backend (quand vous êtes prêt)

À la racine du projet frontend, créez un fichier `.env` (à partir de `.env.example`) et renseignez :

```env
VITE_API_URL=http://localhost:4000
```

Redémarrez ensuite le frontend (`npm run dev`).
Si `VITE_API_URL` reste vide, le site et le Backoffice continuent de fonctionner en mode autonome local sans dépendance au serveur.

---

## 3. Déployer sur Vercel via GitHub

1. Poussez ce dépôt sur votre compte **GitHub**.
2. Sur **Vercel**, cliquez sur **Add New Project** et sélectionnez ce dépôt GitHub.
3. Dans **Root Directory**, indiquez `backend`.
4. Ajoutez les variables d'environnement suivantes sur Vercel :
   - `CORS_ORIGIN` : l'URL exacte de votre frontend (ex. `https://kodan-groupe.vercel.app`)
   - `TOKEN_SECRET` : une chaîne aléatoire longue (32+ caractères)
   - `ADMIN_EMAIL` (optionnel) : adresse e-mail administrateur
   - `ADMIN_PASSCODE` (optionnel) : mot de passe administrateur imposé
5. Déployez : Vercel utilisera automatiquement `backend/vercel.json` et `backend/api/index.ts`.
6. Renseignez l'URL Vercel obtenue dans la variable `VITE_API_URL` de votre frontend.

> Note : Sur Vercel Serverless (système de fichiers en lecture seule), le stockage bascule automatiquement en mémoire. Pour une persistance durable en production sur Vercel, branchez une base externe (PostgreSQL / Supabase / Neon / MongoDB) dans `backend/src/store.ts`.

---

## 4. Endpoints principaux

### Publics
- `GET /api/health`
- `GET /api/kodan/services`
- `GET /api/kodan/catalogue`
- `GET /api/kodan/villas/lots`
- `GET /api/kodan/parametres`
- `POST /api/kodan/commandes`
- `POST /api/kodan/devis`
- `POST /api/kodan/villas/reservations`
- `POST /api/kodan/messages`

### Authentification Backoffice
- `GET /api/auth/status`
- `POST /api/auth/bootstrap` (création unique du premier compte admin)
- `POST /api/auth/login` (retourne un jeton `Bearer`)
- `GET /api/auth/me`
- `POST /api/auth/change-password`

### Administration (`Authorization: Bearer <token>`)
- `GET /api/admin/dashboard`
- `POST|PUT|DELETE /api/admin/produits/:id`
- `POST|PUT|DELETE /api/admin/services/:id`
- `PATCH|DELETE /api/admin/commandes/:id/statut`
- `PATCH|DELETE /api/admin/devis/:id/statut`
- `PUT /api/admin/villas/lots/:id`
- `PATCH|DELETE /api/admin/villas/reservations/:id/statut`
- `PATCH|DELETE /api/admin/messages/:id/statut`
- `PUT /api/admin/parametres`
