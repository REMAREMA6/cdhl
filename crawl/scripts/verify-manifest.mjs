#!/usr/bin/env node
/**
 * verify-manifest.mjs — verifies a completed crawl output directory.
 *
 * Checks:
 *   - manifest schema: required fields on every entry (source URL, referring page/locale,
 *     type, status, content type, bytes, hash, destination, result)
 *   - every verified entry's stored file exists and matches sha256 + byte size (both normal
 *     content files and Git LFS pointer files are accepted)
 *   - failed entries carry an error/reason, are not marked verified, and appear in unresolved.json
 *   - manifest totals reconcile with the entries (observed = verified + failed + redirect)
 *   - dependency graph closure: every referenced asset URL exists in the manifest; edges to
 *     failed required targets are counted as unresolved dependencies
 *   - coverage totals match the recorded page visits
 *   - reports a recorded reproducibility result when reproducibility.json is present
 *
 * Usage: node crawl/scripts/verify-manifest.mjs [crawl]
 * Writes <out>/verification.json; exits 1 only on structural verification failure.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const outDir = path.resolve(process.argv[2] || 'crawl');
const readJson = async name => JSON.parse(await fsp.readFile(path.join(outDir, name), 'utf8'));
const sha256Hex = buf => crypto.createHash('sha256').update(buf).digest('hex');

function parseLfsPointer(text) {
  if (!text.startsWith('version https://git-lfs.github.com/spec/v1')) return null;
  const oid = /oid sha256:([0-9a-f]{64})/.exec(text);
  const size = /^size (\d+)$/m.exec(text);
  if (!oid || !size) return null;
  return { oid: oid[1], size: Number(size[1]) };
}

async function verifyFile(entry) {
  const abs = path.join(outDir, entry.destination);
  const assetsRoot = path.join(outDir, 'assets') + path.sep;
  if (!abs.startsWith(assetsRoot)) return { ok: false, mode: 'invalid', detail: 'destination outside assets/: ' + entry.destination };
  let buf;
  try { buf = await fsp.readFile(abs); } catch { return { ok: false, mode: 'missing', detail: 'missing stored file: ' + entry.destination }; }
  const ptr = parseLfsPointer(buf.subarray(0, 120).toString('utf8'));
  if (ptr) {
    const ok = ptr.oid === entry.sha256 && ptr.size === entry.bytes;
    return { ok, mode: 'lfs-pointer', detail: ok ? '' : `pointer mismatch (oid=${ptr.oid.slice(0, 12)}… size=${ptr.size})` };
  }
  const sha = sha256Hex(buf);
  const ok = sha === entry.sha256 && buf.length === entry.bytes;
  return { ok, mode: 'content', detail: ok ? '' : `content mismatch (sha=${sha.slice(0, 12)}… size=${buf.length})` };
}

const checks = [];
function addCheck(name, ok, detail) { checks.push({ name, ok: !!ok, detail }); }

const manifest = await readJson('asset-manifest.json');
const entries = Array.isArray(manifest.assets) ? manifest.assets : [];
const byUrl = new Map(entries.map(e => [e.url, e]));

// 1. Schema ---------------------------------------------------------------
const schemaErrors = [];
const requiredString = ['url', 'originClass', 'assetType', 'result', 'discoveredVia'];
for (const [i, e] of entries.entries()) {
  for (const f of requiredString) {
    const v = e[f];
    const ok = f === 'discoveredVia' ? Array.isArray(v) && v.length > 0 : typeof v === 'string' && v.length > 0;
    if (!ok) schemaErrors.push(`entry[${i}] ${e.url || '?'}: missing/invalid ${f}`);
  }
  if (!['verified', 'failed', 'redirect'].includes(e.result)) schemaErrors.push(`entry[${i}] ${e.url}: invalid result ${e.result}`);
  if (typeof e.referrerCount !== 'number') schemaErrors.push(`entry[${i}] ${e.url}: missing referrerCount`);
  if (e.observedInLatestRun !== false) {
    if (typeof e.firstPage !== 'string' || !e.firstPage) schemaErrors.push(`entry[${i}] ${e.url}: missing firstPage`);
    if (typeof e.firstLocale !== 'string' || !e.firstLocale) schemaErrors.push(`entry[${i}] ${e.url}: missing firstLocale`);
  }
  if (e.result === 'verified') {
    if (typeof e.status !== 'number') schemaErrors.push(`entry[${i}] ${e.url}: verified entry missing numeric status`);
    if (!('contentType' in e)) schemaErrors.push(`entry[${i}] ${e.url}: verified entry missing contentType field`);
    if (typeof e.bytes !== 'number' || e.bytes < 0) schemaErrors.push(`entry[${i}] ${e.url}: invalid bytes`);
    if (typeof e.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(e.sha256)) schemaErrors.push(`entry[${i}] ${e.url}: invalid sha256`);
    if (typeof e.destination !== 'string' || !e.destination) schemaErrors.push(`entry[${i}] ${e.url}: missing destination`);
  } else if (e.result === 'failed') {
    if (!e.reason) schemaErrors.push(`entry[${i}] ${e.url}: failed entry missing reason`);
    if (!e.error && !e.reason) schemaErrors.push(`entry[${i}] ${e.url}: failed entry missing error/reason evidence`);
    if (e.destination) schemaErrors.push(`entry[${i}] ${e.url}: failed entry must not carry a destination`);
  } else if (e.result === 'redirect') {
    if (!(e.status >= 300 && e.status < 400)) schemaErrors.push(`entry[${i}] ${e.url}: redirect entry status not 3xx (${e.status})`);
  }
}
addCheck('manifest-schema-fields', schemaErrors.length === 0, schemaErrors.length ? schemaErrors.slice(0, 40) : `${entries.length} entries checked`);

// 2. Stored files ---------------------------------------------------------
const verified = entries.filter(e => e.result === 'verified');
const failed = entries.filter(e => e.result === 'failed');
const redirects = entries.filter(e => e.result === 'redirect');
const runEntries = entries.filter(e => e.observedInLatestRun !== false);
const runVerified = runEntries.filter(e => e.result === 'verified');
const runFailed = runEntries.filter(e => e.result === 'failed');
const runRedirects = runEntries.filter(e => e.result === 'redirect');

const fileFailures = [];
const modeCounts = { content: 0, 'lfs-pointer': 0, missing: 0, invalid: 0 };
for (const e of verified) {
  const r = await verifyFile(e);
  modeCounts[r.mode] = (modeCounts[r.mode] || 0) + 1;
  if (!r.ok) fileFailures.push(`${e.url}: ${r.detail}`);
}
addCheck('stored-files-sha256-verified', fileFailures.length === 0, fileFailures.length ? fileFailures.slice(0, 40) : `${verified.length} verified files (${modeCounts.content} content, ${modeCounts['lfs-pointer']} LFS pointer)`);

// 3. Totals reconciliation ------------------------------------------------
const sumBytes = verified.reduce((s, e) => s + (e.bytes || 0), 0);
const computed = {
  resourcesKnown: entries.length,
  uniqueResourcesDiscovered: runEntries.length,
  verified: verified.length,
  failed: failed.length,
  redirect: redirects.length,
  unresolvedRequired: failed.filter(e => e.required).length,
  unresolvedOptionalOrThirdParty: failed.filter(e => !e.required).length,
  bytesStored: sumBytes,
  thisRun: {
    observed: runEntries.length,
    verified: runVerified.length,
    failed: runFailed.length,
    redirect: runRedirects.length,
    new: runEntries.filter(e => e.change === 'new').length,
    changed: runEntries.filter(e => e.change === 'changed').length,
    unchanged: runEntries.filter(e => e.change === 'unchanged').length,
    bytesVerified: runVerified.reduce((s, e) => s + (e.bytes || 0), 0)
  }
};
const mt = manifest.totals || {};
const totalDiffs = [];
const cmp = (label, a, b) => { if (a !== b) totalDiffs.push(`${label}: manifest=${a} computed=${b}`); };
cmp('resourcesKnown', mt.resourcesKnown, computed.resourcesKnown);
cmp('uniqueResourcesDiscovered', mt.uniqueResourcesDiscovered, computed.uniqueResourcesDiscovered);
cmp('verified', mt.verified, computed.verified);
cmp('failed', mt.failed, computed.failed);
cmp('redirect', mt.redirect, computed.redirect);
cmp('unresolvedRequired', mt.unresolvedRequired, computed.unresolvedRequired);
cmp('unresolvedOptionalOrThirdParty', mt.unresolvedOptionalOrThirdParty, computed.unresolvedOptionalOrThirdParty);
cmp('bytesStored', mt.bytesStored, computed.bytesStored);
cmp('thisRun.observed', mt.thisRun?.observed, computed.thisRun.observed);
cmp('thisRun.verified', mt.thisRun?.verified, computed.thisRun.verified);
cmp('thisRun.failed', mt.thisRun?.failed, computed.thisRun.failed);
cmp('thisRun.redirect', mt.thisRun?.redirect, computed.thisRun.redirect);
cmp('thisRun.new', mt.thisRun?.new, computed.thisRun.new);
cmp('thisRun.changed', mt.thisRun?.changed, computed.thisRun.changed);
cmp('thisRun.unchanged', mt.thisRun?.unchanged, computed.thisRun.unchanged);
cmp('thisRun.bytesVerified', mt.thisRun?.bytesVerified, computed.thisRun.bytesVerified);
const reconcilable = runEntries.length === runVerified.length + runFailed.length + runRedirects.length;
const allReconciled = entries.length === verified.length + failed.length + redirects.length;
if (!reconcilable) totalDiffs.push(`observed ${runEntries.length} != verified ${runVerified.length} + failed ${runFailed.length} + redirect ${runRedirects.length}`);
if (!allReconciled) totalDiffs.push('all entries not partitioned into verified/failed/redirect');
addCheck('totals-reconciled', totalDiffs.length === 0, totalDiffs.length ? totalDiffs : `observed ${runEntries.length} = verified ${runVerified.length} + failed ${runFailed.length} + redirect ${runRedirects.length}; bytes stored ${sumBytes}`);

// 4. Unresolved list consistency -----------------------------------------
const unresolved = await readJson('unresolved.json');
const unresolvedUrls = new Set((unresolved.resources || []).map(r => r.url));
const failedUrls = new Set(failed.map(e => e.url));
const unresolvedDiffs = [];
for (const u of failedUrls) if (!unresolvedUrls.has(u)) unresolvedDiffs.push('missing from unresolved.json: ' + u);
for (const u of unresolvedUrls) if (!failedUrls.has(u)) unresolvedDiffs.push('extra in unresolved.json: ' + u);
if (unresolved.counts?.total !== failed.length) unresolvedDiffs.push(`unresolved.counts.total=${unresolved.counts?.total} failed=${failed.length}`);
if (unresolved.counts?.required !== computed.unresolvedRequired) unresolvedDiffs.push(`unresolved.counts.required=${unresolved.counts?.required} computed=${computed.unresolvedRequired}`);
const unverifiedWithDest = failed.filter(e => e.destination).length;
if (unverifiedWithDest) unresolvedDiffs.push(`${unverifiedWithDest} failed entries still carry destination`);
addCheck('unresolved-recorded', unresolvedDiffs.length === 0, unresolvedDiffs.length ? unresolvedDiffs.slice(0, 40) : `${failed.length} failed resources recorded (${computed.unresolvedRequired} required, ${computed.unresolvedOptionalOrThirdParty} optional/third-party)`);

// 5. Dependency graph closure --------------------------------------------
const graph = await readJson('dependency-graph.json');
const edges = graph.edges || [];
const missingTargets = new Set();
let resolvedEdges = 0;
const unresolvedRequiredTargets = new Set();
for (const edge of edges) {
  const target = byUrl.get(edge.to);
  if (!target) { missingTargets.add(edge.to); continue; }
  resolvedEdges++;
  if (target.result === 'failed' && target.required) unresolvedRequiredTargets.add(edge.to);
}
const graphDiffs = [];
if (missingTargets.size) graphDiffs.push(`${missingTargets.size} dependency targets absent from manifest: ${[...missingTargets].slice(0, 5).join(', ')}`);
if (graph.summary?.edges !== edges.length) graphDiffs.push(`summary.edges=${graph.summary?.edges} edges=${edges.length}`);
if (graph.summary?.resolvedEdges !== resolvedEdges) graphDiffs.push(`summary.resolvedEdges=${graph.summary?.resolvedEdges} computed=${resolvedEdges}`);
if (graph.summary?.unresolvedRequiredTargets !== unresolvedRequiredTargets.size) graphDiffs.push(`summary.unresolvedRequiredTargets=${graph.summary?.unresolvedRequiredTargets} computed=${unresolvedRequiredTargets.size}`);
addCheck('dependency-closure', graphDiffs.length === 0, graphDiffs.length ? graphDiffs : `${edges.length} edges, ${resolvedEdges} resolved, ${unresolvedRequiredTargets.size} unresolved required targets, 0 missing`);

// 6. Coverage -------------------------------------------------------------
const coverage = await readJson('coverage.json');
const visits = Array.isArray(coverage.pages) ? coverage.pages : [];
const st = manifest.routes || {};
const covDiffs = [];
if (coverage.totals?.visits !== visits.length) covDiffs.push(`coverage.totals.visits=${coverage.totals?.visits} pages=${visits.length}`);
const routesVisited = new Set(visits.map(v => v.route));
if (st.crawledThisRun !== routesVisited.size) covDiffs.push(`manifest.routes.crawledThisRun=${st.crawledThisRun} visited=${routesVisited.size}`);
const expectedVisits = st.crawledThisRun * (st.viewports || []).length;
if (coverage.totals?.expectedVisits !== expectedVisits) covDiffs.push(`expectedVisits=${coverage.totals?.expectedVisits} computed=${expectedVisits}`);
if (visits.length !== coverage.totals?.expectedVisits) covDiffs.push(`visits recorded=${visits.length} expected=${coverage.totals?.expectedVisits}`);
if (st.inScope < st.crawledThisRun) covDiffs.push(`crawled ${st.crawledThisRun} > in-scope ${st.inScope}`);
addCheck('coverage-recorded', covDiffs.length === 0, covDiffs.length ? covDiffs : `${routesVisited.size} routes / ${coverage.totals?.localesCrawled} locales / ${visits.length} page visits recorded (expected ${coverage.totals?.expectedVisits})`);

// 7. Reproducibility note -------------------------------------------------
let reproducibility = null;
if (fs.existsSync(path.join(outDir, 'reproducibility.json'))) {
  try {
    const r = await readJson('reproducibility.json');
    reproducibility = { verdict: r.verdict, deterministic: r.deterministic ? { compared: r.deterministic.compared, identical: r.deterministic.identical, changed: r.deterministic.changed?.length || 0, missing: r.deterministic.missing?.length || 0, added: r.deterministic.added?.length || 0 } : null, coverage: r.coverage || null };
  } catch (e) { reproducibility = { error: String(e) }; }
}

const passed = checks.every(c => c.ok);
const report = {
  schemaVersion: 1,
  verifiedAt: new Date().toISOString(),
  outDir: path.basename(outDir),
  passed,
  checks,
  computedTotals: computed,
  storedFiles: { verified: verified.length, modes: modeCounts },
  reproducibility
};
await fsp.writeFile(path.join(outDir, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
for (const c of checks) console.log(`[verify] ${c.ok ? 'PASS' : 'FAIL'} ${c.name}${c.ok ? '' : ' :: ' + JSON.stringify(c.detail)}`);
console.log(`[verify] ${passed ? 'PASSED' : 'FAILED'} — ${entries.length} entries, ${verified.length} verified files, ${failed.length} unresolved (${computed.unresolvedRequired} required)`);
if (!passed) process.exitCode = 1;
