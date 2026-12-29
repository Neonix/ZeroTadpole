import {nursery,words} from './Reef.mjs?v=1';
// Cosmetic encounter. Never sends actions or changes combat, rewards or score.
const key='zt-first-swim-v1';
const copy={
 fr:['Nage pour réveiller trois lueurs','Glisse le joystick','Flèches ou clic maintenu','Quelle lueur veux-tu garder ?','Lagon','Ambre','Passer','Ton sillage brille ! Dans la mer, certains êtres vivants produisent de la lumière par réaction chimique.','Mon sillage','Sans lumière','Rejouer','Continuer'],
 en:['Swim to awaken three lights','Drag the joystick','Arrow keys or hold click','Which glow will you keep?','Lagoon','Amber','Skip','Your wake glows! In the ocean, some organisms make light through a chemical reaction.','My wake','No glow','Replay','Continue'],
 es:['Nada para despertar tres luces','Mueve el joystick','Flechas o clic sostenido','¿Qué luz quieres conservar?','Laguna','Ámbar','Omitir','¡Tu estela brilla! En el mar, algunos seres vivos producen luz mediante una reacción química.','Mi estela','Sin luz','Repetir','Continuar'],
 pt:['Nada para despertar três luzes','Move o joystick','Setas ou clique prolongado','Que luz queres guardar?','Lagoa','Âmbar','Saltar','O teu rasto brilha! No mar, alguns seres vivos produzem luz através de uma reação química.','O meu rasto','Sem luz','Repetir','Continuar']
};
export function voyage(saved){
 let mode=['lagoon','amber','off'].includes(saved)?saved:'swim',distance=0,last=null;
 return {
  get mode(){return mode;},get lights(){return Math.floor(distance/90);},
  pause(){last=null;},
  pick(value){
   if(!['lagoon','amber','off','swim'].includes(value))return;
   mode=value;distance=0;last=null;
  },
  move(x,y){
   if(mode!=='swim'||!Number.isFinite(x)||!Number.isFinite(y)){last=null;return;}
   const d=last?Math.hypot(x-last.x,y-last.y):0;
   last={x,y};
   if(d>20)return;
   distance=Math.min(270,distance+d);
   if(distance>=270)mode='choose';
  }
 };
}
export function mount(win){
 const doc=win.document,garden=nursery(win);
 let grown=false;
 let saved;try{saved=win.localStorage.getItem(key);}catch{}
 const trip=voyage(saved),card=doc.createElement('section'),menu=doc.createElement('section');
 card.id='first-swim';card.setAttribute('aria-live','polite');
 menu.id='wake-settings';
 doc.getElementById('game-ui').append(card);
 doc.getElementById('zt-preferences').before(menu);
 let lang,detail=false,trail=[],burst=0,shown=-1;
 const labels=()=>copy[lang]||copy.en;
 function button(parent,label,fn,type){
  const b=doc.createElement('button');b.type='button';b.textContent=label;
  if(type){b.dataset.wake=type;if(type!=='reef'&&type!=='plant')b.setAttribute('aria-pressed',String(type===trip.mode));}
  b.onclick=e=>{e.stopPropagation();fn();b.blur();};parent.append(b);
 }
 function pick(value,fromMenu=false){
  garden.stop();trip.pick(value);trail=[];detail=!fromMenu&&value!=='off';burst=performance.now();
  try{if(value==='swim')win.localStorage.removeItem(key);else win.localStorage.setItem(key,value);}catch{}
  render();
 }
 function render(){
  const t=labels(),mode=trip.mode;
  const r=words[lang]||words.en;
  const active=mode==='swim'||mode==='choose'||detail||garden.active;
  doc.documentElement.classList.toggle('zt-swimming',active);
  card.hidden=!active;card.replaceChildren();menu.replaceChildren();
  const heading=doc.createElement('h3');heading.textContent=t[8];menu.append(heading);
  for(const [type,i] of [['lagoon',4],['amber',5],['off',9],['swim',10]])button(menu,t[i],()=>pick(type,true),type);
  function begin(){
   detail=false;grown=false;garden.start();
   doc.querySelector('#menu-panel:not(.hidden) .panel-close')?.click();
   render();
  }
  if(mode!=='swim'&&mode!=='choose')button(menu,garden.reef?r[6]:r[0],begin,'reef');
  shown=trip.lights;
  if(!active)return;
  const line=doc.createElement('strong');card.append(line);
  if(garden.active){
   line.textContent=(grown?r[5]:r[garden.prompt])+(garden.reef?' · '+garden.reef.stage+'/3':'');
   if(!garden.reef)button(card,r[1],()=>{garden.plant(win.app?.model?.userTadpole,mode);render();},'plant');
   else {
    const status=doc.createElement('span');status.textContent=r[garden.saved?9:10];card.append(status);
   }
   button(card,r[garden.reef?7:2],()=>{garden.stop();render();});
   return;
  }
  if(mode==='swim'){
   line.textContent=t[0]+' · '+shown+'/3';
   const hint=doc.createElement('span');hint.textContent=win.matchMedia('(pointer:coarse)').matches?t[1]:t[2];card.append(hint);
  }else if(mode==='choose'){
   line.textContent=t[3];
   button(card,t[4],()=>pick('lagoon'),'lagoon');button(card,t[5],()=>pick('amber'),'amber');
  }else{
   line.textContent=t[7];button(card,t[11],()=>{detail=false;render();});button(card,garden.reef?r[6]:r[0],begin,'reef');return;
  }
  button(card,t[6],()=>pick('off'));
 }
 function refresh(){lang=doc.documentElement.lang;render();}
 refresh();
 new win.MutationObserver(()=>{if(lang!==doc.documentElement.lang)refresh();}).observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
 function update(p,paused){
  if(paused||doc.hidden){trip.pause();garden.pause();trail=[];return;}
  trip.move(p.x,p.y);
  const change=garden.step(p);
  if(change){grown=change==='grown';render();}
  if(shown!==trip.lights){burst=performance.now();render();}
  if(trip.mode==='off')return;
  const last=trail[trail.length-1];
  if(last&&Math.hypot(last.x-p.x,last.y-p.y)>30)trail=[];
  if(!last||!trail.length||Math.hypot(last.x-p.x,last.y-p.y)>2){
   trail.push({x:p.x,y:p.y,time:performance.now()});
   if(trail.length>30)trail.shift();
  }
 }
 function draw(ctx,p){
  garden.draw(ctx,p,performance.now(),doc.documentElement.dataset.ztMotion==='true');
  if(trip.mode==='off')return;
  const now=performance.now(),still=doc.documentElement.dataset.ztMotion==='true';
  const color=trip.mode==='amber'?'#ffbf58':'#5df7ee';
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  if(!still)for(let i=0;i<trail.length;i++){
   const dot=trail[i],life=1-(now-dot.time)/1100;
   if(life<=0)continue;
   ctx.globalAlpha=.42*life;ctx.fillStyle=color;
   ctx.beginPath();ctx.arc(dot.x,dot.y+Math.sin(i*3.7)*2,1.9*life,0,Math.PI*2);ctx.fill();
  }
  ctx.translate(p.x,p.y);
  const n=trip.mode==='swim'||trip.mode==='choose'?trip.lights:1;
  const glow=ctx.createRadialGradient(0,0,0,0,0,23);
  glow.addColorStop(0,color);glow.addColorStop(1,color+'00');
  ctx.globalAlpha=.23;ctx.fillStyle=glow;ctx.fillRect(-23,-23,46,46);
  for(let i=0;i<n;i++){
   const a=(still?0:now/1600)+i*2*Math.PI/n;
   ctx.globalAlpha=.9;ctx.fillStyle=color;ctx.beginPath();
   ctx.arc(Math.cos(a)*15,Math.sin(a)*15,2,0,Math.PI*2);ctx.fill();
  }
  const f=(now-burst)/850;
  if(burst&&!still&&f<1){
   ctx.strokeStyle=color;ctx.globalAlpha=(1-f)*.7;ctx.lineWidth=1.2;
   ctx.beginPath();ctx.arc(0,0,12+f*58,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
 }
 return {update,draw,get active(){return !card.hidden;}};
}
