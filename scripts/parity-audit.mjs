import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const root = process.cwd();
const baseDir = path.join(root, "site/fr-en/home");
const output = path.join(root, "parity-audit-results");
const routes = [];
async function scan(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "_jcr_content") await scan(full);
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      routes.push("/" + path.relative(path.join(root, "site"), full).split(path.sep).join("/"));
    }
  }
}
await scan(baseDir);
if (await fs.stat(path.join(root, "site/fr-en/home.html")).then(() => true).catch(() => false)) routes.push("/fr-en/home.html");
routes.sort();
await fs.rm(output, { recursive: true, force: true });
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: "/usr/bin/chromium", args: ["--no-sandbox", "--disable-http2"] });
const results = [];
let saved = 0;
async function capture(url) {
  const context = await browser.newContext({ viewport: { width: 1365, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  let status = null, screenshot = null, info = null;
  try {
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    status = response ? response.status() : null;
    await page.locator("body").waitFor({ timeout: 10000 });
    await page.waitForTimeout(900);
    // consent banner can appear slightly after load (OneTrust injects it); click if visible
    for (let i = 0; i < 10; i++) {
      const consent = page.getByRole("button", { name: /strictly necessary only/i }).first();
      if (await consent.isVisible().catch(() => false)) {
        try { await consent.click({ timeout: 2500 }); } catch {}
        await page.waitForTimeout(400);
        if (!(await consent.isVisible().catch(() => false))) break;
      }
      await page.waitForTimeout(400);
    }
    await page.waitForTimeout(900);
    await Promise.race([page.evaluate(() => document.fonts.ready), page.waitForTimeout(1500)]);
    // slow scroll so lazy images and IntersectionObserver content load, then back to top
    await page.evaluate(async () => {
      const step = 600;
      const h = document.body.scrollHeight;
      for (let y = 0; y <= h; y += step) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
      window.scrollTo(0, document.body.scrollHeight);
      await new Promise(r => setTimeout(r, 200));
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(700);
    await Promise.race([
      page.evaluate(() => Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 4000); })))),
      page.waitForTimeout(5000)
    ]);
    await page.waitForTimeout(600);
    info = await page.evaluate(() => ({
      title: document.title,
      height: document.documentElement.scrollHeight,
      brokenImages: [...document.images].filter(i => !i.complete || i.naturalWidth === 0).length,
      brokenImageUrls: [...document.images].filter(i => !i.complete || i.naturalWidth === 0).map(i => i.currentSrc || i.src).slice(0, 30)
    }));
    screenshot = await page.screenshot({ fullPage: true, animations: "disabled", timeout: 30000 });
  } catch (e) {
    errors.push(e.message);
  }
  await page.close();
  await context.close();
  return { status, screenshot, info, errors };
}
async function compareRoute(i) {
  const route = routes[i];
  const pair = await Promise.all([
    capture("https://www.dhl.com" + route),
    capture("https://cdhl.vercel.app" + route)
  ]);
  const dhl = pair[0], cdhl = pair[1];
  let diff = null, sameSize = false;
  if (dhl.screenshot && cdhl.screenshot) {
    const a = PNG.sync.read(dhl.screenshot), b = PNG.sync.read(cdhl.screenshot);
    sameSize = a.width === b.width && a.height === b.height;
    if (sameSize) {
      const out = new PNG({ width: a.width, height: a.height });
      const count = pixelmatch(a.data, b.data, out.data, a.width, a.height, { threshold: 0.12, includeAA: false });
      diff = Number((100 * count / (a.width * a.height)).toFixed(2));
      if (diff >= 5 && saved < 25) {
        const slug = route.split("/").filter(Boolean).join("_").replace(/[^a-z0-9]+/gi, "_").slice(0, 90) || "home";
        await fs.writeFile(path.join(output, slug + "-dhl.png"), dhl.screenshot);
        await fs.writeFile(path.join(output, slug + "-cdhl.png"), cdhl.screenshot);
        await fs.writeFile(path.join(output, slug + "-diff.png"), PNG.sync.write(out));
        saved++;
      }
    }
  }
  results[i] = { route, dhlStatus: dhl.status, cdhlStatus: cdhl.status, dhlTitle: dhl.info?.title, cdhlTitle: cdhl.info?.title, dhlBrokenImages: dhl.info?.brokenImages, cdhlBrokenImages: cdhl.info?.brokenImages, cdhlBrokenImageUrls: cdhl.info?.brokenImageUrls, dhlHeight: dhl.info?.height, cdhlHeight: cdhl.info?.height, sameSize, diffPercent: diff, dhlErrors: dhl.errors, cdhlErrors: cdhl.errors };
  console.log("[" + (i + 1) + "/" + routes.length + "] " + route + " DHL=" + dhl.status + " CDHL=" + cdhl.status + " diff=" + diff);
}
for (let start = 0; start < routes.length; start += 4) {
  const batch = Array.from({ length: Math.min(4, routes.length - start) }, (_, offset) => compareRoute(start + offset));
  await Promise.all(batch);
  await fs.writeFile(path.join(output, "results.json"), JSON.stringify(results.filter(Boolean), null, 2));
}
await fs.writeFile(path.join(output, "results.json"), JSON.stringify(results, null, 2));
const summary = [
  "# DHL/CDHL visual audit",
  "",
  "Routes tested: " + results.length,
  "Both HTTP 200: " + results.filter(x => x.dhlStatus === 200 && x.cdhlStatus === 200).length,
  "CDHL pages with broken images: " + results.filter(x => (x.cdhlBrokenImages || 0) > 0).length,
  "Comparable pixel screenshots: " + results.filter(x => x.sameSize).length,
  "",
  "| Route | DHL | CDHL | Pixel difference | CDHL broken images |",
  "|---|---:|---:|---:|---:|",
  ...[...results].sort((a,b) => (b.diffPercent ?? 101) - (a.diffPercent ?? 101)).slice(0,30).map(x => "| " + x.route + " | " + x.dhlStatus + " | " + x.cdhlStatus + " | " + (x.diffPercent === null ? "n/a" : x.diffPercent + "%") + " | " + x.cdhlBrokenImages + " |")
].join("\n");
await fs.writeFile(path.join(output, "summary.md"), summary);
await fs.appendFile(process.env.GITHUB_STEP_SUMMARY || path.join(output, "summary.md"), summary + "\n");
await Promise.all(contexts.map(c => c.close()));
await browser.close();
