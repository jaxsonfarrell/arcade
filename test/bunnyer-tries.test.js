const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('a collision costs one try and the third restarts level one', () => {
  const source = fs.readFileSync(require.resolve('../bunnyer.js'), 'utf8');
  const elements = new Map(), timers = [];
  const ctx = new Proxy({}, {get:() => () => {},set:() => true});
  const canvas = {width:900,height:650,getContext:() => ctx};
  function element(selector) {
    if (selector === '#game') return canvas;
    if (!elements.has(selector)) elements.set(selector, {textContent:'',classList:{add(){},remove(){}},addEventListener(){}});
    return elements.get(selector);
  }
  const context = {document:{querySelector:element},window:{addEventListener(){}},requestAnimationFrame(){},setTimeout(fn,delay){timers.push({fn,delay});return timers.length},clearTimeout(){},Math};
  vm.createContext(context);
  vm.runInContext(source,context);
  vm.runInContext("running=true;level=3;score=55;bunny.x=100;bunny.y=550;hazards=[{x:100,y:550,w:50,h:35,s:0}];logs=[];",context);
  vm.runInContext('update(0);update(0);',context);
  assert.equal(vm.runInContext('lives',context),2);
  assert.equal(elements.get('#lives').textContent,2);
  vm.runInContext('hazards=[];bunny.x=0;bunny.y=0;targetHome=4;update(0);',context);
  assert.equal(vm.runInContext('lives',context),1);
  vm.runInContext('hit();',context);
  assert.equal(vm.runInContext('lives',context),0);
  assert.equal(vm.runInContext('running',context),false);
  for (const timer of timers.filter(t => t.delay === 1200)) timer.fn();
  assert.equal(vm.runInContext('lives',context),3);
  assert.equal(vm.runInContext('level',context),1);
  assert.equal(vm.runInContext('score',context),0);
  assert.equal(vm.runInContext('running',context),true);
  vm.runInContext('lives=1;level=1;bunny.x=0;bunny.y=0;targetHome=0;hazards=[];logs=[];update(0);update(0);',context);
  assert.equal(vm.runInContext('level',context),2);
  assert.equal(vm.runInContext('lives',context),4);
  assert.equal(elements.get('#lives').textContent,4);
  vm.runInContext('running=true;level=5;lives=2;bunny.x=0;bunny.y=0;targetHome=0;update(0);',context);
  assert.equal(vm.runInContext('lives',context),2);
});
