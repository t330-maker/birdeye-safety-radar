#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { BirdeyeClient } from '../src/birdeye.js';
import { loadConfig } from '../src/config.js';
import { renderHtml, renderMarkdown, renderTable } from '../src/render.js';
import { filterRanked, normalizeCandidates, scoreToken } from '../src/scoring.js';

async function main() {
  const config = loadConfig();
  const client = new BirdeyeClient(config);
  const candidates = [];

  if (config.mode === 'new' || config.mode === 'both') {
    candidates.push(...normalizeCandidates(await client.newListings(), 'new'));
  }
  if (config.mode === 'trending' || config.mode === 'both') {
    for (let page = 0; page < config.trendingPages; page += 1) {
      candidates.push(...normalizeCandidates(await client.trending(page * config.limit), 'trending'));
      if (dedupe(candidates).length >= config.securityChecks) break;
    }
  }

  const unique = dedupe(candidates).slice(0, config.securityChecks);
  const scored = [];
  for (const token of unique) {
    const security = await client.tokenSecurity(token.address);
    scored.push(scoreToken(token, security));
  }

  const ranked = filterRanked(scored, config);
  const report = {
    generatedAt: new Date().toISOString(),
    apiCalls: client.calls,
    config: publicConfig(config),
    ranked,
    scored,
    callLog: client.callLog
  };
  if (client.calls < config.minApiCalls) {
    throw new Error(`Only ${client.calls} API calls were made. Increase --security-checks or --trending-pages to reach ${config.minApiCalls}.`);
  }
  if (config.artifactDir) await writeArtifacts(config.artifactDir, report);
  if (config.output === 'json') {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    process.stdout.write(`${renderTable(ranked, client.calls)}\n`);
  }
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

function publicConfig(config) {
  const { apiKey, ...publicValues } = config;
  return {
    ...publicValues,
    apiKeyPresent: Boolean(apiKey)
  };
}

main().catch((error) => {
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 1;
});
