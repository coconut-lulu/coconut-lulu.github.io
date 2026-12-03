'use strict';
(() => {
  document.querySelectorAll('[data-jump]').forEach(button=>button.addEventListener('click',()=>{
    const target=document.getElementById(button.dataset.jump);
    if(!target)return;
    if(target.tagName==='DETAILS')target.open=true;
    target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  }));
  document.querySelectorAll('[data-expand-practice]').forEach(link=>link.addEventListener('click',()=>{
    const practice=document.getElementById(link.dataset.expandPractice);
    if(practice)practice.open=true;
  }));
  document.querySelector('.copy-contact').addEventListener('click',async()=>{
    const status=document.querySelector('.copy-status'),email=document.getElementById('contact-email').getAttribute('href').slice('mailto:'.length);
    try{await navigator.clipboard.writeText(email);status.textContent='邮箱已复制';}
    catch{
      const input=document.createElement('textarea');input.value=email;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();
      let success=false;try{success=document.execCommand('copy');}catch{}input.remove();
      status.textContent=success?'邮箱已复制':`邮箱：${email}`;
    }
  });
  const workflowViewer=document.getElementById('workflow-viewer');
  const workflowViewport=document.getElementById('workflow-viewport');
  const workflowSheet=document.getElementById('workflow-sheet');
  const workflowImage=document.getElementById('workflow-image');
  const workflowZoom=document.getElementById('workflow-zoom-level');
  const workflowMinus=document.getElementById('workflow-zoom-out');
  const workflowPlus=document.getElementById('workflow-zoom-in');
  let workflowOpener=null,workflowScale=1,workflowFit=1,workflowDrag=null;
  function zoomWorkflow(next,center=true){
    if(!workflowImage.naturalWidth||!workflowViewport.clientWidth)return;
    workflowFit=Math.min(1,workflowViewport.clientWidth/workflowImage.naturalWidth,workflowViewport.clientHeight/workflowImage.naturalHeight);
    const oldWidth=workflowSheet.clientWidth||workflowViewport.clientWidth;
    const oldHeight=workflowSheet.clientHeight||workflowViewport.clientHeight;
    const x=(workflowViewport.scrollLeft+workflowViewport.clientWidth/2)/oldWidth;
    const y=(workflowViewport.scrollTop+workflowViewport.clientHeight/2)/oldHeight;
    workflowScale=Math.max(workflowFit,Math.min(1.6,next));
    const width=Math.round(workflowImage.naturalWidth*workflowScale);
    const height=Math.round(workflowImage.naturalHeight*workflowScale);
    workflowImage.style.width=width+'px';
    workflowSheet.style.width=Math.max(width,workflowViewport.clientWidth)+'px';
    workflowSheet.style.height=Math.max(height,workflowViewport.clientHeight)+'px';
    workflowViewport.scrollLeft=center?x*workflowSheet.clientWidth-workflowViewport.clientWidth/2:0;
    workflowViewport.scrollTop=center?y*workflowSheet.clientHeight-workflowViewport.clientHeight/2:0;
    workflowZoom.value=Math.round(workflowScale*100)+'%';
    workflowMinus.disabled=workflowScale<=workflowFit+.001;
    workflowPlus.disabled=workflowScale>=1.6;
  }
  function fitWorkflow(){zoomWorkflow(0,false);}
  workflowImage.addEventListener('load',()=>{if(workflowViewer.open)fitWorkflow();});
  document.querySelector('[data-workflow-open]').addEventListener('click',event=>{
    event.preventDefault();
    if(workflowViewer.open)return;
    workflowOpener=event.currentTarget;
    workflowViewer.showModal();
    requestAnimationFrame(fitWorkflow);
  });
  workflowMinus.addEventListener('click',()=>zoomWorkflow(workflowScale/1.4));
  workflowPlus.addEventListener('click',()=>zoomWorkflow(workflowScale*1.4));
  document.getElementById('workflow-fit').addEventListener('click',fitWorkflow);
  document.getElementById('workflow-actual').addEventListener('click',()=>zoomWorkflow(1));
  workflowViewport.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='mouse'||event.button!==0)return;
    workflowDrag={x:event.clientX,y:event.clientY,left:workflowViewport.scrollLeft,top:workflowViewport.scrollTop};
    workflowViewport.setPointerCapture(event.pointerId);
    workflowViewport.classList.add('is-dragging');
  });
  workflowViewport.addEventListener('pointermove',event=>{
    if(!workflowDrag)return;
    workflowViewport.scrollLeft=workflowDrag.left+workflowDrag.x-event.clientX;
    workflowViewport.scrollTop=workflowDrag.top+workflowDrag.y-event.clientY;
  });
  function endWorkflowDrag(){workflowDrag=null;workflowViewport.classList.remove('is-dragging');}
  workflowViewport.addEventListener('pointerup',endWorkflowDrag);
  workflowViewport.addEventListener('pointercancel',endWorkflowDrag);
  workflowViewer.addEventListener('close',()=>{
    endWorkflowDrag();
    workflowOpener?.focus({preventScroll:true});
    workflowOpener=null;
  });
  window.addEventListener('resize',()=>{if(workflowViewer.open)fitWorkflow();});
  const works={
    research:{title:'材料科研流程讲解',kind:'AI 视频创作 · 选段',note:'为他人制作的科研讲解视频，此处展示动态图解片段。',alternate:'research-full'},
    'research-full':{title:'材料科研流程讲解',kind:'AI 视频创作 · 完整版',note:'为他人制作的科研讲解视频，包含流程介绍和工作台演示。',alternate:'research'},
    interior:{title:'装修转场',kind:'个人 AI 创作 · 完整样片',note:'观察门窗与天花线条：同一空间在毛坯、硬装和软装之间切换。'},
    hotpot:{title:'毛肚探店',kind:'个人 AI 创作 · 完整样片',note:'保留竖屏原构图，包含进店、菜品特写、试吃及收尾口播。',portrait:true}
  };
  const player=document.getElementById('work-player'),video=document.getElementById('work-video');
  const title=document.getElementById('work-player-title'),kind=document.getElementById('work-player-kind'),note=document.getElementById('work-player-note');
  const alternate=document.getElementById('work-player-alternate');
  let returnTo=null,activeWork=null;
  function playWork(key){
    const work=works[key];
    if(!work)return;
    activeWork=work;
    player.dataset.format=work.portrait?'portrait':'landscape';
    title.textContent=work.title;
    kind.textContent=work.kind;
    note.textContent=work.note;
    alternate.hidden=!work.alternate;
    alternate.textContent=work.alternate==='research-full'?'观看完整版 · 02:28 ↗':'返回 18 秒预览';
    if(!player.open)player.showModal();
    video.src=`assets/works/${key}.mp4`;
    video.play().catch(()=>{});
  }
  document.querySelectorAll('[data-video]').forEach(button=>button.addEventListener('click',()=>{
    const key=button.dataset.video;
    if(!Object.hasOwn(works,key)||player.open)return;
    returnTo=button;
    playWork(key);
  }));
  alternate.addEventListener('click',()=>{
    if(player.open&&activeWork?.alternate)playWork(activeWork.alternate);
  });
  player.addEventListener('click',e=>{
    if(e.target!==player)return;
    const rect=player.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)player.close();
  });
  player.addEventListener('close',()=>{
    video.pause();
    video.removeAttribute('src');
    video.load();
    activeWork=null;
    alternate.hidden=true;
    returnTo?.focus({preventScroll:true});
    returnTo=null;
  });
  video.addEventListener('error',()=>{
    if(!player.open||!activeWork||!video.hasAttribute('src'))return;
    const link=document.createElement('a');
    link.className='work-inline';
    link.href=video.src;link.textContent='单独打开视频';
    note.replaceChildren('视频暂时无法在播放器内播放。',link);
  });
  const adCases={
    lipstick:{title:'口红试色',reference:'lipstick-reference',result:'lipstick-result-aligned'},
    cream:{title:'面霜包装',reference:'cream-pink-aligned',result:'cream-gold-aligned'},
    'lipstick-incomplete':{title:'直接换品 · 跨镜头不一致',reference:'lipstick-reference',result:'lipstick-incomplete',kind:'未使用工作流 · 直接换品的痛点',label:'直接换品结果'}
  };
  const adPlayer=document.getElementById('ad-player');
  const adVideos=[document.getElementById('ad-player-reference'),document.getElementById('ad-player-result')];
  const adStatus=document.getElementById('ad-player-status');
  const adToggle=document.getElementById('ad-toggle-both');
  let adOpener=null,adPlaying=false,adFrame=0;
  function updateAdToggle(){
    adToggle.textContent=adPlaying?'暂停对照':'继续对照';
  }
  function pausePair(){
    adPlaying=false;
    adVideos.forEach(clip=>clip.pause());
    updateAdToggle();
  }
  function alignPeer(source){
    const peer=adVideos.find(clip=>clip!==source);
    if(!peer||peer.readyState<1)return;
    const next=Math.min(source.currentTime,peer.duration);
    if(Number.isFinite(next)&&Math.abs(peer.currentTime-next)>.06)peer.currentTime=next;
  }
  function keepPairAligned(){
    if(!adPlayer.open)return;
    const [reference,result]=adVideos;
    if(adPlaying&&adVideos.every(clip=>clip.readyState>=3&&!clip.seeking)){
      if(Math.abs(reference.currentTime-result.currentTime)>.15)alignPeer(reference);
    }
    adFrame=requestAnimationFrame(keepPairAligned);
  }
  function playPair(reset=false){
    adPlaying=true;
    updateAdToggle();
    const pending=adVideos.map(clip=>{
      if(reset)clip.currentTime=0;
      return clip.play();
    });
    Promise.allSettled(pending).then(results=>{
      if(adPlayer.open&&results.some(r=>r.status==='rejected')){
        pausePair();
        adStatus.textContent='点击继续对照，即可同步播放两侧视频。';
      }
    });
  }
  adVideos.forEach(clip=>{
    clip.addEventListener('play',()=>{
      if(!adPlayer.open||adPlaying)return;
      alignPeer(clip);
      playPair();
    });
    clip.addEventListener('pause',()=>{
      if(adPlayer.open&&adPlaying&&clip.paused)pausePair();
    });
    clip.addEventListener('seeking',()=>{if(adPlayer.open)alignPeer(clip);});
    clip.addEventListener('ratechange',()=>{
      if(!adPlayer.open)return;
      adVideos.forEach(peer=>{
        if(peer!==clip&&peer.playbackRate!==clip.playbackRate)peer.playbackRate=clip.playbackRate;
      });
    });
    clip.addEventListener('ended',()=>{if(adPlayer.open)pausePair();});
    clip.addEventListener('error',()=>{
      if(!adPlayer.open||!clip.hasAttribute('src'))return;
      pausePair();
      adStatus.textContent='视频加载失败，请关闭后重新打开对照。';
    });
  });
  document.querySelectorAll('[data-ad-pair]').forEach(button=>button.addEventListener('click',()=>{
    const key=button.dataset.adPair;
    if(!Object.hasOwn(adCases,key)||adPlayer.open)return;
    adOpener=button;
    const pair=adCases[key];
    document.getElementById('ad-player-title').textContent=pair.title+' · 对照播放';
    document.getElementById('ad-player-kind').textContent=pair.kind||'广告复刻 · 原片 / 结果';
    document.getElementById('ad-result-label').textContent=pair.label||'换品结果';
    adVideos[1].setAttribute('aria-label',pair.label||'换品结果');
    adStatus.textContent='';
    adVideos.forEach((clip,index)=>{
      clip.muted=true;
      clip.playbackRate=1;
      clip.src=`assets/ad-cases/${index?pair.result:pair.reference}.mp4`;
    });
    adPlayer.showModal();
    adFrame=requestAnimationFrame(keepPairAligned);
    playPair();
  }));
  document.getElementById('ad-play-both').addEventListener('click',()=>{adStatus.textContent='';playPair(true);});
  adToggle.addEventListener('click',()=>{
    adStatus.textContent='';
    if(adPlaying)pausePair();
    else playPair(adVideos.some(clip=>clip.ended));
  });
  adPlayer.addEventListener('close',()=>{
    cancelAnimationFrame(adFrame);
    pausePair();
    adVideos.forEach(clip=>{clip.pause();clip.removeAttribute('src');clip.load();});
    adOpener?.focus({preventScroll:true});
    adOpener=null;
  });
  performance.mark('coco:ui-ready');
})();
