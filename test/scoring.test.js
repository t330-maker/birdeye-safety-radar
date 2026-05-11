import test from 'node:test';
import assert from 'node:assert/strict';
import { filterRanked, normalizeCandidates, scoreToken } from '../src/scoring.js';

test('normalizeCandidates extracts common Birdeye token fields', () => {
  const rows = normalizeCandidates({
    data: {
      items: [
        {
          address: 'So11111111111111111111111111111111111111112',
          symbol: 'SOL',
          liquidity: 100000,
          volume24hUSD: 50000
        }
      ]
    }
  }, 'new');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].symbol, 'SOL');
  assert.equal(rows[0].source, 'new');
});

test('scoreToken penalizes risky token-security flags', () => {
  const scored = scoreToken(
    { address: 'abc', symbol: 'RISK', liquidity: 100000, volume24h: 80000, source: 'new' },
    { data: { top10HolderPercent: 85, mutableMetadata: true, freezeable: true, mintable: true } }
  );
  assert.ok(scored.score < 50);
  assert.ok(scored.reasons.includes('mint authority'));
});

test('filterRanked keeps high scoring liquid tokens first', () => {
  const rows = [
    { address: 'a', score: 80, liquidity: 20000, volume24h: 10000, top10HolderPercent: 40 },
    { address: 'b', score: 50, liquidity: 20000, volume24h: 10000, top10HolderPercent: 40 }
  ];
  const ranked = filterRanked(rows, {
    minScore: 60,
    minLiquidity: 10000,
    minVolume24h: 5000,
    maxTop10HolderPercent: 70
  });
  assert.deepEqual(ranked.map((row) => row.address), ['a']);
});

test('scoreToken does not treat missing top holder data as safe concentration', () => {
  const scored = scoreToken(
    { address: 'abc', symbol: 'UNK', liquidity: 100000, volume24h: 80000, source: 'new' },
    { data: {} }
  );
  assert.equal(Number.isFinite(scored.top10HolderPercent), false);
  assert.ok(scored.reasons.includes('top10 holder data unavailable'));
});

test('scoreToken parses string false security flags correctly', () => {
  const scored = scoreToken(
    { address: 'abc', symbol: 'SAFE', liquidity: 100000, volume24h: 80000, source: 'new' },
    { data: { top10HolderPercent: '40', mutableMetadata: 'false', freezeable: 'false', mintable: 'false' } }
  );
  assert.equal(scored.flags.mutableMetadata, false);
  assert.equal(scored.flags.freezeable, false);
  assert.equal(scored.flags.mintable, false);
  assert.ok(scored.score > 70);
});
