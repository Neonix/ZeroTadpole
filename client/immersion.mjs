/* Optional, procedural Three.js backdrop; no gameplay state or external assets. */
import * as THREE from 'three';

const CELL = 280;
const hash = (x,y,i) => {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(i + 1, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export function createImmersion() {
    const canvas = document.createElement('canvas');
    canvas.id = 'immersion-canvas';
    canvas.setAttribute('aria-hidden','true');
    const renderer = new THREE.WebGLRenderer({canvas, antialias:false, alpha:false, powerPreference:'low-power'});
    renderer.setClearColor(0x071827);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-300,300,200,-200,.1,1600);
    camera.position.z = 750;
    const groundMaterial = new THREE.ShaderMaterial({
        uniforms:{time:{value:0},hue:{value:0.51}},
        vertexShader:'varying vec2 world; void main(){ world=(modelMatrix*vec4(position,1.)).xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:`varying vec2 world; uniform float time; uniform float hue;
            vec3 hsv(float h,float s,float v){vec3 p=abs(fract(h+vec3(0.,.6667,.3333))*6.-3.); return v*mix(vec3(1.),clamp(p-1.,0.,1.),s);}
            void main(){
                vec2 p=world*.035;
                float w=sin(p.x*.7+sin(p.y*.55+time*.22)*1.6)+cos(p.y*.9+sin(p.x*.6-time*.16)*1.2);
                float w2=sin(p.x*.44+p.y*.72+time*.19)+cos(p.x*.8-p.y*.4-time*.17);
                float caustic=pow(max(0.,1.-abs(w+w2*.45)),6.);
                float sand=.5+.5*sin(p.x*.12+sin(p.y*.11)*2.);
                vec3 c=hsv(hue,.76,.085+sand*.055)+vec3(.055,.13,.145)*caustic;
                gl_FragColor=vec4(c,1.);
            }`
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1,1),groundMaterial);
    ground.position.z = -70;
    scene.add(ground,new THREE.AmbientLight(0x91cfe8,1.25));
    const light = new THREE.DirectionalLight(0x9ae4d4,2.0);
    light.position.set(-200,320,700); scene.add(light);
    const rock = new THREE.IcosahedronGeometry(1,1);
    const coral = new THREE.ConeGeometry(1,2,5);
    const materials = [0x173f4e,0x23505b,0x275449,0x36616b,0x594663].map(color=>new THREE.MeshStandardMaterial({color,roughness:.92}));
    const capacity = 225;
    const rocks = new THREE.InstancedMesh(rock,materials[0],capacity);
    const corals = new THREE.InstancedMesh(coral,materials[2],capacity);
    rocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); corals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    rocks.frustumCulled = false; corals.frustumCulled = false; scene.add(rocks,corals);
    const temp = new THREE.Object3D();
    const palette=materials.map(m=>m.color);
    let lastChunk='', visible=false, lost=false, lastW=0,lastH=0,lastRatio=0;
    const onLost=event=>{event.preventDefault();lost=true;canvas.hidden=true;};
    canvas.addEventListener('webglcontextlost',onLost,false);
    document.body.insertBefore(canvas,document.getElementById('canvas'));
    canvas.hidden = true;
    function terrain(cx,cy,rangeX,rangeY){
        const sx=Math.floor(cx/CELL),sy=Math.floor(cy/CELL);
        const rx=Math.min(7,Math.ceil(rangeX/CELL)+1), ry=Math.min(7,Math.ceil(rangeY/CELL)+1);
        const key=[sx,sy,rx,ry].join(':');
        if(key===lastChunk) return;
        lastChunk=key;
        let n=0;
        for(let y=sy-ry;y<=sy+ry;y++) for(let x=sx-rx;x<=sx+rx;x++){
            if(n>=capacity) break;
            const px=(x+.15+hash(x,y,0)*.7)*CELL,py=(y+.15+hash(x,y,1)*.7)*CELL;
            const size=13+hash(x,y,2)*36;
            temp.position.set(px,py,-52);temp.rotation.set(.2,.15,hash(x,y,3)*Math.PI*2);
            temp.scale.set(size,size*.75,size*.55);temp.updateMatrix();rocks.setMatrixAt(n,temp.matrix);
            rocks.setColorAt(n,palette[Math.floor(hash(x,y,4)*palette.length)]);
            temp.position.set(px+size*.9,py-size*.7,-27);temp.rotation.set(Math.PI/2+.16,0,hash(x,y,5)*6.28);
            temp.scale.set(size*.31,size*.72,size*.31);temp.updateMatrix();corals.setMatrixAt(n,temp.matrix);
            corals.setColorAt(n,palette[Math.floor(hash(x,y,6)*palette.length)]);
            n++;
        }
        rocks.count=corals.count=n;rocks.instanceMatrix.needsUpdate=corals.instanceMatrix.needsUpdate=true;
        if(rocks.instanceColor)rocks.instanceColor.needsUpdate=true;
        if(corals.instanceColor)corals.instanceColor.needsUpdate=true;
    }
    return {
        draw(model,gameCanvas,quality,phase,reduced){
            if(lost||!model?.camera||!gameCanvas.width||!gameCanvas.height)return false;
            const w=gameCanvas.clientWidth,h=gameCanvas.clientHeight;
            if(!w||!h)return false;
            const ratio=quality==='full'?Math.min(devicePixelRatio||1,1.1):.7;
            if(w!==lastW||h!==lastH||ratio!==lastRatio){renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);lastW=w;lastH=h;lastRatio=ratio;}
            const c=model.camera,x=c.x,y=-c.y,zoom=Math.max(.01,c.zoom);
            const rx=gameCanvas.width/(2*zoom),ry=gameCanvas.height/(2*zoom);
            camera.left=-rx;camera.right=rx;camera.top=ry;camera.bottom=-ry;camera.position.set(x,y,750);camera.updateProjectionMatrix();
            ground.position.set(x,y,-70);ground.scale.set(rx*2.1,ry*2.1,1);
            groundMaterial.uniforms.time.value=reduced?0:performance.now()/1000;
            if(Number.isFinite(phase?.hue))groundMaterial.uniforms.hue.value=phase.hue/360;
            terrain(x,y,rx,ry);
            renderer.render(scene,camera);
            if(!visible){canvas.hidden=false;visible=true;}
            return true;
        },
        hide(){canvas.hidden=true;visible=false;},
        dispose(){canvas.removeEventListener('webglcontextlost',onLost);renderer.dispose();ground.geometry.dispose();groundMaterial.dispose();rock.dispose();coral.dispose();materials.forEach(m=>m.dispose());canvas.remove();}
    };
}
