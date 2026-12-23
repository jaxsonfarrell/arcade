const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);

function sha256(value) { return crypto.createHash('sha256').update(value).digest('hex'); }
function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const x = Buffer.from(a, 'utf8'), y = Buffer.from(b, 'utf8');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${key.toString('hex')}`;
}
async function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false;
  const [algorithm, salt, expected, extra] = stored.split('$');
  if (algorithm !== 'scrypt' || !/^[0-9a-f]{32}$/.test(salt || '') || !/^[0-9a-f]{128}$/.test(expected || '') || extra !== undefined) return false;
  return same((await scrypt(password, salt, 64)).toString('hex'), expected);
}
function verifyLegacy(password, salt, hash) {
  return typeof salt === 'string' && same(sha256(`${salt}:${password}`), hash);
}
module.exports = { hashPassword, verifyPassword, verifyLegacy, sha256 };
