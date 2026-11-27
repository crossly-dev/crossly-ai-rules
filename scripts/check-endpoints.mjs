#!/usr/bin/env node
// Every `/v1/...` path (and `METHOD /v1/...` pair) in src/rules.md must exist in the live
// Crossly OpenAPI specs, so the rules can't quietly drift from the API.
//
//   node scripts/check-endpoints.mjs                 fetch the specs from crossly.net
//   SPEC_DIR=path node scripts/check-endpoints.mjs   use seller.json / buyer.json from a folder
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Mentioned on purpose as things that do NOT exist.
const DOCUMENTED_ABSENT = new Set(['/v1/sales/{}']);

async function spec(name) {
  if (process.env.SPEC_DIR) return JSON.parse(readFileSync(join(process.env.SPEC_DIR, `${name}.json`), 'utf8'));
  const res = await fetch(`https://crossly.net/openapi/${name}.json`);
  if (!res.ok) throw new Error(`could not fetch the ${name} spec: HTTP ${res.status}`);
  return res.json();
}

const ops = new Map();
for (const s of await Promise.all([spec('seller'), spec('buyer')])) {
  for (const [p, item] of Object.entries(s.paths)) {
    const key = p.replace(/\{[^}]+\}/g, '{}');
    const set = ops.get(key) ?? new Set();
    for (const m of Object.keys(item)) set.add(m.toUpperCase());
    ops.set(key, set);
  }
}

const text = readFileSync(join(ROOT, 'src/rules.md'), 'utf8');
const problems = [];
let checked = 0;
for (const m of text.matchAll(/(?:\b(GET|POST|PUT|PATCH|DELETE)\s+)?(?<![\w.])\/v1\/[A-Za-z0-9_\-/{}<>.*]+/g)) {
  const raw = m[0].replace(/^(GET|POST|PUT|PATCH|DELETE)\s+/, '');
  const path = raw.replace(/\{[^}]*\}|<[^>]*>/g, '{}').replace(/[.,:;)`'"]+$/, '');
  checked += 1;
  if (DOCUMENTED_ABSENT.has(path)) {
    if (ops.has(path)) problems.push(`${raw} is listed as not existing, but the spec now has it`);
    continue;
  }
  if (path.endsWith('/*')) {
    if (![...ops.keys()].some((k) => k.startsWith(path.slice(0, -1)))) problems.push(`no endpoint under ${raw}`);
    continue;
  }
  const methods = ops.get(path);
  if (!methods) problems.push(`${raw} is not in the seller or buyer OpenAPI spec`);
  else if (m[1] && !methods.has(m[1])) problems.push(`${m[1]} ${raw}: the spec has only ${[...methods].join(', ')}`);
}

if (problems.length) {
  for (const p of problems) console.error(`ERROR src/rules.md: ${p}`);
  process.exit(1);
}
console.log(`OK: ${checked} endpoint references in src/rules.md exist in the live specs.`);
