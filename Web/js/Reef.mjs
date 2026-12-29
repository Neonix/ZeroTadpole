// Local, fictional nursery. No network, currency or combat effects.
export const reefKey='zt-reef-v1';
export const words={
 fr:['Mon récif','Planter ici','Plus tard','Nage au large pour capter une lueur','Ramène la lueur au récif','Ton récif abrite maintenant des poissons !','Retrouver mon récif','Fermer','Tu as retrouvé ton récif !','Sur ce navigateur','Sauvegarde indisponible','Choisis un endroit pour ton récif'],
 en:['My reef','Plant here','Later','Swim out to gather a light','Bring the light back to the reef','Your reef now shelters fish!','Find my reef','Close','You found your reef!','On this browser','Saving unavailable','Pick a spot for your reef'],
 es:['Mi arrecife','Plantar aquí','Más tarde','Nada mar adentro para recoger una luz','Devuelve la luz al arrecife','¡Tu arrecife ya da refugio a los peces!','Buscar mi arrecife','Cerrar','¡Encontraste tu arrecife!','En este navegador','No se puede guardar','Elige un lugar para tu arrecife'],
 pt:['O meu recife','Plantar aqui','Mais tarde','Nada para longe para recolher uma luz','Leva a luz de volta ao recife','O teu recife já abriga peixes!','Encontrar o meu recife','Fechar','Encontraste o teu recife!','Neste navegador','Não foi possível guardar','Escolhe um lugar para o recife']
};
const valid=n=>Number.isFinite(n)&&Math.abs(n)<1e8;
export function restore(raw){
 try{
  const {x,y,stage,color}=JSON.parse(raw);
  if(valid(x)&&valid(y)&&Number.isInteger(stage)&&stage>=0&&stage<=3&&['amber','lagoon'].includes(color))
   return {x,y,stage,color};
 }catch{}
 return null;
}
export function nursery(win){
 let reef=null,canSave=true,carrying=false,active=false,arrived=false,previous=null;
 try{reef=restore(win.localStorage.getItem(reefKey));}catch{canSave=false;}
 function save(){
  try{win.localStorage.setItem(reefKey,JSON.stringify(reef));canSave=true;}catch{canSave=false;}
 }
 return {
  get reef(){return reef;},get active(){return active;},get saved(){return canSave;},
  get prompt(){return !reef?11:arrived?8:reef.stage===3?6:carrying?4:3;},
  start(){active=true;carrying=arrived=false;previous=null;},
  stop(){active=false;previous=null;carrying=false;},
  pause(){previous=null;},
  plant(p,color){
   if(!active||reef||!valid(p?.x)||!valid(p?.y))return;
   reef={x:p.x,y:p.y,stage:0,color:color==='amber'?'amber':'lagoon'};
   previous={x:p.x,y:p.y};save();
  },
  step(p){
   if(!active||!reef||arrived||!valid(p.x)||!valid(p.y))return false;
   const d=Math.hypot(p.x-reef.x,p.y-reef.y);
   const moved=previous&&Math.hypot(p.x-previous.x,p.y-previous.y);
   previous={x:p.x,y:p.y};
   if(reef.stage===3){if(d<=30){arrived=true;return true;}return false;}
   if(moved>20){const was=carrying;carrying=false;return was;}
   if(!moved)return false;
   if(!carrying&&d>=90+reef.stage*25){carrying=true;return true;}
   if(carrying&&d<=26){
    reef.stage++;carrying=false;save();
    if(reef.stage===3){arrived=true;return 'grown';}
    return true;
   }
   return false;
  },
  draw(ctx,p,time,still){
   if(!reef)return;
   const dx=reef.x-p.x,dy=reef.y-p.y,d=Math.hypot(dx,dy);
   const tint=reef.color==='amber'?'#ffbe68':'#66eee0';
   const t=still?0:time/1000;
   ctx.save();
   if(active&&!arrived){
    ctx.save();ctx.translate(p.x,p.y);
    if(carrying){ctx.fillStyle='#fff4a1';ctx.beginPath();ctx.arc(0,-13,3,0,Math.PI*2);ctx.fill();}
    const back=carrying||reef.stage===3;
    ctx.rotate(d<1?0:Math.atan2(dy,dx)+(back?0:Math.PI));
    ctx.strokeStyle=back?'#fff4a1':tint;ctx.lineWidth=2;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(21,-4);ctx.lineTo(26,0);ctx.lineTo(21,4);ctx.stroke();ctx.restore();
   }
   const m=ctx.getTransform(),sx=m.a*reef.x+m.e,sy=m.d*reef.y+m.f;
   if(sx< -150||sy< -150||sx>ctx.canvas.width+150||sy>ctx.canvas.height+150){ctx.restore();return;}
   ctx.translate(reef.x,reef.y);
   if(active&&!arrived){
    ctx.lineWidth=1;ctx.strokeStyle=carrying||reef.stage===3?'#fff4a1aa':tint+'70';
    ctx.beginPath();ctx.arc(0,0,reef.stage===3?30:carrying?26:90+25*reef.stage,0,Math.PI*2);ctx.stroke();
   }
   ctx.translate(0,15);
   const glow=ctx.createRadialGradient(0,-10,1,0,-10,45);
   glow.addColorStop(0,tint+'50');glow.addColorStop(1,tint+'00');
   ctx.fillStyle=glow;ctx.fillRect(-46,-56,92,92);
   for(const [x,y,w,h,c] of [[0,1,27,7,'#132c40'],[-9,-1,13,6,'#285563'],[10,0,11,5,'#3e7173']]){
    ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();
   }
   ctx.lineCap='round';
   function branch(x,y,a,len,depth){
    const u=x+Math.sin(a)*len,v=y-Math.cos(a)*len;
    ctx.lineWidth=1.2+depth;ctx.strokeStyle=depth>1?'#de766e':depth?'#ffa68b':tint;
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x,y-len*.45,u,v);ctx.stroke();
    if(depth){branch(u,v,a-.53,len*.73,depth-1);branch(u,v,a+.59,len*.78,depth-1);}
    else{ctx.fillStyle='#fff6ce';ctx.beginPath();ctx.arc(u,v,1.25,0,Math.PI*2);ctx.fill();}
   }
   branch(0,-2,0,9+reef.stage,reef.stage+1);
   if(reef.stage>0)for(const s of [-1,1])branch(s*13,-2,s*.5,7,reef.stage);
   if(reef.stage===3)for(let i=0;i<3;i++){
    const a=t*.82+i*2.1;ctx.save();ctx.translate(Math.cos(a)*34,-19+Math.sin(a)*11-i*4);
    ctx.scale(Math.sin(a)>0?-1:1,1);ctx.fillStyle=i===1?'#ffd590':tint;
    ctx.beginPath();ctx.ellipse(0,0,4,2,0,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.moveTo(-3,0);ctx.lineTo(-7,-2);ctx.lineTo(-7,2);ctx.fill();
    ctx.fillStyle='#103047';ctx.fillRect(1,-1,1.3,1.3);ctx.restore();
   }
   ctx.restore();
  }
 };
}
