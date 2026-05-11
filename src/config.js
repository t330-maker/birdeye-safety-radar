import fs from 'node:fs';

export function loadConfig(argv = process.argv.slice(2), env = process.env) {
  const args = parseArgs(argv);
  const mergedEnv = { ...loadDotEnv(), ...env };
  const config = {
    apiKey: args.apiKey ?? mergedEnv.BIRDEYE_API_KEY,
    apiBase: args.apiBase ?? mergedEnv.BIRDEYE_API_BASE ?? 'https://public-api.birdeye.so',
    chain: args.chain ?? mergedEnv.CHAIN ?? 'solana',
    limit: clamp(number(args.limit ?? mergedEnv.LIMIT ?? 20), 1, 20),
    securityChecks: number(args.securityChecks ?? mergedEnv.SECURITY_CHECKS ?? 50),
    minApiCalls: number(args.minApiCalls ?? mergedEnv.MIN_API_CALLS ?? 50),
    trendingPages: number(args.trendingPages ?? mergedEnv.TRENDING_PAGES ?? 3),
    requestDelayMs: number(args.requestDelayMs ?? mergedEnv.REQUEST_DELAY_MS ?? 1100),
    minScore: number(args.minScore ?? mergedEnv.MIN_SCORE ?? 60),
    minLiquidity: number(args.minLiquidity ?? mergedEnv.MIN_LIQUIDITY ?? 10000),
    minVolume24h: number(args.minVolume24h ?? mergedEnv.MIN_VOLUME_24H ?? 5000),
    maxTop10HolderPercent: number(args.maxTop10HolderPercent ?? mergedEnv.MAX_TOP10_HOLDER_PERCENT ?? 70),
    mode: args.mode ?? mergedEnv.MODE ?? 'new',
    output: args.output ?? mergedEnv.OUTPUT ?? 'table',
    artifactDir: args.artifactDir ?? mergedEnv.ARTIFACT_DIR,
    mock: flag(args.mock ?? mergedEnv.MOCK),
    memePlatformEnabled: flag(args.memePlatformEnabled ?? mergedEnv.MEME_PLATFORM_ENABLED ?? 'true'),
    once: flag(args.once)
  };

  if (!config.apiKey && !config.mock) throw new Error('BIRDEYE_API_KEY is required. Use --mock for a local demo run.');
  if (!['new', 'trending', 'both'].includes(config.mode)) throw new Error('mode must be new, trending, or both.');
  if (!['table', 'json'].includes(config.output)) throw new Error('output must be table or json.');
  if (config.securityChecks < 1) throw new Error('security-checks must be positive.');
  if (config.minApiCalls < 1) throw new Error('min-api-calls must be positive.');
  if (config.trendingPages < 0) throw new Error('trending-pages must be zero or positive.');
  if (config.requestDelayMs < 0) throw new Error('request-delay-ms must be zero or positive.');
  return config;
}

function loadDotEnv(path = '.env') {
  if (!fs.existsSync(path)) return {};
  const entries = {};
  for (const line of fs.readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^['"]|['"]$/g, '');
    entries[key] = value;
  }
  return entries;
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const [rawKey, inline] = token.slice(2).split('=', 2);
    const key = rawKey.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (inline === undefined && (i + 1 >= argv.length || argv[i + 1].startsWith('--'))) {
      args[key] = true;
      continue;
    }
    args[key] = inline ?? argv[++i];
  }
  return args;
}

function number(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`Invalid number: ${value}`);
  return parsed;
}

function flag(value) {
  if (typeof value === 'boolean') return value;
  if (value === undefined || value === null || value === '') return false;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
