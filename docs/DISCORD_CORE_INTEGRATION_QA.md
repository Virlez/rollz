# Rollz Discord – intégration Rollz Core v0.1.0

## PWA : contrôle post-déploiement

- PR #8 fusionnée : `5038d7b1faf6e1db8c93c64245dcf146d8c3e710`; [déploiement Pages 53069259612](https://github.com/Virlez/rollz/actions/runs/53069259612) réussi.
- 1er janvier 2027, 02:30–02:31 Paris, Chromium 158, profils isolés. Charte (15 minutes maximum, observation effective ~1 minute) : vérifier le chargement WASM, les jets, l’état persistant, les interruptions et la provenance sur l'origine publiée.
- 13 observations réussies : WASM HTTP 200, calcul multi-groupes signé, avantage, relance/seuil, répétitions multi-formules, sept entrées invalides bloquées, historique, favori, langue, responsive 320–1280 px, absence d'exception JS, redémarrage offline avec WASM en cache, RANDOM.ORG réel HTTP 200 (jet 4/6). Les tirages exacts précédents étaient simulés.
- Certificat proxy cloud non reconnu par Chromium ; exception du navigateur de test uniquement, connexion HTTPS vérifiée séparément via curl. Pas de validation sur appareil physique ni migration d'une installation réelle ancienne.

## Bot : contrat d'intégration et campagne

Le moteur TS historique est supprimé ; le bot Node et la PWA consomment tous deux le même paquet verrouillé par SHA/integrity dans package-lock. Les tests de contrat Node et les adaptateurs PWA reprennent les oracles utiles du moteur historique. Les cas dupliqués engine/random sont dédupliqués ; les assertions de limites réutilisent les diagnostics du moteur partagé (limites positives, valeurs équivalentes plutôt qu'identité d'objet).

Charte (15 min max, session de ~5 min) : explorer le chemin réel handlers → moteur WASM Node → modèle de message Discord, la portée des résultats (privé, invocation, dédié, les deux), les erreurs et la persistance des favoris en SQLite mémoire. Tirages et transport Discord simulés ; aucun token/serveur réel utilisé. Les builders Discord.js réels sérialisent les embeds.

Observations et régressions :
- Après un fallback crypto, les résultats suivants alimentés par RANDOM.ORG étaient faussement marqués crypto par l'ancien moteur ; le moteur partagé distingue chaque exécution.
- Une formule valide de 30 résultats dépasse la limite de 25 champs de Discord. Une formule très longue peut dépasser les 1024 caractères d'un champ. Préservation du détail dans une pièce jointe texte UTF-8 ; aucun résultat tronqué.
- Enregistrer un favori déclenchait inutilement un jet réseau. Validation locale uniquement ; la combinaison d'un mode global avec le premier groupe avancé reste refusée conformément au moteur partagé.
- Un tirage potentiellement lent n'accusait pas réception de l'interaction avant l'appel réseau. Réponse différée avant le RNG ; édition de la réponse, routage stable ; le salon dédié est confirmé uniquement après l'envoi. Configuration dédiée manquante refusée avant le tirage.
- Régression : 13 cas ciblés (provenance, invalidité et réponses hors bornes, deux limites d'embed, favoris, délai, quatre chemins de publication et canal manquant). Tests de pile réels sans Discord live.

Vérification locale : 155 unitaires, 49 intégration, 102 E2E Chromium PWA, typechecks/build bot, 55/55 mutants adaptateurs PWA tués (seuil 90 inchangé). Tests du moteur Rust/WASM dans son dépôt ; ce score ne couvre pas les nouvelles branches Discord. Installation Node production seule sans dépendances de développement vérifiée ; construction image Docker sur CI (Docker indisponible sur cloud local).

Restant à vérifier : image CI, interaction sur un serveur Discord de recette autorisé, déploiement effectif du bot et migration d'une base réelle. Aucun envoi Discord ni modification de données réelles.


## Contrôle WebKit post-fusion

[CI main 53069259659](https://github.com/Virlez/rollz/actions/runs/53069259659) : unitaires, mutation, Chromium et Firefox réussis, WebKit en échec sur trois scénarios de cache. Reproduction locale réelle sous Playwright WebKit 26.4 WPE, les trois cas rouges. Deux expériences témoins sans aucun fichier de Rollz :
- Deux documents statiques SVG, cache créé depuis le premier : cache présent avant navigation mais vide après quand le dernier document d'origine est quitté (y compris les réponses issues d'un vrai fetch). Avec un second document de la même origine maintenu ouvert, les entrées restent présentes. Ce comportement du contexte éphémère WPE n'est pas provoqué par le code de nettoyage Rollz.
- HTML minimal et service worker cache-only : le document est en cache HTTP 200, pourtant `context.setOffline(true)` fait échouer reload et goto avant restitution par le worker (« WebKit encountered an internal error »). Le blocage fut reproduit sans Rollz.

Les tests de préservation des caches gardent un document de l'autre application ouvert, avec contrôle explicite du seed. Sur WebKit, le test offline emploie une vraie coupure de connexion à un serveur HTTP isolé pendant le reload (socket détruite, compteur vérifié), puis le mode offline natif Playwright pour le jet, sans simuler le moteur ni le résultat. Les flags proviennent du cache pendant la coupure de l'origine. Sur Chromium/Firefox, le reload en mode offline global avec un seul onglet demeure exercé. Les trois tests auparavant rouges réussissent sur WebKit local ; aucun code PWA modifié. La matrice PR teste désormais les trois moteurs avant fusion, au lieu de Chromium seul.

Limite : ce résultat ne prouve pas le rechargement single-tab hors ligne dans Safari/iOS sur appareil réel ; le mode offline global de Playwright WebKit ne permet pas de le tester de façon fiable (témoin minimal également rouge).
