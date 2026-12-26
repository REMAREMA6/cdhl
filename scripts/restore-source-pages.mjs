import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const pagesRoot = path.join(root, "site/fr-en/home");
const assetsRoot = path.join(root, "site/assets");
const origin = "https://www.dhl.com";
const concurrency = 3;
const maxAssets = 2500;
const headers = { "user-agent": "Mozilla/5.0 (compatible; CDHLParityRestore/1.0)", "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" };

async function walk(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "_jcr_content") out.push(...await walk(full));
    } else if (entry.isFile() && entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}
async function runPool(items, limit, fn) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      await fn(items[index], index);
    }
  });
  await Promise.all(workers);
}
function isPlaceholder(html, route) {
  const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)/i)?.[1] || "";
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "";
  return /\/fr-en\/home\/tracking\.html(?:$|[?#])/i.test(canonical) && route !== "/fr-en/home/tracking.html" &&
    /tracking\s*-\s*cdhl/i.test(title);
}
function resourcePath(value, base) {
  if (!value || /^(?:data:|blob:|javascript:|mailto:|tel:|#)/i.test(value)) return null;
  try {
    const url = new URL(value, base);
    if (url.hostname !== "www.dhl.com") return null;
    let pathname = decodeURI(url.pathname);
    if (!(/^\/content\//.test(pathname) || /^\/etc\.clientlibs\//.test(pathname) || /^\/etc\//.test(pathname))) return null;
    return { url: url.href, pathname };
  } catch { return null; }
}
function localAssetPath(pathname) {
  if (pathname.startsWith("/etc.clientlibs/")) pathname = "/etc/clientlibs/" + pathname.slice("/etc.clientlibs/".length);
  const target = path.resolve(assetsRoot, "." + pathname);
  if (!target.startsWith(assetsRoot + path.sep)) throw new Error("Unsafe asset path: " + pathname);
  return target;
}
function collectResources(html, base) {
  const found = new Map();
  const attr = /\b(?:src|href|poster|data-src|data-original)\s*=\s*(["'])(.*?)\1/gi;
  for (const match of html.matchAll(attr)) {
    const item = resourcePath(match[2], base);
    if (item) found.set(item.pathname, item);
  }
  const srcset = /\bsrcset\s*=\s*(["'])(.*?)\1/gi;
  for (const match of html.matchAll(srcset)) {
    for (const candidate of match[2].split(",")) {
      const item = resourcePath(candidate.trim().split(/\s+/)[0], base);
      if (item) found.set(item.pathname, item);
    }
  }
  return [...found.values()];
}

const htmlFiles = await walk(pagesRoot);
const siteRoot = path.join(root, "site");
const localeHomes = [];
for (const entry of await fs.readdir(siteRoot, { withFileTypes: true })) {
  if (!entry.isDirectory() || !/^[a-z]{2}-[a-z]{2}$/.test(entry.name)) continue;
  const file = path.join(siteRoot, entry.name, "home.html");
  if (await fs.stat(file).then(() => true).catch(() => false)) localeHomes.push(file);
}
// Also discover every locale in DHL's own location selector, including markets
// that do not yet have a local homepage file in this repository.
const selectorHtml = await fs.readFile(path.join(pagesRoot, "location-selector.html"), "utf8");
const selectorLocales = new Set();
for (const match of selectorHtml.matchAll(/href=["'][^"']*?\/([a-z]{2}-[a-z]{2})\/home(?:\.html)?/gi)) selectorLocales.add(match[1].toLowerCase());
// Some markets use a country-cookie URL such as /al-en.html before opening /al-en/home.html.
for (const match of selectorHtml.matchAll(/<a\b(?=[^>]*data-cookie=["']country\|lang["'])[^>]*href=["'][^"']*\/([a-z]{2}-[a-z]{2})\.html/gi)) selectorLocales.add(match[1].toLowerCase());
for (const locale of selectorLocales) {
  const file = path.join(siteRoot, locale, "home.html");
  if (!localeHomes.includes(file)) localeHomes.push(file);
}
const candidates = [...new Set([...htmlFiles, ...localeHomes])].sort();
const restore = [];
for (const file of candidates) {
  const exists = await fs.stat(file).then(() => true).catch(() => false);
  const current = exists ? await fs.readFile(file, "utf8") : "";
  const route = "/" + path.relative(siteRoot, file).split(path.sep).join("/");
  if (!exists || isPlaceholder(current, route)) restore.push({ file, route });
}
console.log("Tracking-template placeholders found:", restore.length);
let restoredPages = 0, failedPages = 0;
const resourceQueue = new Map();

await runPool(restore, 6, async item => {
  try {
    let response, source;
    for (let attempt = 0; attempt < 4; attempt++) {
      response = await fetch(origin + item.route, { headers, redirect: "follow", signal: AbortSignal.timeout(45000) });
      if (response.status === 429 && attempt < 3) {
        await new Promise(resolve => setTimeout(resolve, 2500 * (attempt + 1)));
        continue;
      }
      source = await response.text();
      break;
    }
    const title = source.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "";
    const isSource404 = response.status === 404 && /404\s+Page\s*-\s*DHL/i.test(title);
    if ((!response.ok && !isSource404) || source.length < 20000 || !title || /tracking\s*-\s*dhl/i.test(title)) {
      console.log("SKIP not a real page:", item.route, response.status, source.length, title);
      return;
    }
    const rewritten = source.replace(/(?<![A-Za-z0-9/.-])DHL(?![A-Za-z0-9/.-])/g, "CDHL");
    await fs.mkdir(path.dirname(item.file), { recursive: true });
    await fs.writeFile(item.file, rewritten);
    restoredPages++;
    for (const asset of collectResources(source, response.url || origin + item.route)) resourceQueue.set(asset.pathname, asset);
    console.log("RESTORED", item.route, "=>", title.replace(/\s+/g, " ").trim(), source.length, "bytes");
  } catch (error) {
    failedPages++;
    console.log("PAGE FAILED", item.route, error.message);
  }
});

// Restore the quote app's locale dictionaries; without these files its form renders i18n keys.
let restoredQuoteLocales = 0, skippedQuoteLocales = 0;
await runPool([...selectorLocales], 4, async locale => {
  const country = locale.split("-")[0];
  const url = origin + "/content/dhl/" + country + "/" + locale + "/content-api/book-online-express.data.json";
  try {
    const response = await fetch(url, { headers, redirect: "follow", signal: AbortSignal.timeout(45000) });
    if (!response.ok) { skippedQuoteLocales++; return; }
    const data = await response.json();
    if (!data?.labels || Object.keys(data.labels).length < 100) { skippedQuoteLocales++; return; }
    const target = path.join(root, "site/assets/content/dhl", country, locale, "content-api/book-online-express.data.json");
    await fs.mkdir(path.dirname(target), { recursive: true });
    const content = JSON.stringify(data).replace(/(?<![A-Za-z0-9/.-])DHL(?![A-Za-z0-9/.-])/g, "CDHL");
    await fs.writeFile(target, content);
    restoredQuoteLocales++;
  } catch (error) {
    skippedQuoteLocales++;
    console.log("QUOTE I18N FAILED", locale, error.message);
  }
});
console.log("Quote translation fixtures:", JSON.stringify({ restoredQuoteLocales, skippedQuoteLocales }));

const pending = [...resourceQueue.values()].filter(item => {
  try { return !requireExists(localAssetPath(item.pathname)); } catch { return false; }
});
function requireExists(file) {
  try { return fsSync.statSync(file).isFile(); } catch { return false; }
}

import fsSync from "node:fs";
const assetSeen = new Set();
let restoredAssets = 0, failedAssets = 0;
console.log("Missing source-page assets queued:", pending.length, "of", resourceQueue.size);
let batch = pending.slice(0, maxAssets);
while (batch.length && restoredAssets + failedAssets < maxAssets) {
  await runPool(batch, concurrency, async item => {
    if (assetSeen.has(item.pathname)) return;
    assetSeen.add(item.pathname);
    const target = localAssetPath(item.pathname);
    try {
      await fs.mkdir(path.dirname(target), { recursive: true });
      let response;
      for (let attempt = 0; attempt < 6; attempt++) {
        response = await fetch(item.url, { headers, redirect: "follow", signal: AbortSignal.timeout(45000) });
        if (response.status === 429 && attempt < 5) {
          await new Promise(resolve => setTimeout(resolve, 4000 * (attempt + 1)));
          continue;
        }
        break;
      }
      if (!response.ok) throw new Error("HTTP " + response.status);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!bytes.length || bytes.length > 20 * 1024 * 1024) throw new Error("Unexpected asset size: " + bytes.length);
      await fs.writeFile(target, bytes);
      restoredAssets++;
      const type = response.headers.get("content-type") || "";
      if (type.includes("text/css") || item.pathname.endsWith(".css")) {
        const css = bytes.toString("utf8");
        const refs = [...css.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)|@import\s+(['"])(.*?)\3/gi)];
        for (const match of refs) {
          const value = match[2] || match[4];
          const child = resourcePath(value, item.url);
          if (!child || resourceQueue.has(child.pathname) || assetSeen.has(child.pathname)) continue;
          if (resourceQueue.size < maxAssets * 2) resourceQueue.set(child.pathname, child);
        }
      }
      console.log("ASSET", item.pathname, bytes.length);
    } catch (error) {
      failedAssets++;
      console.log("ASSET FAILED", item.pathname, error.message);
    }
  });
  batch = [...resourceQueue.values()].filter(item => !assetSeen.has(item.pathname) && !requireExists(localAssetPath(item.pathname))).slice(0, maxAssets - restoredAssets - failedAssets);
}
console.log(JSON.stringify({ restoredPages, failedPages, discoveredAssets: resourceQueue.size, restoredAssets, failedAssets }));
if (failedPages > 0) console.log("Some page restores were unavailable; the existing pages remain unchanged.");
