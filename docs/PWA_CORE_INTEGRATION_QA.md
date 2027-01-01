# Rollz Core v0.1.0 — PWA integration QA report

Date: 1 January 2027. Source release: [v0.1.0](https://github.com/Virlez/rollz-core/releases/tag/v0.1.0), Git tag `b08e51b713414e58c285ce266ce2f3eaf65dd008`. PWA baseline `aa3071a3a71f85a922eb43984670eabe24a3d211`. Scope: the PWA only; the existing Discord TypeScript workspace is deliberately unchanged.

## Automated verification

- 170 unit tests passed; 45 DOM integration tests passed; all TypeScript checks passed, including the legacy bot build.
- 91 Playwright Chromium E2E tests passed on the final PWA, including actual offline reload, a cached WASM runtime and local language icons.
- Full pre-hardening PWA/legacy workspace mutation campaign: **94.13%**, 766 assertion kills, 4 timeouts, 47 survivors, 1 uncovered, 818 candidates. The existing threshold of 90 passed. The final targeted campaign against the three PWA adapters after hardening: **61/61 killed**, no survivors/timeouts/uncovered. The full final campaign is run by GitHub CI rather than conflating these scopes.

## Exploratory browser charter

Executed through real headless Chromium 158.0.8127.0 served from a local HTTP server; browser actions through rendered DOM, network observations and screenshots at 360px and desktop. RNG responses were deliberately controlled except for the separately identified live attempt. No production Pages deployment was altered. Twenty-six functional charters passed; the live RANDOM.ORG service could not be validated from this environment (the displayed fallback was verified).

| Charter | Result | Observation |
|---|---|---|
| Chargement initial et moteur WASM | PASS | WASM 200, sept dés, état initial cohérent |
| Groupes et modificateur signé | PASS | [[1, 4], [2, 6]] |
| Avantage et modificateur | PASS | [[2, 20]] |
| Désavantage | PASS | [[2, 20]] |
| Relance unique + seuil de réussite | PASS | [[3, 6], [1, 6]] |
| Répétitions multi-formules et ordre des résultats | PASS | ['3', '3', '6', '4'] |
| Exploration syntaxe invalide | PASS | 7 formules bloquées sans requête |
| Limites extrêmes et prévention du blocage | PASS | 4 entrées dépassant les limites rejetées avant tirage |
| Mode réussites et dés bonus | PASS | [[2, 6], [2, 6]] |
| RANDOM.ORG réponse hors bornes | PASS | Valeur hors bornes rejetée, fallback 2 |
| RNG mixte: service OK puis panne | PASS | Provenance mixte signalée, total 6 |
| Double indisponibilité puis reprise | PASS | échec non historisé; nouvelle tentative réussie |
| Persistance historique après rechargement | PASS | 9 |
| Favori depuis historique, reload et chargement | PASS | favori persistant et rechargement de la formule |
| Changement de langue et persistance | PASS | anglais persistant |
| Responsive et contrôle visuel mobile | PASS | 320/360/768/1280 px sans débordement horizontal |
| Console JS (parcours principal) | PASS | aucune exception JS non interceptée |
| Vraie reprise hors ligne avec service worker | PASS | service worker actif, WASM mis en cache et jet hors ligne vérifié |
| Tentative unique RANDOM.ORG réel (sans simulation) | NOT VERIFIED (live) | Direct request attempted; net::ERR_EMPTY_RESPONSE; Web Crypto fallback displayed. Live RANDOM.ORG response not received. |
| GitHub Pages sous /rollz/ et MIME WASM | PASS | [('http://127.0.0.1:33443/rollz/vendor/rollz-core/pkg/rollz_core_bg.wasm', 200)] |
| Quota HTTP 503 | PASS | fallback étiqueté, 3 |
| Réponse non numérique | PASS | fallback étiqueté, 4 |
| Réponse tronquée | PASS | fallback étiqueté, 1 |
| Valeurs surnuméraires | PASS | fallback étiqueté, 4 |
| Double clic pendant un tirage lent | PASS | une requête, bouton désactivé puis rétabli |
| Compatibilité historique sauvegardé avant migration | PASS | ancienne entrée sans mode chargée puis rejouée |
| Rechargement hors ligne sous le chemin GitHub Pages | PASS | scope /rollz/, moteur, fallback et drapeaux hors ligne |

## Defects found and mitigated

1. WASM `Option::None` returns `undefined` instead of the PWA's historical `null` modifier slot; thrown provider errors are also wrapped. A small boundary adapter restores the existing contract. Unit tests cover the original provider error and a core validation error separately. A surviving mutation exposed that a loose rejection matcher could accept a thrown `undefined`; explicit catch + `instanceof Error` fails on the mutant and passes unchanged.
2. A parsed oversized request could enable the roll button and loop over an excessive repeat count. Shared validation now guards preview and direct execution, using the core's absolute safety caps: 1,000 repeats, 100 formulas, 10,000 dice per formula, 100,000 dice across the request and 20,000 characters. Tests demonstrate red/green at the boundaries without actually launching huge rolls.
3. The flag image relied on an external CDN and was broken offline. Local SVG flags are cached; E2E recorded a failing `naturalWidth=0` before the fix and a successful offline toggle afterward.
4. Cold WASM initialization introduces an asynchronous module boundary. The app exposes readiness for E2E, registers the service worker even if `load` already fired, and precaches the WASM runtime. Actual reload at root and `/rollz/` was verified.

## Warm CPU microbenchmark (not end-to-end network timing)

Seven alternating runs in Chromium, prewarmed parser and engine, identical deterministic in-memory RNG. Median microseconds per operation. The `eval` measurements use the actual PWA compatibility adapter including JS/WASM conversion, with parsed tokens held constant. No network, rendering, or cold module startup included. Timer resolution and shared host load limit precision; figures are indicative, not a statistically general performance guarantee.

| Scenario | JS (µs) | WASM (µs) | Operations per round |
|---|---:|---:|---:|
| parse-simple | 1.17 | 4.37 | 3000 |
| parse-complex | 2.25 | 8.40 | 2000 |
| evaluate-simple | 3.00 | 39.60 | 500 |
| evaluate-advanced | 9.00 | 55.50 | 200 |
| evaluate-1000-dice | 100.00 | 312.50 | 40 |
| evaluate-5000-dice | 430.00 | 1310.00 | 10 |

The shared engine is slower in these browser CPU-only cases, but a normal roll adds only ~0.04 ms total calculation time and even 5,000 dice took ~1.31 ms. A real RANDOM.ORG request dominates latency. The approximately 1.5 MB uncompressed WASM payload is fetched once then precached. No claim is made about native Rust performance in Nexus RP or cold mobile startup; measure actual devices before optimizing.

## Post-integration cleanup (same PR)

- Removed the 567-line obsolete document appended after the root compatibility redirect. Browser smoke verified that `/` still redirects to `/app/` and an actual WASM roll returns its expected total.
- The PWA now imports its random provider directly from the pinned package; removed the unused wrapper module, its cache entry, legacy URL constant, test-only parser re-exports, unused favorite helpers and internal-only exports. Legacy Discord engine/build remains intact. Provider tests target the actual published module; no assertions on active user-facing behavior were dropped.
- Pages uses `npm ci --omit=dev --workspaces=false --ignore-scripts`: a fresh install staged the same WASM asset with five packages instead of the full development workspace. Generated runtime remains untracked.
- Cache version 2027-01-01-3; revalidated 172 unit tests, 45 DOM integration tests, 91 Chromium E2E tests, and **55/55** remaining PWA adapter mutants killed with assertions (100%). The six fewer mutants correspond to the removed random wrapper, not excluded production code. Full final CI checks the retained legacy workspace too.

## Exploratory findings promoted to automated regression cases

After cleanup, all 26 successful exploratory charters were repeated in Chromium and passed again; the live RANDOM.ORG attempt again returned `net::ERR_EMPTY_RESPONSE`, with visible Web Crypto fallback. Four additional E2E regression tests were added from those charters:

- HTTP 200 containing a die result outside requested bounds: deterministic crypto fallback and visible provenance.
- A draw using both RANDOM.ORG and crypto: correct total and fallback label, with the label cleared on a subsequent wholly RANDOM.ORG draw.
- Duplicate click while an RNG request is deliberately pending: one request, spinner and disabled controls until completion.
- An existing history entry saved before mode metadata: loads and rerolls without data migration or loss.

The focused `shared-core.spec.ts` run passed all 6 tests in Chromium (including the existing WASM-load and offline cases). The complete E2E inventory is now 95 tests, to be verified by the final CI.
