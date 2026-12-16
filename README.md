# DAKAR ANONYME 👻

Application web mobile de discussion anonyme entre membres d'une classe, en français et optimisée Android.

## V1
- Connexion anonyme Supabase Auth.
- Rejoindre une classe avec un code.
- Pseudos et messages en temps réel.
- Suppression de ses propres messages.
- Signalement des messages inappropriés.
- Interface bleu nuit, blanc et bleu clair.

## Configuration
Dans Supabase, activer **Authentication → Sign In / Providers → Anonymous Sign-Ins**.
Le frontend utilise uniquement l'URL du projet et la clé publishable. Ne jamais publier de clé `service_role` ou secrète.

Les tables, politiques RLS et la fonction SQL `join_class` doivent être installées dans le projet Supabase. Les comptes anonymes ne sont pas récupérables après déconnexion, effacement des données du navigateur ou changement d'appareil. Pour une mise en production, ajouter CAPTCHA, limitation anti-abus et modération administrative.

## GitHub Pages
Dans **Settings → Pages**, choisir **GitHub Actions** comme source. Le workflow `.github/workflows/pages.yml` publiera le site à chaque push sur `main`.
