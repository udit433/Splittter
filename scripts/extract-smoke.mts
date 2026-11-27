// Phase 0 check: runs LLM item extraction over the raw screen captures in tests/Raw Data/
// and reports, per screen, the items found and whether they add up to the bill.
// Usage: npm run extract:smoke [-- <model id>]   (defaults to the gemini.models list in config.yml)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { parse } from 'yaml';
import { checkExtraction, createItemExtractor } from '../src/extract/extractItems.ts';
import { CATEGORIES } from '../src/items/categories.ts';

if (!existsSync('config.yml')) {
  console.error('config.yml not found. Copy config.example.yml to config.yml and fill in gemini.api_key.');
  process.exit(1);
}
const { gemini } = parse(readFileSync('config.yml', 'utf8'));
const models: string[] = process.argv[2] ? [process.argv[2]] : gemini.models;
const extractor = createItemExtractor({
  apiKey: gemini.api_key,
  models,
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
});

// The capture files are hand-pasted: each screen starts at a line holding the app's package id.
const PACKAGE_LINE = /^(com|in)\.[\w.]+$/;
const dir = 'tests/Raw Data';
const screens: { file: string; pkg: string; text: string }[] = [];
for (const file of readdirSync(dir).filter((f) => f.endsWith('.txt'))) {
  let current: { file: string; pkg: string; lines: string[] } | null = null;
  for (const line of readFileSync(`${dir}/${file}`, 'utf8').split(/\r?\n/)) {
    if (PACKAGE_LINE.test(line.trim())) {
      if (current) screens.push({ file, pkg: current.pkg, text: current.lines.join('\n') });
      current = { file, pkg: line.trim(), lines: [] };
    } else current?.lines.push(line);
  }
  if (current) screens.push({ file, pkg: current.pkg, text: current.lines.join('\n') });
}

// The free tier allows only a few requests a minute per model; a burst of screens hits 429.
const PAUSE_MS = 5000;

console.log(`Models: ${models.join(' → ')} · ${screens.length} screens\n`);
for (const s of screens) {
  const started = Date.now();
  try {
    const e = await extractor.extract(s.pkg, [s.text], { categories: CATEGORIES, known: [] });
    const check = checkExtraction(e);
    console.log(`${s.pkg} (${s.file}) · ${Date.now() - started} ms · ${check.complete ? 'COMPLETE' : 'INCOMPLETE: ' + check.issues.join('; ')}`);
    for (const i of e.items) console.log(`   ${i.quantity} x ${i.name}  ₹${i.price}  [${i.category ?? '?'}]`);
    console.log(`   item total ₹${e.itemTotal} · stated count ${e.statedItemCount} · final ₹${e.finalAmount}\n`);
  } catch (err) {
    console.log(`${s.pkg} (${s.file}) · ERROR ${(err as Error).message}\n`);
  }
  await new Promise((r) => setTimeout(r, PAUSE_MS));
}
