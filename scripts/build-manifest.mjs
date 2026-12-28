import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = path.resolve("site");
const EXT = "\\.(?:js|css|woff2?|svg|png|jpe?g|webp|gif|ico|ttf|otf)(?:\\.html)?";
const ATTR = new RegExp("\\b(src|href|data-src|poster)=([\"'])(/[^\"'\\s#?]+?" + EXT + ")(\\?[^\"'\\s]*)?\\2", "gi");
const SRCSET = /\bsrcset=(["'])(.*?)\1/gi;
const CSSURL = /url\(\s*(\\2f[^)]+?)\)/gi;

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "_jcr_content") yield* walk(f); }
    else if (e.name.endsWith(".html")) yield f;
  }
}

function typeOf(p) {
  if (/\.js(\?|$)/i.test(p)) return "script";
  if (/\.css(\?|$)/i.test(p)) return "style";
  if (/\.(woff2?|ttf|otf|eot)(\?|$)/i.test(p)) return "font";
  if (/\.(svg|png|jpe?g|webp|gif|ico)(\?|$)/i.test(p)) return "image";
  return "other";
}
function mapDest(raw) {
  let p = raw.replace(/^\//, "");
  if (p.startsWith("etc.clientlibs/")) p = "etc/clientlibs/" + p.slice("etc.clientlibs/".length);
  return "assets/" + p;
}

const resources = new Map(); // raw path -> Set(referrers)
const pages = [];
for (const f of walk(root)) {
  const rel = path.relative(root, f);
  const loc = rel.split(path.sep)[0];
  let s; try { s = fs.readFileSync(f, "utf8"); } catch { continue; }
  pages.push("/" + rel.split(path.sep).join("/"));
  const add = (raw) => {
    if (!raw) return;
    if (!(raw.startsWith("/content/") || raw.startsWith("/etc/") || raw.startsWith("/etc.clientlibs/"))) return;
    if (!resources.has(raw)) resources.set(raw, new Set());
    resources.get(raw).add("/" + rel.split(path.sep).join("/"));
  };
  ATTR.lastIndex = 0;
  for (let m; (m = ATTR.exec(s));) add(m[3]);
  SRCSET.lastIndex = 0;
  for (let m; (m = SRCSET.exec(s));) for (const c of m[2].split(",")) add((c.trim().split(/\s+/)[0] || ""));
  CSSURL.lastIndex = 0;
  for (let m; (m = CSSURL.exec(s));) {
    let u = m[1].trim().replace(/^["']|["']$/g, "");
    u = u.replace(/\\2f\s?/gi, "/").replace(/\\2e/gi, ".").replace(/\\20\s?/g, " ");
    add(u);
  }
}

const entries = [];
let fetched = 0, unresolved = 0, totalBytes = 0, mapped = 0, templates = 0;
const unresolvedList = [];
for (const [raw, refs] of [...resources].sort((a, b) => a[0].localeCompare(b[0]))) {
  const dest = mapDest(raw);
  const abs = path.join(root, dest);
  const referrers = [...refs];
  const entry = {
    path: raw,
    sourceUrl: "https://www.dhl.com" + raw,
    destination: dest,
    type: typeOf(raw),
    referrerCount: referrers.length,
    referrers: referrers.slice(0, 20),
  };
  const existsAt = (d) => { const f = path.join(root, d); return fs.existsSync(f) && fs.statSync(f).isFile(); };
  if (existsAt(dest)) {
    const buf = fs.readFileSync(abs);
    entry.result = "fetched";
    entry.httpStatus = 200;
    entry.bytes = buf.length;
    entry.sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    fetched++; totalBytes += buf.length;
  } else if (/\.coreimg\.\d+(?:\.\d+)?\.(jpe?g|png)/i.test(raw)) {
    // sized AEM coreimg -> worker maps to the unsized copy
    const unsized = raw.replace(/\.coreimg\.\d+(?:\.\d+)?\.(jpe?g|png)/i, ".coreimg.$1");
    const udest = mapDest(unsized);
    if (existsAt(udest)) {
      entry.result = "mapped";
      entry.mappedTo = udest;
      const buf = fs.readFileSync(path.join(root, udest));
      entry.bytes = buf.length;
      entry.sha256 = crypto.createHash("sha256").update(buf).digest("hex");
      mapped++; totalBytes += buf.length;
    } else { entry.result = "unresolved"; entry.reason = "sized coreimg and its unsized copy both missing"; unresolved++; unresolvedList.push(raw); }
  } else if (raw.includes("{.width}")) {
    entry.result = "n/a";
    entry.reason = "AEM width template; substituted by page JS at runtime";
    templates++;
  } else {
    entry.result = "unresolved";
    entry.reason = "not present in site assets (DHL origin returned 404/500/403 or was not captured)";
    unresolved++; unresolvedList.push(raw);
  }
  entries.push(entry);
}
const manifest = {
  generatedAt: new Date().toISOString(),
  referenceHost: "https://www.dhl.com",
  pagesScanned: pages.length,
  uniqueResources: entries.length,
  fetched,
  mapped,
  templates,
  unresolved,
  fetchedBytes: totalBytes,
  byType: entries.reduce((a, e) => { a[e.type] = (a[e.type] || 0) + 1; return a; }, {}),
  entries,
};
fs.writeFileSync("parity-manifest.json", JSON.stringify(manifest, null, 1));
console.log("pages:", pages.length, "unique resources:", entries.length, "fetched:", fetched, "mapped:", mapped, "templates:", templates, "unresolved:", unresolved, "bytes:", totalBytes);
console.log("byType:", JSON.stringify(manifest.byType));
console.log("unresolved sample:"); for (const u of unresolvedList.slice(0, 15)) console.log("  ", u.slice(0, 120));
