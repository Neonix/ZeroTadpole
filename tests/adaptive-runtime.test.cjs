const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {create} = require('../Web/js/AdaptiveRuntime.js');

test('selects starting budget from network and device capability', () => {
  assert.equal(create({deviceMemory:2}).profile().name, 'eco');
  assert.equal(create({connection:{effectiveType:'3g'}}).profile().name,'balanced');
  assert.equal(create({connection:{saveData:true}}).profile().particles,35);
  assert.equal(create({hardwareConcurrency:12,deviceMemory:8}).profile().name,'full');
});
test('degrades on sustained overload, recovers slowly and does not exceed hardware ceiling', () => {
  const client = create({});
  for(let i=0;i<8;i++) client.sample(35);
  assert.equal(client.profile().name,'balanced');
  assert.equal(client.consumeChange(),true);
  assert.equal(client.consumeChange(),false);
  for(let i=0;i<8;i++) client.sample(35);
  assert.equal(client.profile().name,'eco');
  for(let i=0;i<179;i++) client.sample(5);
  assert.equal(client.profile().name,'eco');
  client.sample(5);
  assert.equal(client.profile().name,'balanced');
  const low = create({hardwareConcurrency:2});
  for(let i=0;i<400;i++) low.sample(5);
  assert.equal(low.profile().name,'eco');
});
test('render and UI budgets and live network hints', () => {
  const connection={effectiveType:'4g'};
  const doc={hidden:false,documentElement:{dataset:{}}};
  const client=create({connection},doc);
  assert.equal(client.shouldDraw(0),true);
  assert.equal(client.shouldDraw(10),false);
  assert.equal(client.shouldDraw(34),true);
  assert.equal(client.shouldUpdateUI(0),true);
  assert.equal(client.shouldUpdateUI(15),false);
  doc.hidden=true;
  assert.equal(client.shouldDraw(1000),false);
  assert.equal(client.shouldUpdateUI(1000),false);
  connection.effectiveType='2g';
  assert.equal(client.movementInterval(true),120);
  assert.equal(client.keepAliveInterval(),300);
  connection.effectiveType='4g';
  assert.equal(client.movementInterval(true),50);
});
test('phase validates color and uses text, never raw markup', () => {
  const element={textContent:'',hidden:true};
  const client=create({}, {documentElement:{dataset:{}},getElementById:()=>element});
  client.receiveWorldPhase({hue:900,name:'bad'});
  assert.equal(client.worldPhase(),null);
  client.receiveWorldPhase({hue:165,name:'Aube du récif',activity:'Eaux tranquilles',endsAt:900});
  assert.equal(client.worldPhase().hue,165);
  assert.equal(element.textContent,'Aube du récif · Eaux tranquilles');
  assert.equal(element.hidden,false);
});
test('core manifest has actual assets in expected order, optional UI outside critical path', () => {
  const web=path.join(__dirname,'../Web');
  const html=fs.readFileSync(path.join(web,'index.html'),'utf8');
  const scripts=[...html.matchAll(/<script defer data-zt-core src="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(scripts.length,Number(html.match(/total: (\d+)/)[1]));
  assert.match(scripts[0],/AdaptiveRuntime/);
  assert.match(scripts.at(-1),/game\.js/);
  assert.equal(scripts.some(s=>s.includes('GameUI.js')),false);
  scripts.forEach(s=>assert.ok(fs.existsSync(path.join(web,s.split('?')[0].slice(1)))));
  assert.equal(/fonts\.googleapis\.com/.test(html),false);
  assert.match(html,/boot-retry/);
  assert.match(html,/zt-local-ready/);
});
