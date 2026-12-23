const { test } = require('node:test');
const assert = require('node:assert/strict');
const { hashPassword, verifyPassword, verifyLegacy, sha256 } = require('../lib/password');

test('passwords are salted and checked correctly', async () => {
  const first = await hashPassword('a test password');
  const second = await hashPassword('a test password');
  assert.notEqual(first, second);
  assert.equal(await verifyPassword('a test password', first), true);
  assert.equal(await verifyPassword('wrong', first), false);
  assert.equal(await verifyPassword('wrong', 'invalid'), false);
});
test('legacy passwords can be verified without revealing passwords', () => {
  const hash = sha256('legacy-salt:correct');
  assert.equal(verifyLegacy('correct', 'legacy-salt', hash), true);
  assert.equal(verifyLegacy('incorrect', 'legacy-salt', hash), false);
});
