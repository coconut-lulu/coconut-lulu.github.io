/* Load the complete interactive portrait first; add full detail after its first frame. */
(() => {
  if(location.protocol==='file:')return;
  const sources={
    basic:'assets/portrait-basic.4fb771f97f.js',
    fast:'assets/portrait-fast.9bd0364d30.js',
    detail:'assets/portrait-detail.1eaa9a10f7.js'
  };
  // Reuse previously downloaded detail; hashed paths identify each model version.
  const cache=globalThis.caches?.open('coco-portrait-v3').catch(()=>null)||Promise.resolve(null);
  const controller=window.CocoPortrait={tier:'fast',cacheHit:false};
  async function decode(response){
    if(!response.ok)throw new Error('Portrait download failed: '+response.status);
    const text=await response.text(),prefix='/* Coco portrait GLB */\n';
    if(!text.startsWith(prefix)||!text.endsWith(';\n'))throw new Error('Invalid portrait asset');
    const payload=JSON.parse(text.slice(prefix.length,-2));
    const packed=typeof payload==='string'?false:payload?.encoding==='gzip';
    const encoded=packed?payload.data:payload;
    if(typeof encoded!=='string')throw new Error('Invalid portrait encoding');
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
    if(!packed)return bytes.buffer;
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).arrayBuffer();
  }
  async function download(tier,priority){
    const store=await cache,source=sources[tier];
    let saved;try{saved=await store?.match(source);}catch{}
    if(saved){
      try{const bytes=await decode(saved);controller.cacheHit=true;return bytes;}
      catch{try{await store.delete(source);}catch{}}
    }
    const response=await fetch(source,{priority,cache:'force-cache'});
    if(!response.ok)throw new Error('Portrait download failed: '+response.status);
    const copy=response.clone(),bytes=await decode(response);
    store?.put(source,copy).catch(()=>{});
    return bytes;
  }
  const fast=()=>download('fast','high');
  const first=typeof DecompressionStream==='function'?download('basic','high').catch(fast):fast();
  window.CocoModelBytes=first.catch(()=>download('detail','high').then(bytes=>{
    controller.tier='detail';return bytes;
  }));
  window.CocoModelBytes.catch(()=>{});
  let detail;
  controller.loadDetail=()=>detail||=download('detail','low');
})();
