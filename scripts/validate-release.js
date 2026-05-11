#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

const requiredFiles = [
  'package.json',
  'README.md',
  'LICENSE',
  '.env.example',
  '.gitignore',
  'bin/birdeye-radar.js',
  'src/birdeye.js',
  'src/config.js',
  'src/mock.js',
  'src/render.js',
  'src/scoring.js',
  'test/scoring.test.js'
];

const failures = [];

for (const file of requiredFiles) {
  if (!fs.existsSync(path.join(root, file))) failures.push(`missing required file: ${file}`);
}

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
if (pkg.license !== 'MIT') failures.push('package.json license must be MIT');
if (!pkg.bin?.['birdeye-radar']) failures.push('package.json bin.birdeye-radar is required');

for (const file of walk(root)) {
  const relative = path.relative(root, file).replaceAll('\\', '/');
  if (relative.startsWith('node_modules/') || relative.startsWith('.git/')) continue;
  if (relative === '.env') continue;
  if (fs.statSync(file).size > 1_000_000) continue;
  const text = fs.readFileSync(file, 'utf8');
  if (/BIRDEYE_API_KEY[ \t]*=[ \t]*(?!$|<|your|paste-key-here)[A-Za-z0-9_\-]{12,}/im.test(text)) {
    failures.push(`possible real BIRDEYE_API_KEY in ${relative}`);
  }
  if (/x-api-key["'\s:=]+[A-Za-z0-9_\-]{12,}/i.test(text) && !relative.endsWith('validate-release.js')) {
    failures.push(`possible hardcoded x-api-key in ${relative}`);
  }
}

if (failures.length) {
  console.error('Release validation failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log('Release validation passed.');
}

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(fullPath);
    else yield fullPath;
  }
}
