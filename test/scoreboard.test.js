const {test,after} = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/scoreboard');
const originalFetch = global.fetch;
after(() => {global.fetch=originalFetch;});
const response = () => ({setHeader(){},status(code){this.code=code;return this},json(value){this.body=value;return this}});
test('scoreboard returns only names and highest waves', async () => {
  process.env.SUPABASE_URL='https://test.invalid'; process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';
  global.fetch=async () => ({ok:true,json:async()=>[{highest_wave:12,player:{username:'Player'}},{highest_wave:5,player:{username:'Bunny'}}]});
  const res=response(); await handler({method:'GET'},res);
  assert.equal(res.code,200);
  assert.deepEqual(res.body.scores,[{name:'Player',wave:12},{name:'Bunny',wave:5}]);
});
