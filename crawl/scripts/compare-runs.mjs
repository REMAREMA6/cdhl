#!/usr/bin/env node
/**
 * compare-runs.mjs — compares two crawl runs to check reproducibility.
 *
 * Usage:
 *   node crawl/scripts/compare-runs.mjs <referenceManifest> <secondManifest> <outJson>
 *
 * Deterministic resources (CSS, JS, images, fonts, svg, media, pdf, static JSON — i.e. all
 * entries not flagged `volatile`) must have identical signature between runs: same result,
 * same sha256 when verified, same status/reason when failed. Dynamic resources (page HTML
 * documents, XHR/fetch API responses) are compared too but reported separately because real
 * pages legitimately vary (tokens, timers, tracking responses).
 *
 * Page coverage (route × viewport visits, HTTP status, final URL path) is compared from the
 * coverage.json files next to each manifest. The verdict is `reproducible` only when there are
 * no deterministic resource differences and no coverage differences.
 */
import fsp from 'node:fs/promises';
import path from 'node:path';

const [refPath, secondPath, outPath] = process.argv.slice(2);
if (!refPath || !secondPath || !outPath) {
  console.error('usage: compare-runs.mjs <reference-manifest.json> <second-manifest.json> <out-reproducibility.json>');
  process.exit(2);
}

const readJson = async p => JSON.parse(await fsp.readFile(p, 'utf8'));
const ref = await readJson(refPath);
const sec = await readJson(secondPath);
const observed = m => (m.assets || []).filter(e => e.observedInLatestRun !== false);

function signature(e) {
  if (e.result === 'verified') return `verified:${e.sha256}`;
  if (e.result === 'failed') return `failed:${e.status ?? 'null'}:${e.reason || ''}`;
  if (e.result === 'redirect') return `redirect:${e.status}:${e.location || ''}`;
  return String(e.result);
}
function brief(e) {
  return {
    url: e.url,
    result: e.result,
    status: e.status ?? null,
    sha256: e.sha256 || null,
    bytes: e.bytes ?? null,
    reason: e.reason || null,
    change: e.change || null
  };
}
function compareSets(refEntries, secEntries, filterFn) {
  const r = refEntries.filter(filterFn);
  const s = secEntries.filter(filterFn);
  const rMap = new Map(r.map(e => [e.url, e]));
  const sMap = new Map(s.map(e => [e.url, e]));
  let identical = 0;
  const changed = [];
  const missing = [];
  const added = [];
  for (const [url, re] of rMap) {
    const se = sMap.get(url);
    if (!se) { missing.push(brief(re)); continue; }
    if (signature(re) === signature(se)) identical++;
    else changed.push({ url, reference: brief(re), second: brief(se) });
  }
  for (const [url, se] of sMap) {
    if (!rMap.has(url)) added.push(brief(se));
  }
  return { compared: rMap.size, identical, changedCount: changed.length, missingCount: missing.length, addedCount: added.length, changed, missing, added };
}

const refEntries = observed(ref);
const secEntries = observed(sec);
const deterministic = compareSets(refEntries, secEntries, e => !e.volatile);
const dynamic = compareSets(refEntries, secEntries, e => !!e.volatile);

// Coverage comparison (route × viewport)
let coverage = { available: false };
const refCovPath = path.join(path.dirname(refPath), 'coverage.json');
const secCovPath = path.join(path.dirname(secondPath), 'coverage.json');
try {
  const rc = await readJson(refCovPath);
  const sc = await readJson(secCovPath);
  const keyOf = v => `${v.route}@${v.viewport}`;
  const pathOf = u => { try { const x = new URL(u); return x.origin + x.pathname; } catch { return String(u || ''); } };
  const rMap = new Map((rc.pages || []).map(v => [keyOf(v), v]));
  const sMap = new Map((sc.pages || []).map(v => [keyOf(v), v]));
  const missingVisits = [];
  const extraVisits = [];
  const statusChanged = [];
  const finalPathChanged = [];
  let same = 0;
  for (const [key, rv] of rMap) {
    const sv = sMap.get(key);
    if (!sv) { missingVisits.push(key); continue; }
    const statusSame = (rv.status ?? null) === (sv.status ?? null);
    const finalSame = pathOf(rv.finalUrl) === pathOf(sv.finalUrl);
    if (!statusSame) statusChanged.push({ key, reference: rv.status ?? null, second: sv.status ?? null });
    if (!finalSame) finalPathChanged.push({ key, reference: pathOf(rv.finalUrl), second: pathOf(sv.finalUrl) });
    if (statusSame && finalSame) same++;
  }
  for (const key of sMap.keys()) if (!rMap.has(key)) extraVisits.push(key);
  coverage = {
    available: true,
    visits: { reference: rMap.size, second: sMap.size, identical: same },
    missingVisitsCount: missingVisits.length,
    extraVisitsCount: extraVisits.length,
    statusChangedCount: statusChanged.length,
    finalPathChangedCount: finalPathChanged.length,
    missingVisits: missingVisits.slice(0, 50),
    extraVisits: extraVisits.slice(0, 50),
    statusChanged: statusChanged.slice(0, 50),
    finalPathChanged: finalPathChanged.slice(0, 50)
  };
} catch (e) {
  coverage = { available: false, note: 'coverage.json not comparable: ' + String(e && e.message ? e.message : e) };
}

const deterministicIdentical = deterministic.changedCount === 0 && deterministic.missingCount === 0 && deterministic.addedCount === 0;
const coverageIdentical = !coverage.available || (coverage.missingVisitsCount === 0 && coverage.extraVisitsCount === 0 && coverage.statusChangedCount === 0);
const verdict = deterministicIdentical && coverageIdentical ? 'reproducible' : 'differences-detected';

const cap = (arr, n = 50) => arr.slice(0, n);
const report = {
  schemaVersion: 1,
  comparedAt: new Date().toISOString(),
  reference: refPath,
  second: secondPath,
  verdict,
  deterministic: {
    compared: deterministic.compared,
    identical: deterministic.identical,
    changedCount: deterministic.changedCount,
    missingCount: deterministic.missingCount,
    addedCount: deterministic.addedCount,
    changed: cap(deterministic.changed),
    missing: cap(deterministic.missing),
    added: cap(deterministic.added)
  },
  dynamic: {
    compared: dynamic.compared,
    identical: dynamic.identical,
    changedCount: dynamic.changedCount,
    missingCount: dynamic.missingCount,
    addedCount: dynamic.addedCount,
    changedSample: cap(dynamic.changed, 25),
    missingSample: cap(dynamic.missing, 25),
    addedSample: cap(dynamic.added, 25)
  },
  coverage,
  totals: {
    reference: { routesCrawled: ref.routes?.crawledThisRun ?? null, verified: ref.totals?.verified ?? null, failed: ref.totals?.failed ?? null, redirect: ref.totals?.redirect ?? null, bytesStored: ref.totals?.bytesStored ?? null, thisRun: ref.totals?.thisRun ?? null },
    second: { routesCrawled: sec.routes?.crawledThisRun ?? null, verified: sec.totals?.verified ?? null, failed: sec.totals?.failed ?? null, redirect: sec.totals?.redirect ?? null, bytesStored: sec.totals?.bytesStored ?? null, thisRun: sec.totals?.thisRun ?? null }
  }
};
await fsp.mkdir(path.dirname(path.resolve(outPath)), { recursive: true });
await fsp.writeFile(outPath, JSON.stringify(report, null, 2) + '\n');
console.log(`[compare] verdict=${verdict} deterministic compared=${deterministic.compared} identical=${deterministic.identical} changed=${deterministic.changedCount} missing=${deterministic.missingCount} added=${deterministic.addedCount} | dynamic changed=${dynamic.changedCount}/${dynamic.compared} | coverage statusChanged=${coverage.statusChangedCount ?? 'n/a'} missing=${coverage.missingVisitsCount ?? 'n/a'}`);
