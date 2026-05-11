# Birdeye Safety Radar

A lightweight CLI for Birdeye Data Sprint submissions. It combines new token listings or trending tokens with per-token enrichment, then ranks tokens by a simple, explainable safety and momentum score.

The tool is read-only. It does not trade, hold keys, or connect to a wallet.

## What It Uses

Birdeye endpoints:

- `GET /defi/v2/tokens/new_listing`
- `GET /defi/token_trending`
- `GET /defi/token_security` when the current package permits it
- `GET /defi/price` as a Standard-package fallback

Docs:

- New listings: https://docs.birdeye.so/reference/new-token-listing
- Trending tokens: https://docs.birdeye.so/docs/trending-tokens
- API samples: https://docs.birdeye.so/docs/premium-apis-1

## Install

```bash
git clone https://github.com/meteop-x/birdeye-safety-radar.git
cd birdeye-safety-radar
npm test
cp .env.example .env
```

Set your Birdeye key:

```bash
export BIRDEYE_API_KEY=your_key_here
```

On Windows PowerShell:

```powershell
$env:BIRDEYE_API_KEY='your_key_here'
```

## Usage

New-token radar:

```bash
npm start -- --mode new --limit 20 --min-score 60
```

Trending-token radar:

```bash
npm start -- --mode trending --limit 20 --min-score 60
```

Combined:

```bash
npm start -- --mode both --limit 20 --security-checks 50 --output json
```

Local demo without an API key:

```bash
npm run demo
```

That writes:

- `artifacts/mock-sprint4/report.json`
- `artifacts/mock-sprint4/report.md`
- `artifacts/mock-sprint4/report.html`
- `artifacts/mock-sprint4/calls.jsonl`

To satisfy Sprint 4's "minimum 50 API calls" requirement with a real Birdeye API key, run:

```bash
npm run scan:sprint4
```

If BDS accepts the key from the logged-in browser but your local shell receives `401 Unauthorized`, run the CDP-backed browser scan:

```bash
npm run scan:sprint4:browser
```

That mode uses the same scoring and artifacts, but sends Birdeye Data requests from the logged-in Chrome context at `http://127.0.0.1:9333`. If `/defi/token_security` is not permitted on the current package, it records the permission probe and falls back to `/defi/price` for the 50 per-token enrichment calls.

The sprint scan performs:

- 1 new-listing request,
- up to 3 paged trending-token requests,
- 50 token-security requests when permitted, otherwise 50 price-enrichment requests.

The release gate fails if fewer than 50 API calls are recorded.

The default `REQUEST_DELAY_MS=1100` keeps the scan under the Standard package limit shown in BDS (`1 RPS / 60 rpm`).

## Scoring

The radar starts each token at 50 points, then adjusts:

- liquidity above 10k/50k USD,
- 24h volume above 5k/50k USD,
- top-10 holder concentration,
- mutable metadata,
- freeze authority,
- mint authority,
- trending rank bonus.

Default filters:

- minimum score: `60`
- minimum liquidity: `$10,000`
- minimum 24h volume: `$5,000`
- maximum top-10 holder concentration: `70%`

The goal is not to endorse tokens. The goal is to reduce noise and produce a short watchlist for human review.

## Example Output

```text
API calls: 51
score  symbol  source    liquidity  volume24h  top10  address       notes
-----  ------  --------  ---------  ---------  -----  ------------  -----
85     ABC     trending  $250.0k    $95.0k     42.0%  9xQwe...abC1  clean
72     XYZ     new       $80.0k     $12.4k     64.5%  7mnPa...k9Dz  clean
```

## Submission Notes

Project name:

Birdeye Safety Radar

Brief description:

A read-only Solana token radar that uses Birdeye new listings, trending tokens, and per-token enrichment endpoints to produce an explainable watchlist with liquidity, volume, momentum, and package-dependent security filters.

Endpoints used:

- `/defi/v2/tokens/new_listing`
- `/defi/token_trending`
- `/defi/token_security` when permitted
- `/defi/price` on the Standard package fallback

Build-in-public draft:

I built Birdeye Safety Radar for the Birdeye Data Sprint: a read-only Solana token watchlist that combines new listings, trending tokens, and per-token enrichment into an explainable liquidity/volume/momentum score. Uses `/defi/v2/tokens/new_listing`, `/defi/token_trending`, and `/defi/price`, with `/defi/token_security` supported when enabled. #BirdeyeAPI @birdeye_data

## License

MIT
