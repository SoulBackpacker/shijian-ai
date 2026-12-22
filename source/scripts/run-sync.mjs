import { syncCreators } from '../server/sync.mjs';

const args = process.argv.slice(2);
const target = args.length > 0 ? args : null;

console.log(`[sync] Starting sync (${target ? target.join(', ') : 'all creators'})...`);
const summary = await syncCreators(target);
console.log(
  `[sync] Done: checked=${summary.checkedCount}, ok=${summary.okCount}, manual_only=${summary.manualCount}, error=${summary.errorCount}, added=${summary.addedTotal}`
);
for (const row of summary.results) {
  console.log(`  - [${row.status}] ${row.name} (${row.platform}): ${row.message}`);
}
