const {test, after} = require('node:test');
const assert = require('node:assert/strict');
const {sha256, verifyPassword} = require('../lib/password');
const handler = require('../api/account');
const originalFetch = global.fetch;
after(() => { global.fetch = originalFetch; });

test('legacy login upgrades its password and retains game history', async () => {
  const player = {id:7,username:'Player',username_key:'player',password_hash:'legacy',legacy_salt:'old-salt',legacy_hash:sha256('old-salt:abcd'),history:{bunnyer:{played:true,lastPlayed:1}},is_owner:false};
  let session, recorded;
  process.env.SUPABASE_URL='https://test.invalid'; process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';
  global.fetch = async (url, options={}) => {
    const route = new URL(url).pathname.split('/').pop();
    const respond = value => ({ok:true,status:200,json:async()=>value});
    if (route === 'arcade_limit_attempt') return respond(true);
    if (route === 'zombe_record_wave') { recorded = JSON.parse(options.body); return {ok:true,status:204}; }
    if (route === 'arcade_players' && options.method === 'PATCH') { Object.assign(player,JSON.parse(options.body)); return {ok:true,status:204}; }
    if (route === 'arcade_players') return respond([player]);
    if (route === 'arcade_login_sessions' && options.method === 'POST') { session=JSON.parse(options.body); return {ok:true,status:204}; }
    if (route === 'arcade_login_sessions') return respond([session]);
    throw new Error('Unexpected request');
  };
  function response() { return {headers:{},setHeader(k,v){this.headers[k]=v},status(s){this.code=s;return this},json(v){this.body=v;return this}}; }
  const login = response();
  await handler({method:'POST',headers:{origin:'https://arcade.test',host:'arcade.test','x-vercel-forwarded-for':'127.0.0.1'},body:{action:'login',username:'Player',password:'abcd'}}, login);
  assert.equal(login.code,200);
  assert.equal(player.legacy_hash,null);
  assert.equal(await verifyPassword('abcd',player.password_hash),true);
  assert.ok(login.headers['Set-Cookie'].includes('HttpOnly; Secure; SameSite=Lax'));
  const account = response();
  await handler({method:'GET',headers:{cookie:login.headers['Set-Cookie']}},account);
  assert.equal(account.body.history.bunnyer.played,true);
  assert.equal(account.body.username,'Player');
  const score = response();
  await handler({method:'POST',headers:{origin:'https://arcade.test',host:'arcade.test',cookie:login.headers['Set-Cookie']},body:{action:'zombe-score',wave:8}},score);
  assert.equal(score.code,200);
  assert.deepEqual(recorded,{target_player:7,reached_wave:8});
  const invalid = response();
  await handler({method:'POST',headers:{origin:'https://arcade.test',host:'arcade.test',cookie:login.headers['Set-Cookie']},body:{action:'zombe-score',wave:21}},invalid);
  assert.equal(invalid.code,400);
  const anonymous = response();
  await handler({method:'POST',headers:{origin:'https://arcade.test',host:'arcade.test'},body:{action:'zombe-score',wave:8}},anonymous);
  assert.equal(anonymous.code,401);
  const wrong = response();
  await handler({method:'POST',headers:{origin:'https://arcade.test',host:'arcade.test','x-vercel-forwarded-for':'127.0.0.1'},body:{action:'login',username:'Player',password:'wrong'}},wrong);
  assert.equal(wrong.code,401);
  assert.equal(wrong.headers['Set-Cookie'],undefined);
  const forged = response();
  await handler({method:'POST',headers:{origin:'https://elsewhere.test',host:'arcade.test'},body:{action:'logout'}},forged);
  assert.equal(forged.code,403);
});
