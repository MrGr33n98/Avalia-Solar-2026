import test from 'node:test';
import assert from 'node:assert/strict';
import { policy, budgetFor, checkBudget } from './bundle-budget.mjs';

test('19 public surfaces have explicit tiered limits', () => {
  assert.equal(Object.keys(policy.surfaces).length, 19);
  assert.equal(budgetFor('categories'), 150 * 1024);
  assert.equal(budgetFor('products'), 150 * 1024);
  assert.equal(budgetFor('product'), 150 * 1024);
  assert.equal(budgetFor('product-compare'), 150 * 1024);
  assert.equal(budgetFor('compare'), 180 * 1024);
  assert.equal(budgetFor('market-radar'), 200 * 1024);
  assert.equal(budgetFor('storefront'), 256 * 1024);
  assert.equal(budgetFor('enterprise-analytics'), 256 * 1024);
  assert.equal(budgetFor('new-widget'), 180 * 1024);
  assert.equal(budgetFor('toString'), 180 * 1024);
});

test('120 KiB warns without blocking; hard limit remains enforced', () => {
  assert.equal(checkBudget('categories', 120 * 1024).warning, false);
  assert.equal(checkBudget('categories', 122961).warning, true);
  for (const id of Object.keys(policy.surfaces)) {
    const limit = budgetFor(id);
    assert.equal(checkBudget(id, limit).limit, limit);
    assert.throws(() => checkBudget(id, limit + 1), /Bundle budget exceeded/);
  }
  assert.throws(() => checkBudget('compare', -1), /Invalid gzip/);
});
