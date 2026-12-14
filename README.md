# REW4RD by TAKATAK

**App ID Clover (production) :** `239362NZSVFSC`
**Développeur :** TAKATAK (compte développeur Clover 9KJ25ATT15TTW)
**État au portail :** brouillon (draft) — rien de soumis.
**Dépôt :** takatakca/REW4RD

## Portée et état réel du code

**État de livraison : NO-GO LIVE (2026-12-14).** REW4RD est un prototype Clover; le portail développeur est encore enregistré en brouillon et aucune acceptation de production n'est certifiée. Ne pas soumettre l'app ni l'utiliser pour de vraies cartes avant la fermeture des gates de `DEPLOY.md`.

**Présent dans le code source** : registre interne des cartes, codes dont seule l'empreinte SHA-256 est conservée, consultation de solde, débit partiel dans le registre, rechargement interne, calcul de passif et création d'un tender Clover personnalisé.

**Limites critiques** :
- L'émission et le rechargement ne vérifient pas encore qu'une commande Clover correspondante a été payée avec succès.
- La rédemption met à jour le registre interne, mais ne crée pas encore le paiement Clover associé au tender.
- L'API renvoie un payload QR texte; elle ne génère ni image QR imprimable ni livraison par courriel.
- La vente Ecommerce, le registre partagé entre marchands/succursales et l'intégration native Clover Gift Cards restent à faire.
- Le verrou de carte est local au processus; il ne garantit pas l'exclusion mutuelle entre plusieurs instances PostgreSQL.
- Les tests source ne certifient ni le portail Clover, ni un marchand réel, ni Coolify/PostgreSQL de production.

## Paliers (doctrine de prix de Matt, 2026-10-28)

Chaque app a SES propres paliers. Base = le nécessaire essentiel · Premium = plus d'avantages · VIP = le full kit, tout ce que Clover offre pour la catégorie.

- **Base 50 $/mois** — vente de cartes physiques et numériques (code + QR) depuis une commande Clover ; activation à la vente ; échange partiel comme tender personnalisé à la caisse ; solde par code/QR.
- **Premium 100 $/mois** — + vente sur le site du marchand via Ecommerce (la vente devient une commande Clover) ; échange à la borne et au checkout web ; recharges partout ; solde par téléphone (même client que LOY4LTY).
- **VIP 150 $/mois** — full kit : registre de groupe multi-succursales complet ; rapports de passif en continu vers 4CCOUNTING ; option d'arrimage à l'API Cartes-cadeaux Clover pour les marchands au programme Clover Gift Cards ; cartes promo pilotées par M4RKETING.

Prix facturés via les plans d'abonnement du Clover App Market (à créer au portail — voir DEPLOY.md).

## Permissions Clover visées

Orders R/W · Payments R/W (tender) · Customers R/W · Merchant R ; Ecommerce pour la vente web

## Structure

- `docs/listing/` — fiche marketplace (description FR/EN) et textes légaux, depuis le package de soumission local (`~/workspace/clover-apps/`)
- `app/api/clover/` — points d'entrée webhook + OAuth (scaffold, même patron que Food Hub)
- `lib/clover/config.ts` — configuration par variables d'environnement (aucun secret dans le code)
- `config/app.config.json` — identité de l'app et paliers
- `DEPLOY.md` — ce qui reste à faire, étape par étape, pour la vague portail

## Le système unique TAKATAK

Cette application fait partie de la suite TAKATAK sur Clover : toutes les apps partagent le même dos d'événements (webhooks Clover), le même **client unique reconnu par son numéro de téléphone** (+ courriel), et les mêmes commandes et paiements Clover. Aucune app ne vit en silo : les données qu'elle produit alimentent les autres apps de la suite (voir « Clover API — Main Stuff — Robot Notepad », section 3, déposé au Drive Opérations et dans `~/workspace/clover-apps/`).


## Inventaire technique du prototype (audit 2026-12-14)

Application Next.js 16. Cet inventaire décrit le code source; il ne constitue pas une preuve de déploiement ou d'acceptation en production.

**Ce qui marche :**
- **Commun (kit Suite TAKATAK, identique dans les 9 apps)** : connexion Clover OAuth v2 (jetons scellés, rafraîchis
  seuls, supprimés à la désinstallation) · webhook Clover (vérification, X-Clover-Auth, chaque événement une fois) ·
  base PostgreSQL (ou mémoire en dev) · session marchand · paliers Base / Premium / VIP lus depuis la facturation
  Clover (`OWN_MERCHANTS` = VIP) · marchand `RNVTBYMCKXEJ1` en lecture seule · lien Suite TAKATAK avec Food Hub ·
  page d'accueil FR/EN, tableau de bord `/app`, pages légales `/legal/*`, `/api/health`, `/api/cron`, clés d'appareils.
- **Tableau de bord premium (2026-10-29, kit commun)** : menu latéral avec sous-menus (les écrans de cette app,
  Suite TAKATAK, Mon compte, Aide) · Mon compte → Profil, Forfait et facturation, Actions autorisées, Appareils,
  Paiements et dépôts, Sécurité et données (export JSON), Journal d'activité · rôle Clover de la personne (propriétaire,
  administrateur, gérant, employé) vérifié par le serveur pour chaque action sensible, et noté au journal · sélecteur
  des 9 apps de la suite (annuaire Food Hub) · version mobile. Comment tout s'emboîte : `docs/SUITE_KIT.md`.
- Registre interne : code de 16 caractères (seule son empreinte SHA-256 est conservée), émission 5 $–1000 $, consultation, débit partiel, recharges et calcul de passif. Ces opérations ne sont pas encore liées à un cycle de paiement Clover vérifié.
- Loi du Québec : aucune date d'expiration, aucuns frais d'inactivité
- Tender Clover personnalisé « Carte-cadeau REW4RDS » créé à la connexion; la route de rédemption n'enregistre pas encore le paiement Clover correspondant. Le test de concurrence couvre un seul processus, pas plusieurs instances.

**Ce qui reste avant toute mise en production :**
- Vérifier le paiement Clover d'une commande avant émission/recharge, avec idempotence par commande.
- Enregistrer et réconcilier le paiement Clover du tender avant de débiter définitivement le solde.
- Verrouillage transactionnel multi-instance et pagination fiable du passif au-delà de 10 000 cartes.
- Vente web via Ecommerce Clover (Premium), livraison courriel, QR imprimé, registre multi-succursales et éventuel arrimage à l'API Cartes-cadeaux Clover (VIP).
- Vérification propriétaire du portail Clover, du déploiement Coolify, de PostgreSQL et des parcours réels sur marchand de test.

**Développer :** `npm install` · `npm run dev` · `npm run typecheck` · `npm test` · `npm run build`. Règles pour
les agents : `AGENTS.md` ; journal : `WORKLOG.md`.
