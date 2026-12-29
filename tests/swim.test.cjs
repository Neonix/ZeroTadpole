const test=require('node:test'),assert=require('node:assert/strict');
test('swimming unlocks the choice, skips jumps and respects opt-out',async()=>{
 const {voyage}=await import('../Web/js/FirstSwim.mjs');
 const v=voyage('invalid');
 v.move(0,0);v.move(999,0);v.pause();v.move(0,0);
 assert.equal(v.lights,0);
 for(let i=1;i<=90;i++)v.move(3*i,0);
 assert.equal(v.mode,'choose');assert.equal(v.lights,3);
 for(const mode of ['amber','lagoon','off']){
  v.pick(mode);assert.equal(voyage(v.mode).mode,mode);
 }
 v.pick('swim');assert.equal(v.lights,0);assert.equal(v.mode,'swim');
});
