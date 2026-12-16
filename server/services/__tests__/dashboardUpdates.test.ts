import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUpdateCheck } from '../dashboardUpdates.js';

test('only newer successful publications trigger an update and clients share the lookup', async () => {
  let calls = 0;
  const check = createUpdateCheck('owner/dashboard', 10, async () => { calls++; return 11; });
  const result = await Promise.all([check(), check(), check()]);
  assert.equal(calls, 1);
  assert.deepEqual(result, Array(3).fill({ repository: 'owner/dashboard', run: 11 }));
  for (const run of [9, 10]) {
    assert.equal(await createUpdateCheck('owner/dashboard', 10, async () => run)(), null);
  }
});

test('local builds skip GitHub and an outage does not trigger a banner', async () => {
  let calls = 0;
  const offline = async () => { calls++; throw new Error('offline'); };
  assert.equal(await createUpdateCheck('', 0, offline)(), null);
  assert.equal(calls, 0);
  assert.equal(await createUpdateCheck('owner/dashboard', 10, offline)(), null);
  assert.equal(calls, 1);
});
