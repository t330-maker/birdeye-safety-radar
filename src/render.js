export function renderTable(rows, callCount) {
  if (!rows.length) return `API calls: ${callCount}\nNo tokens passed the configured filters.`;
  const tableRows = rows.slice(0, 20).map((row) => ({
    score: row.score,
    symbol: row.symbol || '?',
    source: row.source,
    liquidity: usd(row.liquidity),
    volume24h: usd(row.volume24h),
    top10: Number.isFinite(row.top10HolderPercent) ? `${row.top10HolderPercent.toFixed(1)}%` : 'n/a',
    address: `${row.address.slice(0, 5)}...${row.address.slice(-5)}`,
    notes: row.reasons.join(', ') || 'clean'
  }));
  return `API calls: ${callCount}\n${format(tableRows, ['score', 'symbol', 'source', 'liquidity', 'volume24h', 'top10', 'address', 'notes'])}`;
}

export function renderMarkdown(report) {
  const rows = report.ranked.slice(0, 20);
  const lines = [
    '# Birdeye Safety Radar Report',
    '',
    `Generated: ${report.generatedAt}`,
    `Mode: ${report.config.mode}`,
    `API calls: ${report.apiCalls}`,
    `Tokens scored: ${report.scored.length}`,
    `Tokens passing filters: ${report.ranked.length}`,
    '',
    '| Score | Symbol | Source | Liquidity | Volume 24h | Top 10 | Address | Notes |',
    '| ---: | --- | --- | ---: | ---: | ---: | --- | --- |'
  ];
  for (const row of rows) {
    lines.push(`| ${row.score} | ${row.symbol || '?'} | ${row.source} | ${usd(row.liquidity)} | ${usd(row.volume24h)} | ${Number.isFinite(row.top10HolderPercent) ? `${row.top10HolderPercent.toFixed(1)}%` : 'n/a'} | ${row.address} | ${row.reasons.join(', ') || 'clean'} |`);
  }
  return `${lines.join('\n')}\n`;
}

export function renderHtml(report) {
  const rows = report.ranked.slice(0, 30).map((row) => `
      <tr>
        <td>${row.score}</td>
        <td>${escapeHtml(row.symbol || '?')}</td>
        <td>${escapeHtml(row.source)}</td>
        <td>${usd(row.liquidity)}</td>
        <td>${usd(row.volume24h)}</td>
        <td>${Number.isFinite(row.top10HolderPercent) ? `${row.top10HolderPercent.toFixed(1)}%` : 'n/a'}</td>
        <td><code>${escapeHtml(row.address)}</code></td>
        <td>${escapeHtml(row.reasons.join(', ') || 'clean')}</td>
      </tr>`).join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Birdeye Safety Radar</title>
  <style>
    body { margin: 0; font: 14px/1.45 system-ui, -apple-system, Segoe UI, sans-serif; background: #f6f7f9; color: #17202a; }
    main { max-width: 1180px; margin: 0 auto; padding: 32px 20px; }
    h1 { margin: 0 0 8px; font-size: 28px; }
    .meta { display: flex; flex-wrap: wrap; gap: 8px; margin: 18px 0; }
    .meta span { background: #ffffff; border: 1px solid #dde2ea; border-radius: 8px; padding: 8px 10px; }
    table { width: 100%; border-collapse: collapse; background: #ffffff; border: 1px solid #dde2ea; }
    th, td { padding: 9px 10px; border-bottom: 1px solid #e6ebf1; text-align: left; vertical-align: top; }
    th { background: #edf1f6; font-weight: 650; }
    td:nth-child(1), td:nth-child(4), td:nth-child(5), td:nth-child(6) { text-align: right; }
    code { font-size: 12px; }
  </style>
</head>
<body>
<main>
  <h1>Birdeye Safety Radar</h1>
  <p>Read-only Solana token watchlist using Birdeye new listings, trending tokens, and token-security checks.</p>
  <div class="meta">
    <span>Generated: ${escapeHtml(report.generatedAt)}</span>
    <span>Mode: ${escapeHtml(report.config.mode)}</span>
    <span>API calls: ${report.apiCalls}</span>
    <span>Scored: ${report.scored.length}</span>
    <span>Passed filters: ${report.ranked.length}</span>
  </div>
  <table>
    <thead>
      <tr><th>Score</th><th>Symbol</th><th>Source</th><th>Liquidity</th><th>Volume 24h</th><th>Top 10</th><th>Address</th><th>Notes</th></tr>
    </thead>
    <tbody>${rows || '<tr><td colspan="8">No tokens passed the configured filters.</td></tr>'}</tbody>
  </table>
</main>
</body>
</html>
`;
}

function format(rows, columns) {
  const widths = Object.fromEntries(columns.map((column) => [
    column,
    Math.max(column.length, ...rows.map((row) => String(row[column]).length))
  ]));
  return [
    columns.map((column) => column.padEnd(widths[column])).join('  '),
    columns.map((column) => '-'.repeat(widths[column])).join('  '),
    ...rows.map((row) => columns.map((column) => String(row[column]).padEnd(widths[column])).join('  '))
  ].join('\n');
}

function usd(value) {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}m`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  return `$${value.toFixed(0)}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
