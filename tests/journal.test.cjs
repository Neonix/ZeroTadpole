const test=require('node:test'),assert=require('node:assert/strict');
test('journal validates saves, records genuine movement per phase once, without time gating',async()=>{
 const {readProgress,tracker,TOTAL}=await import('../Web/js/FieldJournal.mjs');
 assert.equal(TOTAL,6);
 assert.deepEqual([...readProgress('["reef_dawn","unknown","reef_dawn"]')],['reef_dawn']);
 assert.equal(readProgress('broken').size,0);
 const t=tracker();
 assert.equal(t.sample('reef_dawn',0,0),null);
 assert.equal(t.sample('reef_dawn',0,0),null);
 assert.equal(t.sample('reef_dawn',300,0),null);
 assert.equal(t.sample('reef_dawn',320,0),null);
 assert.equal(t.sample('blue_current',340,0),null);
 assert.equal(t.sample('blue_current',360,0),null);
 assert.equal(t.sample('blue_current',380,0),'blue_current');
 assert.equal(t.sample('blue_current',420,0),null);
 assert.equal(t.seen.size,1);
 t.reset();assert.equal(t.sample('reef_dawn',10,0),null);
 assert.equal(t.sample('reef_dawn',46,0),'reef_dawn');
});
