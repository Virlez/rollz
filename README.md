# Rollz

[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Live-222?style=for-the-badge&logo=githubpages&logoColor=white)](https://virlez.github.io/rollz/) [![PWA](https://img.shields.io/badge/PWA-Ready-117a65?style=for-the-badge)](https://web.dev/progressive-web-apps/) [![random.org](https://img.shields.io/badge/random.org-True%20Random-0b7fab?style=for-the-badge)](https://www.random.org/) [![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-f7df1e?style=for-the-badge&logo=javascript&logoColor=111)](https://developer.mozilla.org/en-US/docs/Web/JavaScript) [![Playwright](https://img.shields.io/badge/Playwright-E2E-2ead33?style=for-the-badge&logo=playwright&logoColor=white)](https://playwright.dev/) [![TypeScript](https://img.shields.io/badge/TypeScript-Tests-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/) [![Languages](https://img.shields.io/badge/EN%20%2F%20FR-Bilingual-4a4a4a?style=for-the-badge)](#english)

<a id="english"></a>

## English

Rollz is a TTRPG dice roller with a plain HTML, CSS and JavaScript interface and the shared Rust/WebAssembly Rollz Core engine. It uses `random.org` when available and falls back to Web Crypto when needed.

### Why Rollz?

Rollz grew out of a question about the source of randomness in digital dice rollers. I wanted to use a physical source of entropy through RANDOM.ORG rather than rely solely on a local pseudorandom generator. When the service is unavailable, a cryptographic generator keeps the dice roller usable.

Detailed guides:

- English: [docs/WIKI_USER_GUIDE.md](docs/WIKI_USER_GUIDE.md)
- Français : [docs/WIKI_UTILISATEUR.md](docs/WIKI_UTILISATEUR.md)

### Highlights

- Classic and advanced formulas such as `2d6 + 4`, `8d6>=5`, `2d6R2`, `4d6R2>=5`
- Visual dice picker with `Classic` and `Expert` builders
- `Advantage`, `Disadvantage`, and `Success Mode`
- Favorites, roll history, bilingual UI, responsive layout
- Static deployment on GitHub Pages with PWA support

For full interface walkthroughs, rules, and examples, use the guides above.

### Run locally

This is a static project. Install dependencies with `npm ci`, run `npm run build:pwa`, then serve `app/` as the web root. The PWA uses the locked [Rollz Core v0.1.0 release](https://github.com/Virlez/rollz-core/releases/tag/v0.1.0) (Rust/WebAssembly). The legacy Discord workspace is not migrated yet.

- Example: `npx http-server app`
- Windows: `cmd /c npx http-server app -p 8081 -c-1`

### Deployment

GitHub Pages should publish the `app/` directory.

Before deployment, run `npm run version:app` to bump the service worker and versioned asset URLs.

Useful examples:

- `npm run version:app`
- `npm run version:app -- --dry-run`
- `npm run version:app -- 2026-04-25-1`

### Testing

Use Node.js 24 and `npm ci`. Unit and mutation testing: [guide and results](docs/MUTATION_TESTING.md).

- `npm run test:unit`
- `npm run test:integration`
- `npm run typecheck:integration`
- `npm run test:mutation`
- `npm run typecheck:unit`
- `npm test`
- `npm run test:ui`
- `npm run typecheck:e2e`
- `npm run ci:e2e`
- `npm run test:e2e:coverage`
- `npm run report:e2e:coverage`

### Project structure

```text
rollz/
├── index.html  # redirects to app/
├── LICENSE
├── README.md
├── app/
│   ├── index.html
│   ├── manifest.webmanifest
│   ├── sw.js
│   ├── css/
│   │   ├── styles.css
│   │   ├── base.css
│   │   ├── layout.css
│   │   ├── builder.css
│   │   ├── results.css
│   │   ├── history.css
│   │   ├── favorites.css
│   │   ├── states.css
│   │   └── responsive.css
│   ├── fonts/
│   ├── icons/
│   └── js/
├── docs/
│   ├── WIKI_USER_GUIDE.md
│   ├── WIKI_UTILISATEUR.md
│   └── images/
├── scripts/
└── tests/
    ├── e2e/
    ├── playwright.config.ts
    └── tsconfig.e2e.json
```

Generated artifacts such as `coverage/` and `test-results/` are intentionally omitted from this tree.

### License

Copyright © 2026 Virlez. Rollz is free and open-source software, licensed under the [GNU General Public License, version 3 (GPL-3.0-only)](LICENSE).

You may use, modify, and redistribute Rollz, including commercially, subject to the GPLv3. Redistribution must comply with its conditions, including preserving applicable notices and providing corresponding source code under the GPLv3 when required. Third-party dependencies and assets remain subject to their own licenses.

---

<a id="francais"></a>

## Français

Rollz est un lanceur de dés JDR/TTRPG dark fantasy avec une interface HTML, CSS et JavaScript vanilla et le moteur partagé Rollz Core en Rust/WebAssembly. Il utilise `random.org` quand disponible et bascule sur Web Crypto si nécessaire.

### Pourquoi Rollz ?

Rollz est né d’une interrogation sur la source de l’aléatoire dans les lanceurs de dés numériques. Je souhaitais utiliser une source physique d’entropie via RANDOM.ORG plutôt que dépendre uniquement d’un générateur pseudo-aléatoire local. Lorsque le service est indisponible, un générateur cryptographique permet de continuer à jouer.

Guides détaillés :

- Français : [docs/WIKI_UTILISATEUR.md](docs/WIKI_UTILISATEUR.md)
- English: [docs/WIKI_USER_GUIDE.md](docs/WIKI_USER_GUIDE.md)

### Points clés

- Formules classiques et avancées comme `2d6 + 4`, `8d6>=5`, `2d6R2`, `4d6R2>=5`
- Sélecteur de dés visuel avec constructeurs `Classique` et `Expert`
- Modes `Avantage`, `Désavantage` et `Réussites`
- Favoris, historique, interface bilingue et responsive
- Déploiement statique sur GitHub Pages avec support PWA

Pour les règles détaillées, les captures et les cas d'usage, utilise les guides ci-dessus.

### Lancer en local

Le projet est statique. Installe les dépendances avec `npm ci`, exécute `npm run build:pwa`, puis sers `app/` comme racine web. La PWA utilise la [release Rollz Core v0.1.0](https://github.com/Virlez/rollz-core/releases/tag/v0.1.0) verrouillée (Rust/WebAssembly). Le workspace Discord historique n’est pas encore migré.

- Exemple : `npx http-server app`
- Windows : `cmd /c npx http-server app -p 8081 -c-1`

### Déploiement

GitHub Pages doit publier le dossier `app/`.

Avant une mise en production, lance `npm run version:app` pour incrémenter la version du service worker et des assets versionnés.

Exemples utiles :

- `npm run version:app`
- `npm run version:app -- --dry-run`
- `npm run version:app -- 2026-04-25-1`

### Tests

Utiliser Node.js 24 et `npm ci`. Tests unitaires et de mutation : [guide et résultats](docs/MUTATION_TESTING.md).

- `npm run test:unit`
- `npm run test:integration`
- `npm run typecheck:integration`
- `npm run test:mutation`
- `npm run typecheck:unit`
- `npm test`
- `npm run test:ui`
- `npm run typecheck:e2e`
- `npm run ci:e2e`
- `npm run test:e2e:coverage`
- `npm run report:e2e:coverage`

### Structure du projet

```text
rollz/
├── index.html
├── LICENSE
├── README.md
├── app/
│   ├── index.html  # redirection vers app/
│   ├── manifest.webmanifest
│   ├── sw.js
│   ├── css/
│   │   ├── styles.css
│   │   ├── base.css
│   │   ├── layout.css
│   │   ├── builder.css
│   │   ├── results.css
│   │   ├── history.css
│   │   ├── favorites.css
│   │   ├── states.css
│   │   └── responsive.css
│   ├── fonts/
│   ├── icons/
│   └── js/
├── docs/
│   ├── WIKI_USER_GUIDE.md
│   ├── WIKI_UTILISATEUR.md
│   └── images/
├── scripts/
└── tests/
    ├── e2e/
    ├── playwright.config.ts
    └── tsconfig.e2e.json
```

Les artefacts générés comme `coverage/` et `test-results/` sont volontairement omis de cet arbre.

### Licence

Copyright © 2026 Virlez. Rollz est un logiciel libre et open source, distribué sous la [GNU General Public License, version 3 (GPL-3.0-only)](LICENSE).

Vous pouvez utiliser, modifier et redistribuer Rollz, y compris à des fins commerciales, dans le respect de la GPLv3. La redistribution doit respecter ses conditions, notamment la conservation des mentions applicables et la mise à disposition du code source correspondant sous GPLv3 lorsque celle-ci l'exige. Les dépendances et ressources tierces restent soumises à leurs propres licences.
