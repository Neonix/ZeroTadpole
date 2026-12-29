// Optional local-only science journal. Game phases are fictional, facts are real.
// Each topic is always readable; exploring a matching phase marks it observed.
const noaa='https://oceanservice.noaa.gov/facts/';
const topics=[
 ['reef_dawn','coral.html',[
 ['Coral is an animal','Many reef-building corals live with microscopic algae that supply nutrients through photosynthesis.'],
 ['Le corail est un animal','De nombreux coraux bâtisseurs de récifs vivent avec des algues microscopiques qui leur fournissent des nutriments grâce à la photosynthèse.'],
 ['El coral es un animal','Muchos corales que forman arrecifes viven con algas microscópicas que les aportan nutrientes mediante la fotosíntesis.'],
 ['O coral é um animal','Muitos corais construtores de recifes vivem com algas microscópicas que lhes fornecem nutrientes pela fotossíntese.']]],
 ['blue_current','tidescurrents.html',[
 ['Ocean currents','Wind, tides and differences in water density can drive ocean currents.'],
 ['Les courants marins','Le vent, les marées et les différences de densité de l’eau peuvent entraîner des courants marins.'],
 ['Las corrientes marinas','El viento, las mareas y las diferencias de densidad del agua pueden impulsar corrientes oceánicas.'],
 ['Correntes oceânicas','O vento, as marés e as diferenças de densidade da água podem impulsionar correntes oceânicas.']]],
 ['plankton_bloom','plankton.html',[
 ['Tiny oxygen producers','Phytoplankton use sunlight for photosynthesis, releasing oxygen and supporting aquatic food webs.'],
 ['De minuscules producteurs d’oxygène','Le phytoplancton utilise la lumière pour la photosynthèse, libère de l’oxygène et nourrit les réseaux alimentaires aquatiques.'],
 ['Pequeños productores de oxígeno','El fitoplancton utiliza la luz para la fotosíntesis, libera oxígeno y sostiene las redes alimentarias acuáticas.'],
 ['Pequenos produtores de oxigénio','O fitoplâncton utiliza a luz na fotossíntese, liberta oxigénio e sustenta redes alimentares aquáticas.']]],
 ['violet_abyss','biolum.html',[
 ['Living light','Some marine organisms produce their own light through chemical reactions. This is bioluminescence.'],
 ['La lumière du vivant','Certains organismes marins produisent leur propre lumière par réaction chimique. C’est la bioluminescence.'],
 ['Luz viva','Algunos organismos marinos producen luz mediante reacciones químicas. Es la bioluminiscencia.'],
 ['Luz viva','Alguns organismos marinhos produzem luz através de reações químicas. É a bioluminescência.']]],
 ['golden_lagoon','coral.html',[
 ['Coral under stress','Stressed corals may lose their symbiotic algae and turn white. Bleaching does not always mean they are dead.'],
 ['Les coraux sous stress','Les coraux stressés peuvent perdre leurs algues symbiotiques et blanchir. Un corail blanchi n’est pas nécessairement mort.'],
 ['Corales bajo estrés','Los corales estresados pueden perder sus algas simbióticas y blanquearse. El blanqueamiento no siempre significa que estén muertos.'],
 ['Corais sob stress','Corais sob stress podem perder as algas simbióticas e branquear. O branqueamento não significa necessariamente que morreram.']]],
 ['midnight_tide','tidescurrents.html',[
 ['The pull of the Moon','The gravitational influence of the Moon and Sun causes ocean tides.'],
 ['L’attraction de la Lune','L’influence gravitationnelle de la Lune et du Soleil provoque les marées océaniques.'],
 ['La atracción de la Luna','La influencia gravitatoria de la Luna y del Sol provoca las mareas oceánicas.'],
 ['A atração da Lua','A influência gravitacional da Lua e do Sol causa as marés oceânicas.']]]
];
const languages=['en','fr','es','pt'];
const ui=[
 ['Field journal','Observations','Observed','Available to read','Explore during the matching world phase to record an observation. All lessons are always readable. Game phases are imaginary, facts are real.','Source (NOAA, English)','Close','New observation'],
 ['Carnet d’exploration','Observations','Observé','À découvrir','Explore pendant la phase correspondante pour noter une observation. Toutes les fiches sont toujours accessibles. Les phases du jeu sont fictives, les faits sont réels.','Source (NOAA, anglais)','Fermer','Nouvelle observation'],
 ['Cuaderno de exploración','Observaciones','Observado','Disponible','Explora durante la fase correspondiente para registrar una observación. Todas las fichas están disponibles. Las fases del juego son ficticias; los hechos son reales.','Fuente (NOAA, inglés)','Cerrar','Nueva observación'],
 ['Diário de exploração','Observações','Observado','Disponível','Explora durante a fase correspondente para registar uma observação. Todas as fichas estão disponíveis. As fases do jogo são fictícias; os factos são reais.','Fonte (NOAA, inglês)','Fechar','Nova observação']
];
const ids=new Set(topics.map(t=>t[0]));
export const TOTAL=topics.length;
export function readProgress(raw){
 try{const list=JSON.parse(raw);return new Set(Array.isArray(list)?list.filter(id=>ids.has(id)):[]);}catch{return new Set();}
}
export function tracker(initial=[]){
 const seen=new Set([...initial].filter(id=>ids.has(id)));let previous=null,distance=0;
 return {seen,reset(){previous=null;distance=0;},sample(phase,x,y){
   if(!ids.has(phase)||!Number.isFinite(x)||!Number.isFinite(y)){this.reset();return null;}
   if(seen.has(phase)){this.reset();return null;}
   if(!previous||previous.phase!==phase){previous={phase,x,y};distance=0;return null;}
   const delta=Math.hypot(x-previous.x,y-previous.y);previous={phase,x,y};
   if(delta>250){distance=0;return null;} // don't count a teleport
   distance+=delta;
   if(distance<35)return null;
   seen.add(phase);this.reset();return phase;
 }};
}
export function mount(win){
 const doc=win.document,button=doc.getElementById('menu-journal'),dialog=doc.getElementById('zt-journal');
 if(!button||!dialog)return null;
 let saved;try{saved=win.localStorage.getItem('zt-journal-v1');}catch{}
 const progress=tracker(readProgress(saved)),lang=()=>Math.max(0,languages.indexOf(win.ZeroClient?.settings().lang));
 const text=(tag,value,cls)=>{const el=doc.createElement(tag);el.textContent=value;if(cls)el.className=cls;return el;};
 function refresh(){
  const l=lang(),labels=ui[l];
  button.querySelector('span:last-child').textContent=labels[0]+' · '+progress.seen.size+'/'+TOTAL;
  if(!dialog.open)return;
  dialog.replaceChildren();
  const close=text('button','×','zt-journal-close');close.type='button';close.setAttribute('aria-label',labels[6]);close.onclick=()=>dialog.close();
  const title=text('h2',labels[0]);title.id='zt-journal-title';
  dialog.append(close,title,text('p',labels[1]+' · '+progress.seen.size+'/'+TOTAL,'zt-journal-count'),text('p',labels[4]));
  for(const [id,source,translations] of topics){
   const [name,fact]=translations[l],card=doc.createElement('article');
   card.append(text('small',win.ZeroClient?.t('phase_'+id)+' · '+labels[progress.seen.has(id)?2:3]),text('h3',name),text('p',fact));
   const link=text('a',labels[5]);link.href=noaa+source;link.target='_blank';link.rel='noopener noreferrer';card.append(link);dialog.append(card);
  }
 }
 function open(){if(typeof dialog.showModal!=='function')return; if(!dialog.open)dialog.showModal();refresh();dialog.querySelector('button')?.focus();}
 for(const event of ['keydown','keyup','mousedown','mouseup','touchstart','touchmove','touchend'])dialog.addEventListener(event,e=>e.stopPropagation());
 dialog.addEventListener('close',()=>button.focus());
 refresh();
 return {refresh,open,reset:()=>progress.reset(),sample(phase,x,y){
  const id=progress.sample(phase,x,y);if(!id)return;
  try{win.localStorage.setItem('zt-journal-v1',JSON.stringify([...progress.seen]));}catch{}
  refresh();
  const l=lang(),topic=topics.find(t=>t[0]===id);
  win.showToast?.(ui[l][7]+' : '+topic[2][l][0],'success');
 }};
}
