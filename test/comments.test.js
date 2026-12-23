const {test,after} = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/comments');
const originalFetch = global.fetch;
after(() => {global.fetch=originalFetch;});
const response = () => ({headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(v){this.body=v;return this}});

test('comments load, validate and post as shared records', async () => {
  process.env.SUPABASE_URL='https://test.invalid'; process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';
  let saved=[];
  global.fetch=async (url,opts={}) => {
    const path=new URL(url).pathname;
    const value=path.endsWith('/arcade_limit_attempt') ? true : opts.method==='POST' ? (saved.push(JSON.parse(opts.body)),[saved.at(-1)]) : [...saved].reverse();
    return {ok:true,status:200,json:async()=>value};
  };
  const headers={origin:'https://arcade.test',host:'arcade.test','x-vercel-forwarded-for':'127.0.0.1'};
  let res=response();
  await handler({method:'POST',headers,body:{body:'  Hello   arcade  '}},res);
  assert.equal(res.code,201); assert.equal(saved[0].body,'Hello arcade');
  res=response(); await handler({method:'GET',headers},res);
  assert.equal(res.body.comments[0].body,'Hello arcade');
  res=response(); await handler({method:'POST',headers,body:{body:'x'.repeat(101)}},res);
  assert.equal(res.code,400); assert.equal(saved.length,1);
  res=response(); await handler({method:'POST',headers:{...headers,origin:'https://other.test'},body:{body:'bad'}},res);
  assert.equal(res.code,403); assert.equal(saved.length,1);
});
