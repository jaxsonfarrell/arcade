const crypto = require('node:crypto');
const { hashPassword, verifyPassword, verifyLegacy, sha256 } = require('../lib/password');

const COOKIE = 'arcade_session';
const json = (res, status, body) => res.status(status).json(body);
async function database(path, options = {}) {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!base || !key) throw new Error('Database is not configured');
  const response = await fetch(`${base.replace(/\/$/, '')}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: key, ...(key.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${key}` }), 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  if (!response.ok) throw new Error(`Database request failed: ${response.status}`);
  if (response.status === 204 || options.headers?.Prefer === 'return=minimal') return null;
  return response.json();
}
function sessionToken(req) {
  const match = String(req.headers.cookie || '').match(/(?:^|;\s*)arcade_session=([a-f0-9]{64})(?:;|$)/);
  return match ? match[1] : null;
}
async function currentPlayer(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const rows = await database(`arcade_login_sessions?token_hash=eq.${sha256(token)}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=player_id`);
  if (!rows.length) return null;
  const players = await database(`arcade_players?id=eq.${rows[0].player_id}&select=id,username,is_owner,history`);
  return players[0] || null;
}
function checkOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}
async function allowLogin(req, username) {
  const ip = String(req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  for (const key of [`ip:${sha256(ip)}`, `user:${sha256(username.toLowerCase())}`]) {
    const allowed = await database('rpc/arcade_limit_attempt', { method: 'POST', body: JSON.stringify({ limit_key: key }) });
    if (!allowed) return false;
  }
  return true;
}
async function startSession(res, id) {
  const token = crypto.randomBytes(32).toString('hex');
  await database('arcade_login_sessions', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ token_hash: sha256(token), player_id: id, expires_at: new Date(Date.now() + 30 * 86400000).toISOString() }) });
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`);
}
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const player = await currentPlayer(req);
      return json(res, 200, player ? { signedIn: true, username: player.username, isOwner: player.is_owner, history: player.history } : { signedIn: false });
    }
    if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' });
    if (!checkOrigin(req)) return json(res, 403, { error: 'Invalid request.' });
    const body = req.body || {};
    if (body.action === 'zombe-score') {
      if (!Number.isInteger(body.wave) || body.wave < 1 || body.wave > 20) return json(res, 400, { error: 'Invalid wave.' });
      const player = await currentPlayer(req);
      if (!player) return json(res, 401, { error: 'Sign in to save your score.' });
      await database('rpc/zombe_record_wave', { method: 'POST', body: JSON.stringify({ target_player: player.id, reached_wave: body.wave }) });
      return json(res, 200, { ok: true });
    }
    if (body.action === 'visit') {
      const player = await currentPlayer(req);
      if (!player) return json(res, 401, { error: 'Sign in to save history.' });
      if (!['zombe','bunnyer','mimmerre','maze','fat-man','lemonade-stand','ice-cream-shop'].includes(body.game)) return json(res, 400, { error: 'Unknown game.' });
      await database('rpc/arcade_record_visit', { method: 'POST', body: JSON.stringify({ target_player: player.id, game_key: body.game }) });
      return json(res, 200, { ok: true });
    }
    if (body.action === 'logout') {
      const token = sessionToken(req);
      if (token) await database(`arcade_login_sessions?token_hash=eq.${sha256(token)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`);
      return json(res, 200, { ok: true });
    }
    if (!['login', 'signup'].includes(body.action)) return json(res, 400, { error: 'Invalid request.' });
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(username) || password.length < (body.action === 'signup' ? 8 : 4) || password.length > 64) return json(res, 400, { error: 'Use a 3–16 character name and a valid password.' });
    const key = username.toLowerCase();
    if (!await allowLogin(req, key)) return json(res, 429, { error: 'Too many attempts. Please try again later.' });
    const players = await database(`arcade_players?username_key=eq.${encodeURIComponent(key)}&select=*`);
    let player = players[0];
    if (body.action === 'signup') {
      if (player) return json(res, 409, { error: 'That name is already in use.' });
      const rows = await database('arcade_players', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ username, username_key: key, password_hash: await hashPassword(password) }) });
      player = rows[0];
    } else {
      if (!player) return json(res, 401, { error: 'Name or password is not right.' });
      let valid = await verifyPassword(password, player.password_hash);
      if (!valid && player.legacy_salt && player.legacy_hash) {
        valid = verifyLegacy(password, player.legacy_salt, player.legacy_hash);
        if (valid) await database(`arcade_players?id=eq.${player.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ password_hash: await hashPassword(password), legacy_salt: null, legacy_hash: null }) });
      }
      if (!valid) return json(res, 401, { error: 'Name or password is not right.' });
    }
    await startSession(res, player.id);
    return json(res, 200, { username: player.username });
  } catch (error) {
    console.error('Account request failed:', error.message);
    return json(res, 503, { error: 'Accounts are temporarily unavailable.' });
  }
};
