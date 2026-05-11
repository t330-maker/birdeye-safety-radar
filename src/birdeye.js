import { mockPayload } from './mock.js';

export class BirdeyeClient {
  constructor(config, fetchImpl = fetch) {
    this.config = config;
    this.fetchImpl = fetchImpl;
    this.calls = 0;
    this.callLog = [];
    this.nextRequestAt = 0;
  }

  async newListings() {
    const url = new URL('/defi/v2/tokens/new_listing', this.config.apiBase);
    url.searchParams.set('limit', String(this.config.limit));
    if (this.config.memePlatformEnabled) url.searchParams.set('meme_platform_enabled', 'true');
    return this.get(url);
  }

  async trending(offset = 0) {
    const url = new URL('/defi/token_trending', this.config.apiBase);
    url.searchParams.set('sort_by', 'rank');
    url.searchParams.set('sort_type', 'asc');
    url.searchParams.set('offset', String(offset));
    url.searchParams.set('limit', String(this.config.limit));
    return this.get(url);
  }

  async tokenSecurity(address) {
    const url = new URL('/defi/token_security', this.config.apiBase);
    url.searchParams.set('address', address);
    return this.get(url);
  }

  async get(url) {
    this.calls += 1;
    const startedAt = new Date().toISOString();
    if (this.config.mock) {
      const data = mockPayload(url);
      this.callLog.push(logEntry(url, 200, startedAt, true, true));
      return data;
    }

    await this.throttle();
    const response = await this.fetchImpl(url, {
      headers: {
        accept: 'application/json',
        'x-chain': this.config.chain,
        'X-API-KEY': this.config.apiKey
      }
    });
    this.callLog.push(logEntry(url, response.status, startedAt, response.ok, false));
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Birdeye HTTP ${response.status}: ${body.slice(0, 500)}`);
    }
    return response.json();
  }

  async throttle() {
    const now = Date.now();
    const waitMs = Math.max(0, this.nextRequestAt - now);
    this.nextRequestAt = Math.max(now, this.nextRequestAt) + this.config.requestDelayMs;
    if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
}

function logEntry(url, status, startedAt, ok, mock) {
  return {
    timestamp: startedAt,
    endpoint: url.pathname,
    query: Object.fromEntries(url.searchParams.entries()),
    status,
    ok,
    mock
  };
}
