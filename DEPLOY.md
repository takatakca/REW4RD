# DEPLOY — REW4RD by TAKATAK (`239362NZSVFSC`)

État : brouillon au portail développeur, scaffold de code déposé dans ce dépôt le 2026-10-28. Voici exactement ce qui reste, pour la vague portail (aucun secret ici — noms de variables seulement).

## 0. Gate de livraison — NO-GO LIVE (audit 2026-12-14)

Le statut `portalStatus` du manifeste reste `draft`. Ne pas soumettre l'application, l'activer sur un marchand réel ou accepter de fonds tant que les points suivants ne sont pas prouvés :

1. **Émission** — `POST /api/cards` appelle actuellement `issueCard` sans vérifier le paiement d'une commande Clover. Ajouter la vérification serveur d'une commande payée, son montant exact, les remboursements/annulations et une clé d'idempotence avant d'émettre un code.
2. **Recharge** — `POST /api/cards/reload` crédite actuellement le registre sans commande ni paiement Clover vérifié. Exiger la même preuve de paiement et l'idempotence.
3. **Rédemption** — `redeemCard` débite le registre interne, mais la route ne crée pas de paiement Clover sur la commande avec le tender REW4RD. Implémenter le paiement, l'idempotence et la réconciliation des échecs avant de débiter définitivement le solde. La création du tender seule ne suffit pas.
4. **Concurrence et comptabilité** — le verrou actuel est un `Map` mémoire local au processus, pas un verrou PostgreSQL multi-instance. De plus, `liability()` demande 100 000 lignes alors que le store PostgreSQL plafonne une liste à 10 000 : le total peut être incomplet à grande échelle. Corriger et tester ces deux points.
5. **Infrastructure et acceptation** — confirmer dans le portail Clover l'app `239362NZSVFSC`, les permissions, OAuth, webhooks et plans; déployer sur Coolify avec PostgreSQL et secrets runtime; vérifier SHA servi, `/api/health`, `storageMode=postgres`, `missing=[]`, installation sandbox et scénarios succès/échec/doublon/remboursement sur marchand de test.

Les références Clover utiles sont liées dans `docs/RELEASE_READINESS_2026-12-14.md`. Les étapes réservées au propriétaire restent dans les sections ci-dessous et dans l'issue GitHub #2. Aucun secret, identifiant Coolify ou accès au portail ne doit être ajouté au dépôt.

## 1. Developer Dashboard (portail développeur Clover, compte 9KJ25ATT15TTW)

- [ ] Ouvrir l'app `239362NZSVFSC` → vérifier nom, pays (Canada), type d'app.
- [ ] **Permissions** à demander : Orders R/W · Payments R/W (tender) · Customers R/W · Merchant R ; Ecommerce pour la vente web (justifications dans `docs/listing/` quand un package existe).
- [ ] **OAuth** : régler l'URL de redirection à `{APP_BASE_URL}/api/clover/connect/callback`.
- [ ] **Webhooks** : régler l'URL à `{APP_BASE_URL}/api/clover/webhooks`, abonner les événements : O, P, A ; coller le `verificationCode` reçu au premier POST ; noter le code d'auth du webhook → variable `CLOVER_WEBHOOK_AUTH` (coffre/serveur, jamais ici).
- [ ] **Facturation App Market** : créer les 3 plans d'abonnement — **Base 50 $/mois · Premium 100 $/mois · VIP 150 $/mois** (CAD) et y associer les fonctionnalités du README.
- [ ] **Fiche marketplace** : téléverser description FR/EN + légaux depuis `docs/listing/` ; icône, couverture et captures (voir la liste de contrôle du package ; couvertures premium dans `~/workspace/clover-apps/assets-premium/` quand elles existent) ; vidéo de démo à tourner depuis le prototype.

## 2. Variables d'environnement (serveur de l'app — noms seulement)

`CLOVER_APP_ID` (= `239362NZSVFSC`) · `CLOVER_CLIENT_ID` · `CLOVER_CLIENT_SECRET` · `CLOVER_WEBHOOK_AUTH` · `CLOVER_API_BASE` · `APP_BASE_URL` · `DATABASE_URL`

## 3. Test

- [ ] Installer l'app sur le marchand de test et compléter le flux OAuth (connect/start → callback).
- [ ] Déclencher un événement de chaque type abonné et vérifier la réception au webhook (200, en-tête X-Clover-Auth validé).
- [ ] Suivre les instructions de test du package (`docs/listing/PACKAGE.md`) pour la revue Clover.

## 4. Soumission

- [ ] Soumettre pour révision seulement quand la fiche, les plans et les tests ci-dessus sont verts.

## 5. Mise en ligne de l’app (Coolify) — ajouté 2026-10-28

Le code est maintenant une vraie application Next.js 16 (OAuth Clover, webhooks, base de données, tableau de bord).
Adresse proposée : `https://rew4rd.on2go.ca` (à créer dans le DNS ; toute autre adresse https fonctionne).

### 5.1 Coolify (propriétaire)

1. Coolify → **New resource → Public/Private repository** → `takatakca/REW4RD` → branche `main`
   (après fusion de la PR) → **Build pack : Dockerfile** → port **3000** → domaine `https://rew4rd.on2go.ca`.
2. Base de données : Coolify → **New resource → PostgreSQL 16** (une par app, ou une base partagée avec un utilisateur
   par app) → copier l'URL interne dans `DATABASE_URL`. Les tables se créent seules au premier appel.
3. Variables d'environnement (Runtime) — **noms seulement ici, valeurs dans Coolify** :

| Variable | Valeur |
|---|---|
| `CLOVER_APP_ID` | `239362NZSVFSC` |
| `CLOVER_CLIENT_SECRET` | App Secret (Developer Dashboard → app `239362NZSVFSC` → App Settings) |
| `CLOVER_WEBHOOK_AUTH` | code d'auth du webhook (après la vérification, étape 5.2) |
| `CLOVER_API_BASE` | `https://api.clover.com` (sandbox : `https://apisandbox.dev.clover.com`) |
| `APP_BASE_URL` | `https://rew4rd.on2go.ca` |
| `DATABASE_URL` | URL PostgreSQL de Coolify |
| `TOKEN_ENCRYPTION_KEY` | `openssl rand -hex 32` (scelle les jetons Clover des marchands — ne jamais la changer après) |
| `SESSION_SECRET` | `openssl rand -hex 32` |
| `ADMIN_TOKEN` | `openssl rand -hex 24` |
| `OWN_MERCHANTS` | `YJ4W50YPJQSQ1` (On2GO.CA) et nos autres marchands : forfait VIP, jamais facturés |
| `NEVER_WRITE_MERCHANTS` | `RNVTBYMCKXEJ1` (On2GO.ca dormant — lecture seule) |
| `FOODHUB_URL` / `FOODHUB_SUITE_SECRET` | facultatif — lien Suite TAKATAK (voir 5.3) |

4. Deploy. Vérifier `https://rew4rd.on2go.ca/api/health` → `"ok": true`, `"storageMode": "postgres"`, `"missing": []`.
5. Tâche planifiée Coolify (toutes les 5 min) : `curl -fsS -H "Authorization: Bearer $ADMIN_TOKEN" https://rew4rd.on2go.ca/api/cron`.

### 5.2 Developer Dashboard Clover (app `239362NZSVFSC`)

- **App Settings → Site URL** : `https://rew4rd.on2go.ca` · **Alternate Launch Path** : `/api/clover/connect/callback`
- **REST Configuration → Default OAuth Response** : `Code`
- **Webhooks → URL** : `https://rew4rd.on2go.ca/api/clover/webhooks` → Clover envoie un `verificationCode` : il apparaît dans les
  journaux Coolify (`[rew4rd] Clover webhook verification code: …`) et ici :
  `curl -H "Authorization: Bearer $ADMIN_TOKEN" https://rew4rd.on2go.ca/api/clover/webhooks` → le coller dans le Dashboard →
  copier le code d'auth affiché dans `CLOVER_WEBHOOK_AUTH` → redeploy.
- Événements : O, P, A.
- Plans de facturation : les noms doivent contenir **Base**, **Premium** ou **VIP** (l'app lit le palier depuis le nom du plan).
- Légaux : `https://rew4rd.on2go.ca/legal/privacy`, `/legal/terms`, `/legal/confidentialite`, `/legal/conditions` (si présents dans `docs/legal/`).

### 5.3 Suite TAKATAK (facultatif, avec Food Hub)

Food Hub (Coolify) : `FOODHUB_SUITE_REW4RD_URL=https://rew4rd.on2go.ca/api/suite/events` et
`FOODHUB_SUITE_REW4RD_SECRET=<openssl rand -hex 32>` ; ici : `FOODHUB_URL=https://foodhub.on2go.ca` et
`FOODHUB_SUITE_SECRET=<la même valeur>`. Contrat : `takatakca/foodhubca` → `docs/TAKATAK_SUITE.md`.

### 5.4 Test sur le marchand de test

Installer l'app sur le marchand de test → l'ouvrir depuis le tableau de bord Clover → on arrive sur
`https://rew4rd.on2go.ca/app` connecté. Déclencher une commande / un paiement → vérifier dans les journaux que le webhook passe (200).

### 5.5 Ce qui reste (code)

Voir `README.md` › « État du code ».

## 6. Tableau de bord premium, rôles et suite — ajouté 2026-10-29

1. **Clover Developer Dashboard → l'app → Permissions : cocher « Employees : Read »** (si ce n'est pas déjà fait). Sans
   elle, Clover ne dit pas le rôle de la personne qui ouvre l'app : tout le monde est traité comme propriétaire (bannière
   dans Compte → Actions autorisées). Après le changement, rouvrir l'app depuis Clover.
2. Rien d'autre à régler pour le menu, le compte, les actions autorisées et le journal : tout est dans l'app.
3. Optionnel : `SUPPORT_URL` (adresse https de la page de soutien TAKATAK) ajoute le bouton « Écrire au soutien » dans
   Aide.
4. Suite TAKATAK : avec `FOODHUB_URL` + `FOODHUB_SUITE_SECRET` réglés, l'app annonce à Food Hub chaque restaurant qui
   l'installe ou la retire, et lit l'annuaire pour son sélecteur d'apps. Il faut la version de Food Hub qui a
   `/api/suite/v1/directory` (PR Food Hub #102). La tâche planifiée `/api/cron` renvoie les annonces manquées et vide le
   journal d'activité de plus de 180 jours.
5. Vérifier après déploiement : ouvrir l'app depuis Clover → le menu de gauche, Compte → Profil (votre nom et votre rôle
   « confirmé »), Compte → Actions autorisées, TAKATAK Suite (les apps installées s'affichent « Installée »).


## 2026-11-04 — Customer balance bridge

Optional server-only read access for verified Food Hub customers is implemented. Configure the existing dedicated suite URL/key and the same explicit `FOODHUB_CUSTOMER_SUITE_MERCHANTS` website-to-one-merchant map on both servers. PostgreSQL and an active installed merchant record are required in production. See `docs/CUSTOMER_BALANCE_BRIDGE.md` for the full contract, limits and local HTTP/database proof. Keys and real mappings remain in server settings, never Git. No live deployment or Clover certification is claimed.
