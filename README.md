# CrossDock Trace

Application web responsive de traçabilité des palettes dans un flux cross-dock, conçue pour les opérateurs terrain, le prestataire, JTEKT et les administrateurs.

## Démarrage

```bash
pnpm install
pnpm dev
```

Ouvrir ensuite `http://localhost:3000`.

Supabase est la base principale de l’application dès que les variables `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` sont renseignées avec de vraies valeurs. Si ces variables restent sur les placeholders d’exemple, l’application conserve un fallback local uniquement pour le développement.

Depuis le passage en version production, l’accès est protégé par un code unique côté serveur :

- `CROSSDOCK_AUTH_SECRET` : secret serveur long, au moins 32 caractères ;
- `CROSSDOCK_ACCESS_CODE=69714221` : code d’accès actuel.

Les codes ne sont jamais exposés dans le code front-end. La connexion crée un cookie httpOnly signé côté serveur.

## Fonctionnalités principales

- Dashboard KPI avec activité du jour, de la semaine et du mois : palettes/réceptions/expéditions.
- Réceptions en cours : saisie progressive, autosave toutes les 30 secondes, fournisseurs repliables, références multiples.
- Réceptions et expéditions multi-fournisseurs avec totaux palettes/quantités recalculés automatiquement.
- Statuts métier : `Brouillon`, `En cours`, `Validée`, `Annulée`.
- Validation finale verrouillée avec récapitulatif et génération automatique de documents.
- Identifiants palettes uniques au format `REC-YYYYMMDD-0001-001`.
- Carte graphique des travées JAPA, JAPL et JADI avec occupation en temps réel.
- Alertes automatiques configurables : seuil orange en heures et seuil rouge en heures.
- Recherche rapide par identifiant palette, numéro BL, fournisseur ou référence article.
- Agent IA local en français : questions en langage naturel, calculs vérifiables, chiffres clés, tableaux et graphiques simples.
- Indicateur de performance transporteur : palettes reçues, retards et litiges.
- Stock filtrable par fournisseur, travée, statut et date.
- Suivi palette détaillé au clic : réception, travée, historique des mouvements, litiges et expédition.
- Scanner QR mobile pour retrouver instantanément une palette.
- Réception multi-palettes avec photo de litige optionnelle.
- Expédition avec sélection des palettes et validation opérateur.
- Historique avec audit des connexions/actions et export Excel professionnel.
- Authentification obligatoire par code d’accès serveur et bouton de déconnexion.
- Écran d’administration des utilisateurs anonymisé RGPD, sans nom complet ni e-mail visible.
- Menu d’actions utilisateurs : modifier rôle/statut/code interne, activer/désactiver, archiver.
- Onglet Téléchargements avec bons de livraison et documents de réception générés.
- Génération PDF locale A4 pour les BL d’expédition et documents de réception.
- Espace Paramètres complet avec sauvegarde locale des préférences.
- Application vide au démarrage : aucune palette, réception, expédition, litige ou utilisateur fictif.
- Section expédition "Manque palettes stock" pour tracer les ajouts manuels hors stock.
- Palettes multi-références : une palette peut contenir plusieurs références avec quantités distinctes.
- Alerte BL en double avec confirmation et historisation.

## Pages de l’application

- `/` : dashboard opérationnel, recherche rapide, carte des travées, KPI et performance transporteur.
- `/agent-ia` : assistant conversationnel local pour interroger les données du cross-dock sans API externe.
- `/receptions/nouvelle` : réception en cours multi-fournisseurs, références, autosave, validation finale.
- `/stock` : liste des palettes actives avec filtres et accès au suivi.
- `/palettes/[id]` : écran de suivi complet d’une palette.
- `/scan` : scan QR téléphone et saisie manuelle de secours.
- `/expeditions/nouvelle` : expédition multi-fournisseurs/références avec sélection des palettes et BL PDF.
- `/litiges` : consultation et déclaration des litiges avec photos.
- `/historique` : historique global, journal d’audit, filtres et export Excel.
- `/telechargements` : liste, prévisualisation et téléchargement PDF des documents générés.
- `/utilisateurs` : gestion anonymisée des utilisateurs, rôles, statuts et codes internes.
- `/parametres` : configuration du site, cross-dock, référentiels, rôles, droits et exports.
- `/connexion` : page de connexion obligatoire avant accès aux pages internes.

## Paramètres disponibles

- Site : nom du site, nom de l’application, initiales/logo et mode test.
- Cross-dock : travées JAPA/JAPL/JADI, capacité par travée, seuil orange et seuil rouge.
- Opérations : fournisseurs, transporteurs, destinations et statuts palettes disponibles.
- Utilisateurs : aucun utilisateur configuré par défaut, rôles Prestataire/JTEKT/Admin et droits d’accès modifiables.
- Exports : format CSV/Excel et colonnes à inclure.

## Données de production et fallback local

L'application démarre vide. Aucune palette, réception, expédition, litige, BL ou utilisateur fictif n'est injecté dans le code.

Quand Supabase est configuré, les données métier sont lues et écrites dans la base. Si les variables Supabase restent vides ou sur les placeholders, un fallback local `localStorage` permet de travailler en développement sans créer de fausses données.

Le bouton **Vider les données locales** dans `/parametres` vide uniquement l'état local du navigateur. Il ne supprime pas les données Supabase.

Les opérations, documents et journaux d’audit sont conservés dans Supabase quand la connexion est active, ou dans le `localStorage` en fallback local. Les documents générés utilisent une numérotation unique :

- `BL-YYYYMMDD-0001` pour les bons de livraison ;
- `REC-YYYYMMDD-0001` pour les documents de réception.

Chaque validation crée un nouveau document, sans écraser les documents existants.

Les réceptions et expéditions annulées ne sont pas supprimées physiquement : elles restent visibles dans l’historique mais sont exclues des statistiques opérationnelles.

## Sécurité et RGPD

- Les routes internes sont protégées par `middleware.ts`.
- Le code d’accès unique est lu côté serveur via `CROSSDOCK_ACCESS_CODE`.
- La session est stockée dans un cookie `httpOnly`, signé avec `CROSSDOCK_AUTH_SECRET`.
- La page Utilisateurs n’affiche plus de nom complet ni d’adresse e-mail.
- Les champs critiques sont nettoyés avant enregistrement local pour limiter les données incohérentes ou injectées.

## Documents PDF

Lorsqu’une expédition est validée, CrossDock Trace génère automatiquement un bon de livraison PDF contenant :

- numéro BL unique ;
- date/heure de validation ;
- site expéditeur et destinataire ;
- transporteur, référence expédition, nombre de palettes ;
- type d’emballage, commentaires et identifiant opérateur anonymisé ;
- zones de signature expéditeur, transporteur et réceptionnaire.

Lorsqu’une réception est validée, un document de réception PDF est généré avec :

- numéro de réception unique ;
- origine, site de réception, transporteur ;
- nombre de palettes, statut conformité, litiges éventuels ;
- identifiant opérateur anonymisé et zone de signature.

Les PDF sont accessibles dans `/telechargements` avec filtre, prévisualisation et téléchargement.

## Export Excel

L’export Excel de `/historique` produit une ligne par référence et inclut les réceptions, expéditions, palettes, multi-références par palette, ajouts manuels hors stock et statuts annulés.

Colonnes principales : Type, Date, Numéro opération, BL, Transporteur, Travée, Destination, Fournisseur, Référence, Identifiant palette, Nombre palettes, Quantité, État, Commentaires, Statut, Ajout hors stock.

## Agent IA local

La page `/agent-ia` propose une interface de chat professionnelle. L’agent lit les palettes, expéditions et litiges déjà chargés par l’application depuis Supabase ou depuis le fallback local.

L’agent peut notamment répondre à :

- combien de palettes ont été réceptionnées à une date donnée ;
- combien de palettes sont en stock ;
- combien de palettes sont en retard au-delà d’un seuil ;
- quel fournisseur concentre le plus de litiges ;
- combien de palettes se trouvent dans une travée ;
- un résumé de l’activité du jour ;
- une comparaison réceptions / expéditions par fournisseur ;
- les transporteurs ayant le plus de retards.

Chaque réponse indique la méthode de calcul utilisée. Le moteur est isolé dans `lib/local-agent.ts` afin de préparer une future connexion Supabase/OpenAI sans modifier toute l’interface.

## Connexion Supabase

1. Créer un projet Supabase.
2. Ouvrir Supabase > SQL Editor.
3. Exécuter le script complet `supabase/schema.sql`.
4. Copier `.env.example` vers `.env.local`.
5. Renseigner :

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
CROSSDOCK_AUTH_SECRET=une-valeur-longue-et-secrete
CROSSDOCK_ACCESS_CODE=69714221
```

6. Redémarrer le serveur Next.js.

Le schéma production crée :

- `receptions`
- `reception_suppliers`
- `reception_items`
- `shipments`
- `shipment_suppliers`
- `shipment_items`
- `pallets`
- `pallet_items`
- `generated_documents`
- `action_logs`
- `app_users`

Chaque réception contient plusieurs fournisseurs, et chaque fournisseur contient plusieurs références. Les expéditions suivent la même structure.

### Variables Vercel

Dans Vercel :

1. Ouvrir le projet.
2. Aller dans `Settings`.
3. Aller dans `Environment Variables`.
4. Ajouter les variables :

```env
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
CROSSDOCK_AUTH_SECRET
CROSSDOCK_ACCESS_CODE
```

5. Renseigner les valeurs Supabase depuis `Project Settings > API` dans Supabase.
6. Redéployer le projet Vercel.

### Vérifier que Supabase écrit bien

1. Lancer l’application avec les variables Supabase renseignées.
2. Se connecter avec `69714221`.
3. Créer une réception dans `/receptions/nouvelle`.
4. Ajouter un fournisseur et une référence.
5. Cliquer sur `Sauvegarder`.
6. Dans Supabase > Table Editor, vérifier :
   - une ligne dans `receptions`,
   - une ligne dans `reception_suppliers`,
   - une ligne dans `reception_items`.
7. Valider définitivement la réception.
8. Vérifier :
   - les palettes dans `pallets`,
   - le détail multi-références dans `pallet_items`,
   - le document PDF dans `generated_documents`,
   - l’action dans `action_logs`.
9. Créer puis valider une expédition et vérifier :
   - `shipments`,
   - `shipment_suppliers`,
   - `shipment_items`,
   - mise à jour des palettes expédiées.

Note sécurité : l’application actuelle garde son écran d’accès par code. Les politiques Supabase autorisent l’`anon key` à lire/écrire les tables métier afin que l’application front puisse fonctionner. L’étape suivante recommandée sera de remplacer ces politiques par Supabase Auth ou Azure AD avec rôles RLS.

## Tester les nouvelles fonctionnalités

1. Copier `.env.example` vers `.env.local`.
2. Vérifier `CROSSDOCK_ACCESS_CODE=69714221` et le secret serveur.
3. Lancer `pnpm dev`, ouvrir `http://localhost:3000` et vérifier la redirection vers `/connexion`.
4. Se connecter avec le code `69714221`.
5. Réception simple : créer une réception, ajouter un fournisseur, une palette/groupe, une référence, puis valider.
6. Réception multi-fournisseurs : ajouter plusieurs fournisseurs et vérifier les totaux automatiques.
7. Palette multi-références : dans une palette/groupe, utiliser **Ajouter une référence à la palette**, saisir plusieurs références et vérifier le total pièces.
8. Expédition avec palettes stock : réceptionner puis valider des palettes, créer une expédition, sélectionner les palettes disponibles et valider.
9. Expédition avec manque palettes stock : ajouter un fournisseur dans la section rouge **Manque palettes stock**, valider et vérifier le statut **Ajout manuel hors stock** dans l’historique/export.
10. Alerte BL doublon : saisir un BL déjà utilisé, vérifier l’avertissement, choisir **Continuer quand même**, puis vérifier l’action dans l’historique.
11. Tester l’annulation d’une réception/expédition depuis `/historique` : elle reste historisée mais n’est plus comptée.
12. Tester l’export Excel dans `/historique` : vérifier les réceptions, expéditions, palettes, multi-références, ajouts hors stock et statuts.
