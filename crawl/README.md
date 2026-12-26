# DHL frontend asset crawl (`crawl/`)

Repeatable, browser-driven capture of the DHL frontend assets used by the in-scope routes of
this project, run in GitHub Actions (`.github/workflows/crawl-assets.yml`) and committed to the
`deploy` branch. Owner ruling for issue #10: crawl output lives in this new `crawl/` directory;
`site/` is not modified.

## What is here

| Path | What it is |
| --- | --- |
| `scripts/crawl-assets.mjs` | Playwright Chromium crawler + recursive reference resolver + manifest writer |
| `scripts/verify-manifest.mjs` | Verifies schema, stored files (sha256 / LFS pointers), totals and dependency closure |
| `scripts/compare-runs.mjs` | Compares a second full crawl against the manifest for reproducibility |
| `scripts/stage-lfs.sh` | Routes large binary assets (> 1 MiB by default) through Git LFS |
| `routes.json` | In-scope route inventory derived from `site/` (canonical-aware) |
| `asset-manifest.json` | Machine-readable manifest of every discovered resource |
| `assets/<host>/...` | Fetched bodies, preserving path structure and filenames |
| `coverage.json` | Per route × viewport crawl record (status, final URL, states exercised, errors) |
| `unresolved.json` | Every resource that could not be fetched, with exact URL, status/error, reason |
| `dependency-graph.json` | References found by scanning CSS / HTML / JS / JSON, and closures |
| `verification.json` | Result of `verify-manifest.mjs` |
| `reproducibility.json` | Result of the second-pass comparison |
| `run-report.json` | Totals + run metadata for the latest crawl |

## How the crawl works

1. **Route inventory** — `scripts/crawl-assets.mjs` scans `site/**/*.html`, skipping dot paths,
   `content/`/`etc/`/`fragments/` asset trees, wget `*.ext.html` artifacts, placeholder copies
   (pages whose title/canonical is the tracker placeholder rather than `/fr-en/home/tracking.html`),
   and 404 pages. Canonical links to the crawl base host (with CDHL's `/assets/` mirror prefix
   normalised away) select the source route; `/assets/...` duplicates are folded into one route.
   The four core routes (`/fr-en/home.html`, `/fr-en/home/tracking.html`,
   `/fr-en/home/book-online.html`, `/fr-en/home/request-a-business-account.html`) are always
   included and visited first.
2. **Runtime capture** — every route is visited in desktop (1365×900, DPR 1) and mobile
   (390×844, DPR 2, touch) viewports with a fresh browser context, real Chrome user agent,
   HTTP cache bypassed by isolation and service workers blocked so every request is visible.
   Playwright launches full Chromium in new-headless mode (`channel: 'chromium'`; falls back
   to the bundled headless shell only if that launch fails — the headless shell tripped
   `ERR_HTTP2_PROTOCOL_ERROR` on www.dhl.com during testing). Each visit has a hard 75 s
   limit; 8 consecutive visits with no HTTP status abort the run instead of hanging.
   Each visit: loads the page, clicks cookie consent (`Strictly necessary only` preferred),
   scrolls top → bottom in steps (triggering lazy images / `srcset` selection), runs the core
   interactions (menu trigger on the homepage, dummy tracking-number lookup on the tracker,
   Book Online segment toggles / collapsed controls, business-account collapsed control) and
   records every response body (including dynamically imported chunks, XHR/fetch JSON, HTML
   fragments and redirects).
3. **Recursive reference resolution** — captured CSS is parsed for `@import` and `url()`;
   captured HTML for `src`, `srcset`, `data-src`, `data-srcset`, `poster`, `<link>` refs and
   inline `url(...)`; captured JS and JSON for same-site literal asset URLs (`.js`, `.css`,
   `.json`, fonts, images, media, PDFs). Newly discovered references are fetched through a
   pool of same-origin pages in the same Chromium browser (`fetch()` with credentials, which
   uses Chrome's HTTP/2 stack; plain Node requests from GitHub Actions runner IPs were observed
   stalling against www.dhl.com). Cross-origin CORS failures fall back to a capped Node
   `fetch`. Results are stored and CSS/JS/JSON bodies are scanned again, recursively.
4. **Storage** — bodies are written to `assets/<host>/<path>`. Query strings are encoded into
   the filename with a short hash (`file.jpg` + `?im=...` → `file__q<hash10>.jpg`) so distinct
   query variants never overwrite each other; filename collisions get a `__u<hash10>` suffix;
   long segments are truncated. Text is not mangled. Files that are unchanged from a previous
   run are not rewritten.
5. **Incremental runs** — if `crawl/asset-manifest.json` already exists, entries are merged by
   URL: `change` is `new`, `changed` (with `previousSha256`), or `unchanged`; resources known
   before but not seen in this run are carried forward with `observedInLatestRun: false`
   instead of being deleted. Failed resources never replace earlier verified outputs
   (`previouslyVerified` / `preservedPreviousFile`).

## Manifest fields (`asset-manifest.json`)

Top level: `schemaVersion`, `generatedAt`, `base`, `routes` (scope/counts/viewports/filter),
`crawler` (script, node, Playwright, Chromium, user agent), `totals`, `assets[]`.

Each entry in `assets[]`:

- `url` — exact source URL (with query if any)
- `firstPage`, `firstLocale`, `referrers[]` (`page`, `locale`, `pageUrl`, `viewports`, capped at
  25 with `referrerCount` holding the full count) — the page(s)/locale(s) that caused the load
- `originClass` — `same-origin` (`www.dhl.com`), `dhl-owned` (`*.dhl.com`), `third-party`
- `assetType` — `document`, `html-fragment`, `stylesheet`, `script`, `image`, `svg`, `font`,
  `json`, `media`, `pdf`, `xml`, `text`, `wasm`, `other`; `resourceTypes` — Playwright
  request types observed
- `status` (HTTP status or `null` on network failure), `contentType`, `bytes`, `sha256`
- `destination` — path relative to `crawl/` (for `verified` entries)
- `result` — `verified` (body stored and sha256 computed), `failed` (not fetched; see `error`,
  `reason`, `failureSamples`), `redirect` (HTTP 3xx; `location` recorded)
- `change` — `new` / `changed` / `unchanged` for verified entries relative to the previous manifest
- `required` — `true` for same-origin / DHL-owned resources (except `aborted` and speculative
  JS/JSON literal candidates); `false` for third-party and speculative resources
- `volatile` — `true` for HTML documents and XHR/fetch/eventsource/beacon responses (dynamic
  content); used by the reproducibility comparison
- `discoveredVia` — `browser`, `css`, `html-scan`, `js-scan`, `json-scan`
- `viaSources[]` — parent asset URL(s) for scanned references
- timestamps: `firstSeenAt`, `lastSeenAt`, `firstFetchedAt`, `lastVerifiedAt`
- `observations`, `okObservations`, `failureObservations`, optional `variationCount` when the
  same URL returned differing bodies during a run

`totals` reconciles: `uniqueResourcesDiscovered` = this run `verified + failed + redirect`;
`resourcesKnown` includes carried-forward previous entries; `unresolvedRequired` counts failed
required resources; `bytesStored` sums bytes of all verified entries; `thisRun` gives
new/changed/unchanged/bytesVerified.

## Verification & reproducibility

`verify-manifest.mjs` checks: required manifest fields; every `verified` entry's stored file
exists and matches `sha256`/`bytes` (accepting Git LFS pointer files whose oid/size match);
failed entries carry a reason and are absent from verified counts/destinations; totals
reconcile; every dependency edge target exists in the manifest and summary counts match;
failed URLs match `unresolved.json`; coverage visits equal `routes × viewports`.

The workflow's optional second pass runs the crawler again into `/tmp/crawl-repro` and
`compare-runs.mjs` writes `crawl/reproducibility.json`. Verdict is `reproducible` only when all
deterministic resources (non-`volatile`: CSS, JS, images, fonts, SVG, media, PDF, static JSON)
match signatures and page coverage statuses/final paths match. Dynamic volatile resources
(documents, API responses) are compared and reported separately but may legitimately differ.

## Git LFS

`stage-lfs.sh` runs in the workflow before committing and moves binary assets larger than
1 MiB (png/jpg/jpeg/gif/webp/avif/ico/woff/woff2/ttf/otf/eot/pdf/mp4/webm/mov/zip/gz/wasm) into
Git LFS via exact per-file `.gitattributes` patterns; smaller binaries and all text assets
stay regular git blobs. `verify-manifest.mjs` verifies LFS pointer oid/size against the manifest.

## Running

GitHub Actions: **Actions → Crawl DHL frontend assets → Run workflow** (workflow_dispatch on
`deploy`). Inputs: optional `route_filter` / `limit` for smoke runs (written to `/tmp/crawl-smoke`,
verified, uploaded as artifact, **not** committed), `viewports`, `concurrency`, `second_pass`.

Locally (full or smoke):

```bash
npm install --no-save playwright
npx playwright install chromium
node crawl/scripts/crawl-assets.mjs --out crawl --site site \
  [--filter /fr-en/home.html --limit 10] [--viewports desktop,mobile] [--concurrency 5]
node crawl/scripts/verify-manifest.mjs crawl
node crawl/scripts/compare-runs.mjs crawl/asset-manifest.json /tmp/crawl-repro/asset-manifest.json crawl/reproducibility.json
bash crawl/scripts/stage-lfs.sh   # requires git-lfs
```

## Honesty notes / limits

- A failed/blocked/inaccessible resource is always recorded as `failed` with status/error and
  reason in `unresolved.json`; it is never counted as fetched and never substituted with a
  guessed URL or asset.
- JS/JSON literal scanning only finds literal same-site URL strings with known asset
  extensions; runtime-constructed chunk URLs are captured only if the browser actually
  requests them during a visit/interaction. Speculative literal candidates that 404 are kept
  in `required`-false unresolved entries (`speculative: true`).
- Third-party resources are identified (`originClass: third-party`) and stored when fetchable;
  their failures are counted separately from `unresolvedRequired`.
- Dynamic documents/XHR responses can change between runs (nonces, timestamps); the
  reproducibility comparison reports them separately from deterministic assets.
- Bot protection / geo / consent behaviour can differ between the local machine and GitHub
  Actions runner IPs; failures are recorded as `failed` with the exact response/error and are
  never papered over. A visit timeout is recorded as a visit error and contributes no
  invented resources.
