'use strict';
// Transport-neutral contract for a future, explicitly identified AI explorer.
// Do not connect to a public game until the server enforces the agent role.
const allowed = new Set(['observe','idle','move']);
function action(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input) || !allowed.has(input.type)) throw new Error('Unsupported action');
    if (input.type !== 'move') {
        if(Object.keys(input).length!==1)throw new Error('Unexpected fields');
        return {type:input.type};
    }
    if(Object.keys(input).some(k=>!['type','dx','dy','durationMs'].includes(k)))throw new Error('Unexpected fields');
    const {dx,dy,durationMs}=input;
    if(![dx,dy,durationMs].every(Number.isFinite)||Math.hypot(dx,dy)>1||!Number.isInteger(durationMs)||durationMs<100||durationMs>1000)throw new Error('Out of bounds');
    return {type:'move',dx,dy,durationMs};
}
function observation(state){
    if(!state||typeof state!=='object')throw new Error('Invalid observation');
    const {x,y}=state.self||{};
    if(!Number.isFinite(x)||!Number.isFinite(y))throw new Error('Invalid position');
    const phase=typeof state.phase==='string'&&/^[a-z_]{1,40}$/.test(state.phase)?state.phase:null;
    return {actor:'Yuna (AI)',self:{x,y},phase,availableActions:['observe','idle','move']};
}
module.exports={action,observation};
