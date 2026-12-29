/* Global client preferences. No account, age, location or analytics collection. */
(function(root,factory){
    const api=factory();
    if(typeof module==='object'&&module.exports)module.exports=api;
    else root.ZeroClient=api.create(root);
})(typeof globalThis!=='undefined'?globalThis:this,function(){
    'use strict';
    const labels={
        en:{settings:'Experience',language:'Language',graphics:'Graphics',auto:'Automatic',lite:'Lightweight',immersive:'Immersive',motion:'Reduce motion',large:'Larger interface',contrast:'High contrast',chat:'Show public and private chat',privacy:'Chat is hidden by default. Moderation is required before a public launch.',menu:'Menu',profile:'My profile',quests:'Quests',players:'Online players',help:'How to play',fullscreen:'Fullscreen',sound:'Sound',close:'Close',retry:'Retry',connect:'Connecting to the world…',reconnect:'Reconnecting…',loading:'Loading the game…',ready:'Ready to play',phase_reef_dawn:'Reef dawn',phase_blue_current:'Blue current',phase_plankton_bloom:'Plankton bloom',phase_violet_abyss:'Abyssal lights',phase_golden_lagoon:'Golden lagoon',phase_midnight_tide:'Midnight tide',quiet:'Quiet waters',emerging:'Emerging life',lively:'Lively reef',migration:'Great migration',gamepad:'Keyboard, touch and compatible gamepad movement.'},
        fr:{settings:'Expérience',language:'Langue',graphics:'Graphismes',auto:'Automatique',lite:'Léger',immersive:'Immersif',motion:'Réduire les animations',large:'Agrandir l’interface',contrast:'Contraste élevé',chat:'Afficher le chat public et privé',privacy:'Chat masqué par défaut. Une modération reste nécessaire avant l’ouverture publique.',menu:'Menu',profile:'Mon profil',quests:'Quêtes',players:'Joueurs en ligne',help:'Comment jouer',fullscreen:'Plein écran',sound:'Son',close:'Fermer',retry:'Réessayer',connect:'Connexion au monde…',reconnect:'Reconnexion…',loading:'Chargement du jeu…',ready:'Prêt à jouer',phase_reef_dawn:'Aube du récif',phase_blue_current:'Grand courant bleu',phase_plankton_bloom:'Floraison du plancton',phase_violet_abyss:'Lueurs des abysses',phase_golden_lagoon:'Lagon doré',phase_midnight_tide:'Marée de minuit',quiet:'Eaux tranquilles',emerging:'Vie émergente',lively:'Récif animé',migration:'Grande migration',gamepad:'Clavier, tactile et déplacement à la manette compatible.'},
        es:{settings:'Experiencia',language:'Idioma',graphics:'Gráficos',auto:'Automático',lite:'Ligero',immersive:'Inmersivo',motion:'Reducir animaciones',large:'Interfaz más grande',contrast:'Alto contraste',chat:'Mostrar chat público y privado',privacy:'Chat oculto por defecto. Se necesita moderación antes del lanzamiento público.',menu:'Menú',profile:'Mi perfil',quests:'Misiones',players:'Jugadores en línea',help:'Cómo jugar',fullscreen:'Pantalla completa',sound:'Sonido',close:'Cerrar',retry:'Reintentar',connect:'Conectando al mundo…',reconnect:'Reconectando…',loading:'Cargando el juego…',ready:'Listo para jugar',phase_reef_dawn:'Amanecer del arrecife',phase_blue_current:'Corriente azul',phase_plankton_bloom:'Floración del plancton',phase_violet_abyss:'Luces del abismo',phase_golden_lagoon:'Laguna dorada',phase_midnight_tide:'Marea de medianoche',quiet:'Aguas tranquilas',emerging:'Vida emergente',lively:'Arrecife vivo',migration:'Gran migración',gamepad:'Teclado, pantalla táctil y movimiento con mando compatible.'},
        pt:{settings:'Experiência',language:'Idioma',graphics:'Gráficos',auto:'Automático',lite:'Leve',immersive:'Imersivo',motion:'Reduzir animações',large:'Interface maior',contrast:'Alto contraste',chat:'Mostrar chat público e privado',privacy:'Chat oculto por padrão. A moderação é necessária antes do lançamento público.',menu:'Menu',profile:'Meu perfil',quests:'Missões',players:'Jogadores online',help:'Como jogar',fullscreen:'Tela cheia',sound:'Som',close:'Fechar',retry:'Tentar novamente',connect:'Conectando ao mundo…',reconnect:'Reconectando…',loading:'Carregando o jogo…',ready:'Pronto para jogar',phase_reef_dawn:'Amanhecer do recife',phase_blue_current:'Corrente azul',phase_plankton_bloom:'Floração do plâncton',phase_violet_abyss:'Luzes do abismo',phase_golden_lagoon:'Lagoa dourada',phase_midnight_tide:'Maré da meia-noite',quiet:'Águas tranquilas',emerging:'Vida emergente',lively:'Recife animado',migration:'Grande migração',gamepad:'Teclado, toque e movimento com controle compatível.'}
    };
    function language(list){for(const lang of list||[]){const key=String(lang).toLowerCase().split(/[-_]/)[0];if(labels[key])return key;}return'en';}
    function normalize(data,locales,reduce){
        data=data&&typeof data==='object'?data:{};
        return {lang:labels[data.lang]?data.lang:language(locales),graphics:['auto','lite','immersive'].includes(data.graphics)?data.graphics:'auto',motion:typeof data.motion==='boolean'?data.motion:!!reduce,large:data.large===true,contrast:data.contrast===true,chat:data.chat===true};
    }
    function vector(pads){
        for(const p of Array.from(pads||[])){
            if(!p?.connected||!p.axes||p.axes.length<2)continue;
            let x=Number(p.axes[0]),y=Number(p.axes[1]);
            if(!Number.isFinite(x)||!Number.isFinite(y))continue;
            const m=Math.min(1,Math.hypot(x,y));
            if(m<.2)continue;
            const n=Math.hypot(x,y);
            return {x:x/n,y:y/n,magnitude:(m-.2)/.8};
        }
        return null;
    }
    function create(win){
        const doc=win.document,nav=win.navigator;
        let raw={};try{raw=JSON.parse(win.localStorage.getItem('zt-client-prefs')||'{}');}catch{}
        let prefs=normalize(raw,nav.languages||[nav.language],win.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
        let scene=null, loading=null, setupError=false, mounted=false, lastPhase=null;
        let journal=null,journalLoading=null,journalRetryAt=0,journalLast=0,journalOpen=false;
        const t=k=>labels[prefs.lang][k]||labels.en[k]||k;
        const journalNames={en:'Field journal',fr:'Carnet d’exploration',es:'Cuaderno de exploración',pt:'Diário de exploração'};
        const apply=()=>{
            const html=doc.documentElement;
            html.lang=prefs.lang;
            for(const k of ['motion','large','contrast','chat'])html.dataset['zt'+k[0].toUpperCase()+k.slice(1)]=String(prefs[k]);
            doc.querySelectorAll('[data-zt-i18n]').forEach(el=>{el.textContent=t(el.dataset.ztI18n);});
            doc.querySelectorAll('[data-zt-label]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.ztLabel)));
            if(lastPhase) displayPhase(lastPhase);
            if(journal)journal.refresh();else {const label=doc.querySelector('#menu-journal span:last-child');if(label)label.textContent=journalNames[prefs.lang];}
        };
        const save=()=>{try{win.localStorage.setItem('zt-client-prefs',JSON.stringify(prefs));}catch{}};
        const displayPhase=phase=>{
            lastPhase=phase;
            const el=doc.getElementById('world-phase');if(!el)return;
            const key='phase_'+phase.id;
            const name=labels.en[key]?t(key):phase.name;
            const activity=({'Eaux tranquilles':'quiet','Vie émergente':'emerging','Récif animé':'lively','Grande migration':'migration'})[phase.activity];
            el.textContent=name+(activity?' · '+t(activity):phase.activity?' · '+phase.activity:'');el.hidden=false;
        };
        function mount(){
            if(mounted)return;mounted=true;
            apply();
            const journalButton=doc.getElementById('menu-journal');
            if(journalButton){journalButton.querySelector('span:last-child').textContent=journalNames[prefs.lang];journalButton.addEventListener('click',event=>{event.stopPropagation();journalOpen=true;loadJournal(true);});}
            const panel=doc.getElementById('zt-preferences');if(!panel)return;
            for(const key of Object.keys(prefs)){
                const el=panel.querySelector('[name="'+key+'"]');if(!el)continue;
                if(el.type==='checkbox')el.checked=prefs[key];else el.value=prefs[key];
                el.addEventListener('change',()=>{
                    prefs=normalize({...prefs,[key]:el.type==='checkbox'?el.checked:el.value},[prefs.lang],false);
                    save();apply();
                    if(key==='graphics'){setupError=false;if(prefs.graphics==='lite')destroy();else maybeLoad();}
                });
            }
        }
        function loadJournal(explicit=false){
            if(journal){if(journalOpen){journalOpen=false;journal.open();}return;}
            if(journalLoading||(!explicit&&Date.now()<journalRetryAt))return;
            journalLoading=import('/js/FieldJournal.mjs?v=1').then(mod=>{
                journal=mod.mount(win);
                if(journalOpen&&journal){journalOpen=false;journal.open();}
            }).catch(()=>{journalRetryAt=Date.now()+30000;journalOpen=false;if(explicit)win.showToast?.(prefs.lang==='fr'?'Carnet indisponible, réessaie.':'Journal unavailable. Try again.','warning');}).finally(()=>journalLoading=null);
        }
        function observe(actor,connected){
            const now=Date.now();if(now-journalLast<300)return;journalLast=now;
            if(!win.ZeroBoot?.finished||doc.hidden||doc.getElementById('zt-journal')?.open||!connected||!lastPhase||!actor){journal?.reset();return;}
            if(!journal){loadJournal();return;}
            journal.sample(lastPhase.id,actor.x,actor.y);
        }
        function destroy(){if(scene){scene.dispose();scene=null;}}
        function eligible(){
            const a=win.ZeroAdaptive,quality=a?.profile?.().name||'eco';
            if(doc.hidden||prefs.graphics==='lite'||quality==='eco')return false;
            if(prefs.graphics==='auto'&&(quality!=='full'||a?.network?.()!=='full'||prefs.motion))return false;
            return true;
        }
        function maybeLoad(){
            if(!eligible()||scene||loading||setupError)return;
            // Optional local bundle: absent or unsupported GPU => stay in original Canvas mode.
            loading=import('/vendor/immersion.bundle.mjs?v=adaptive-2').then(module=>{
                if(eligible())scene=module.createImmersion();
            }).catch(error=>{setupError=true;console.info('[ZeroTadpole] lightweight renderer retained',error.message);}).finally(()=>loading=null);
        }
        let check=0;
        function draw(model,canvas){
            if(!eligible()){if(scene)scene.hide();return false;}
            if(!scene){if(++check%30===1)maybeLoad();return false;}
            try{
                const ok=scene.draw(model,canvas,win.ZeroAdaptive.profile().name,win.ZeroAdaptive.worldPhase(),prefs.motion);
                if(!ok){destroy();setupError=true;}
                return ok;
            }catch(error){destroy();setupError=true;console.warn('[ZeroTadpole] immersion fallback',error.message);return false;}
        }
        function gamepad(){
            if(doc.hidden||/^(INPUT|TEXTAREA|SELECT)$/.test(doc.activeElement?.tagName||''))return null;
            try{
                const pad=vector(nav.getGamepads?.());
                return pad && !doc.querySelector('.panel:not(.hidden),.adv-panel:not(.hidden),.game-panel:not(.hidden)') ? pad : null;
            }catch{return null;}
        }
        if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
        return {t,draw,gamepad,displayPhase,chatEnabled:()=>prefs.chat,settings:()=>({...prefs}),maybeLoad,destroy,observe};
    }
    return {normalize,language,vector,create};
});
