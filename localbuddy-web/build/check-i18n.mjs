import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inspectUi } from './localize-ui.mjs';

const src = new URL('../src/', import.meta.url);
const keys = new Set();
for (const file of readdirSync(src, { recursive: true })) {
  if (!/\.tsx?$/.test(file)) continue;
  const filename = resolve(import.meta.dirname, '../src', file);
  for (const key of inspectUi(readFileSync(filename, 'utf8'), filename).messages) keys.add(key);
}

const unchangedSymbols = new Set(['D = 30% × G', '% × G):', '% × G)', '×']);
const placeholders = (text) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map(match => match[1]).sort().join(',');
let errors = 0;
for (const locale of ['en', 'zh-CN', 'ko', 'ja']) {
  const catalog = JSON.parse(readFileSync(new URL(`i18n/messages/${locale}.json`, src), 'utf8'));
  const problems = [];
  for (const key of keys) {
    const text = catalog[key];
    if (!Object.hasOwn(catalog, key) || typeof text !== 'string' || !text.trim()) problems.push(['missing', key]);
    else if (text === key && !unchangedSymbols.has(key)) problems.push(['unchanged', key]);
    else if (placeholders(key) !== placeholders(text)) problems.push(['placeholders', key]);
  }
  for (const key of Object.keys(catalog)) {
    if (!keys.has(key)) problems.push(['unused', key]);
  }
  for (const [problem, key] of problems) console.error(`${locale}: ${problem}: ${JSON.stringify(key)}`);
  errors += problems.length;
  console.info(`${locale}: ${keys.size} source keys, ${problems.length} issues`);
}
process.exitCode = errors ? 1 : 0;
