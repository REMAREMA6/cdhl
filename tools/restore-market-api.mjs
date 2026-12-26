import fs from 'node:fs/promises';
import path from 'node:path';

const site = path.join(process.cwd(), 'site');
const ua = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const validFile = async (file, validate) => {
  try { return validate(JSON.parse(await fs.readFile(file, 'utf8'))); }
  catch { return false; }
};

const locales = [];
for (const entry of await fs.readdir(site, { withFileTypes: true })) {
  if (entry.isDirectory() && /^[a-z]{2}-[a-z]{2}$/i.test(entry.name) &&
      await fs.access(path.join(site, entry.name, 'home.html')).then(() => true).catch(() => false)) {
    locales.push(entry.name.toLowerCase());
  }
}
const markets = [...new Set(locales.map(locale => locale.slice(0, 2).toUpperCase()))].sort();
const jobs = [];
for (const locale of locales) {
  const cc = locale.slice(0, 2);
  const file = 'content/dhl/' + cc + '/' + locale + '/content-api/book-online-express.data.json';
  const valid = data => !!data?.labels && Object.keys(data.labels).length >= 500;
  if (!await validFile(path.join(site, 'assets', file), valid)) {
    jobs.push({ kind: 'dictionary', market: cc.toUpperCase(), locale,
      url: 'https://www.dhl.com/' + file, file, valid });
  }
}
for (const cc of markets) {
  const configs = [
    ['ots', 'fragments/cj-v2/gaq/api/configuration/v2/ots/' + cc,
      data => !!data?.aggregatedOfferViewMode],
    ['adt', 'fragments/cj-v2/gaq/api/configuration/v2/adt/' + cc,
      data => data?.marketCtryCode === cc],
    ['fs', 'fragments/cj-v2/fs/api/configuration/v2/fs/' + cc,
      data => !!data && Object.keys(data).length > 0],
    ['lead', 'fragments/cj-v2/fs/api/cj/admin/businessLeadConfiguration/' + cc,
      data => data?.countryCode === cc]
  ];
  for (const [kind, endpoint, valid] of configs) {
    const file = endpoint + '.json';
    if (!await validFile(path.join(site, 'assets', file), valid)) {
      jobs.push({ kind, market: cc, url: 'https://www.dhl.com/' + endpoint, file, valid });
    }
  }
}

const outcomes = [];
for (let index = 0; index < jobs.length; index++) {
  const job = jobs[index];
  const outcome = { kind: job.kind, market: job.market, locale: job.locale, file: job.file, saved: false };
  for (let attempt = 1; attempt <= 4; attempt++) {
    if (index > 0) await sleep(1200);
    try {
      const response = await fetch(job.url, {
        headers: { 'User-Agent': ua, 'Accept': 'application/json,*/*', 'Accept-Language': 'en-US,en;q=0.9' },
        signal: AbortSignal.timeout(30000)
      });
      outcome.status = response.status;
      outcome.contentType = response.headers.get('content-type') || '';
      if (response.status === 429) {
        outcome.error = 'Rate limited by DHL';
        if (attempt < 4) {
          const retryAfter = Number(response.headers.get('retry-after')) * 1000 || 60000;
          await sleep(Math.max(60000, retryAfter));
          continue;
        }
        break;
      }
      if (response.status >= 500 && attempt < 4) {
        outcome.error = 'DHL server error';
        await sleep(10000 * attempt);
        continue;
      }
      if (!response.ok || !outcome.contentType.includes('application/json')) {
        outcome.error = 'HTTP ' + response.status + ' ' + outcome.contentType;
        break;
      }
      const data = await response.json();
      if (!job.valid(data)) {
        outcome.error = 'JSON did not match expected schema';
        break;
      }
      const destination = path.join(site, 'assets', job.file);
      await fs.mkdir(path.dirname(destination), { recursive: true });
      const serialized = JSON.stringify(data);
      await fs.writeFile(destination, serialized);
      outcome.saved = true;
      outcome.bytes = Buffer.byteLength(serialized);
      break;
    } catch (error) {
      outcome.error = String(error);
      if (attempt < 4) await sleep(5000 * attempt);
    }
  }
  outcomes.push(outcome);
  if ((index + 1) % 25 === 0 || index + 1 === jobs.length) {
    console.log('Restored ' + (index + 1) + '/' + jobs.length);
  }
}

const counts = Object.fromEntries(['dictionary', 'ots', 'adt', 'fs', 'lead'].map(kind => [kind, {
  attempted: outcomes.filter(item => item.kind === kind).length,
  saved: outcomes.filter(item => item.kind === kind && item.saved).length,
  failed: outcomes.filter(item => item.kind === kind && !item.saved).length
}]));
const requiredFailures = outcomes.filter(item =>
  ['FR', 'NG', 'AE', 'DE', 'GB', 'US'].includes(item.market) &&
  item.kind !== 'dictionary' && !item.saved);
const requiredLocales = ['fr-en', 'ng-en', 'ae-ar', 'de-de', 'gb-en', 'us-en'];
const requiredDictionaryFailures = outcomes.filter(item =>
  requiredLocales.includes(item.locale) && !item.saved);
const report = {
  generatedAt: new Date().toISOString(),
  localeCount: locales.length,
  marketCount: markets.length,
  skippedExistingFiles: locales.length + markets.length * 4 - jobs.length,
  counts,
  requiredFailures,
  requiredDictionaryFailures,
  failures: outcomes.filter(item => !item.saved),
  outcomes
};
await fs.mkdir('reports', { recursive: true });
await fs.writeFile('reports/market-api-restoration.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({
  localeCount: report.localeCount,
  marketCount: report.marketCount,
  jobs: jobs.length,
  skippedExistingFiles: report.skippedExistingFiles,
  counts,
  requiredFailures: requiredFailures.length,
  requiredDictionaryFailures: requiredDictionaryFailures.length
}, null, 2));
if (requiredFailures.length || requiredDictionaryFailures.length) process.exitCode = 1;
