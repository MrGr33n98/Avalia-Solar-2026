import fs from 'node:fs';

export const policy = JSON.parse(fs.readFileSync(new URL('./bundle-budgets.json', import.meta.url), 'utf8'));
const valid = (value) => Number.isSafeInteger(value) && value >= policy.warningKiB && value <= policy.maxKiB;
if (policy.warningKiB !== 120 || policy.maxKiB !== 256 || !valid(policy.defaultKiB) || !Object.values(policy.surfaces).every(valid)) {
  throw new Error('Invalid MCP UI bundle budget policy');
}

export function budgetFor(id) {
  return (Object.hasOwn(policy.surfaces, id) ? policy.surfaces[id] : policy.defaultKiB) * 1024;
}

export function checkBudget(id, gzipBytes) {
  if (!Number.isSafeInteger(gzipBytes) || gzipBytes < 0) throw new Error('Invalid gzip byte count');
  const limit = budgetFor(id);
  if (gzipBytes > limit) throw new Error(`Bundle budget exceeded for ${id}: ${gzipBytes} B gzip > ${limit} B limit`);
  return { limit, warning: gzipBytes > policy.warningKiB * 1024 };
}
