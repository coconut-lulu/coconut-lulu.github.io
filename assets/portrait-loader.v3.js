/* Load the interactive portrait first; fetch detail after the first frame. */
(() => {
  if(location.protocol==='file:')return;
  const sources={
    fast:'assets/portrait-fast.9bd0364d30.js',
    detail:'assets/portrait-detail.1eaa9a10f7.js'
  };
  const cache=globalThis.caches?.open('coco-portrait-v3').catch(()=>null)||Promise.resolve(null);
  const controller=window.CocoPortrait={tier:'fast',cacheHit:false};
  async function decode(response){
    if(!response.ok)throw new Error('Portrait download failed: '+response.status);
    const text=await response.text(),prefix='/* Coco portrait GLB */\n';
    if(!text.startsWith(prefix)||!text.endsWith(';\n'))throw new Error('Invalid portrait asset');
    const encoded=JSON.parse(text.slice(prefix.length,-2));
    return (Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))).buffer;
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
  window.CocoModelBytes=download('fast','high').catch(()=>download('detail','high').then(bytes=>{
    controller.tier='detail';return bytes;
  }));
  window.CocoModelBytes.catch(()=>{});
  let detail;
  controller.loadDetail=()=>detail||=download('detail','low');
})();
