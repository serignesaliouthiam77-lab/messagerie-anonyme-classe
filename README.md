# DAKAR ANONYME 👻

Application web mobile de discussion anonyme entre membres d'une classe, avec espaces multi-établissements et modération.

## Fonctionnalités
- Connexion anonyme Supabase Auth pour les discussions.
- Rejoindre un établissement avec un code, puis rejoindre une classe.
- Pseudos anonymes, messages de classe et mises à jour en temps réel.
- Suppression de ses propres messages et signalement des messages inappropriés.
- Modération des messages : approbation ou refus avant publication.
- Annonces d'établissement soumises à validation.
- Espace d'administration avec compte e-mail/mot de passe séparé de la session de discussion.
- Création d'établissement et génération d'un code de partage.
- Création de classes rattachées à un établissement et génération de leurs codes d'accès.
- Gestion des rôles membre/modérateur et nomination des modérateurs de classe.

## Configuration Supabase
Dans Supabase, activer **Authentication → Sign In / Providers → Anonymous Sign-Ins**.
Activer également l'inscription e-mail/mot de passe pour les comptes d'administration.

Le navigateur utilise uniquement l'URL du projet et sa clé publishable. Ne jamais placer une clé `service_role` ou une clé secrète dans le frontend.

Les migrations de structure, d'administration, de modération et d'optimisation RLS sont déjà appliquées au projet Supabase DAKAR ANONYME V1.

## Premier démarrage administrateur
1. Ouvrir l'application.
2. Dans **Administration DAKAR ANONYME**, créer un compte avec une adresse e-mail et un mot de passe.
3. Si Supabase demande une confirmation e-mail, confirmer l'adresse puis se connecter.
4. Créer un établissement : son code d'accès s'affiche dans le tableau de bord.
5. Les élèves rejoignent l'établissement avec ce code depuis l'écran d'accueil.
6. Le propriétaire peut attribuer le rôle modérateur à des membres et nommer les modérateurs de classe.

L'espace de discussion utilise une session anonyme séparée. Un administrateur qui veut aussi participer aux discussions doit rejoindre l'établissement depuis l'écran d'accueil avec son profil anonyme.

## Publication GitHub Pages
Le workflow `.github/workflows/pages.yml` publie le site lors d'un push sur `main`. Dans **Settings → Pages**, sélectionner **GitHub Actions** comme source.
Le workflow `.github/workflows/validate.yml` vérifie la syntaxe JavaScript et la présence des identifiants HTML utilisés par l'application.

## Limites et sécurité avant production
- Les comptes anonymes ne sont pas récupérables après déconnexion, effacement des données du navigateur ou changement d'appareil.
- Prévoir CAPTCHA, limitation anti-abus, procédure de signalement et règles de protection des mineurs avant un lancement public.
- Les fonctions SECURITY DEFINER internes sont rangées dans le schéma privé ; les RPC exposées sont SECURITY INVOKER. L'analyseur de sécurité Supabase ne remonte actuellement aucun avertissement.
- Les index signalés comme inutilisés sont à réévaluer après l'arrivée de données réelles ; le projet est encore vide.
- Tester les parcours avec des comptes de membre, modérateur de classe, modérateur d'établissement et propriétaire avant d'ouvrir l'application à tous.
