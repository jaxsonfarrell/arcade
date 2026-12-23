const crypto = require('node:crypto');

async function db(path, options = {}) {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!base || !key) throw new Error('Database is not configured');
  const response = await fetch(`${base.replace(/\/$/, '')}/rest/v1/${path}`, {
    ...options,
    headers: {apikey:key, ...(key.startsWith('sb_secret_') ? {} : {Authorization:`Bearer ${key}`}), 'Content-Type':'application/json', ...(options.headers || {})},
  });
  if (!response.ok) throw new Error(`Database request failed: ${response.status}`);
  return response.status === 204 || options.headers?.Prefer === 'return=minimal' ? null : response.json();
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const rows = await db('arcade_comments?select=id,body,created_at&order=created_at.desc,id.desc&limit=50');
      return res.status(200).json({comments:rows.reverse()});
    }
    if (req.method !== 'POST') return res.status(405).json({error:'Method not allowed.'});
    let origin;
    try { origin = new URL(req.headers.origin).host; } catch { return res.status(403).json({error:'Invalid request.'}); }
    if (origin !== req.headers.host) return res.status(403).json({error:'Invalid request.'});
    const body = typeof req.body?.body === 'string' ? req.body.body.trim().replace(/\s+/g, ' ') : '';
    if (!body || body.length > 100) return res.status(400).json({error:'Comments must be 1–100 characters.'});
    const ip = String(req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
    const key = `comment:${crypto.createHash('sha256').update(ip).digest('hex')}`;
    const allowed = await db('rpc/arcade_limit_attempt', {method:'POST',body:JSON.stringify({limit_key:key})});
    if (!allowed) return res.status(429).json({error:'Too many comments. Please try again later.'});
    const rows = await db('arcade_comments', {method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({body})});
    return res.status(201).json({comment:rows[0]});
  } catch (error) {
    console.error('Comments request failed:', error.message);
    return res.status(503).json({error:'Comments are temporarily unavailable.'});
  }
};
