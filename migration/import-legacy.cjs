// Supply the legacy account and progress records over stdin. Never commit them.
// Example input: {"accounts":[...],"progress":[...]}
// The Supabase URL and service role key must be provided via environment variables.
const { stdin, stderr, stdout, exit } = require('node:process');

async function main() {
  let input = '';
  for await (const part of stdin) {
    input += part;
    if (input.length > 2_000_000) throw new Error('Input is too large.');
  }
  const data = JSON.parse(input);
  if (!Array.isArray(data.accounts) || !Array.isArray(data.progress)) throw new Error('Invalid migration input.');
  const progress = new Map(data.progress.map(row => [String(row.user_id), row]));
  const records = data.accounts.map(account => {
    if (!Number.isSafeInteger(account.id) || !/^[a-zA-Z0-9_]{3,16}$/.test(account.username) || typeof account.password_salt !== 'string' || !/^[a-f0-9]{64}$/.test(account.password_hash)) throw new Error('Invalid legacy account.');
    const saved = progress.get(String(account.id));
    const history = saved ? JSON.parse(saved.progress) : {};
    if (!history || typeof history !== 'object' || Array.isArray(history)) throw new Error('Invalid legacy history.');
    return {id:account.id,username:account.username,password_salt:account.password_salt,password_hash:account.password_hash,history};
  });
  if (new Set(records.map(row => row.username.toLowerCase())).size !== records.length) throw new Error('Conflicting usernames.');
  if ([...progress.keys()].some(id => !records.some(row => String(row.id) === id))) throw new Error('History has no matching account.');
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Supabase server credentials are missing.');
  const headers = {'Content-Type':'application/json',apikey:key};
  if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`;
  const response = await fetch(`${url.replace(/\/$/,'')}/rest/v1/rpc/arcade_import_legacy`,{method:'POST',headers,body:JSON.stringify({records})});
  if (!response.ok) throw new Error(`Import failed with status ${response.status}.`);
  stdout.write(`Imported ${await response.json()} accounts.\n`);
}
main().catch(error => { stderr.write(`${error.message}\n`); exit(1); });
