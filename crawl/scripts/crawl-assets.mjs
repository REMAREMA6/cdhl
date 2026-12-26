#!/usr/bin/env node
/**
 * crawl-assets.mjs — repeatable runtime asset crawler for the DHL reference pages
 * listed by this repository's route inventory (derived from the mirrored `site/` tree).
 *
 * What it does
 *   1. Derives the in-scope route inventory from `site/` (canonical-aware; wget artifacts,
 *      placeholder/404 pages and CDHL `/assets/` duplicates are excluded).
 *   2. Visits every route in desktop and mobile viewports with Playwright Chromium, captures
 *      every runtime HTTP response (lazy images, srcset variants, dynamically imported
 *      chunks, XHR/fetch data), scrolls each page, accepts cookie consent, and exercises the
 *      Tracking lookup and Book Online controls on the core pages.
 *   3. Recursively scans captured CSS (url()/@import), HTML attributes/srcset/inline urls,
 *      and JS/JSON string literals for additional same-site asset references and fetches them.
 *   4. Stores every fetched body under `<out>/assets/<host>/<path>` (query strings encoded
 *      into the filename with a hash; collisions disambiguated; never overwrites a distinct
 *      asset with another). Records failures with exact URL, status, error and reason.
 *   5. Writes a machine-readable asset manifest, coverage record, unresolved list, dependency
 *      graph and run report. On subsequent runs the previous manifest is merged so changed,
 *      new, missing and unchanged resources are reported without deleting prior outputs.
 *
 * Usage
 *   node crawl/scripts/crawl-assets.mjs [--out crawl] [--site site] [--base https://www.dhl.com]
 *        [--routes routes.json] [--filter <substring>] [--limit N]
 *        [--viewports desktop,mobile] [--concurrency 5] [--no-interactions]
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const SCHEMA_VERSION = 1;
const MAX_STORE_BYTES = 100 * 1024 * 1024;
const MAX_HTML_SCAN_BYTES = 8 * 1024 * 1024;
const MAX_TEXT_SCAN_BYTES = 6 * 1024 * 1024;
const MAX_CANDIDATES = 12000;
const FETCH_CONCURRENCY = 6;
const BODY_TIMEOUT_MS = 25000;
const VISIT_MAX_MS = 75000;

const VIEWPORTS = {
  desktop: { viewport: { width: 1365, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
};
const CORE_ROUTES = [
  '/fr-en/home.html',
  '/fr-en/home/tracking.html',
  '/fr-en/home/book-online.html',
  '/fr-en/home/request-a-business-account.html'
];
const CORE_INTERACTIONS = {
  '/fr-en/home.html': 'homepage-nav',
  '/fr-en/home/tracking.html': 'tracking-lookup',
  '/fr-en/home/book-online.html': 'book-online-widget',
  '/fr-en/home/request-a-business-account.html': 'business-account-form'
};
const SKIP_EXT_ARTIFACT = /\.(jpe?g|png|svg|gif|webp|avif|js|css|pdf|woff2?|ttf|otf|eot|ico|json|xml|txt|zip|mp4|webm)\.html$/i;
const ASSET_TREE_PREFIX = /^(content|etc|etc\.clientlibs|fragments)\//;

function parseArgs(argv) {
  const raw = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) { raw[key] = next; i++; }
    else raw[key] = 'true';
  }
  const viewports = String(raw.viewports || 'desktop,mobile').split(',').map(s => s.trim()).filter(v => VIEWPORTS[v]);
  return {
    out: raw.out || 'crawl',
    site: raw.site || 'site',
    base: (raw.base || 'https://www.dhl.com').replace(/\/+$/, ''),
    routes: raw.routes || '',
    filter: raw.filter || '',
    limit: Number(raw.limit || 0) || 0,
    viewports: viewports.length ? viewports : ['desktop', 'mobile'],
    concurrency: Math.max(1, Number(raw.concurrency || 5) || 5),
    noInteractions: raw['no-interactions'] === 'true'
  };
}

const nowIso = () => new Date().toISOString();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const sha256Hex = buf => crypto.createHash('sha256').update(buf).digest('hex');
const shortHash = (value, len = 10) => crypto.createHash('sha1').update(String(value)).digest('hex').slice(0, len);
const shortErr = error => String(error && error.message ? error.message : error).replace(/\s+/g, ' ').slice(0, 240);

async function withTimeout(promise, ms, message) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message || 'timeout')), ms); })
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function* walkFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walkFiles(full);
    else if (entry.isFile()) yield full;
  }
}

/* ------------------------------------------------------------------ */
/* Route inventory                                                     */
/* ------------------------------------------------------------------ */

function normaliseRoutePath(route) {
  let r = route;
  if (r === '/index.html') r = '/fr-en/home.html';
  if (r.startsWith('/assets/')) r = r.slice('/assets'.length);
  return r;
}
function localeOfRoute(route) {
  const m = /^\/([a-z]{2}-[a-z]{2})(?:\/|$)/.exec(route);
  return m ? m[1] : 'root';
}
function priorityOfRoute(route) {
  if (CORE_ROUTES.includes(route)) return 0;
  if (/^\/[a-z]{2}-[a-z]{2}\/home\.html$/.test(route)) return 1;
  if (route.startsWith('/fr-en/')) return 2;
  return 3;
}
function urlForRoute(route, base) {
  return new URL(route, base.endsWith('/') ? base : base + '/').href;
}

function buildRouteInventory(siteDir, base) {
  const baseHost = new URL(base).host;
  const routes = new Map();
  const stats = { htmlFiles: 0, matchedFiles: 0, skippedDotPath: 0, skippedAssetTree: 0, skippedExtArtifact: 0, skippedNotHtml: 0, skippedPlaceholder: 0, skipped404: 0 };
  for (const file of walkFiles(siteDir)) {
    if (!file.endsWith('.html')) continue;
    const rel = path.relative(siteDir, file).split(path.sep).join('/');
    stats.htmlFiles++;
    if (rel.startsWith('.')) { stats.skippedDotPath++; continue; }
    if (ASSET_TREE_PREFIX.test(rel)) { stats.skippedAssetTree++; continue; }
    if (SKIP_EXT_ARTIFACT.test(rel)) { stats.skippedExtArtifact++; continue; }
    let html;
    try { html = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const head = html.slice(0, 1200).toLowerCase();
    if (!head.includes('<html') && !head.includes('<!doctype html')) { stats.skippedNotHtml++; continue; }
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
    const title = (titleMatch ? titleMatch[1] : '').replace(/\s+/g, ' ').trim();
    const canonTag = /<link\b[^>]*rel\s*=\s*["']canonical["'][^>]*>/i.exec(html);
    let canonical = '';
    if (canonTag) { const hm = /\bhref\s*=\s*["']([^"']+)["']/i.exec(canonTag[0]); if (hm) canonical = hm[1]; }
    const mapped = normaliseRoutePath('/' + rel);
    const isPlaceholder = /^Tracking\s*-\s*(CDHL|DHL)\b/i.test(title) && mapped !== '/fr-en/home/tracking.html';
    const canonicalPlaceholder = !!canonical && /\/fr-en\/home\/tracking\.html(?:$|[?#])/i.test(canonical) && mapped !== '/fr-en/home/tracking.html';
    if (isPlaceholder || canonicalPlaceholder) { stats.skippedPlaceholder++; continue; }
    if (/^404\s+(Page|Error)/i.test(title)) { stats.skipped404++; continue; }
    let route = mapped;
    if (canonical) {
      try {
        const pageUrl = urlForRoute('/' + rel, base);
        const cu = new URL(canonical, pageUrl);
        if (cu.host === baseHost && /\.html$/i.test(cu.pathname)) route = normaliseRoutePath(cu.pathname);
      } catch {}
    }
    if (!route.startsWith('/')) route = '/' + route;
    let rec = routes.get(route);
    if (!rec) {
      rec = {
        route,
        url: urlForRoute(route, base),
        locale: localeOfRoute(route),
        priority: priorityOfRoute(route),
        interactions: CORE_INTERACTIONS[route] ? [CORE_INTERACTIONS[route]] : ['cookie-consent', 'scroll'],
        sourceFiles: []
      };
      routes.set(route, rec);
    }
    rec.sourceFiles.push(rel);
    stats.matchedFiles++;
  }
  for (const core of CORE_ROUTES) {
    if (!routes.has(core)) {
      routes.set(core, {
        route: core,
        url: urlForRoute(core, base),
        locale: localeOfRoute(core),
        priority: 0,
        interactions: CORE_INTERACTIONS[core] ? [CORE_INTERACTIONS[core]] : ['cookie-consent', 'scroll'],
        sourceFiles: [],
        addedAsCore: true
      });
    }
  }
  const list = [...routes.values()].sort((a, b) => a.priority - b.priority || a.route.localeCompare(b.route));
  return { list, stats };
}

/* ------------------------------------------------------------------ */
/* Classification, destinations, state                                 */
/* ------------------------------------------------------------------ */

const state = {
  outDir: '',
  base: '',
  baseHost: '',
  previous: new Map(),
  live: new Map(),
  destOwner: new Map(),
  fileHashCache: new Map(),
  candidates: [],
  candidateQueued: new Set(),
  candidateOverflow: [],
  deps: [],
  depEdgeSeen: new Set(),
  coverage: [],
  userAgent: '',
  browserVersion: '',
  browserChannel: '',
  baseOrigin: '',
  candidateFetcher: '',
  playwrightVersion: '',
  tmpSeq: 0,
  routeStats: null,
  routeOrder: new Map()
};

function classifyOrigin(url) {
  let u;
  try { u = new URL(url); } catch { return 'third-party'; }
  if (u.host === state.baseHost) return 'same-origin';
  if (u.hostname === 'dhl.com' || u.hostname.endsWith('.dhl.com')) return 'dhl-owned';
  return 'third-party';
}

function assetTypeFor(contentType, url, resourceTypes = []) {
  const ct = String(contentType || '').toLowerCase();
  let pathOnly = String(url).toLowerCase();
  try { pathOnly = new URL(url).pathname.toLowerCase(); } catch {}
  const ext = (pathOnly.match(/\.([a-z0-9]+)$/) || [])[1] || '';
  const rts = new Set(resourceTypes);
  if (ct.includes('text/css') || ext === 'css') return 'stylesheet';
  if (ct.includes('javascript') || ct.includes('ecmascript') || ext === 'js' || ext === 'mjs') return 'script';
  if (ct.includes('image/svg') || ext === 'svg') return 'svg';
  if (ct.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'ico', 'bmp'].includes(ext)) return 'image';
  if (ct.includes('font') || ['woff', 'woff2', 'ttf', 'otf', 'eot'].includes(ext)) return 'font';
  if (ct.includes('json') || ext === 'json') return 'json';
  if (ct.includes('pdf') || ext === 'pdf') return 'pdf';
  if (ct.startsWith('video/') || ct.startsWith('audio/') || ['mp4', 'webm', 'mp3', 'm4a'].includes(ext)) return 'media';
  if (ct.includes('text/html') || ct.includes('application/xhtml') || ext === 'html' || ext === 'htm') {
    if (rts.has('document')) return 'document';
    return (ext === 'html' || ext === 'htm') ? 'document' : 'html-fragment';
  }
  if (ct.includes('xml')) return 'xml';
  if (ct.startsWith('text/')) return 'text';
  if (ext === 'wasm') return 'wasm';
  return 'other';
}

function isVolatileAsset(assetType, resourceTypes) {
  const rts = new Set(resourceTypes);
  if (['xhr', 'fetch', 'eventsource', 'websocket', 'ping', 'beacon'].some(t => rts.has(t))) return true;
  if (assetType === 'document' || assetType === 'html-fragment') return true;
  return false;
}

function sanitizeSegment(seg) {
  let s = String(seg).replace(/[^\p{L}\p{N}._@,\-()+~]/gu, '_');
  if (!s || s === '.' || s === '..') s = '_';
  return s;
}
function truncateSegment(seg, max = 110) {
  if (seg.length <= max) return seg;
  const dot = seg.lastIndexOf('.');
  const ext = dot > 0 && seg.length - dot <= 12 ? seg.slice(dot) : '';
  const baseName = ext ? seg.slice(0, dot) : seg;
  return baseName.slice(0, Math.max(8, max - ext.length)) + ext;
}
function extFromContentType(ct) {
  const c = String(ct || '').toLowerCase();
  if (c.includes('text/html')) return '.html';
  if (c.includes('text/css')) return '.css';
  if (c.includes('javascript')) return '.js';
  if (c.includes('json')) return '.json';
  if (c.includes('svg')) return '.svg';
  if (c.includes('image/png')) return '.png';
  if (c.includes('image/jpeg')) return '.jpg';
  if (c.includes('image/gif')) return '.gif';
  if (c.includes('image/webp')) return '.webp';
  if (c.includes('image/avif')) return '.avif';
  if (c.includes('icon')) return '.ico';
  if (c.includes('woff2')) return '.woff2';
  if (c.includes('woff')) return '.woff';
  if (c.includes('font/ttf') || c.includes('truetype')) return '.ttf';
  if (c.includes('font/otf') || c.includes('opentype')) return '.otf';
  if (c.includes('pdf')) return '.pdf';
  if (c.includes('xml')) return '.xml';
  if (c.includes('text/plain')) return '.txt';
  if (c.includes('mp4')) return '.mp4';
  if (c.includes('webm')) return '.webm';
  return '';
}

function destForUrl(url, contentType) {
  const u = new URL(url);
  const host = u.hostname.toLowerCase().replace(/[^a-z0-9.-]/g, '_') || 'unknown-host';
  let segs = [];
  try {
    segs = u.pathname.split('/').filter(s => s && s !== '.' && s !== '..').map(s => {
      try { return sanitizeSegment(decodeURIComponent(s)); } catch { return sanitizeSegment(s); }
    });
  } catch {}
  const hadTrailingSlash = u.pathname.endsWith('/');
  if (!segs.length || hadTrailingSlash) {
    const last = segs[segs.length - 1] || '';
    if (!last || !/\.[A-Za-z0-9]{1,8}$/.test(last)) segs.push('index' + (extFromContentType(contentType) || '.html'));
  } else if (!/\.[A-Za-z0-9]{1,8}$/.test(segs[segs.length - 1])) {
    const ext = extFromContentType(contentType);
    if (ext) segs[segs.length - 1] += ext;
  }
  if (segs.length > 20) {
    const h = shortHash(u.pathname, 12);
    segs = [...segs.slice(0, 8), `_p${h}`, ...segs.slice(-8)];
  }
  if (u.search) {
    const qh = shortHash(u.search, 10);
    const last = segs[segs.length - 1];
    const dot = last.lastIndexOf('.');
    segs[segs.length - 1] = dot > 0 && last.length - dot <= 12
      ? `${last.slice(0, dot)}__q${qh}${last.slice(dot)}`
      : `${last}__q${qh}`;
  }
  segs = segs.map(s => truncateSegment(s));
  let rel = path.posix.normalize(path.posix.join('assets', host, ...segs));
  if (!rel.startsWith('assets/')) rel = 'assets/' + rel;
  const owner = state.destOwner.get(rel);
  if (owner && owner !== url) {
    const last = segs[segs.length - 1];
    const dot = last.lastIndexOf('.');
    const tag = shortHash(url, 10);
    segs[segs.length - 1] = dot > 0 ? `${last.slice(0, dot)}__u${tag}${last.slice(dot)}` : `${last}__u${tag}`;
    rel = path.posix.join('assets', host, ...segs);
  }
  state.destOwner.set(rel, url);
  return rel;
}

async function fileSha256(abs) {
  if (state.fileHashCache.has(abs)) return state.fileHashCache.get(abs);
  try {
    const buf = await fsp.readFile(abs);
    const h = sha256Hex(buf);
    state.fileHashCache.set(abs, h);
    return h;
  } catch { return null; }
}

async function writeAssetFile(rel, buf, sha) {
  const abs = path.join(state.outDir, rel);
  const existing = await fileSha256(abs);
  if (existing === sha) return;
  await fsp.mkdir(path.dirname(abs), { recursive: true });
  const tmp = `${abs}.tmp-${process.pid}-${state.tmpSeq++}`;
  await fsp.writeFile(tmp, buf);
  await fsp.rename(tmp, abs);
  state.fileHashCache.set(abs, sha);
}

function ensureDraft(url) {
  let d = state.live.get(url);
  if (d) return d;
  d = {
    url,
    firstSeenAt: nowIso(),
    discoveredVia: new Set(),
    resourceTypes: new Set(),
    referrers: new Map(),
    viaSources: new Set(),
    observations: 0,
    okObservations: 0,
    failureObservations: 0,
    errors: [],
    statuses: new Set(),
    status: null,
    contentType: '',
    bytes: 0,
    sha256: null,
    destination: null,
    finalUrl: null,
    hadSuccess: false,
    directFetched: false,
    scanned: false,
    browserObserved: false,
    definite: false,
    speculative: false,
    overflow: false,
    variationCount: 0,
    variantHashes: new Set(),
    redirect: null
  };
  state.live.set(url, d);
  return d;
}

function registerReferrer(d, info, viewport) {
  let r = d.referrers.get(info.page);
  if (!r) {
    r = { page: info.page, locale: info.locale, pageUrl: info.pageUrl, order: info.order ?? 9999, viewports: new Set() };
    d.referrers.set(info.page, r);
  }
  if (viewport) r.viewports.add(viewport);
}

function sortedReferrers(d) {
  return [...d.referrers.values()].sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999) || String(a.page).localeCompare(String(b.page)));
}

function addViaSource(d, sourceUrl) {
  if (sourceUrl && d.viaSources.size < 20) d.viaSources.add(sourceUrl);
}

function classifyFailureReason(status, error) {
  if (status != null) {
    if (status === 401) return 'http-401-unauthorized';
    if (status === 403) return 'http-403-forbidden-or-blocked';
    if (status === 404) return 'http-404-not-found';
    if (status === 410) return 'http-410-gone';
    if (status === 429) return 'http-429-rate-limited';
    if (status >= 500) return 'http-5xx-server-error';
    if (status >= 400) return `http-${status}`;
  }
  const e = String(error || '');
  if (/ERR_ABORTED|NS_BINDING_ABORTED/i.test(e)) return 'aborted';
  if (/TIMED?_?OUT|Timeout|timeout/i.test(e)) return 'timeout';
  if (/ERR_NAME_NOT_RESOLVED/i.test(e)) return 'dns-error';
  if (/ERR_CONNECTION|ERR_SOCKET|ECONNREFUSED|ECONNRESET/i.test(e)) return 'connection-error';
  if (/ERR_CERT|SSL/i.test(e)) return 'tls-error';
  return 'network-error';
}

async function recordSuccess(url, info, buf, via) {
  const sha = sha256Hex(buf);
  const d = ensureDraft(url);
  d.discoveredVia.add(via);
  if (info.resourceType) d.resourceTypes.add(info.resourceType);
  if (info.finalUrl && info.finalUrl !== url) d.finalUrl = info.finalUrl;
  d.observations++;
  d.okObservations++;
  const ct = info.contentType || '';
  if (!d.hadSuccess) {
    d.hadSuccess = true;
    d.status = info.status ?? 200;
    d.contentType = ct;
    d.sha256 = sha;
    d.bytes = buf.length;
    const prevDest = state.previous.get(url)?.destination;
    d.destination = prevDest || destForUrl(url, ct);
    if (prevDest) state.destOwner.set(prevDest, url);
    await writeAssetFile(d.destination, buf, sha);
  } else if (d.sha256 !== sha) {
    d.variationCount++;
    if (d.variantHashes.size < 10) d.variantHashes.add(sha);
  }
}

function recordFailure(url, info, via) {
  const d = ensureDraft(url);
  d.observations++;
  d.failureObservations++;
  d.discoveredVia.add(via);
  if (info.resourceType) d.resourceTypes.add(info.resourceType);
  if (info.status != null) d.statuses.add(info.status);
  const reason = info.reason || classifyFailureReason(info.status, info.error);
  d.errors.push({ status: info.status ?? null, error: info.error || null, reason, via, contentType: info.contentType || null, at: nowIso() });
  if (d.errors.length > 8) d.errors.splice(0, d.errors.length - 8);
}

function recordRedirect(url, status, location) {
  const d = ensureDraft(url);
  d.observations++;
  d.discoveredVia.add('browser');
  if (!d.redirect) d.redirect = { status, location: location || null };
}

/* ------------------------------------------------------------------ */
/* Browser capture                                                     */
/* ------------------------------------------------------------------ */

async function handleBrowserResponse(resp, info, viewport) {
  const req = resp.request();
  const url = resp.url();
  if (!/^https?:\/\//i.test(url)) return;
  const rt = req.resourceType();
  const status = resp.status();
  const headers = resp.headers();
  const ct = String(headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  const d = ensureDraft(url);
  d.browserObserved = true;
  d.definite = true;
  d.discoveredVia.add('browser');
  d.resourceTypes.add(rt);
  registerReferrer(d, info, viewport);
  if (status >= 300 && status < 400) {
    let location = headers['location'] || null;
    if (location) { try { location = new URL(location, url).href; } catch {} }
    recordRedirect(url, status, location);
    return;
  }
  if (status >= 400) {
    recordFailure(url, { status, contentType: ct, resourceType: rt, reason: classifyFailureReason(status) }, 'browser');
    return;
  }
  if (status < 200) return;
  if (rt === 'eventsource' || rt === 'websocket') {
    recordFailure(url, { status, contentType: ct, resourceType: rt, reason: 'streaming-not-captured' }, 'browser');
    return;
  }
  const cl = Number(headers['content-length']);
  if (Number.isFinite(cl) && cl > MAX_STORE_BYTES) {
    recordFailure(url, { status, contentType: ct, resourceType: rt, reason: 'body-too-large' }, 'browser');
    return;
  }
  let buf;
  try {
    buf = await withTimeout(resp.body(), BODY_TIMEOUT_MS, 'body-capture-timeout');
  } catch (e) {
    const msg = shortErr(e);
    recordFailure(url, { status, contentType: ct, resourceType: rt, reason: /timeout/i.test(msg) ? 'body-capture-timeout' : 'body-unavailable', error: msg }, 'browser');
    return;
  }
  if (!buf) {
    recordFailure(url, { status, contentType: ct, resourceType: rt, reason: 'empty-body' }, 'browser');
    return;
  }
  if (buf.length > MAX_STORE_BYTES) {
    recordFailure(url, { status, contentType: ct, resourceType: rt, reason: 'body-too-large' }, 'browser');
    return;
  }
  await recordSuccess(url, { status, contentType: ct, resourceType: rt }, buf, 'browser');
}

function handleRequestFailed(req, info, viewport) {
  const url = req.url();
  if (!/^https?:\/\//i.test(url)) return;
  const rt = req.resourceType();
  if (rt === 'websocket' || rt === 'eventsource') return;
  const failure = req.failure();
  const err = failure ? failure.errorText : 'request-failed';
  const reason = classifyFailureReason(null, err);
  const d = ensureDraft(url);
  d.browserObserved = true;
  d.definite = true;
  d.discoveredVia.add('browser');
  d.resourceTypes.add(rt);
  registerReferrer(d, info, viewport);
  recordFailure(url, { resourceType: rt, error: err, reason }, 'browser');
}

async function clickIfVisible(page, selector, timeout = 800) {
  const loc = page.locator(selector).first();
  try {
    await loc.waitFor({ state: 'visible', timeout });
    await loc.click({ timeout: 2500 });
    return true;
  } catch { return false; }
}

const CONSENT_OPTIONS = [
  ['button:visible:has-text("Strictly necessary only")', 'strictly-necessary-only'],
  ['button:visible:has-text("Only strictly necessary")', 'only-strictly-necessary'],
  ['#onetrust-reject-all-handler:visible', 'onetrust-reject-all'],
  ['button:visible:has-text("Reject all")', 'reject-all'],
  ['#onetrust-accept-btn-handler:visible', 'onetrust-accept-all'],
  ['button:visible:has-text("Accept all")', 'accept-all'],
  ['button:visible:has-text("Accept cookies")', 'accept-cookies'],
  ['button:visible:has-text("I agree")', 'i-agree']
];

async function clickConsent(page) {
  const combined = page.locator(CONSENT_OPTIONS.map(o => o[0]).join(', ')).first();
  try { await combined.waitFor({ state: 'visible', timeout: 1200 }); } catch { return 'none'; }
  for (const [sel, label] of CONSENT_OPTIONS) {
    const loc = page.locator(sel).first();
    try {
      if (await loc.isVisible()) {
        await loc.click({ timeout: 2000 });
        await sleep(500);
        return label;
      }
    } catch {}
  }
  return 'none';
}

async function autoScroll(page) {
  const metrics = await page.evaluate(() => ({
    height: Math.max(document.body ? document.body.scrollHeight : 0, document.documentElement ? document.documentElement.scrollHeight : 0),
    inner: window.innerHeight || 0
  }));
  const height = Number(metrics.height) || 0;
  if (height <= 0) return { height: 0, steps: 0 };
  const steps = Math.min(25, Math.max(3, Math.ceil(height / 650)));
  for (let i = 1; i <= steps; i++) {
    await page.evaluate(y => window.scrollTo(0, y), Math.round((height * i) / steps));
    await sleep(180);
  }
  await sleep(300);
  return { height, steps };
}

async function runInteractions(page, route, states) {
  const kind = CORE_INTERACTIONS[route];
  if (!kind) return;
  if (kind === 'homepage-nav') {
    const opened = await clickIfVisible(page, 'header button[aria-expanded="false"], nav button[aria-expanded="false"], button[aria-label*="menu" i]', 1000);
    states.push({ name: 'homepage-nav', ok: opened, detail: opened ? 'clicked navigation/menu trigger' : 'no visible menu trigger found' });
    if (opened) await sleep(700);
    return;
  }
  if (kind === 'tracking-lookup') {
    const input = page.locator('input[type="text"]:visible, input[type="search"]:visible, input:not([type]):visible, textarea:visible').first();
    try {
      await input.waitFor({ state: 'visible', timeout: 4000 });
      await input.fill('1234567890');
      states.push({ name: 'tracking-input', ok: true, detail: 'filled dummy tracking number 1234567890' });
    } catch {
      states.push({ name: 'tracking-input', ok: false, detail: 'no visible tracking input found' });
    }
    let clicked = false;
    try {
      const btn = page.getByRole('button', { name: /^(track|track now|send|search|submit)$/i }).first();
      await btn.waitFor({ state: 'visible', timeout: 2500 });
      await btn.click({ timeout: 2500 });
      clicked = true;
      await sleep(2500);
      states.push({ name: 'tracking-submit', ok: true, detail: 'clicked tracking submit' });
    } catch {
      const alt = await clickIfVisible(page, 'form button[type="submit"], form input[type="submit"]', 1500);
      if (alt) await sleep(2000);
      states.push({ name: 'tracking-submit', ok: !!alt, detail: alt ? 'clicked form submit' : 'no visible tracking submit button found' });
    }
    if (clicked) await sleep(300);
    return;
  }
  if (kind === 'book-online-widget') {
    await sleep(800);
    for (const name of [/^business$/i, /^individual$/i, /^private$/i]) {
      try {
        const btn = page.getByRole('button', { name }).first();
        await btn.waitFor({ state: 'visible', timeout: 1800 });
        await btn.click({ timeout: 2000 });
        states.push({ name: 'book-online-segment', ok: true, detail: 'clicked ' + name });
        await sleep(700);
      } catch {}
    }
    const expanded = await clickIfVisible(page, 'button[aria-expanded="false"]', 1200);
    states.push({ name: 'book-online-expand', ok: expanded, detail: expanded ? 'expanded first collapsed control' : 'no collapsed control found' });
    if (expanded) await sleep(700);
    return;
  }
  if (kind === 'business-account-form') {
    const expanded = await clickIfVisible(page, 'button[aria-expanded="false"]', 1500);
    states.push({ name: 'business-account-expand', ok: expanded, detail: expanded ? 'expanded first collapsed control' : 'no collapsed control found' });
    if (expanded) await sleep(600);
  }
}

async function settlePending(pending, maxMs) {
  const deadline = Date.now() + maxMs;
  while (pending.size > 0 && Date.now() < deadline) await sleep(100);
  if (pending.size > 0) await Promise.race([Promise.allSettled([...pending]), sleep(2000)]);
}

async function visitRoute(browser, routeRec, viewportName, opts) {
  const info = { page: routeRec.route, locale: routeRec.locale, pageUrl: routeRec.url, order: state.routeOrder.get(routeRec.route) ?? 9999 };
  const startedAt = Date.now();
  const cfg = VIEWPORTS[viewportName];
  const states = [];
  const errors = [];
  let status = null;
  let finalUrl = routeRec.url;
  let title = '';
  let consent = 'none';
  let context = null;
  try {
    context = await browser.newContext({
      viewport: cfg.viewport,
      deviceScaleFactor: cfg.deviceScaleFactor,
      isMobile: cfg.isMobile,
      hasTouch: cfg.hasTouch,
      userAgent: state.userAgent,
      locale: 'en-GB',
      timezoneId: 'Europe/Paris',
      serviceWorkers: 'block',
      ignoreHTTPSErrors: true
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.setDefaultNavigationTimeout(45000);
    const pending = new Set();
    const addPending = p => {
      pending.add(p);
      p.finally(() => pending.delete(p)).catch(() => {});
    };
    page.on('dialog', d => d.dismiss().catch(() => {}));
    page.on('response', resp => {
      addPending(handleBrowserResponse(resp, info, viewportName).catch(e => errors.push('response-handler: ' + shortErr(e))));
    });
    page.on('requestfailed', req => {
      try { handleRequestFailed(req, info, viewportName); } catch (e) { errors.push('requestfailed-handler: ' + shortErr(e)); }
    });
    page.on('pageerror', e => { if (errors.length < 20) errors.push('pageerror: ' + shortErr(e)); });
    const runPage = async () => {
      try {
        const resp = await page.goto(routeRec.url, { waitUntil: 'domcontentloaded' });
        status = resp ? resp.status() : null;
      } catch (e) {
        errors.push('goto: ' + shortErr(e));
      }
      try { await page.waitForLoadState('load', { timeout: 8000 }); } catch {}
      await sleep(800);
      try {
        consent = await clickConsent(page);
        if (consent !== 'none') states.push({ name: 'cookie-consent', ok: true, detail: consent });
      } catch (e) { errors.push('consent: ' + shortErr(e)); }
      try {
        const scroll = await autoScroll(page);
        states.push({ name: 'scroll', ok: true, detail: `height=${scroll.height} steps=${scroll.steps}` });
      } catch (e) { errors.push('scroll: ' + shortErr(e)); }
      await sleep(500);
      if (!opts.noInteractions) {
        try { await runInteractions(page, routeRec.route, states); }
        catch (e) { errors.push('interaction: ' + shortErr(e)); states.push({ name: 'interaction-error', ok: false, detail: shortErr(e) }); }
      }
      await sleep(300);
      try { finalUrl = page.url(); } catch {}
      try { title = (await page.title()).replace(/\s+/g, ' ').trim().slice(0, 300); } catch {}
      try { await page.evaluate(() => window.scrollTo(0, 0)); } catch {}
      await sleep(500);
      await settlePending(pending, 30000);
      await sleep(200);
      await settlePending(pending, 5000);
    };
    await withTimeout(runPage(), VISIT_MAX_MS, 'visit-hard-timeout');
  } catch (e) {
    errors.push('visit: ' + shortErr(e));
  } finally {
    if (context) await withTimeout(context.close(), 6000, 'context-close-timeout').catch(() => {});
  }
  const rec = {
    route: routeRec.route,
    locale: routeRec.locale,
    url: routeRec.url,
    viewport: viewportName,
    status,
    finalUrl,
    title,
    consent,
    states,
    errors: errors.slice(0, 30),
    durationMs: Date.now() - startedAt,
    visitedAt: nowIso()
  };
  state.coverage.push(rec);
  return rec;
}

async function crawlWithBrowser(routes, viewports, opts, browser) {
  for (const vp of viewports) {
    let next = 0;
    let done = 0;
    let consecutiveNoStatus = 0;
    let abortError = null;
    const total = routes.length;
    const workers = Array.from({ length: Math.min(opts.concurrency, total) }, async () => {
      while (true) {
        if (abortError) return;
        const i = next++;
        if (i >= total) return;
        const rec = routes[i];
        try {
          const result = await visitRoute(browser, rec, vp, opts);
          if (result.status == null) consecutiveNoStatus++; else consecutiveNoStatus = 0;
          if (result.errors.length && done < 3) {
            console.log(`[crawl] ${vp} ${rec.route} visit notes: ${result.errors.slice(0, 2).join(' | ')}`);
          }
          if (consecutiveNoStatus >= 8 && !abortError) {
            abortError = new Error(`aborted: ${consecutiveNoStatus} consecutive ${vp} visits returned no HTTP status (last route ${rec.route})`);
          }
        } catch (e) {
          consecutiveNoStatus++;
          console.error(`[crawl] ${vp} ${rec.route} visit failed: ${shortErr(e)}`);
          if (consecutiveNoStatus >= 8 && !abortError) {
            abortError = new Error(`aborted: ${consecutiveNoStatus} consecutive ${vp} visits failed (last route ${rec.route})`);
          }
        }
        done++;
        if (done % 10 === 0 || done === total) console.log(`[crawl] ${vp} ${done}/${total} visited (last ${rec.route})`);
      }
    });
    await Promise.all(workers);
    if (abortError) throw abortError;
  }
}

/* ------------------------------------------------------------------ */
/* Static reference extraction                                         */
/* ------------------------------------------------------------------ */

function resolveRef(raw, baseUrl) {
  if (!raw) return null;
  let v = String(raw).trim();
  if (!v || v.startsWith('#') || /^(data|blob|javascript|mailto|tel|about):/i.test(v)) return null;
  if (/^['"]|['"]$/.test(v)) v = v.replace(/^['"]+|['"]+$/g, '').trim();
  if (!v || /\{\{|\}\}|\$\{|<%|%>/.test(v)) return null;
  try {
    const u = new URL(v, baseUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    u.hash = '';
    return u.href;
  } catch { return null; }
}

function extractUrlFunctions(cssText) {
  const out = [];
  for (const m of cssText.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]+?))\s*\)/gi)) {
    const v = m[1] ?? m[2] ?? m[3];
    if (v) out.push(v);
  }
  return out;
}

function extractCssRefs(css, cssUrl) {
  const refs = new Map();
  const add = (raw, kind) => {
    const u = resolveRef(raw, cssUrl);
    if (u && u !== cssUrl) refs.set(u + '|' + kind, { url: u, kind, speculative: false });
  };
  for (const m of css.matchAll(/@import\s+(?:url\(\s*)?(["']?)([^"')\s;]+)\1\s*\)?/gi)) add(m[2], 'css-import');
  for (const m of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]+?))\s*\)/gi)) {
    const v = m[1] ?? m[2] ?? m[3];
    if (v) add(v, 'css-url');
  }
  return [...refs.values()];
}

function parseAttrs(s) {
  const out = {};
  if (!s) return out;
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  for (const m of s.matchAll(re)) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return out;
}

function parseSrcset(value) {
  const out = [];
  if (!value) return out;
  let i = 0;
  const n = value.length;
  while (i < n) {
    while (i < n && /[\s,]/.test(value[i])) i++;
    if (i >= n) break;
    const start = i;
    while (i < n && !/\s/.test(value[i])) i++;
    let url = value.slice(start, i);
    const hadTrailingComma = url.endsWith(',');
    while (url.endsWith(',')) url = url.slice(0, -1);
    if (url) out.push(url);
    if (hadTrailingComma) continue;
    while (i < n && value[i] !== ',') i++;
    if (i < n) i++;
  }
  return out;
}

function extractHtmlRefs(html, pageUrl) {
  const refs = new Map();
  const add = (raw, kind) => {
    const u = resolveRef(raw, pageUrl);
    if (u && u !== pageUrl) refs.set(u + '|' + kind, { url: u, kind, speculative: false });
  };
  const tagRe = /<(link|script|img|source|video|audio|iframe|embed|object|input|image|use)\b([^>]*)>/gi;
  for (const m of html.matchAll(tagRe)) {
    const tag = m[1].toLowerCase();
    const attrs = parseAttrs(m[2]);
    if (tag === 'link') {
      const rel = (attrs.rel || '').toLowerCase();
      if (/\b(canonical|alternate|prev|next|amphtml|search|author|help|license)\b/.test(rel)) continue;
      if (attrs.href) add(attrs.href, 'html-link');
      if (attrs.imagesrcset) for (const c of parseSrcset(attrs.imagesrcset)) add(c, 'html-srcset');
    } else {
      if (attrs.src) add(attrs.src, 'html-attr');
      if (attrs.href) add(attrs.href, 'html-attr');
      if (attrs.poster) add(attrs.poster, 'html-attr');
      if (attrs.data) add(attrs.data, 'html-attr');
      if (attrs.srcset) for (const c of parseSrcset(attrs.srcset)) add(c, 'html-srcset');
      if (attrs.imagesrcset) for (const c of parseSrcset(attrs.imagesrcset)) add(c, 'html-srcset');
    }
    for (const k of ['data-src', 'data-srcset', 'data-bg', 'data-background', 'data-original', 'data-lazy-src', 'data-lazy-srcset']) {
      if (!attrs[k]) continue;
      if (k.includes('srcset')) for (const c of parseSrcset(attrs[k])) add(c, 'html-srcset');
      else add(attrs[k], 'html-attr');
    }
    if (attrs.style) for (const u of extractUrlFunctions(attrs.style)) add(u, 'html-style-url');
  }
  return [...refs.values()];
}

const ASSET_HINT_RE = /(?:^|\/)[A-Za-z0-9_@.\-]+\.(?:js|mjs|css|json|woff2?|ttf|otf|eot|svg|png|jpe?g|gif|webp|avif|ico|mp4|webm|pdf)(?:\?[^'"`\s]*)?$/i;

function extractLiteralRefs(text, sourceUrl, kind) {
  const refs = new Map();
  let count = 0;
  const strRe = /(["'`])((?:(?!\1)[^\\\r\n]|\\.){2,400})\1/g;
  for (const m of text.matchAll(strRe)) {
    let raw = m[2];
    if (raw.includes('\\')) raw = raw.replace(/\\\//g, '/').replace(/\\u002[fF]/g, '/');
    if (/^(?:data|blob|javascript|mailto|tel|about):/i.test(raw)) continue;
    const looksAbsolute = /^(?:https?:)?\/\//i.test(raw);
    const looksRelative = raw.startsWith('/') || raw.startsWith('./') || raw.startsWith('../');
    if (!looksAbsolute && !looksRelative && !raw.includes('/')) continue;
    const bare = raw.split(/[?#]/)[0];
    if (!ASSET_HINT_RE.test(bare)) continue;
    let u;
    try { u = new URL(raw, sourceUrl); } catch { continue; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') continue;
    if (u.host !== state.baseHost && !u.hostname.endsWith('.dhl.com')) continue;
    u.hash = '';
    if (u.href === sourceUrl) continue;
    if (!refs.has(u.href)) {
      refs.set(u.href, { url: u.href, kind: kind === 'json' ? 'json-literal' : 'js-literal', speculative: true });
      count++;
    }
    if (count >= 150) break;
  }
  return [...refs.values()];
}

function extractRefs(kind, text, baseUrl) {
  if (kind === 'css') return extractCssRefs(text, baseUrl);
  if (kind === 'html') {
    const fromHtml = extractHtmlRefs(text, baseUrl);
    const fromCss = extractCssRefs(text, baseUrl).map(r => ({ ...r, kind: 'html-style-' + r.kind }));
    const merged = new Map();
    for (const r of [...fromHtml, ...fromCss]) merged.set(r.url + '|' + r.kind, r);
    return [...merged.values()];
  }
  if (kind === 'js' || kind === 'json') return extractLiteralRefs(text, baseUrl, kind);
  return [];
}

function scanKindFor(assetType) {
  if (assetType === 'stylesheet') return 'css';
  if (assetType === 'script') return 'js';
  if (assetType === 'document' || assetType === 'html-fragment') return 'html';
  if (assetType === 'json') return 'json';
  return null;
}

function addEdge(from, to, kind, speculative) {
  const key = from + '\n' + kind + '\n' + to;
  if (state.depEdgeSeen.has(key)) return;
  state.depEdgeSeen.add(key);
  state.deps.push({ from, to, kind, speculative: !!speculative });
}

function enqueueCandidate(rawUrl, opts) {
  let u;
  try { u = new URL(rawUrl); } catch { return; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
  u.hash = '';
  const url = u.href;
  if (opts.sourceUrl && url === opts.sourceUrl) return;
  const d = ensureDraft(url);
  d.discoveredVia.add(opts.via);
  if (opts.sourceUrl) addViaSource(d, opts.sourceUrl);
  if (opts.speculative === true) { if (!d.definite) d.speculative = true; }
  else { d.definite = true; d.speculative = false; }
  if (opts.attributeFrom) {
    for (const ref of sortedReferrers(opts.attributeFrom).slice(0, 3)) {
      registerReferrer(d, { page: ref.page, locale: ref.locale, pageUrl: ref.pageUrl, order: ref.order }, 'scan');
    }
  }
  if (d.hadSuccess || d.directFetched) return;
  if (state.candidateQueued.has(url)) return;
  if (state.candidates.length >= MAX_CANDIDATES) {
    d.overflow = true;
    if (state.candidateOverflow.length < 500) state.candidateOverflow.push(url);
    return;
  }
  state.candidateQueued.add(url);
  state.candidates.push({ url, via: opts.via, sourceUrl: opts.sourceUrl || null, kind: opts.kind || 'ref', speculative: opts.speculative === true });
}

async function scanDraft(d) {
  if (!d || d.scanned || !d.hadSuccess || !d.destination) return;
  d.scanned = true;
  const assetType = assetTypeFor(d.contentType, d.url, d.resourceTypes);
  const kind = scanKindFor(assetType);
  if (!kind) return;
  const abs = path.join(state.outDir, d.destination);
  let stat;
  try { stat = await fsp.stat(abs); } catch { return; }
  const limit = kind === 'html' ? MAX_HTML_SCAN_BYTES : MAX_TEXT_SCAN_BYTES;
  if (stat.size > limit) { d.scanSkipped = 'too-large'; return; }
  let text;
  try { text = await fsp.readFile(abs, 'utf8'); } catch { return; }
  const found = extractRefs(kind, text, d.url);
  d.referenceCount = found.length;
  for (const ref of found) {
    addEdge(d.url, ref.url, ref.kind, ref.speculative);
    enqueueCandidate(ref.url, {
      via: kind === 'css' ? 'css' : kind === 'js' ? 'js-scan' : kind === 'html' ? 'html-scan' : 'json-scan',
      sourceUrl: d.url,
      kind: ref.kind,
      speculative: ref.speculative,
      attributeFrom: d
    });
  }
}

function nodeFetchCandidate(url, sourceUrl) {
  const headers = {
    'user-agent': state.userAgent,
    accept: '*/*',
    'accept-language': 'en-GB,en;q=0.9'
  };
  if (sourceUrl) { try { headers.referer = new URL(sourceUrl).href; } catch {} }
  return fetch(url, { redirect: 'follow', headers, signal: AbortSignal.timeout(12000) });
}

/**
 * Candidate refinement fetches run through the same full-Chromium browser that loaded the
 * pages. From GitHub Actions runner IPs, plain Node (undici) requests to www.dhl.com were
 * observed to stall indefinitely (Akamai tarpit on non-browser TLS/HTTP fingerprints), while
 * browser-origin fetch() uses Chrome's HTTP/2 stack and behaved normally. A small pool of
 * same-origin anchor pages (robots.txt on the crawl base) runs fetch() with credentials and
 * returns status/content-type/body (base64). Cross-origin CORS failures fall back to a short
 * Node fetch.
 */
async function createBrowserFetcher(browser) {
  const context = await browser.newContext({
    viewport: VIEWPORTS.desktop.viewport,
    deviceScaleFactor: 1,
    userAgent: state.userAgent,
    locale: 'en-GB',
    timezoneId: 'Europe/Paris',
    serviceWorkers: 'block',
    ignoreHTTPSErrors: true
  });
  const anchor = new URL('/robots.txt', state.base).href;
  const openPage = async () => {
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.setDefaultNavigationTimeout(30000);
    try { await page.goto(anchor, { waitUntil: 'domcontentloaded', timeout: 30000 }); } catch {}
    return page;
  };
  const size = FETCH_CONCURRENCY;
  const opened = await Promise.allSettled(Array.from({ length: size }, () => openPage()));
  const pages = opened.filter(r => r.status === 'fulfilled').map(r => r.value);
  if (!pages.length) { await context.close().catch(() => {}); throw new Error('could not open any browser fetch pages'); }
  const replacePage = async slot => {
    const idx = slot % pages.length;
    try { const old = pages[idx]; if (old && !old.isClosed()) old.close().catch(() => {}); } catch {}
    try { pages[idx] = await openPage(); } catch { pages[idx] = null; }
  };
  const fetchOne = async (slot, url) => {
    let page = pages[slot % pages.length];
    if (!page || page.isClosed()) {
      try { page = await openPage(); pages[slot % pages.length] = page; }
      catch (e) { return { ok: false, error: 'fetch-page-unavailable: ' + shortErr(e) }; }
    }
    let raw;
    try {
      raw = await withTimeout(page.evaluate(async ({ url, maxBytes, timeoutMs }) => {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
          const r = await fetch(url, { cache: 'no-store', credentials: 'include', signal: ctrl.signal });
          const ct = r.headers.get('content-type') || '';
          const finalUrl = r.url || url;
          if (!r.ok) {
            try { if (r.body && r.body.cancel) await r.body.cancel(); } catch {}
            return { ok: false, status: r.status, contentType: ct, finalUrl };
          }
          const cl = Number(r.headers.get('content-length'));
          if (Number.isFinite(cl) && cl > maxBytes) {
            try { if (r.body && r.body.cancel) await r.body.cancel(); } catch {}
            return { ok: false, status: r.status, contentType: ct, finalUrl, tooLarge: true };
          }
          const buf = new Uint8Array(await r.arrayBuffer());
          if (buf.length > maxBytes) return { ok: false, status: r.status, contentType: ct, finalUrl, tooLarge: true, size: buf.length };
          let binary = '';
          const CH = 0x8000;
          for (let i = 0; i < buf.length; i += CH) binary += String.fromCharCode.apply(null, buf.subarray(i, i + CH));
          return { ok: true, status: r.status, contentType: ct, finalUrl, b64: btoa(binary), size: buf.length };
        } catch (e) {
          return { ok: false, error: String(e && e.message ? e.message : e), aborted: ctrl.signal.aborted };
        } finally { clearTimeout(timer); }
      }, { url, maxBytes: MAX_STORE_BYTES, timeoutMs: 45000 }), 60000, 'browser-fetch-evaluate-timeout');
    } catch (e) {
      await replacePage(slot);
      return { ok: false, error: shortErr(e), aborted: /timeout/i.test(shortErr(e)) };
    }
    if (raw && raw.ok && raw.b64 != null) {
      let buf;
      try { buf = Buffer.from(raw.b64, 'base64'); } catch (e) { return { ok: false, error: 'base64-decode: ' + shortErr(e) }; }
      return { ok: true, status: raw.status, contentType: raw.contentType || '', finalUrl: raw.finalUrl || url, buf };
    }
    return raw || { ok: false, error: 'empty-evaluate-result' };
  };
  return {
    size: pages.length,
    fetch: fetchOne,
    close: async () => { await withTimeout(context.close(), 6000, 'fetch-context-close-timeout').catch(() => {}); }
  };
}

function cleanContentType(value) {
  return String(value || '').split(';')[0].trim().toLowerCase();
}

async function fetchVia(c, fetcher, slot) {
  const sameOrigin = (() => { try { return new URL(c.url).origin === state.baseOrigin; } catch { return false; } })();
  if (fetcher) {
    let r;
    try { r = await fetcher.fetch(slot, c.url); } catch (e) { r = { ok: false, error: shortErr(e) }; }
    if (r.ok) return { kind: 'response', status: r.status, ct: cleanContentType(r.contentType), buf: r.buf, finalUrl: r.finalUrl || c.url };
    if (r.tooLarge) return { kind: 'too-large', status: r.status ?? null, ct: cleanContentType(r.contentType) };
    if (r.status != null && Number(r.status) > 0) return { kind: 'response', status: r.status, ct: cleanContentType(r.contentType), buf: null, finalUrl: r.finalUrl || c.url };
    // Cross-origin fetch() failure is most often CORS (opaque response cannot be read); try Node with a short cap.
    if (!sameOrigin && r.error && !r.aborted) {
      try {
        const res = await nodeFetchCandidate(c.url, c.sourceUrl);
        const ct = cleanContentType(res.headers.get('content-type'));
        if (!res.ok) { try { await res.arrayBuffer().catch(() => {}); } catch {} return { kind: 'response', status: res.status, ct, buf: null, finalUrl: res.url }; }
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > MAX_STORE_BYTES) return { kind: 'too-large', status: res.status, ct };
        return { kind: 'response', status: res.status, ct, buf, finalUrl: res.url };
      } catch (e) {
        return { kind: 'network', error: shortErr(e), timedOut: /timeout|abort/i.test(shortErr(e)) };
      }
    }
    return { kind: 'network', error: r.error || 'browser-fetch-failed', timedOut: !!r.aborted };
  }
  try {
    const res = await nodeFetchCandidate(c.url, c.sourceUrl);
    const ct = cleanContentType(res.headers.get('content-type'));
    if (!res.ok) { try { await res.arrayBuffer().catch(() => {}); } catch {} return { kind: 'response', status: res.status, ct, buf: null, finalUrl: res.url }; }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_STORE_BYTES) return { kind: 'too-large', status: res.status, ct };
    return { kind: 'response', status: res.status, ct, buf, finalUrl: res.url };
  } catch (e) {
    return { kind: 'network', error: shortErr(e), timedOut: /timeout|abort/i.test(shortErr(e)) };
  }
}

async function fetchCandidate(c, fetcher, slot) {
  const d = ensureDraft(c.url);
  d.directFetched = true;
  d.discoveredVia.add(c.via);
  addViaSource(d, c.sourceUrl);
  if (!c.speculative) { d.definite = true; d.speculative = false; }
  if (d.hadSuccess) return;
  let outcome = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    outcome = await fetchVia(c, fetcher, slot);
    if (outcome.kind === 'response') {
      if ((outcome.status === 429 || outcome.status >= 500) && attempt === 0) { await sleep(1200); continue; }
      break;
    }
    if (outcome.kind === 'too-large') break;
    if (attempt === 0) { await sleep(outcome.timedOut ? 1500 : 500); continue; }
    break;
  }
  if (!outcome || outcome.kind === 'network') {
    const err = outcome && outcome.error ? outcome.error : 'no response';
    recordFailure(c.url, { error: err, reason: outcome && outcome.timedOut ? 'timeout' : classifyFailureReason(null, err) }, c.via);
    return;
  }
  if (outcome.kind === 'too-large') {
    recordFailure(c.url, { status: outcome.status, contentType: outcome.ct, reason: 'body-too-large' }, c.via);
    return;
  }
  const status = outcome.status;
  const ct = outcome.ct;
  if (status >= 400 || status < 200) {
    recordFailure(c.url, { status, contentType: ct, reason: classifyFailureReason(status) }, c.via);
    return;
  }
  if (status >= 300) {
    recordRedirect(c.url, status, outcome.finalUrl || null);
    return;
  }
  if (!outcome.buf || outcome.buf.length === 0) {
    recordFailure(c.url, { status, contentType: ct, reason: 'empty-body' }, c.via);
    return;
  }
  await recordSuccess(c.url, { status, contentType: ct, finalUrl: outcome.finalUrl || c.url }, outcome.buf, c.via);
  const nd = state.live.get(c.url);
  if (nd) { try { await scanDraft(nd); } catch (e) { nd.errors.push({ status: null, error: shortErr(e), reason: 'scan-error', via: c.via, at: nowIso() }); } }
}

async function scanStoredArtifacts() {
  for (const d of [...state.live.values()]) {
    if (!d.hadSuccess) continue;
    try { await scanDraft(d); } catch (e) { d.errors.push({ status: null, error: shortErr(e), reason: 'scan-error', via: 'scan', at: nowIso() }); }
  }
}

async function processCandidates(fetcher) {
  let i = 0;
  while (i < state.candidates.length) {
    const batch = state.candidates.slice(i, i + FETCH_CONCURRENCY);
    i += batch.length;
    await Promise.all(batch.map((c, idx) => fetchCandidate(c, fetcher, idx).catch(e => {
      recordFailure(c.url, { error: shortErr(e), reason: 'internal-error' }, c.via);
    })));
    if (i % 30 < FETCH_CONCURRENCY || i >= state.candidates.length) {
      console.log(`[crawl] candidates processed ${Math.min(i, state.candidates.length)}/${state.candidates.length}`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Manifest assembly                                                   */
/* ------------------------------------------------------------------ */

function entryForDraft(d, now) {
  const prev = state.previous.get(d.url) || null;
  const assetType = assetTypeFor(d.contentType, d.url, d.resourceTypes);
  const originClass = classifyOrigin(d.url);
  const sorted = sortedReferrers(d);
  const referrers = sorted.slice(0, 25).map(r => ({
    page: r.page,
    locale: r.locale,
    pageUrl: r.pageUrl,
    viewports: [...r.viewports].sort()
  }));
  const firstRef = sorted[0] || null;
  let result;
  let required;
  let status = null;
  let error = null;
  let reason = null;
  let sha256 = null;
  let bytes = 0;
  let destination = null;
  let contentType = d.contentType || null;
  if (d.hadSuccess) {
    result = 'verified';
    status = d.status ?? 200;
    sha256 = d.sha256;
    bytes = d.bytes;
    destination = d.destination;
    required = originClass !== 'third-party';
  } else if (d.redirect) {
    result = 'redirect';
    status = d.redirect.status;
    required = originClass !== 'third-party';
    reason = 'redirect';
  } else {
    result = 'failed';
    const lastErr = d.errors.length ? d.errors[d.errors.length - 1] : null;
    status = lastErr ? lastErr.status : (d.status ?? null);
    error = lastErr ? lastErr.error : null;
    reason = lastErr ? lastErr.reason : (d.overflow ? 'candidate-queue-cap' : 'not-fetched');
    if (lastErr && lastErr.contentType) contentType = lastErr.contentType;
    required = originClass !== 'third-party' && reason !== 'aborted' && !(d.speculative && !d.definite);
  }
  let change = null;
  if (result === 'verified') {
    change = (!prev || prev.result !== 'verified') ? 'new' : (prev.sha256 === d.sha256 && prev.destination === d.destination ? 'unchanged' : 'changed');
  }
  const entry = {
    url: d.url,
    originClass,
    assetType,
    resourceTypes: [...d.resourceTypes].sort(),
    volatile: isVolatileAsset(assetType, d.resourceTypes),
    required,
    status,
    contentType,
    bytes: result === 'verified' ? bytes : 0,
    sha256: result === 'verified' ? sha256 : null,
    destination: result === 'verified' ? destination : null,
    result,
    change,
    discoveredVia: [...d.discoveredVia].sort(),
    firstSeenAt: prev?.firstSeenAt || d.firstSeenAt,
    lastSeenAt: now,
    firstFetchedAt: d.hadSuccess ? (prev?.firstFetchedAt || d.firstSeenAt) : (prev?.firstFetchedAt || null),
    lastVerifiedAt: d.hadSuccess ? now : (prev?.lastVerifiedAt || null),
    firstPage: firstRef ? firstRef.page : (prev?.firstPage || null),
    firstLocale: firstRef ? firstRef.locale : (prev?.firstLocale || null),
    referrerCount: d.referrers.size || prev?.referrerCount || 0,
    referrers: referrers.length ? referrers : (prev?.referrers || []),
    viaSources: [...d.viaSources].slice(0, 10),
    viaSourceCount: d.viaSources.size,
    observations: d.observations,
    okObservations: d.okObservations,
    failureObservations: d.failureObservations,
    observedInLatestRun: true
  };
  if (result === 'verified') {
    if (d.variationCount > 0) { entry.variationCount = d.variationCount; entry.variantHashes = [...d.variantHashes]; }
    if (change === 'changed' && prev) {
      entry.previousSha256 = prev.sha256 || null;
      entry.previousBytes = prev.bytes ?? null;
      entry.previousDestination = prev.destination || null;
    }
    if (d.failureObservations > 0) entry.intermittentFailures = d.failureObservations;
  } else if (result === 'redirect') {
    entry.location = d.redirect.location;
    if (d.failureObservations > 0) entry.intermittentFailures = d.failureObservations;
  } else {
    entry.error = error;
    entry.reason = reason;
    if (d.speculative && !d.definite) entry.speculative = true;
    if (d.errors.length) entry.failureSamples = d.errors.slice(-3).map(e => ({
      status: e.status ?? null, error: e.error || null, reason: e.reason, via: e.via
    }));
    if (prev && prev.result === 'verified') {
      entry.previouslyVerified = {
        sha256: prev.sha256,
        bytes: prev.bytes,
        destination: prev.destination,
        lastVerifiedAt: prev.lastVerifiedAt || null
      };
      entry.preservedPreviousFile = true;
    }
  }
  return entry;
}

async function writeJson(file, obj) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  await fsp.writeFile(file, JSON.stringify(obj, null, 2) + '\n');
}

function runUrl() {
  const server = process.env.GITHUB_SERVER_URL || 'https://github.com';
  const repo = process.env.GITHUB_REPOSITORY;
  const runId = process.env.GITHUB_RUN_ID;
  return repo && runId ? `${server}/${repo}/actions/runs/${runId}` : null;
}

async function finalizeOutputs(routesAll, routesRun, opts, startedAt) {
  const now = nowIso();
  const entries = [...state.live.values()].map(d => entryForDraft(d, now));
  const carried = [];
  for (const [url, prev] of state.previous) {
    if (!state.live.has(url)) carried.push({ ...prev, observedInLatestRun: false, missingInLatestRun: true });
  }
  const allEntries = [...entries, ...carried].sort((a, b) => a.url.localeCompare(b.url));

  const verified = allEntries.filter(e => e.result === 'verified');
  const failed = allEntries.filter(e => e.result === 'failed');
  const redirects = allEntries.filter(e => e.result === 'redirect');
  const runVerified = entries.filter(e => e.result === 'verified');
  const runFailed = entries.filter(e => e.result === 'failed');
  const runRedirect = entries.filter(e => e.result === 'redirect');
  const runCrawledRoutes = [...new Set(state.coverage.map(c => c.route))];
  const localesAll = [...new Set(routesAll.map(r => r.locale))].sort();
  const localesRun = [...new Set(routesRun.map(r => r.locale))].sort();

  const thisRun = {
    observed: entries.length,
    verified: runVerified.length,
    failed: runFailed.length,
    redirect: runRedirect.length,
    new: entries.filter(e => e.change === 'new').length,
    changed: entries.filter(e => e.change === 'changed').length,
    unchanged: entries.filter(e => e.change === 'unchanged').length,
    bytesVerified: runVerified.reduce((sum, e) => sum + (e.bytes || 0), 0),
    bytesNew: entries.filter(e => e.change === 'new').reduce((sum, e) => sum + (e.bytes || 0), 0)
  };
  const totals = {
    resourcesKnown: allEntries.length,
    uniqueResourcesDiscovered: entries.length,
    verified: verified.length,
    failed: failed.length,
    redirect: redirects.length,
    unresolvedRequired: failed.filter(e => e.required).length,
    unresolvedOptionalOrThirdParty: failed.filter(e => !e.required).length,
    bytesStored: verified.reduce((sum, e) => sum + (e.bytes || 0), 0),
    thisRun,
    carriedFromPrevious: carried.length,
    reconciliation: {
      observed: entries.length,
      verifiedPlusFailedPlusRedirects: thisRun.verified + thisRun.failed + thisRun.redirect,
      reconciled: entries.length === thisRun.verified + thisRun.failed + thisRun.redirect,
      allKnownReconciled: allEntries.length === verified.length + failed.length + redirects.length
    }
  };

  const entryByUrl = new Map(allEntries.map(e => [e.url, e]));
  let resolvedEdges = 0;
  const unresolvedTargets = new Set();
  const unresolvedOptionalTargets = new Set();
  const missingTargets = new Set();
  for (const edge of state.deps) {
    const t = entryByUrl.get(edge.to);
    if (!t) { missingTargets.add(edge.to); continue; }
    resolvedEdges++;
    if (t.result === 'failed') {
      if (t.required) unresolvedTargets.add(edge.to);
      else unresolvedOptionalTargets.add(edge.to);
    }
  }
  const depSummary = {
    sourcesScanned: [...state.live.values()].filter(d => d.scanned && d.referenceCount != null).length,
    edges: state.deps.length,
    resolvedEdges,
    unresolvedRequiredTargets: unresolvedTargets.size,
    unresolvedRequiredSamples: [...unresolvedTargets].slice(0, 50),
    unresolvedOptionalTargets: unresolvedOptionalTargets.size,
    missingTargets: missingTargets.size,
    missingTargetSamples: [...missingTargets].slice(0, 50)
  };

  const manifest = {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: now,
    base: state.base,
    routes: {
      inScope: routesAll.length,
      crawledThisRun: runCrawledRoutes.length,
      localesInScope: localesAll.length,
      localesCrawledThisRun: localesRun.length,
      viewports: opts.viewports,
      filtered: !!opts.filter || opts.limit > 0,
      filter: opts.filter || null,
      limit: opts.limit || null
    },
    crawler: {
      script: 'crawl/scripts/crawl-assets.mjs',
      node: process.version,
      playwright: state.playwrightVersion,
      browser: state.browserVersion,
      channel: state.browserChannel,
      candidateFetcher: state.candidateFetcher,
      userAgent: state.userAgent
    },
    totals,
    assets: allEntries
  };

  const coverageTotals = {
    routesInScope: routesAll.length,
    routesCrawled: runCrawledRoutes.length,
    localesInScope: localesAll.length,
    localesCrawled: localesRun.length,
    visits: state.coverage.length,
    expectedVisits: routesRun.length * opts.viewports.length,
    failedVisits: state.coverage.filter(c => c.status == null || c.status >= 400).length,
    byViewport: Object.fromEntries(opts.viewports.map(vp => {
      const rows = state.coverage.filter(c => c.viewport === vp);
      return [vp, { visits: rows.length, failedVisits: rows.filter(c => c.status == null || c.status >= 400).length }];
    }))
  };
  const coverage = { schemaVersion: SCHEMA_VERSION, generatedAt: now, totals: coverageTotals, pages: state.coverage };

  const unresolved = {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: now,
    counts: { total: failed.length, required: failed.filter(e => e.required).length, optionalOrThirdParty: failed.filter(e => !e.required).length, speculative: failed.filter(e => e.speculative).length },
    resources: failed.map(e => ({
      url: e.url,
      status: e.status,
      contentType: e.contentType || null,
      error: e.error || null,
      reason: e.reason || null,
      required: e.required,
      speculative: !!e.speculative,
      originClass: e.originClass,
      assetType: e.assetType,
      firstPage: e.firstPage,
      firstLocale: e.firstLocale,
      discoveredVia: e.discoveredVia,
      previouslyVerified: !!e.previouslyVerified,
      failureSamples: e.failureSamples || []
    }))
  };

  const dependencyGraph = { schemaVersion: SCHEMA_VERSION, generatedAt: now, summary: depSummary, edges: state.deps };

  const runReport = {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: now,
    startedAt,
    finishedAt: now,
    durationSeconds: Math.round((Date.parse(now) - Date.parse(startedAt)) / 1000),
    base: state.base,
    filtered: manifest.routes.filtered,
    filter: opts.filter || null,
    limit: opts.limit || null,
    workflow: {
      repository: process.env.GITHUB_REPOSITORY || null,
      ref: process.env.GITHUB_REF_NAME || null,
      sha: process.env.GITHUB_SHA || null,
      runId: process.env.GITHUB_RUN_ID || null,
      runUrl: runUrl()
    },
    crawler: manifest.crawler,
    routeStats: state.routeStats,
    coverage: coverageTotals,
    resources: totals,
    dependencyGraph: depSummary,
    candidateStats: { queued: state.candidateQueued.size, overflow: state.candidateOverflow.length },
    unresolvedTop: unresolved.resources.filter(r => r.required).slice(0, 25).map(r => ({ url: r.url, status: r.status, reason: r.reason })),
    unresolvedStatusCounts: failed.reduce((acc, e) => {
      const k = e.status != null ? `http-${e.status}` : (e.reason || 'no-status');
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {})
  };

  await writeJson(path.join(state.outDir, 'asset-manifest.json'), manifest);
  await writeJson(path.join(state.outDir, 'coverage.json'), coverage);
  await writeJson(path.join(state.outDir, 'unresolved.json'), unresolved);
  await writeJson(path.join(state.outDir, 'dependency-graph.json'), dependencyGraph);
  await writeJson(path.join(state.outDir, 'run-report.json'), runReport);

  console.log('[crawl] SUMMARY ' + JSON.stringify({
    routesInScope: manifest.routes.inScope,
    routesCrawled: manifest.routes.crawledThisRun,
    localesCrawled: manifest.routes.localesCrawledThisRun,
    visits: coverageTotals.visits,
    resourcesObserved: entries.length,
    verified: totals.verified,
    failed: totals.failed,
    redirect: totals.redirect,
    unresolvedRequired: totals.unresolvedRequired,
    bytesStored: totals.bytesStored,
    dependencyEdges: depSummary.edges,
    unresolvedDependencyTargets: depSummary.unresolvedRequiredTargets
  }));
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

async function loadPreviousManifest(outDir) {
  const file = path.join(outDir, 'asset-manifest.json');
  if (!fs.existsSync(file)) return;
  try {
    const m = JSON.parse(await fsp.readFile(file, 'utf8'));
    for (const e of m.assets || []) {
      state.previous.set(e.url, e);
      if (e.destination) state.destOwner.set(e.destination, e.url);
    }
    console.log(`[crawl] previous manifest loaded: ${state.previous.size} known resources`);
  } catch (e) {
    console.warn('[crawl] previous manifest unreadable, starting fresh:', shortErr(e));
  }
}

async function main() {
  const opts = parseArgs(process.argv);
  const startedAt = nowIso();
  const startMs = Date.now();
  state.outDir = path.resolve(opts.out);
  state.base = opts.base;
  state.baseHost = new URL(opts.base).host;
  state.baseOrigin = new URL(opts.base).origin;
  await fsp.mkdir(state.outDir, { recursive: true });

  let routesAll;
  let routeStats;
  if (opts.routes) {
    const parsed = JSON.parse(await fsp.readFile(opts.routes, 'utf8'));
    routesAll = (Array.isArray(parsed) ? parsed : parsed.routes || []).map(r => ({ ...r }));
    routeStats = { loadedFrom: opts.routes, count: routesAll.length };
  } else {
    const inv = buildRouteInventory(opts.site, state.base);
    routesAll = inv.list;
    routeStats = inv.stats;
  }
  let routesRun = routesAll.filter(r => !opts.filter || r.route.includes(opts.filter));
  if (opts.limit > 0) routesRun = routesRun.slice(0, opts.limit);
  if (!routesRun.length) throw new Error('No routes selected for crawl');
  console.log(`[crawl] route inventory: ${routesAll.length} routes across ${new Set(routesAll.map(r => r.locale)).size} locales; selected ${routesRun.length}`);
  state.routeStats = routeStats;
  state.routeOrder = new Map(routesAll.map((r, i) => [r.route, i]));
  await writeJson(path.join(state.outDir, 'routes.json'), {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: nowIso(),
    base: state.base,
    source: opts.routes || `${opts.site}/`,
    stats: routeStats,
    totals: { routes: routesAll.length, locales: new Set(routesAll.map(r => r.locale)).size },
    routes: routesAll
  });

  await loadPreviousManifest(state.outDir);

  const require = createRequire(import.meta.url);
  try { state.playwrightVersion = require('playwright/package.json').version; } catch { state.playwrightVersion = 'unknown'; }
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--disable-dev-shm-usage'] });
    state.browserChannel = 'chromium-new-headless';
  } catch (e) {
    console.error(`[crawl] channel=chromium launch unavailable (${shortErr(e)}); falling back to bundled headless shell`);
    browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage'] });
    state.browserChannel = 'chromium-headless-shell';
  }
  state.browserVersion = browser.version();
  const major = Number(String(state.browserVersion).split('.')[0]) || 131;
  state.userAgent = `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
  console.log(`[crawl] browser ${state.browserChannel} ${state.browserVersion}; viewports=${opts.viewports.join(',')} concurrency=${opts.concurrency}`);
  let fetcher = null;
  try {
    await crawlWithBrowser(routesRun, opts.viewports, opts, browser);
    console.log(`[crawl] browser phase done: coverage visits ${state.coverage.length}, observed resources ${state.live.size}`);
    await scanStoredArtifacts();
    console.log(`[crawl] static scan queued ${state.candidates.length} candidate references`);
    try {
      fetcher = await createBrowserFetcher(browser);
      state.candidateFetcher = `browser-fetch(${fetcher.size})`;
    } catch (e) {
      console.error(`[crawl] browser fetch pool unavailable (${shortErr(e)}); using Node fetch for candidate refinement`);
      state.candidateFetcher = 'node-fetch';
    }
    console.log(`[crawl] candidate fetcher: ${state.candidateFetcher}`);
    await processCandidates(fetcher);
    console.log(`[crawl] candidate phase done: ${state.candidates.length} candidates, live resources ${state.live.size}`);
  } finally {
    if (fetcher) await fetcher.close();
    await withTimeout(browser.close(), 10000, 'browser-close-timeout').catch(() => {
      try { const proc = browser.process(); if (proc) proc.kill('SIGKILL'); } catch {}
    });
  }

  await finalizeOutputs(routesAll, routesRun, opts, startedAt);
  console.log(`[crawl] finished in ${Math.round((Date.now() - startMs) / 1000)}s`);
}

main().catch(error => {
  console.error('[crawl] FATAL', error && error.stack ? error.stack : error);
  process.exitCode = 1;
});
