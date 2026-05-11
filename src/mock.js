export function mockPayload(url) {
  if (url.pathname === '/defi/v2/tokens/new_listing') {
    return {
      success: true,
      data: {
        items: buildTokens(0, Number(url.searchParams.get('limit') ?? 20), 'NEW')
      }
    };
  }

  if (url.pathname === '/defi/token_trending') {
    const offset = Number(url.searchParams.get('offset') ?? 0);
    return {
      success: true,
      data: {
        updateTime: new Date().toISOString(),
        tokens: buildTokens(offset + 100, Number(url.searchParams.get('limit') ?? 20), 'TRD')
      }
    };
  }

  if (url.pathname === '/defi/token_security') {
    const address = url.searchParams.get('address') ?? '';
    const n = Number(address.match(/(\d{3})$/)?.[1] ?? 0);
    return {
      success: true,
      data: {
        top10HolderPercent: 35 + (n % 8) * 6,
        mutableMetadata: n % 9 === 0,
        freezeable: n % 13 === 0,
        mintable: n % 17 === 0
      }
    };
  }

  return { success: true, data: {} };
}

function buildTokens(offset, count, prefix) {
  return Array.from({ length: count }, (_, i) => {
    const n = offset + i + 1;
    return {
      address: `MockTokenAddress${String(n).padStart(43, 'x')}${String(n).padStart(3, '0')}`,
      symbol: `${prefix}${String(n).padStart(2, '0')}`,
      name: `${prefix} Safety Radar Mock ${n}`,
      liquidity: 12_000 + n * 2_500,
      volume24hUSD: 6_000 + n * 1_800,
      priceChange24hPercent: ((n % 11) - 5) * 3,
      rank: n
    };
  });
}
