'use strict';
(() => {
  const pin = document.querySelector('.hero-pin'), stage = pin.querySelector('.stage'), canvas = stage.querySelector('canvas');
  const T = window.Coco3D, clamp = (x,a,b) => Math.min(b,Math.max(a,x));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controls = Object.fromEntries(['orbit','closeup','scene-reset','wander'].map(id=>[id,document.getElementById(id)]));
  let renderer,scene,camera,body,bounds,particles,particleBase,ringGroup,focus,eyeEuler,ray,origin,point,rootInverse;
  let ready=false,visible=true,raf=0,prev=0,resize=true,pointer=null,drag=null,eyes=[],yaw=.34,targetYaw=0,pitch=.015,targetPitch=.015,crop=0,roam=0,progress=0;
  let orbit=false,close=false,wandering=false,elapsed=0,upgradeStarted=false,enhancePortrait;
  const decodeBase64=value=>(Uint8Array.fromBase64?Uint8Array.fromBase64(value):Uint8Array.from(atob(value),c=>c.charCodeAt(0))).buffer;
  function request(){if(!raf&&ready&&visible&&!document.hidden)raf=requestAnimationFrame(render);}
  function labels(){
    controls.orbit.disabled=!ready||reduced.matches;
    controls.orbit.setAttribute('aria-pressed',String(orbit));
    controls.closeup.setAttribute('aria-pressed',String(close));
    pin.dataset.closeup=String(close);
    controls.wander.setAttribute('aria-pressed',String(wandering));
    controls.wander.innerHTML=wandering?'退出漫游 <span>↙</span>':'全景漫游 <span>⤢</span>';
    document.getElementById('scene-state').textContent=!ready?(pin.dataset.renderer==='loading'?'正在准备 3D 场景':'此浏览器暂无法显示 3D'):orbit?'环绕中 · 拖动可接管':'拖动人物，换个角度看看我';
  }
  function applyMask(material,data,texture,cut){
    material.customProgramCacheKey=()=>`liwen-socket-${cut}`;
    material.onBeforeCompile=shader=>{
      shader.uniforms.cocoAperture={value:texture};
      shader.uniforms.cocoMaskU={value:new T.Vector4(...data.maskU)};
      shader.uniforms.cocoMaskV={value:new T.Vector4(...data.maskV)};
      shader.uniforms.cocoRootInverse={value:rootInverse};
      shader.vertexShader=`varying vec3 vCocoPosition;\nuniform mat4 cocoRootInverse;\n${shader.vertexShader}`.replace('#include <project_vertex>',`#include <project_vertex>
        vCocoPosition=(cocoRootInverse * modelMatrix * vec4(transformed,1.0)).xyz;`);
      shader.fragmentShader=`varying vec3 vCocoPosition;
        uniform sampler2D cocoAperture; uniform vec4 cocoMaskU; uniform vec4 cocoMaskV;\n${shader.fragmentShader}`.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
        vec4 cocoP=vec4(vCocoPosition,1.0);
        vec2 cocoUV=vec2(dot(cocoP,cocoMaskU),dot(cocoP,cocoMaskV));
        bool inRange=all(greaterThanEqual(cocoUV,vec2(0.0)))&&all(lessThanEqual(cocoUV,vec2(1.0)));
        bool inSocket=inRange&&texture2D(cocoAperture,cocoUV).r>.45;
        if(${cut?'!inSocket || vCocoPosition.z < .255':'inSocket'}) discard;`);
    };
  }
  function setupEye(root,data,mask){
    const eye=root.getObjectByName(`Eye_${data.side}`);if(!eye?.isMesh)return null;
    const pivot=new T.Group();pivot.position.set(...data.center);root.add(pivot);pivot.attach(eye);
    const m=new T.MeshBasicMaterial({map:eye.material.map,toneMapped:false});applyMask(m,data,mask,true);eye.material=m;
    root.traverse(o=>{if(o.isMesh&&o.material.name===`Socket_${data.side}`)applyMask(o.material,data,mask,false);});
    return {pivot,data,boundary:data.boundary.map(p=>[p[0]-data.neutral[0],p[1]-data.neutral[1]]),x:0,y:0};
  }
  function prepare(root,data,masks){
    const modelEyes=data.eyes.map((d,i)=>setupEye(root,d,masks[i])).filter(Boolean);
    root.traverse(o=>{
      if(!o.isMesh)return;
      const materials=Array.isArray(o.material)?o.material:[o.material];
      for(const m of materials){
        if(m.name.startsWith('Sticker_')){m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-2;m.alphaToCoverage=true;}
        for(const key of ['map','normalMap','roughnessMap','metalnessMap'])if(m[key])m[key].anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      }
    });
    return modelEyes;
  }
  function disposeModel(root){
    const geometries=new Set(),materials=new Set(),textures=new Set();
    root.traverse(o=>{
      if(!o.isMesh)return;
      geometries.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        materials.add(m);
        for(const value of Object.values(m))if(value?.isTexture)textures.add(value);
      }
    });
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
  }
  async function enhance(loader,data,masks){
    if(!window.CocoPortrait?.loadDetail||window.CocoPortrait.tier==='detail')return;
    let candidate;
    try{
      const bytes=await window.CocoPortrait.loadDetail();
      if(!bytes)return;
      candidate=(await loader.parseAsync(bytes,'')).scene;
      const nextEyes=prepare(candidate,data,masks);
      if(renderer.compileAsync)await renderer.compileAsync(candidate,camera,scene);
      // Upload new textures over separate frames so dragging stays responsive.
      const textures=new Set();
      candidate.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])for(const value of Object.values(m))if(value?.isTexture)textures.add(value);});
      for(const texture of textures){renderer.initTexture(texture);await new Promise(resolve=>setTimeout(resolve,0));}
      for(let i=0;i<nextEyes.length;i++){
        const previous=eyes[i];if(!previous)continue;
        nextEyes[i].x=previous.x;nextEyes[i].y=previous.y;nextEyes[i].pivot.quaternion.copy(previous.pivot.quaternion);
      }
      const previous=body;
      candidate.position.copy(previous.position);candidate.quaternion.copy(previous.quaternion);
      scene.remove(previous);body=candidate;scene.add(body);eyes=nextEyes;
      window.CocoPortrait.tier='detail';pin.dataset.modelTier='detail';
      performance.mark('coco:3d-detail');request();
      setTimeout(()=>disposeModel(previous),0);
    }catch(error){
      if(candidate)disposeModel(candidate);
      console.warn('3D detail:',error.message);
    }
  }
  function constrain(x,y,boundary){
    if(Math.hypot(x,y)<1e-7)return [x,y];
    let distance=1;
    for(let i=0;i<boundary.length;i++){
      const [ax,ay]=boundary[i],[bx,by]=boundary[(i+1)%boundary.length],ex=bx-ax,ey=by-ay,d=x*ey-y*ex;
      if(Math.abs(d)<1e-10)continue;
      const t=(ax*ey-ay*ex)/d,u=(ax*y-ay*x)/d;
      if(t>=0&&u>=-1e-5&&u<=1.00001)distance=Math.min(distance,t*.994);
    }
    return [x*distance,y*distance];
  }
  function track(dt,rect){
    const front=clamp((Math.cos(yaw)-.24)/.47,0,1);
    let look=null;
    if(pointer&&!drag&&front){
      origin.copy(camera.position).applyMatrix4(rootInverse);
      ray.set((pointer.x-rect.left)/rect.width*2-1,1-(pointer.y-rect.top)/rect.height*2,.4).unproject(camera).applyMatrix4(rootInverse).sub(origin);
      if(ray.z<-.001){point.copy(origin).addScaledVector(ray,(.356-origin.z)/ray.z);look=point;}
    }
    for(const eye of eyes){
      const {center,neutral,radius,pupil}=eye.data;
      const [tx,ty]=look?constrain((look.x-neutral[0])*front*.26,(look.y-neutral[1])*front*.26,eye.boundary):[0,0];
      const k=reduced.matches?1:1-Math.exp(-dt/(look?7:32));
      [eye.x,eye.y]=constrain(eye.x+(tx-eye.x)*k,eye.y+(ty-eye.y)*k,eye.boundary);
      const x=(neutral[0]+eye.x-center[0])/radius,z=(neutral[1]+eye.y-center[1])/radius,y=-Math.sqrt(Math.max(0,1-x*x-z*z));
      const ex=Math.atan2(pupil[2],-pupil[1])-Math.asin(clamp(z/Math.hypot(pupil[1],pupil[2]),-1,1));
      const ey=Math.atan2(x,-y)-Math.atan2(pupil[0],-(pupil[1]*Math.cos(ex)-pupil[2]*Math.sin(ex)));
      eye.pivot.quaternion.setFromEuler(eyeEuler.set(ex,ey,0));
    }
  }
  function environment(){
    const accent=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    ringGroup=new T.Group();scene.add(ringGroup);
    for(let i=0;i<3;i++){
      const ring=new T.Mesh(new T.TorusGeometry(1.7+i*.32,.0027,5,150),new T.MeshBasicMaterial({color:accent,transparent:true,opacity:.17-i*.025,depthWrite:false}));
      ring.position.z=-.8-i*.45;ring.rotation.set(.45+i*.35,.27-i*.3,.2+i*.5);ringGroup.add(ring);
    }
    const count=130,positions=new Float32Array(count*3);
    for(let i=0;i<count;i++){
      const angle=i*2.39996323,r=1.3+(i%17)/17*1.8;
      positions[i*3]=Math.cos(angle)*r;positions[i*3+1]=Math.sin(angle)*r*.69;positions[i*3+2]=-1.1-(i%13)*.14;
    }
    particleBase=positions.slice();
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));
    particles=new T.Points(geo,new T.PointsMaterial({color:accent,size:.014,transparent:true,opacity:.56,depthWrite:false}));
    scene.add(particles);
  }
  async function init(){
    if(!T)throw new Error('Missing 3D runtime');
    // Local file previews keep their existing embedded-model path.
    if(location.protocol==='file:'&&!window.CocoModel?.glb){
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src='assets/portrait-model.js';
        script.onload=resolve;script.onerror=()=>reject(new Error('Missing local model'));document.head.append(script);
      });
    }
    const data=window.CocoModel;
    if(!data?.eyes?.length)throw new Error('Missing eye data');
    if(location.protocol==='file:'&&data.detailScript){
      window.CocoPortrait={tier:'fast',loadDetail:()=>new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src=data.detailScript;
        script.onload=()=>{const bytes=decodeBase64(window.CocoDetailGLB);delete window.CocoDetailGLB;script.remove();resolve(bytes);};
        script.onerror=()=>reject(new Error('Missing local detail model'));document.head.append(script);
      })};
    }
    renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
    renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.06;
    scene=new T.Scene();camera=new T.PerspectiveCamera(31,1,.04,40);
    focus=new T.Vector3();eyeEuler=new T.Euler(0,0,0,'YXZ');ray=new T.Vector3();point=new T.Vector3();origin=new T.Vector3();rootInverse=new T.Matrix4();
    scene.add(new T.HemisphereLight(0xffffff,0xb5c3aa,1.78));scene.add(new T.AmbientLight(0xffffff,.36));
    for(const [color,power,at] of [[0xfff5eb,2.15,[-3,4,5]],[0xe7f0d9,.9,[4,1,2]],[0xd5eaa5,1.9,[2,3,-4]],[0xf2f2ef,.6,[-3,1,-3]]]){
      const light=new T.DirectionalLight(color,power);light.position.set(...at);scene.add(light);
    }
    const modelBytes=data.glb?
      Promise.resolve(decodeBase64(data.glb)):
      window.CocoModelBytes;
    if(!modelBytes)throw new Error('Missing model download');
    const loader=new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder),textures=new T.TextureLoader();
    const [loaded,masks]=await Promise.all([modelBytes.then(bytes=>{
      window.CocoPortraitStatus?.set('prepare');
      return loader.parseAsync(bytes,'');
    }),Promise.all(data.eyes.map(d=>textures.loadAsync(d.aperture)))]);
    performance.mark('coco:model-parsed');
    body=loaded.scene;scene.add(body);body.updateMatrixWorld(true);rootInverse.copy(body.matrixWorld).invert();
    eyes=prepare(body,data,masks);
    bounds=new T.Box3().setFromObject(body);
    if(renderer.compileAsync)await renderer.compileAsync(scene,camera);
    enhancePortrait=()=>enhance(loader,data,masks);
    pin.dataset.modelTier=window.CocoPortrait?.tier||'fast';
    ready=true;Object.values(controls).forEach(b=>b.disabled=false);labels();request();
  }
  function render(now){
    raf=0;if(!ready||!visible||document.hidden||document.getElementById('lab-dialog')?.open)return;
    const dt=Math.min(48,Math.max(1,prev?now-prev:16));prev=now;elapsed+=dt/1000;
    const rect=stage.getBoundingClientRect();if(!rect.width||!rect.height)return;
    if(resize){
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,1680/Math.max(rect.width,rect.height)));
      renderer.setSize(rect.width,rect.height,false);camera.aspect=rect.width/rect.height;resize=false;
    }
    const k=reduced.matches?1:1-Math.exp(-dt/(drag?22:90));
    if(orbit&&!reduced.matches&&!drag)targetYaw+=dt*.00036;
    const pointerLean=pointer&&!drag&&!orbit&&!reduced.matches?(pointer.x/innerWidth-.5)*.055:0;
    const chapterYaw=wandering?0:progress*.52;
    yaw+=(targetYaw+chapterYaw+pointerLean-yaw)*k;pitch+=(targetPitch-pitch)*k;
    crop+=((close?1:0)-crop)*(reduced.matches?1:1-Math.exp(-dt/130));
    roam+=((wandering?1:0)-roam)*(reduced.matches?1:1-Math.exp(-dt/180));
    const mobile=rect.width<901,compact=mobile&&rect.height<740;
    const h=bounds.max.y-bounds.min.y,w=bounds.max.x-bounds.min.x,depth=bounds.max.z-bounds.min.z,tan=Math.tan(camera.fov*Math.PI/360);
    const portraitFill=mobile?.73:rect.height<780?.78:.84;
    const full=Math.max(h/(2*portraitFill*tan),w/(2*(mobile?.92:.72)*tan*camera.aspect))+depth*.25;
    const distance=full*(1-(mobile?.20:.39)*crop)*(1-.10*roam)*(1+(compact?.19:0)*(1-roam));
    const mobileFocus=(compact?1.10:.88)*(1-.15*crop)*(1-roam);
    focus.set(0,.018+crop*(mobile?.06:.31)+(mobile?mobileFocus:0),0);
    const float=reduced.matches?0:Math.sin(elapsed*.8)*.025;
    body.position.y=float;body.rotation.z=reduced.matches?0:Math.sin(elapsed*.55)*.014;
    body.updateMatrixWorld(true);rootInverse.copy(body.matrixWorld).invert();
    camera.position.set(Math.sin(yaw)*Math.cos(pitch)*distance,focus.y+Math.sin(pitch)*distance,Math.cos(yaw)*Math.cos(pitch)*distance);
    camera.lookAt(focus);camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=-(mobile?.42:.31)*(1-roam);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld(true);
    track(dt,rect);
    if(wandering&&!ringGroup)environment();
    if(ringGroup)ringGroup.visible=wandering;
    if(particles)particles.visible=wandering;
    if(!reduced.matches&&wandering){
      ringGroup.rotation.z=Math.sin(elapsed*.13)*.07;ringGroup.rotation.y=Math.sin(elapsed*.18)*.055;
      const a=particles.geometry.attributes.position.array,px=pointer?(pointer.x/innerWidth-.5)*.10:0,py=pointer?(.5-pointer.y/innerHeight)*.10:0;
      for(let i=0;i<a.length/3;i++){a[i*3]=particleBase[i*3]+Math.sin(elapsed*.35+i)*.06+px;a[i*3+1]=particleBase[i*3+1]+Math.cos(elapsed*.4+i)*.045+py;}
      particles.geometry.attributes.position.needsUpdate=true;
    }
    renderer.render(scene,camera);
    if(pin.dataset.renderer!=='webgl'){
      pin.dataset.renderer='webgl';performance.mark('coco:3d-ready');
      window.CocoPortraitStatus?.set('ready');
    }
    if(!upgradeStarted){
      upgradeStarted=true;
      setTimeout(enhancePortrait,0);
    }
    pin.dataset.angle=(yaw*180/Math.PI).toFixed(1);
    pin.dataset.eyeOffsets=eyes.map(e=>`${e.x.toFixed(4)},${e.y.toFixed(4)}`).join(';');
    if(!reduced.matches||Math.abs(targetYaw+chapterYaw-yaw)+Math.abs(targetPitch-pitch)+Math.abs((close?1:0)-crop)+Math.abs((wandering?1:0)-roam)>.001)request();
  }
  function home(){targetYaw=Math.round(yaw/(Math.PI*2))*Math.PI*2-(wandering?0:progress*.52);targetPitch=.015;orbit=false;pointer=null;labels();request();}
  function wander(){
    wandering=!wandering;pin.dataset.roam=String(wandering);document.body.classList.toggle('wandering',wandering);
    document.querySelector('.wander-hint').hidden=!wandering;
    resize=true;labels();request();
    if(wandering)stage.focus({preventScroll:true});else controls.wander.focus({preventScroll:true});
  }
  controls.orbit.addEventListener('click',()=>{orbit=!orbit;pointer=null;labels();request();});
  controls.closeup.addEventListener('click',()=>{close=!close;labels();request();});
  controls['scene-reset'].addEventListener('click',()=>{close=false;home();});
  controls.wander.addEventListener('click',wander);
  stage.addEventListener('pointerdown',e=>{
    if(!ready||e.button!==0||drag)return;
    stage.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,type:e.pointerType,moved:false};
    pin.dataset.dragging='true';orbit=false;labels();request();
  });
  stage.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved||=Math.abs(dx)+Math.abs(dy)>2;
    targetYaw-=dx*(e.pointerType==='touch'?.012:.008);
    if(e.pointerType!=='touch')targetPitch=clamp(targetPitch+dy*.004,-.3,.43);
    drag.x=e.clientX;drag.y=e.clientY;request();
  });
  function end(e){if(drag?.id!==e.pointerId)return;pointer=e.type!=='pointercancel'&&!drag.moved?{x:e.clientX,y:e.clientY}:null;drag=null;delete pin.dataset.dragging;request();}
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>stage.addEventListener(type,end));
  window.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||drag)return;pointer={x:e.clientX,y:e.clientY};request();},{passive:true});
  stage.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft')targetYaw+=Math.PI/9;else if(e.key==='ArrowRight')targetYaw-=Math.PI/9;
    else if(e.key==='ArrowUp')targetPitch=clamp(targetPitch+.11,-.3,.43);else if(e.key==='ArrowDown')targetPitch=clamp(targetPitch-.11,-.3,.43);
    else if(e.key==='Home')home();else return;e.preventDefault();orbit=false;pointer=null;labels();request();
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&wandering){e.preventDefault();wander();}});
  document.documentElement.addEventListener('pointerleave',()=>{pointer=null;request();});
  window.addEventListener('blur',()=>{pointer=null;request();});
  function scroll(){
    const hero=document.getElementById('hero'),rect=hero.getBoundingClientRect();
    progress=clamp(-rect.top/Math.max(1,hero.offsetHeight-pin.offsetHeight),0,1);
    pin.style.setProperty('--scene-progress',progress);
    const chapter=Math.min(2,Math.floor(progress*3));pin.dataset.chapter=chapter;
    request();
  }
  window.addEventListener('scroll',scroll,{passive:true});
  new ResizeObserver(()=>{resize=true;scroll();}).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting||wandering;request();},{rootMargin:'40px'}).observe(pin);
  document.addEventListener('visibilitychange',()=>{prev=0;request();});
  const labDialog=document.getElementById('lab-dialog');
  if(labDialog)new MutationObserver(request).observe(labDialog,{attributes:true,attributeFilter:['open']});
  reduced.addEventListener('change',()=>{if(reduced.matches)orbit=false;labels();request();});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;pin.dataset.renderer='still';Object.values(controls).forEach(b=>b.disabled=true);window.CocoPortraitStatus?.set('error');labels();});
  canvas.addEventListener('webglcontextrestored',()=>{ready=true;resize=true;pin.dataset.renderer='loading';Object.values(controls).forEach(b=>b.disabled=false);window.CocoPortraitStatus?.set('prepare',{recover:true});labels();request();});
  init().catch(error=>{console.warn('3D scene:',error.message);pin.dataset.renderer='still';ready=false;Object.values(controls).forEach(b=>b.disabled=true);window.CocoPortraitStatus?.set('error');labels();});
})();
