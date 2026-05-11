export function normalizeCandidates(payload, source) {
  const items = payload?.data?.items ?? payload?.data?.tokens ?? payload?.data ?? [];
  if (!Array.isArray(items)) return [];
  return items.map((item) => ({
    address: item.address ?? item.token_address ?? item.mint ?? item.tokenAddress,
    symbol: item.symbol ?? item.token_symbol ?? '',
    name: item.name ?? item.token_name ?? '',
    liquidity: numeric(item.liquidity ?? item.liquidity_usd ?? item.liquidityUsd),
    volume24h: numeric(item.volume24hUSD ?? item.v24hUSD ?? item.volume_24h_usd ?? item.volume24h),
    priceChange24h: numeric(item.priceChange24hPercent ?? item.price_change_24h_percent ?? item.priceChange24h),
    rank: numeric(item.rank),
    source
  })).filter((item) => item.address);
}

export function scoreToken(token, security = {}) {
  const securityData = security?.data ?? security ?? {};
  const top10 = optionalNumber(
    securityData.top10HolderPercent ??
    securityData.top10_holder_percent ??
    securityData.top_10_holder_percent
  );
  const mutableMetadata = bool(securityData.mutableMetadata ?? securityData.mutable_metadata);
  const freezeable = bool(securityData.freezeable ?? securityData.freeze_authority);
  const mintable = bool(securityData.mintable ?? securityData.mint_authority);

  let score = 50;
  const reasons = [];

  if (token.liquidity >= 50000) score += 15;
  else if (token.liquidity >= 10000) score += 8;
  else reasons.push('low liquidity');

  if (token.volume24h >= 50000) score += 15;
  else if (token.volume24h >= 5000) score += 7;
  else reasons.push('low 24h volume');

  if (Number.isFinite(top10)) {
    if (top10 <= 50) score += 15;
    else if (top10 <= 70) score += 5;
    else {
      score -= 20;
      reasons.push(`top10 holders ${top10}%`);
    }
  }

  if (mutableMetadata) {
    score -= 10;
    reasons.push('mutable metadata');
  }
  if (freezeable) {
    score -= 15;
    reasons.push('freeze authority');
  }
  if (mintable) {
    score -= 20;
    reasons.push('mint authority');
  }

  if (token.source === 'trending' && Number.isFinite(token.rank) && token.rank <= 20) score += 5;
  if (!Number.isFinite(top10)) reasons.push('top10 holder data unavailable');

  return {
    ...token,
    top10HolderPercent: top10,
    flags: { mutableMetadata, freezeable, mintable },
    score: Math.max(0, Math.min(100, Math.round(score))),
    reasons
  };
}

export function filterRanked(scored, config) {
  return scored
    .filter((item) => item.score >= config.minScore)
    .filter((item) => item.liquidity >= config.minLiquidity)
    .filter((item) => item.volume24h >= config.minVolume24h)
    .filter((item) => !Number.isFinite(item.top10HolderPercent) || item.top10HolderPercent <= config.maxTop10HolderPercent)
    .sort((a, b) => b.score - a.score || b.volume24h - a.volume24h);
}

function numeric(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function optionalNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : Number.NaN;
}

function bool(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') return ['1', 'true', 'yes'].includes(value.toLowerCase());
  return false;
}
