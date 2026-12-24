module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({error:'Method not allowed.'});
  try {
    const base = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
    if (!base || !key) throw new Error('Database is not configured');
    const url = `${base.replace(/\/$/, '')}/rest/v1/zombe_scores?select=highest_wave,player:arcade_players(username)&order=highest_wave.desc,updated_at.asc&limit=20`;
    const response = await fetch(url, {headers:{apikey:key, ...(key.startsWith('sb_secret_') ? {} : {Authorization:`Bearer ${key}`})}});
    if (!response.ok) throw new Error(`Database request failed: ${response.status}`);
    const rows = await response.json();
    const scores = rows.filter(row => row.player && typeof row.player.username === 'string').map(row => ({name:row.player.username,wave:row.highest_wave}));
    return res.status(200).json({scores});
  } catch (error) {
    console.error('Scoreboard request failed:',error.message);
    return res.status(503).json({error:'Scoreboard is temporarily unavailable.'});
  }
};
