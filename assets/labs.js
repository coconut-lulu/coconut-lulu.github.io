'use strict';
(() => {
  const dialog=document.getElementById('lab-dialog'),content=document.getElementById('lab-content');
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let mounted=null,opener=null;
  const titles={film:['01 / 多模态 AGENT','镜序 · 可恢复的成片工作台'],balance:['02 / 策略实验','衡量 · 收入与相关性沙盒'],evidence:['03 / 可信 AI','证据台 · 让答案可追溯']};
  const thinking=(parts)=>`<details class="product-thinking"><summary>这项产品决策，为什么这样做？</summary><div class="thinking-grid">${parts.map(p=>`<div><h4>${p[0]}</h4><p>${p[1]}</p></div>`).join('')}</div></details>`;
  function exportJSON(value,name){
    const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function open(kind,button){
    if(!titles[kind])return;
    mounted?.destroy?.();opener=button||document.activeElement;
    document.getElementById('dialog-kicker').textContent=titles[kind][0];
    document.getElementById('dialog-title').textContent=titles[kind][1];
    mounted=({film:mountFilm,balance:mountBalance,evidence:mountEvidence}[kind])();
    if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
  }
  document.querySelectorAll('[data-lab]').forEach(b=>b.addEventListener('click',()=>open(b.dataset.lab,b)));
  document.querySelectorAll('[data-open-lab]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();open(b.dataset.openLab,b);}));
  document.querySelector('.dialog-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  dialog.addEventListener('close',()=>{mounted?.destroy?.();mounted=null;opener?.focus({preventScroll:true});});

  function mountFilm(){
    content.innerHTML=`<div class="demo-layout">
      <aside class="demo-panel"><h3>把生成变成可控任务</h3>
        <label class="field">创作目标<textarea id="film-brief" maxlength="180">为一款便携咖啡杯制作 15 秒短片，突出日常场景、材质细节与陪伴感。</textarea></label>
        <label class="field">预算上限（演示点数）<input id="film-budget" type="number" min="1" max="200" value="50"></label>
        <label class="field">复用资产<select id="film-asset"><option value="cafe">同一咖啡师 / 暖色咖啡店</option><option value="city">同一通勤者 / 清晨街道</option></select></label>
        <label class="field-check"><input id="film-failure" type="checkbox" checked> 让镜头 02 首次模拟超时</label>
        <div class="demo-actions"><button class="demo-button" id="film-run" type="button">确认分镜并运行</button><button class="demo-button secondary" id="film-stop" type="button" disabled>暂停任务</button><button class="demo-button secondary" id="film-export" type="button">导出项目 JSON ↗</button></div>
        <p class="demo-help">这是任务流程模拟，不会生成真实视频。规划 4 点、每镜头图像 3 点、视频 8 点；演示失败视为已消耗计算点数。</p>
      </aside>
      <div class="demo-main"><div class="demo-topline"><h3>分镜确认台</h3><span id="film-summary">3 个镜头 · 可直接编辑</span></div>
        <div class="workflow-steps" aria-label="工作流"><span>需求解析</span><span>脚本</span><span>分镜确认</span><span>图像</span><span>视频</span></div>
        <div class="shot-list" id="film-shots"></div>
        <div class="run-ledger"><div><strong id="film-cost">0 / 50</strong><span>已消耗 / 预算点数</span></div><div><strong id="film-done">0 / 3</strong><span>就绪镜头</span></div><div><strong id="film-checkpoints">0</strong><span>可复用检查点</span></div></div>
        <div class="run-log" id="film-log" role="status" aria-live="polite">等待人工确认。可编辑任意镜头，然后运行。</div>
        <p class="demo-help" id="film-message">先制造一次失败，再只重试镜头 02；观察其他镜头是否保留。</p>
      </div></div>${thinking([
        ['用户与最小范围','面向需要反复修改广告短片的创作者。MVP 优先解决单镜头编辑、任务可视化和断点恢复；暂不加入自动剪辑、多轨音频与模板市场。'],
        ['关键取舍','把“生成”拆为可恢复节点，牺牲一步到位的表面简洁，换取可编辑性、预算可预测性和错误定位。修改图像 Prompt 会使该镜头图像及视频失效；其他镜头保持。'],
        ['下一步怎么验证','计划对比全量重跑与局部恢复，记录完成率、有效镜头成本、人工修改次数、角色一致性和恢复耗时。用真实模型补充超时、限流、资产失效等用例；目前无线上实验结论。']
      ])}`;
    const shots=[
      {title:'开场 · 一个日常瞬间',prompt:'中景：同一角色在统一场景拿起咖啡杯，自然动作，柔和晨光。',state:'idle',image:false,video:false,version:1,injected:false},
      {title:'细节 · 触感与材质',prompt:'特写：保持咖啡杯造型、颜色与角色手部一致，展示杯沿、纹理和热气。',state:'idle',image:false,video:false,version:1,injected:false},
      {title:'收束 · 让日常发生',prompt:'远景：复用同一角色和场景资产，角色带着咖啡离开，留出结尾字幕空间。',state:'idle',image:false,video:false,version:1,injected:false}
    ];
    let spent=0,planned=false,running=false,alive=true,token=0,logs=[];
    const $=id=>content.querySelector(`#${id}`);
    const budget=()=>Math.max(0,Number($('film-budget').value)||0);
    const stateNames={idle:'待确认',image:'图像生成中',video:'视频生成中',done:'已就绪',failed:'视频超时',paused:'已暂停',stale:'修改待更新',blocked:'预算不足'};
    function log(text){logs.push(text);$('film-log').textContent=logs.slice(-6).join('\n');}
    function renderShots(){
      $('film-shots').innerHTML=shots.map((s,i)=>`<div class="shot" data-shot="${i}"><span class="shot-index">${String(i+1).padStart(2,'0')}</span><div><input data-title="${i}" value="${escape(s.title)}" maxlength="50" aria-label="镜头${i+1}标题" ${running?'disabled':''}><textarea data-prompt="${i}" maxlength="350" aria-label="镜头${i+1}提示词" ${running?'disabled':''}>${escape(s.prompt)}</textarea></div><div class="shot-status"><span class="state-pill ${['failed','blocked'].includes(s.state)?'fail':''}">${stateNames[s.state]}</span><span>v${s.version} · ${s.image?'图像已缓存':'图像待生成'}</span>${['failed','paused','stale','blocked'].includes(s.state)?`<button data-retry="${i}" type="button" ${running?'disabled':''}>${s.image?'只重试视频':'更新本镜头'} ↗</button>`:''}</div></div>`).join('');
    }
    function meters(){
      $('film-cost').textContent=`${spent} / ${budget()}`;
      $('film-done').textContent=`${shots.filter(s=>s.video).length} / 3`;
      $('film-checkpoints').textContent=shots.reduce((n,s)=>n+Number(s.image)+Number(s.video),0);
      $('film-run').disabled=running;$('film-stop').disabled=!running;
      $('film-budget').disabled=running;$('film-asset').disabled=running;$('film-brief').disabled=running;
      $('film-failure').disabled=running;
      $('film-run').textContent=shots.every(s=>s.video)?'全部就绪 · 编辑后再运行':planned?'运行待完成节点':'确认分镜并运行';
      $('film-summary').textContent=running?'任务运行中 · 保留成功节点':`${shots.filter(s=>s.video).length} / 3 就绪 · 可编辑`;
    }
    const costFor=s=>Number(!s.image)*3+Number(!s.video)*8;
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    async function run(index=null){
      if(running)return;
      const ids=index===null?shots.map((s,i)=>i).filter(i=>!shots[i].video):[index];
      if(!ids.length){$('film-message').textContent='所有镜头均已就绪。修改一个镜头后，可单独更新。';return;}
      if(!String($('film-brief').value).trim()||ids.some(i=>!shots[i].prompt.trim()||!shots[i].title.trim())){$('film-message').textContent='请填写创作目标，以及待生成镜头的标题与提示词。';return;}
      const needed=(!planned?4:0)+ids.reduce((n,i)=>n+costFor(shots[i]),0);
      if(spent+needed>budget()){$('film-message').textContent=`预算不足：本轮需要 ${needed} 点，剩余 ${budget()-spent} 点。请提高预算或只选择一个镜头。`;log(`预算检查拦截；没有发起模拟调用。`);return;}
      running=true;const myToken=++token;renderShots();meters();
      const valid=()=>alive&&myToken===token;
      if(!planned){
        spent+=4;planned=true;log('解析 → 脚本 → 分镜确认；规划完成，消耗 4 点。');meters();
        await wait(250);if(!valid())return;
      }
      for(const i of ids){
        const s=shots[i];
        if(!s.image){
          s.state='image';spent+=3;renderShots();meters();log(`镜头 ${i+1}：图像节点开始（3 点），资产 ${$('film-asset').value}。`);
          await wait(360);if(!valid())return;
          s.image=true;log(`镜头 ${i+1}：图像检查点已保存。`);
        }else log(`镜头 ${i+1}：复用图像检查点，无重复图像调用。`);
        s.state='video';spent+=8;renderShots();meters();
        await wait(460);if(!valid())return;
        if(i===1&&$('film-failure').checked&&!s.injected){
          s.injected=true;s.state='failed';log('镜头 2：演示超时。图像检查点保留；其他镜头继续。');
        }else{s.video=true;s.state='done';log(`镜头 ${i+1}：视频就绪；已保存版本 v${s.version}。`);}
        renderShots();meters();
      }
      running=false;renderShots();meters();
      $('film-message').textContent=shots.every(s=>s.video)?'3 个镜头全部就绪。试着改写一个镜头：只会失效该镜头的图像与视频。':`有 ${shots.filter(s=>!s.video).length} 个镜头待完成。点击对应镜头的重试按钮，继续使用检查点。`;
    }
    function invalidate(i){
      const s=shots[i],wasGenerated=s.image||s.video;
      s.image=false;s.video=false;s.state=wasGenerated||s.state==='stale'?'stale':'idle';
      if(wasGenerated)s.version++;
      const box=$('film-shots').querySelector(`[data-shot="${i}"]`);
      box.querySelector('.state-pill').textContent=stateNames[s.state];
      box.querySelector('.state-pill').classList.remove('fail');
      box.querySelector('.shot-status>span:nth-child(2)').textContent=`v${s.version} · 图像待生成`;
      if(wasGenerated&&!box.querySelector('[data-retry]'))box.querySelector('.shot-status').insertAdjacentHTML('beforeend',`<button data-retry="${i}" type="button">更新本镜头 ↗</button>`);
      if(box.querySelector('[data-retry]'))box.querySelector('[data-retry]').textContent='更新本镜头 ↗';
      meters();
      if(wasGenerated){log(`镜头 ${i+1} 输入修改：仅失效该镜头下游节点。`);$('film-message').textContent=`镜头 ${i+1} 待更新，其他成功镜头与资产保留。`;}
    }
    $('film-shots').addEventListener('input',e=>{
      const title=e.target.dataset.title,prompt=e.target.dataset.prompt;
      const key=title!==undefined?'title':prompt!==undefined?'prompt':null;
      if(!key||running)return;
      const i=Number(title??prompt);shots[i][key]=e.target.value;invalidate(i);
    });
    $('film-shots').addEventListener('click',e=>{const b=e.target.closest('[data-retry]');if(b)run(Number(b.dataset.retry));});
    $('film-budget').addEventListener('input',meters);
    $('film-asset').addEventListener('change',()=>{shots.forEach((s,i)=>invalidate(i));log('共享角色 / 场景资产改变：三个镜头的图像及视频均需更新。');renderShots();});
    $('film-brief').addEventListener('change',()=>{
      if(!planned)return;
      planned=false;shots.forEach((s,i)=>invalidate(i));renderShots();log('全局创作目标改变：重新确认规划，已有点数不退回。');
    });
    $('film-run').addEventListener('click',()=>run());
    $('film-stop').addEventListener('click',()=>{
      token++;running=false;
      for(const s of shots)if(['image','video'].includes(s.state))s.state='paused';
      log('任务已暂停；已完成检查点保留，已消耗点数不退回。');renderShots();meters();
    });
    $('film-export').addEventListener('click',()=>exportJSON({
      kind:'concept-demo',realModelCalls:false,brief:$('film-brief').value,sharedAsset:$('film-asset').value,budget:budget(),spentDemoCredits:spent,
      pricing:{planning:4,image:3,video:8},shots:shots.map((s,i)=>({id:`shot-${i+1}`,durationSeconds:5,title:s.title,prompt:s.prompt,version:s.version,state:s.state,dependencies:['shared-character','shared-scene'],checkpoints:{image:s.image,video:s.video}})),
      ledger:logs
    },'镜序-演示项目.json'));
    renderShots();meters();
    return {destroy(){alive=false;token++;}};
  }

  function mountBalance(){
    const ads=[
      {id:'A01',name:'运动鞋',bid:18.4,relevance:.24},{id:'A02',name:'咖啡订阅',bid:10.8,relevance:.92},
      {id:'A03',name:'便携咖啡杯',bid:9.4,relevance:.97},{id:'A04',name:'旅行酒店',bid:17.2,relevance:.33},
      {id:'A05',name:'通勤背包',bid:14.6,relevance:.52},{id:'A06',name:'桌面收纳',bid:11.7,relevance:.61},
      {id:'A07',name:'咖啡机',bid:8.7,relevance:.89},{id:'A08',name:'手机套餐',bid:20.1,relevance:.12},
      {id:'A09',name:'早餐麦片',bid:12.1,relevance:.69},{id:'A10',name:'厨房用品',bid:13.4,relevance:.48},
      {id:'A11',name:'烘焙课程',bid:7.9,relevance:.81},{id:'A12',name:'居家香氛',bid:15.3,relevance:.42}
    ];
    content.innerHTML=`<div class="demo-layout"><aside class="demo-panel"><h3>把取舍交给实验</h3>
      <label class="field">策略位置<select id="balance-mode"><option value="rank">下游相关性排序</option><option value="filter">前置相关性过滤</option></select></label>
      <label class="field">相关性权重 <strong id="weight-value">0.55</strong><input id="balance-weight" type="range" min="0" max="100" value="55"></label>
      <label class="field">前置过滤阈值 <strong id="threshold-value">0.65</strong><input id="balance-threshold" type="range" min="0" max="100" value="65"></label>
      <div class="demo-actions"><button class="demo-button" id="balance-save" type="button">保存当前对照</button><button class="demo-button secondary" id="balance-export" type="button">导出实验卡 JSON ↗</button></div>
      <p class="demo-help">背景：用户在看咖啡生活视频。12 个虚构广告，固定 10,000 次曝光，选前 3 个广告均匀曝光。数值不对应快手真实实验。</p>
      <p class="demo-help">排序分 =（1−权重）×归一化出价 + 权重×相关性。过滤策略先筛选，再按出价排序。没有拟合真实拍卖与转化。</p>
    </aside><div class="demo-main">
      <div class="demo-topline"><h3>同一份候选数据，观察不同选择</h3><span>固定输入 / 规则模拟</span></div>
      <div class="result-metrics"><div><strong id="balance-pool"></strong><span>可参与排序的广告</span></div><div><strong id="balance-revenue"></strong><span>示意收入（演示单位）</span></div><div><strong id="balance-rel"></strong><span>入选广告平均相关性</span></div></div>
      <div class="table-wrap"><table class="demo-table"><thead><tr><th>广告</th><th>出价 CPM</th><th>相关性</th><th>排序分</th><th>本轮状态</th></tr></thead><tbody id="balance-table"></tbody></table></div>
      <p class="strategy-result" id="balance-explanation" role="status"></p><p class="demo-help" id="balance-baseline">先保存一份对照，再更改策略或权重。</p>
    </div></div>${thinking([
      ['为什么值得做','前置过滤会压缩候选集合；下游重排保留候选但也可能牺牲部分收入。把位置和权重分开，能让业务约束成为可讨论的产品参数。相关性只是体验代理指标，不能直接等同用户满意度。'],
      ['真实实验该怎么做','计划以默认召回为控制组，设置多组下游相关性参数实验组，用户级稳定分桶，保持频控与预算一致；观察收入、转化、完播、广告负反馈以及作者收益，按场景分层，在体验护栏内寻找收益最优配置。'],
      ['判断与边界','上线前需要预先确定体验护栏、样本量与实验周期，比较满足护栏的各组收益。本沙盒只演示收入与相关性的规则取舍，未实现真实体验护栏，也不估计实际转化或证明策略因果收益。']
    ])}`;
    const $=id=>content.querySelector(`#${id}`);
    let snapshot=null,current=null;
    function update(){
      const mode=$('balance-mode').value,weight=Number($('balance-weight').value)/100,threshold=Number($('balance-threshold').value)/100;
      $('weight-value').textContent=weight.toFixed(2);$('threshold-value').textContent=threshold.toFixed(2);
      $('balance-weight').disabled=mode==='filter';$('balance-threshold').disabled=mode==='rank';
      const maxBid=Math.max(...ads.map(a=>a.bid));
      const candidates=ads.filter(a=>mode==='rank'||a.relevance>=threshold);
      const ranked=candidates.map(a=>({...a,score:mode==='rank'?(1-weight)*a.bid/maxBid+weight*a.relevance:a.bid/maxBid})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
      const chosen=ranked.slice(0,3),chosenIDs=new Set(chosen.map(a=>a.id));
      const avgBid=chosen.length?chosen.reduce((n,a)=>n+a.bid,0)/chosen.length:0;
      const avgRel=chosen.length?chosen.reduce((n,a)=>n+a.relevance,0)/chosen.length:0;
      current={mode,weight,threshold,candidateCount:candidates.length,selected:chosen.map(a=>a.id),demoRevenue:avgBid*10,averageRelevance:avgRel};
      $('balance-pool').textContent=`${candidates.length} / 12`;$('balance-revenue').textContent=current.demoRevenue.toFixed(1);$('balance-rel').textContent=avgRel.toFixed(2);
      const all=[...ranked,...ads.filter(a=>!candidates.includes(a)).map(a=>({...a,score:null}))];
      $('balance-table').innerHTML=all.map(a=>`<tr class="${chosenIDs.has(a.id)?'selected':''}"><td>${a.id} · ${a.name}</td><td>${a.bid.toFixed(1)}</td><td>${a.relevance.toFixed(2)}</td><td>${a.score===null?'—':a.score.toFixed(3)}</td><td class="${chosenIDs.has(a.id)?'selected-mark':''}">${chosenIDs.has(a.id)?'● 入选':a.score===null?'前置过滤':'保留候选'}</td></tr>`).join('');
      $('balance-explanation').textContent=!chosen.length?'阈值超过所有候选相关性，本轮无广告可入选。降低阈值后再观察。':mode==='filter'?`前置过滤排除 ${12-candidates.length} 个广告；剩余 ${candidates.length} 个广告按出价排序。注意候选空间变化。`:`12 个候选全部保留，权重 ${weight.toFixed(2)} 调节收入与相关性的排序取舍。`;
      if(snapshot){
        const delta=current.demoRevenue-snapshot.demoRevenue,relDelta=avgRel-snapshot.averageRelevance;
        $('balance-baseline').textContent=`相对保存的${snapshot.mode==='rank'?'下游排序':'前置过滤'}对照：示意收入 ${delta>=0?'+':''}${delta.toFixed(1)}，平均相关性 ${relDelta>=0?'+':''}${relDelta.toFixed(2)}。仅是同一虚构数据上的规则差异。`;
      }
    }
    for(const id of ['balance-mode','balance-weight','balance-threshold'])$(id).addEventListener('input',update);
    $('balance-save').addEventListener('click',()=>{snapshot={...current};update();$('balance-save').textContent='对照已保存 · 可再次更新';});
    $('balance-export').addEventListener('click',()=>exportJSON({
      kind:'concept-demo',realBusinessData:false,formula:'score=(1-weight)*bid/maxBid + weight*relevance',assumptions:{impressions:10000,slots:3,equalExposure:true,notAuction:true},
      control:snapshot,current,candidates:ads,
      proposedExperiment:{unit:'user',control:'default recall',treatment:'downstream relevance rerank',primary:['revenue per mille','conversion'],guardrails:['completion','negative feedback','frequency','author income'],next:'Estimate sample size and pre-register thresholds before online validation'}
    },'衡量-演示实验卡.json'));
    update();return {};
  }

  function mountEvidence(){
    const sources=[
      {id:'S1',title:'素材许可规则 v2',type:'正式规则 · 演示',date:'2026-09-01',topic:'license',trusted:true,text:'已取得授权的自有素材，可将生成产物用于商业发布。第三方人物、品牌与音频素材需要对应授权；本规则不授予第三方权利。'},
      {id:'S2',title:'任务预算与恢复规则',type:'正式规则 · 演示',date:'2026-09-02',topic:'budget',trusted:true,text:'每个演示任务预算上限为 50 点。失败节点可从已保存检查点恢复；重试仅计入实际执行的节点点数。已完成节点不重复计费，已消耗点数不退回。'},
      {id:'S3',title:'团队 FAQ（未同步）',type:'旧版内部说明 · 演示',date:'2026-08-28',topic:'license',trusted:false,text:'当前生成产物仅限内部演示，不支持商业发布。此 FAQ 尚未同步后续素材许可规则更新。'}
    ];
    content.innerHTML=`<div class="demo-layout"><aside class="demo-panel"><h3>证据范围</h3><p class="demo-help">以下是为原型编写的虚构工作室资料。勾选来源，观察依据变化。</p>
      ${sources.map(s=>`<label class="source-choice"><input type="checkbox" data-source="${s.id}" checked><div>${s.title}<span>${s.type}<br>${s.date}</span></div></label>`).join('')}
      <p class="demo-help">来源优先级：正式规则高于未同步 FAQ；时间与适用范围也需要人工核验。</p>
    </aside><div class="demo-main"><h3>从问题，到可核验的判断</h3>
      <label class="field">你想核验什么？<input class="demo-search" id="evidence-query" maxlength="150" placeholder="例如：生成的素材可以商用吗？"></label>
      <div class="query-chips"><button data-query="生成的素材可以商用吗？" type="button">素材能商用吗？</button><button data-query="任务失败后的重试会重复计费吗？" type="button">失败重试怎么计费？</button><button data-query="退款需要多长时间？" type="button">试试没有证据的问题</button></div>
      <button class="demo-button" id="evidence-run" type="button">检索并核验 →</button>
      <div class="answer-box" id="evidence-answer" style="margin-top:16px" role="status"><span class="answer-label">等待问题</span><h4>答案需要一条可追溯的路径。</h4><p>试试“素材能商用吗”，你会看到正式规则与旧 FAQ 的说法差异。再取消正式规则，观察是否仍应作出确定回答。</p></div>
      <div class="source-view" id="source-view" hidden></div>
      <p class="demo-help">本原型用关键词匹配与规则组织答案，展示引用、冲突和证据不足的产品交互；不是完整 RAG，也没有进行大模型推理。</p>
    </div></div>${thinking([
      ['用户与场景','面向需要快速整理产品规则、客户材料和方案依据的产品经理。把结论、出处、版本与适用范围放在一起，减少“看起来正确但无法复核”的输出。'],
      ['交互取舍','不提供虚假的置信度百分比。以“有正式依据 / 来源不一致 / 依据不足”表达状态；支持查看原文、控制来源范围，并在缺少可靠证据时停下来。'],
      ['下一步怎么验证','计划建立有答案、无答案、过期版本、来源冲突等测试集；评估引用准确率、结论支持率、冲突召回与错误拒答率，再测用户复核耗时。接入真实检索与模型后，需验证跨文档推理、权限与提示注入。']
    ])}`;
    const $=id=>content.querySelector(`#${id}`);
    let lastQuery='';
    function run(){
      const query=$('evidence-query').value.trim();if(!query){$('evidence-query').focus();return;}
      lastQuery=query;
      const selected=new Set([...content.querySelectorAll('[data-source]:checked')].map(c=>c.dataset.source));
      const license=/商用|商业|授权|许可|素材|版权/.test(query),budget=/预算|点数|失败|重试|计费|重复|恢复/.test(query);
      const topic=license&&!budget?'license':budget&&!license?'budget':null;
      const hits=sources.filter(s=>selected.has(s.id)&&s.topic===topic);
      let label,title,answer,conflict=false;
      if(!topic||!hits.length){
        label='依据不足';title='当前材料不能支持这个结论。';
        answer=license&&budget?'问题同时包含许可与计费，请拆成两个问题分别核验。':topic?'所选来源没有覆盖这个问题。请补充正式规则或开启相关来源后再核验。':'当前演示材料没有覆盖该问题。需要补充对应的正式规则、版本与适用范围；暂不编造答案。';
      }else if(topic==='license'){
        const official=hits.find(s=>s.trusted),old=hits.find(s=>!s.trusted);
        if(official&&old){label='来源说法不一致';conflict=true;title='可以有条件商用，但旧 FAQ 尚未同步。';answer='正式规则 v2 支持已获授权的自有素材商业发布；第三方人物、品牌与音频仍需授权。旧 FAQ 写着“仅限内部演示”。正式规则较新且优先级更高，建议核验适用范围，并推动 FAQ 更新。';}
        else if(official){label='有正式依据';title='在素材授权范围内，可以商业发布。';answer='正式规则明确允许已取得授权的自有素材产物用于商业发布。第三方人物、品牌与音频仍需相应授权，不能将“可以商用”理解为所有素材无条件可用。';}
        else{label='仅有旧版说明';conflict=true;title='还不能确定当前是否允许商用。';answer='目前只检索到未同步的旧 FAQ，它写着“仅限内部演示”，但也明确尚未同步后续规则。请补充最新正式许可规则，再形成当前结论。';}
      }else{label='有正式依据';title='复用检查点，重试按实际执行节点计费。';answer='演示任务上限 50 点。失败可从已保存检查点恢复，已完成节点不重复计费；重试执行的节点会消耗点数，已消耗点数不退回。预算应在重试前再次校验。';}
      $('evidence-answer').innerHTML=`<span class="answer-label ${conflict?'conflict':''}">${label}</span><h4>${title}</h4><p>${answer}</p>${hits.length?`<div class="citation-links">${hits.map(s=>`<button data-citation="${s.id}" type="button">[${s.id}] ${s.title} ↗</button>`).join('')}</div>`:''}`;
      $('source-view').hidden=true;
    }
    $('evidence-run').addEventListener('click',run);
    $('evidence-query').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();run();}});
    content.querySelectorAll('[data-query]').forEach(b=>b.addEventListener('click',()=>{$('evidence-query').value=b.dataset.query;run();}));
    content.querySelectorAll('[data-source]').forEach(c=>c.addEventListener('change',()=>{if(lastQuery)run();}));
    $('evidence-answer').addEventListener('click',e=>{
      const b=e.target.closest('[data-citation]');if(!b)return;
      const s=sources.find(s=>s.id===b.dataset.citation);if(!s)return;
      $('source-view').hidden=false;$('source-view').innerHTML=`<strong>[${s.id}] ${s.title}</strong>${s.text}<span>${s.type} · 版本日期 ${s.date} · 原文摘录</span>`;
    });
    return {};
  }
})();
