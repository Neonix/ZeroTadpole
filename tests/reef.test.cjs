const test=require('node:test'),assert=require('node:assert/strict');
test('reef grows on three separate excursions and survives reopening',async()=>{
 const {nursery,reefKey}=await import('../Web/js/Reef.mjs');
 const data=new Map(),win={localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}};
 const g=nursery(win);g.start();g.plant({x:0,y:0},'amber');
 const swim=x=>g.step({x,y:0});
 for(let i=0;i<3;i++){
  for(let x=0;x<=150;x+=5)swim(x);
  assert.equal(g.prompt,4);assert.equal(g.reef.stage,i);
  for(let x=150;x>=0;x-=5)swim(x);
  assert.equal(g.reef.stage,i+1);
 }
 assert.equal(g.prompt,8);assert.ok(data.has(reefKey));
 const next=nursery(win);assert.deepEqual(next.reef,{x:0,y:0,color:'amber',stage:3});
 next.start();assert.equal(next.prompt,6);next.plant({x:99,y:100},'lagoon');assert.equal(next.reef.x,0);
 next.step({x:0,y:0});assert.equal(next.prompt,8);
});
test('invalid saves, blocked storage and position jumps never award growth',async()=>{
 const {restore,nursery}=await import('../Web/js/Reef.mjs');
 for(const raw of ['null','{}','bad','{"x":0,"y":1,"color":"amber","stage":4}'])assert.equal(restore(raw),null);
 const g=nursery({get localStorage(){throw Error('blocked')}});
 g.start();g.plant({x:0,y:0});assert.equal(g.saved,false);
 for(const x of [1000,0,10,20,30,40,50,60,70,80,90,0])g.step({x,y:0});
 assert.equal(g.reef.stage,0);g.stop();assert.equal(g.active,false);
});
