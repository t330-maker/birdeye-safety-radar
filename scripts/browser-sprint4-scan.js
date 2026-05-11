#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { loadConfig } from '../src/config.js';
import { renderHtml, renderMarkdown, renderTable } from '../src/render.js';
import { filterRanked, normalizeCandidates, scoreToken } from '../src/scoring.js';

const config = loadConfig([
  '--mode', 'both',
  '--limit', '20',
  '--security-checks', '50',
  '--min-api-calls', '50',
  '--request-delay-ms', '1500',
  '--artifact-dir', 'artifacts/sprint4-real-browser'
]);

const cdpBase = process.env.BIRDEYE_CDP_BASE ?? 'http://127.0.0.1:9333';
const tab = await getOrCreateBdsTab();
const page = await connect(tab.webSocketDebuggerUrl);
const callLog = [];
let calls = 0;
let nextRequestAt = 0;

try {
  await page.send('Runtime.enable');
  const candidates = [];
  candidates.push(...normalizeCandidates(await browserGet('/defi/v2/tokens/new_listing', {
    limit: config.limit,
    meme_platform_enabled: config.memePlatformEnabled ? 'true' : undefined
  }), 'new'));

  for (let pageIndex = 0; pageIndex < config.trendingPages; pageIndex += 1) {
    candidates.push(...normalizeCandidates(await browserGet('/defi/token_trending', {
      sort_by: 'rank',
      sort_type: 'asc',
      offset: pageIndex * config.limit,
      limit: config.limit
    }), 'trending'));
    if (dedupe(candidates).length >= config.securityChecks) break;
  }

  const unique = dedupe(candidates).slice(0, config.securityChecks);
  const securityAvailable = await canUseTokenSecurity();
  const scored = [];
  for (const token of unique) {
    const security = securityAvailable
      ? await browserGet('/defi/token_security', { address: token.address })
      : await priceFallback(token);
    scored.push(scoreToken(token, security));
  }

  const ranked = filterRanked(scored, config);
  const report = {
    generatedAt: new Date().toISOString(),
    apiCalls: calls,
    config: publicConfig(config),
    ranked,
    scored,
    callLog
  };

  if (calls < config.minApiCalls) {
    throw new Error(`Only ${calls} API calls were made. Need at least ${config.minApiCalls}.`);
  }

  await writeArtifacts(config.artifactDir, report);
  process.stdout.write(`${renderTable(ranked, calls)}\n`);
} finally {
  page.close();
}

async function browserGet(endpoint, params) {
  await throttle();
  calls += 1;
  const cleanParams = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined));
  const startedAt = new Date().toISOString();
  const result = await page.send('Runtime.evaluate', {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      const endpoint = ${JSON.stringify(endpoint)};
      const params = ${JSON.stringify(cleanParams)};
      const apiKey = ${JSON.stringify(config.apiKey)};
      const url = new URL(endpoint, ${JSON.stringify(config.apiBase)});
      for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
      const response = await fetch(url.toString(), {
        headers: {
          accept: 'application/json',
          'x-chain': ${JSON.stringify(config.chain)},
          'X-API-KEY': apiKey
        }
      });
      const text = await response.text();
      let body;
      try { body = JSON.parse(text); } catch { body = { raw: text }; }
      return { ok: response.ok, status: response.status, url: url.toString(), body };
    })()`
  });

  const value = result.result.value;
  const url = new URL(value.url);
  callLog.push({
    timestamp: startedAt,
    endpoint,
    query: Object.fromEntries(url.searchParams.entries()),
    status: value.status,
    ok: value.ok,
    browser: true
  });
  process.stderr.write(`call=${calls} endpoint=${endpoint} status=${value.status}\n`);

  if (value.status === 429) {
    await new Promise((resolve) => setTimeout(resolve, 65_000));
    return browserGet(endpoint, params);
  }

  if (!value.ok) {
    throw new Error(`Birdeye HTTP ${value.status} on ${endpoint}: ${JSON.stringify(value.body).slice(0, 500)}`);
  }
  return value.body;
}

async function canUseTokenSecurity() {
  try {
    await browserGet('/defi/token_security', { address: 'So11111111111111111111111111111111111111112' });
    return true;
  } catch (error) {
    const message = String(error.message);
    if (message.includes('lacks sufficient permissions') || message.includes('Unauthorized')) {
      callLog.push({
        timestamp: new Date().toISOString(),
        endpoint: '/defi/token_security',
        query: { permissionProbe: 'failed' },
        status: 401,
        ok: false,
        browser: true,
        note: 'Current BDS package does not permit token_security; using /defi/price fallback.'
      });
      return false;
    }
    throw error;
  }
}

async function priceFallback(token) {
  const price = await browserGet('/defi/price', { address: token.address });
  if (Number.isFinite(Number(price?.data?.priceChange24h))) {
    token.priceChange24h = Number(price.data.priceChange24h);
  }
  return {
    data: {
      top10HolderPercent: Number.NaN,
      mutableMetadata: false,
      freezeable: false,
      mintable: false
    }
  };
}

async function getOrCreateBdsTab() {
  const tabs = await fetchJson(`${cdpBase}/json/list`);
  const existing = tabs.find((item) => item.type === 'page' && item.url?.startsWith('https://bds.birdeye.so/user/profile')) ??
    tabs.find((item) => item.type === 'page' && item.url?.startsWith('https://bds.birdeye.so/user/overview')) ??
    tabs.find((item) => item.type === 'page' && item.url?.startsWith('https://bds.birdeye.so/'));
  if (existing) return existing;
  const created = await fetchJson(`${cdpBase}/json/new?${encodeURIComponent('https://bds.birdeye.so/user/profile')}`, { method: 'PUT' });
  await new Promise((resolve) => setTimeout(resolve, 5000));
  return created;
}

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  const pending = new Map();
  let id = 0;
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (!message.id || !pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result);
  });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('CDP open timeout')), 5000);
    ws.addEventListener('open', () => {
      clearTimeout(timeout);
      resolve();
    }, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  return {
    send(method, params = {}) {
      id += 1;
      ws.send(JSON.stringify({ id, method, params }));
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`CDP ${method} timeout`));
        }, 30000);
        pending.set(id, {
          resolve(value) {
            clearTimeout(timeout);
            resolve(value);
          },
          reject(error) {
            clearTimeout(timeout);
            reject(error);
          }
        });
      });
    },
    close() {
      ws.close();
    }
  };
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`CDP HTTP ${response.status}: ${await response.text()}`);
  return response.json();
}

async function throttle() {
  const now = Date.now();
  const waitMs = Math.max(0, nextRequestAt - now);
  nextRequestAt = Math.max(now, nextRequestAt) + config.requestDelayMs;
  if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
}

function dedupe(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (seen.has(item.address)) continue;
    seen.add(item.address);
    out.push(item);
  }
  return out;
}

async function writeArtifacts(dir, report) {
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  await fs.writeFile(path.join(dir, 'report.md'), renderMarkdown(report));
  await fs.writeFile(path.join(dir, 'report.html'), renderHtml(report));
  await fs.writeFile(path.join(dir, 'calls.jsonl'), `${report.callLog.map((entry) => JSON.stringify(entry)).join('\n')}\n`);
}

function publicConfig(values) {
  const { apiKey, ...publicValues } = values;
  return { ...publicValues, apiKeyPresent: Boolean(apiKey), browserFetch: true };
}
