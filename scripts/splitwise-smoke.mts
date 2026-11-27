// Phase 0 check: verifies the Splitwise API key works and a by-shares expense can be created.
// 1st run (no group_id in config.yml): lists your groups + member ids.
// 2nd run (group_id set): creates a ₹1 expense owed only by you — no effect on anyone's balance.
// Usage: npm run splitwise:smoke
import { readFileSync, existsSync } from 'node:fs';
import { parse } from 'yaml';
import { createSplitwiseClient } from '../src/splitwise/client.ts';

if (!existsSync('config.yml')) {
  console.error('config.yml not found. Copy config.example.yml to config.yml and fill in splitwise.api_key.');
  process.exit(1);
}
const { splitwise } = parse(readFileSync('config.yml', 'utf8'));
const sw = createSplitwiseClient(splitwise.api_key);

const me = await sw.getCurrentUser();
console.log(`Authenticated as ${me.first_name} (user id ${me.id})`);

if (!splitwise.group_id) {
  for (const g of await sw.getGroups()) {
    console.log(`\nGroup ${g.id}: ${g.name}`);
    for (const m of g.members) console.log(`  member ${m.id}: ${m.first_name}`);
  }
  console.log('\nSet splitwise.group_id in config.yml and run again to create a test expense.');
} else {
  const id = await sw.createExpense({
    groupId: splitwise.group_id,
    cost: 1,
    description: 'Splitter test - delete me',
    currencyCode: 'INR',
    shares: [{ userId: me.id, paidShare: 1, owedShare: 1 }],
  });
  console.log(`Created test expense ${id} in group ${splitwise.group_id}. Check Splitwise, then delete it.`);
}
