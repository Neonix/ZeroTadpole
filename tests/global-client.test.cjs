const test=require('node:test'),assert=require('node:assert/strict');
const {normalize,language,vector}=require('../Web/js/GlobalClient.js');
const {action,observation}=require('../agents/policy.cjs');
test('browser locale normalization and defaults are private and age-neutral',()=>{
    assert.equal(language(['ja-JP','fr-CA']),'fr');
    assert.equal(language(['ja-JP']),'en');
    assert.deepEqual(normalize({},['es-MX'],true),{lang:'es',graphics:'auto',motion:true,large:false,contrast:false,chat:false});
    assert.equal(normalize({lang:'xx',graphics:'bad',chat:'true'},['pt-BR'],false).chat,false);
});
test('gamepad deadzone and normalized vector',()=>{
    assert.equal(vector([{connected:true,axes:[.1,.1]}]),null);
    const v=vector([{connected:true,axes:[1,1]}]);
    assert.ok(Math.abs(Math.hypot(v.x,v.y)-1)<1e-9);assert.equal(v.magnitude,1);
    assert.equal(vector([{connected:false,axes:[1,1]}]),null);
});
test('agent permitlist has no chat, purchase, user management or arbitrary commands',()=>{
    for(const type of ['chat','buy','admin','exec','trade'])assert.throws(()=>action({type}));
    assert.throws(()=>action({type:'move',dx:10,dy:0,durationMs:200}));
    assert.throws(()=>action({type:'move',dx:1,dy:0,durationMs:10000}));
    assert.throws(()=>action({type:'observe',secret:'x'}));
    assert.deepEqual(action({type:'move',dx:1,dy:0,durationMs:200}),{type:'move',dx:1,dy:0,durationMs:200});
    const seen=observation({self:{x:0,y:1},phase:'reef_dawn',players:[{email:'not-shared'}],chat:'not-shared'});
    assert.equal('players' in seen,false);assert.equal('chat' in seen,false);
});
