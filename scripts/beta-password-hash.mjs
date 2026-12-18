// Prints the hash to paste into src/beta/gate.ts (BETA_PASSWORD_HASH) when you want a new beta password.
// Usage: node scripts/beta-password-hash.mjs "NewPassword"
import { createHash } from 'node:crypto';
const pw = process.argv[2];
if (!pw) { console.error('Usage: node scripts/beta-password-hash.mjs "NewPassword"'); process.exit(1); }
const hash = createHash('sha256').update(`spikeline-beta:v1:${pw}`).digest('hex');
console.log(`BETA_PASSWORD_HASH = '${hash}'`);
console.log(`Also update the unlock marker in e2e/unlocked.ts to: ${hash.slice(0, 16)}`);
