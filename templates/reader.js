desk=(()=>{
  const $=id=>document.getElementById(id);
  const root=$('view-review'), host=$('reader-scroll'), rail=$('outline-rail');
  const keys=STORAGE_KEY+':read:', initials=DATA.manuscripts[0];
  if(!initials)return;
  let pane='toc',marks={},storage='',all=[],visible=[],selected='',returnTo=null,focusFlag='all';
  const icons={menu:'M3 5h18v14H3z M9 5v14',check:'m4 12 5 5L20 6',bookmark:'M6 4h12v17l-6-4-6 4z',pencil:'M4 20l4-1L20 7l-3-3L5 16z M14 7l3 3',prev:'m14 6-6 6 6 6',next:'m10 6 6 6-6 6',history:'M3 12a9 9 0 1 0 3-6L3 9m0-6v6h6m3-2v6l4 2',book:'M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3z M12 6v16',back:'M20 12H4m6 6-6-6 6-6'};
  const icon=k=>'<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+icons[k]+'"/></svg>';
  const button=(a,t,g='',hint='')=>'<button type="button" data-desk="'+a+'" title="'+esc(hint||t)+'" aria-label="'+esc(hint||t)+'">'+(g?icon(g):'')+t+'</button>';
  const version=(tag,v)=>'<span class="label">'+tag+'</span><span class="pv-file" title="'+esc(v)+'">'+esc(v)+'</span>';
  const shelf=document.createElement('aside');shelf.id='shelf';rail.before(shelf);
  shelf.innerHTML='<div class="pv-chapter"><button id="pv-which" type="button" aria-label="切换论文章节">'+icon('book')+'<span></span><b>⌄</b></button><div id="pv-chooser" hidden></div></div>'+
    '<div class="pv-tabs"><button data-pane="toc">目录</button><button data-pane="changes">修订</button><button data-pane="history">版本</button></div><div id="pv-list" hidden></div>';
  shelf.insertBefore(rail,$('pv-list'));
  $('reader-bar').insertAdjacentHTML('beforebegin','<div id="pv-header">'+button('menu','','menu','收起或展开章节目录')+'<div id="pv-heading"></div><div id="pv-exports"></div></div>');
  host.insertAdjacentHTML('beforebegin','<div id="pair-row"></div>');
  host.insertAdjacentHTML('afterend','<div id="pv-footer"><div id="pv-meter"></div><div id="pv-navigate"></div><div id="pv-actions"></div></div>');
  const list=$('pv-list'),chooser=$('pv-chooser');
  const chapters=pvBook?.chapters||[{title:DATA.project_name,versions:initials.all_versions||[]}];
  function go(ch,v){
    if(!pvBook)return;
    if(state.draftBody.trim()||state.editingCommentId||drafts.size||state.storageWarning){draftNotice('请先保存当前批注，再切换章节或版本。');return}
    savePrefs(true);
    const next='#chapter='+ch+'&version='+v;
    if(location.hash===next)return;
    if(pvLink)return pvLink.go(next);
    location.replace(next);location.reload();
  }
  function init(){
    const guide=document.createElement('dialog');
    guide.id='pv-instructions';
    guide.innerHTML='<form method="dialog"><button aria-label="关闭帮助">×</button></form><h2>审阅一轮稿件</h2>'+
      '<h3>一　选择章节和版本</h3><p>点击左上章节名切换章节。在「版本」选一份稿件，再把更早的版本设为左侧基线。旧稿只读。</p>'+
      '<h3>二　逐处对照</h3><p>左边是改前，右边是改后。「仅看变化」隐藏未修改段落。按 J / K 前后跳转，R 标为已读，B 留到稍后。已读只记录阅读进度。</p>'+
      '<h3>三　精修与批注</h3><p>选中右侧文字添加批注，Ctrl + Enter 提交。左侧保留旧稿，点击右侧 Markdown 标题、段落和表格即可直接改写。Word 稿可对照和批注。在「版本」里可以保存和恢复本地精修记录。</p>'+
      '<h3>四　交接下一轮</h3><p>先保存最后一条批注。Markdown 稿点「导出给 AI」，把 ZIP 交给写作助手。Word 稿从「批注管理」导出待办。新一轮稿件需重新生成审阅页。暂存仅在同一浏览器和页面路径有效。</p>';
    document.body.append(guide);
    const help=document.createElement('button');help.id='pv-help';help.type='button';help.title='审阅帮助与快捷键';help.setAttribute('aria-label',help.title);help.textContent='?';help.onclick=()=>guide.showModal();
    $('btn-open-export').after(help);
    document.body.classList.add('pv-reader');
    document.body.dataset.pane='review';
    $('tb-name').textContent=pvBook?.title||DATA.project_name;
    $('tb-name').title=$('tb-name').textContent;
    $('tb-ver').hidden=true;
    $('pv-which').querySelector('span').textContent=chapters[pvIndex].title;
    $('pv-which').title=chapters[pvIndex].title;
    chooser.innerHTML='<strong>论文章节</strong>'+chapters.map((c,i)=>'<button data-chapter="'+i+'" class="'+(i===pvIndex?'selected':'')+'">'+esc(c.title)+'<small>'+Math.max(1,c.versions.length)+' 版</small></button>').join('')+
      (chapters.length===1?'<p>本页仅载入这一章。可用章节清单生成多章工作台。</p>':'');
    if(paperEditor){
      const exp=$('pv-exports');
      for(const id of ['save-md','save-round'])if($(id))exp.append($(id));
      $('save-round').textContent='导出给 AI';
      $('save-round').title='下载本轮 ZIP，包含修改后的 Markdown、待处理批注和图件';
    }
    if(state.railOpen)$('btn-toggle-rail').click();
    const ms=currentMs();
    if(hasAnyDiff(ms)&&!state.bilingual){
      state.mode='compare';
      if(['clean','diff','compare'].includes(SAVED_PREFS.mode))state.mode=SAVED_PREFS.mode;
    }
    if(pvBook){
      document.title=DATA.project_name+' · '+pvEntry.label+' · Paper Viewer';
      document.querySelector('[data-view="timeline"]').textContent='版本历史';
      document.querySelector('[data-view="files"]').hidden=true;
    }
    const side=new URLSearchParams(location.hash.slice(1));
    if(pvBook&&side.has('base')&&ms.compare_baselines.some(b=>b.id===side.get('base')))state.compareBaseByLang[ms.lang]=side.get('base');
  }
  function markKey(sec,p){
    return sec.id+'/'+(p?(p.pv||'p'+p.idx):'heading');
  }
  function collect(ms){
    const k=keys+ms.content_hash+':'+(ms.prev_rel||'none')+':'+ms.active_baseline_id;
    if(storage!==k){
      storage=k;marks={};
      try{marks=JSON.parse(localStorage.getItem(k)||'{}');selected=localStorage.getItem(k+':current')||''}catch{}
    }
    all=[];
    for(const sec of ms.sections){
      if(sec.new_only||sec.old_only||sec.prev_heading&&sec.heading!==sec.prev_heading)all.push({id:markKey(sec),sec,p:null,kind:'heading',text:sec.heading});
      for(const p of sec.paragraphs)if(p.kind!=='equal'){
        all.push({id:markKey(sec,p),sec,p,kind:p.kind,text:p.plain||sec.heading});
      }
    }
    const lookup=new Map(all.map(x=>[x.id,x]));
    for(const art of $('paper-stream').querySelectorAll('.sec-block')){
      const sec=ms.sections.find(s=>s.id===art.dataset.secBlock);
      if(!sec)continue;
      const head=lookup.get(markKey(sec));if(head)head.el=art.querySelector('.sec-head');
      for(const el of art.querySelectorAll('.para-wrap[data-para-idx]')){
        const p=sec.paragraphs.find(p=>p.idx===+el.dataset.paraIdx);
        if(!p)continue;
        const row=lookup.get(markKey(sec,p));if(row)row.el=el;
        if(state.mode==='compare'&&!state.bilingual){
          el.dataset.paraKind=p.kind;
          if(!el.querySelector('[data-pv]'))compare(el,p);
        }
      }
    }
    visible=all.filter(x=>x.el&&!x.el.hidden);
    if(!visible.some(x=>x.id===selected))selected=visible[0]?.id||'';
    for(const x of visible){
      x.el.dataset.change=x.id;x.el.dataset.review=marks[x.id]||'';
    }
  }
  function paint(){
    if(!CSS.highlights)return;
    CSS.highlights.delete('pv-minus');CSS.highlights.delete('pv-plus');
    if(state.mode!=='compare'||state.bilingual)return;
    const del=new Highlight(),ins=new Highlight();
    for(const pair of host.querySelectorAll('.pv-head-pair,.para-wrap[data-para-kind=replace] .compare-grid:has(p[data-pv])')){
      const left=pair.querySelector('.pv-before-title')||pair.querySelector('.compare-col--before');
      const right=pair.querySelector('.sec-h-title,p[data-pv]');
      if(!left||!right||pair.querySelector('.pv-empty'))continue;
      const a=left.cloneNode(true);a.querySelectorAll('.compare-label,.pv-thread').forEach(n=>n.remove());
      const b=document.createElement('span');b.textContent=right.textContent;
      const old=a.textContent;
      a.textContent=old;
      highlightEdits(a,b);
      for(const [tmp,real,ink] of [[a,left,del],[b,right,ins]]){
        const spans=[];let off=0;
        for(const n of tmp.childNodes){
          if(n.nodeName==='MARK')spans.push([off,off+n.textContent.length]);
          off+=n.textContent.length;
        }
        if(!spans.length)continue;
        const walker=document.createTreeWalker(real,4);off=0;
        for(let n=walker.nextNode();n;n=walker.nextNode()){
          if(n.parentElement.closest('.compare-label,.pv-thread'))continue;
          for(const [x,y] of spans){
            if(x>=off+n.length||y<=off)continue;
            const r=new Range();r.setStart(n,Math.max(0,x-off));r.setEnd(n,Math.min(n.length,y-off));ink.add(r);
          }
          off+=n.length;
        }
      }
    }
    CSS.highlights.set('pv-minus',del);CSS.highlights.set('pv-plus',ins);
  }
  function edited(el){
    if(!el.isConnected)return;
    const row=el.closest('tr');
    if(row){
      const old=el.closest('.compare-grid').querySelector('.compare-col--before table')?.rows[row.rowIndex]?.cells[el.cellIndex];
      const changed=el.textContent!==old?.textContent;
      old?.classList.toggle('pv-old-cell',changed);el.classList.toggle('pv-new-cell',changed);
    }
    collect(currentMs());outline();side();badge();paint();
  }
  function highlightEdits(left,right){
    const sides=[left,right].map(col=>{
      const cp=col.cloneNode(true);cp.querySelector('.compare-label')?.remove();return cp.textContent;
    });
    const [a,b]=sides;
    if(!a||!b||a===b||a.length*b.length>500000)return;
    const lengths=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
    for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
      lengths[i][j]=a[i]===b[j]?1+lengths[i+1][j+1]:Math.max(lengths[i+1][j],lengths[i][j+1]);
    let i=0,j=0,aa='',bb='',da='',db='';
    const flush=()=>{if(da)aa+='<mark>'+esc(da)+'</mark>';if(db)bb+='<mark>'+esc(db)+'</mark>';da=db=''};
    while(i<a.length||j<b.length){
      if(i<a.length&&j<b.length&&a[i]===b[j]){flush();aa+=esc(a[i++]);bb+=esc(b[j++])}
      else if(j===b.length||i<a.length&&lengths[i+1][j]>=lengths[i][j+1])da+=a[i++];
      else db+=b[j++];
    }
    flush();left.innerHTML=aa;right.innerHTML=bb;
  }
  function compare(el,p){
    const left=el.querySelector('.compare-col--before'),right=el.querySelector('.compare-col--after');
    if(!right||!left)return;
    const kind=p.kind;
    if(kind==='replace'&&p.block_kind==='text'&&/<(del|ins)\b/.test(p.diff_html)){
      const d=document.createElement('template');
      for(const [col,exclude] of [[left,'ins'],[right,'del']]){
        d.innerHTML=p.diff_html;
        d.content.querySelectorAll(exclude).forEach(n=>n.remove());
        const original=col.cloneNode(true);original.querySelector('.compare-label')?.remove();
        if(original.textContent===d.content.textContent){
          for(const n of d.content.querySelectorAll('ins,del')){
            const m=document.createElement('mark');m.textContent=n.textContent;n.replaceWith(m);
          }
          col.replaceChildren(d.content);
        }
      }
    }
    if(!el.querySelector('.inline-fig')&&p.pv&&p.kind==='replace'&&p.block_kind==='text'&&/^<del>/.test(p.diff_html))highlightEdits(left,right);
    if(kind==='insert')left.innerHTML='<span class="pv-empty">本段为新增</span>';
    if(kind==='delete')right.innerHTML='<span class="pv-empty">本段已删除</span>';
    if(paperEditor&&!el.querySelector('.pv-pen')&&p.pv&&p.target_idx!=null&&!currentMs().is_readonly&&paperEditor.canEdit(p.pv)){
      const b=document.createElement('button');b.className='pv-pen';b.type='button';b.dataset.desk='edit';b.title='精修当前段落';b.setAttribute('aria-label',b.title);b.innerHTML=icon('pencil');el.append(b);
    }
  }
  function outline(){
    const counts={};
    for(const x of all){const c=counts[x.sec.id]||=[0,0];c[0]++;if(marks[x.id]==='done')c[1]++}
    for(const el of rail.querySelectorAll('[data-jump-sec]')){
      const n=counts[el.dataset.jumpSec];if(!n)continue;
      const badge=el.querySelector('.outline-marks');
      if(badge&&!badge.querySelector('.mark-cmt')){
        badge.textContent=n[1]===n[0]?'✓':n[0]-n[1];badge.title=n[1]+' / '+n[0]+' 处已读';
      }
    }
  }
  const titles={heading:'标题',insert:'新增',delete:'删除',replace:'改写'};
  function side(){
    rail.hidden=pane!=='toc';list.hidden=!rail.hidden;
    shelf.querySelectorAll('[data-pane]').forEach(n=>n.classList.toggle('selected',n.dataset.pane===pane));
    if(pane==='toc')return;
    if(pane==='changes'){
      const items=all.filter(x=>focusFlag==='all'||(focusFlag==='todo'?!marks[x.id]:marks[x.id]===focusFlag));
      list.innerHTML='<div class="pv-filters">'+[['all','全部'],['todo','未读'],['later','稍后'],['done','已读']].map(([id,t])=>'<button data-status="'+id+'" class="'+(id===focusFlag?'selected':'')+'">'+t+'</button>').join('')+'</div>'+
        (items.map(x=>'<button class="pv-item '+(selected===x.id?'selected':'')+'" data-jump-change="'+esc(x.id)+'"><small><em class="'+x.kind+'">'+titles[x.kind]+'</em>'+esc((marks[x.id]==='later'?'稍后看 · ':marks[x.id]==='done'?'已读 · ':'')+x.sec.heading)+'</small><span>'+esc(x.text.slice(0,80))+'</span></button>').join('')||'<p>此筛选下没有修订。</p>');
    }else{
      const ms=currentMs(),versions=pvGroup?.versions;
      let html='<h4>本章版本</h4>';
      if(versions){
        html+=versions.map((v,i)=>'<div class="pv-version '+(i===pvVersion?'selected':'')+'"><button data-version="'+i+'"><small>V'+String(i+1).padStart(2,'0')+(i===versions.length-1?' · 当前稿':' · 历史稿')+'</small><b>'+esc(v.label)+'</b><span>'+esc(v.name)+'</span></button>'+
          (i<pvVersion?'<button class="pv-use" data-base="'+(i===pvVersion-1?'default':'past-'+i)+'">设为左侧基线</button>':'')+'</div>').reverse().join('');
      }else{
        html+='<div class="pv-version selected"><small>当前稿</small><b>'+esc(ms.curr_name)+'</b></div>'+
          ms.compare_baselines.filter(b=>b.prev_rel).map(b=>'<div class="pv-version"><small>基线稿</small><span>'+esc(b.prev_rel)+'</span><button class="pv-use" data-base="'+esc(b.id)+'">与当前稿对照</button></div>').join('');
      }
      if(paperEditor&&!pvLink?.pending)html+='<h4>我的精修记录</h4>'+(ms.is_readonly?'':button('snapshot','保存当前进度','history'))+checkpointList();
      list.innerHTML=html;
    }
  }
  function badge(){
    const idx=visible.findIndex(v=>v.id===selected),read=all.filter(x=>marks[x.id]==='done').length,later=all.filter(x=>marks[x.id]==='later').length;
    const meter=$('pv-meter');
    meter.innerHTML='<span>已读 <b>'+read+'</b> / '+all.length+'</span><progress value="'+read+'" max="'+(all.length||1)+'"></progress><span>'+later+' 处稍后看</span>';
    $('pv-navigate').innerHTML=visible.length?button('prev','','prev','上一处 · Alt + ↑')+'<span>'+(idx+1)+' / '+visible.length+'</span>'+button('next','','next','下一处 · Alt + ↓'):'';
    $('pv-actions').innerHTML=visible.length?button('later',marks[selected]==='later'?'撤销稍后':'稍后看','bookmark')+button('done',marks[selected]==='done'?'标为未读':'已读，下一处','check'):'';
    $('pv-footer').hidden=!all.length||state.bilingual;
    for(const n of host.querySelectorAll('.pv-current'))n.classList.remove('pv-current');
    if(idx>=0)visible[idx].el.classList.add('pv-current');
    if(pane==='changes')side();
    try{localStorage.setItem(storage+':current',selected)}catch{}
  }
  function jump(x,scroll=true){
    if(!x)return;
    if(!x.el||x.el.hidden){
      state.onlyMeasurements=state.onlyChanged=false;
      if(x.kind==='delete')state.mode='compare';
      selected=x.id;renderReaderBar();renderPaperStream();
      x=visible.find(v=>v.id===selected);if(!x)return;
    }
    selected=x.id;state.activeSectionId=x.sec.id;state.selectedParaKey=x.p?x.sec.id+':'+x.p.idx:'';
    if(scroll)x.el.scrollIntoView({block:'center'});
    renderOutline();badge();
    if(state.railOpen&&!state.draftBody&&!state.editingCommentId)renderInspector();
    const nav=list.querySelector('.pv-item.selected');if(nav&&pane==='changes')nav.scrollIntoView({block:'nearest'});
  }
  function step(dir,unread=false){
    if(!visible.length)return;
    const index=visible.findIndex(v=>v.id===selected);
    for(let i=1;i<=visible.length;i++){
      const x=visible[(index+dir*i+visible.length)%visible.length];
      if(!unread||!marks[x.id])return jump(x);
    }
    badge();draftNotice('当前视图已没有未读改动');
  }
  function mark(k){
    const x=visible.find(v=>v.id===selected);if(!x)return;
    const toggle=marks[selected]===k;
    if(toggle)delete marks[selected];else marks[selected]=k;
    try{localStorage.setItem(storage,JSON.stringify(marks))}catch{draftNotice('阅读进度未能写入浏览器')}
    x.el.dataset.review=marks[selected]||'';outline();
    if(toggle)badge();else step(1,true);
  }

  function layout(ms,stream){
    root.dataset.pvMode=state.bilingual?'bi':state.mode;
    const compareMode=state.mode==='compare'&&!state.bilingual;
    const b=ms.compare_baselines.find(v=>v.id===ms.active_baseline_id),label=ms.active_baseline_id==='default'?pvGroup?.versions[pvVersion-1]?.label:b?.label;
    $('pv-heading').innerHTML='<strong>'+esc(pvGroup?.title||ms.curr_name)+'</strong><small>'+esc(ms.is_readonly?'历史回看 · 只读':paperEditor?'本地精修 · 自动暂存':'离线审阅')+'</small>';
    const bar=$('pair-row');bar.hidden=!compareMode;
    const leftName=(label||ms.prev_rel||'基线稿')+(pvGroup?.versions[ms.active_baseline_id==='default'?pvVersion-1:Number(ms.active_baseline_id.split('-')[1])]?.refined?' · 精修':''),rightName=pvEntry?.label||ms.curr_name;
    bar.innerHTML=compareMode?'<button data-pane="history">'+version('改前',leftName)+'<i>⌄</i></button><button data-pane="history">'+version(ms.is_readonly?'改后':paperEditor?'当前 · 可编辑':'当前',rightName)+'<i>⌄</i></button>':'';
    if(pvBook&&ms.is_readonly){
      $('btn-exit-custom-diff').textContent='返回当前稿';
      const label=stream.querySelector('.readonly-banner span');
      if(label)label.textContent=pvHistory?'正在回看历史版本，当前精修稿已保留。':'历史对照使用载入时的稿件，不含本地暂存修改。';
    }
    if(paperEditor)$('edit-strip').hidden=!['clean','compare'].includes(state.mode)||state.bilingual||ms.is_readonly;
    const back=$('pv-back');if(back)back.remove();
    if(returnTo&&state.mode==='clean'){
      const node=document.createElement('button');node.id='pv-back';node.dataset.desk='back';node.innerHTML=icon('back')+'返回对照';$('pv-heading').prepend(node);
    }
    if(state.mode==='compare')returnTo=null;
    collect(ms);outline();side();badge();
    if(paperEditor)$('pv-exports').hidden=ms.is_readonly;
    const m=state.mode==='compare';
    if(m)for(const el of stream.querySelectorAll('.is-table-block .compare-grid')){
      const tables=el.querySelectorAll('.sci-table');
      if(tables.length!==2||tables[0].rows.length!==tables[1].rows.length)continue;
      for(const r of tables[0].rows)for(const c of r.cells){
        const twin=tables[1].rows[r.rowIndex].cells[c.cellIndex];
        if(twin&&twin.textContent!==c.textContent){c.classList.add('pv-old-cell');twin.classList.add('pv-new-cell')}
      }
    }
    const steps=$('reader-bar').querySelector('[data-step-diff]')?.parentNode;if(steps&&!state.bilingual)steps.style.display='none';
    const chooser=$('sel-compare-base');if(chooser&&pvBook)chooser.hidden=true;
    const cap=$('reader-bar').querySelector('.pair-tag');
    if(cap&&hasAnyDiff(ms))cap.hidden=true;
    for(const el of stream.querySelectorAll('.para-wrap[data-para-kind="equal"]'))el.classList.add('pv-equal');
    const read=$('btn-toggle-rail');read.setAttribute('aria-expanded',String(state.railOpen));
  }
  function precision(el){
    const ms=currentMs(),s=ms.sections.find(s=>s.id===el.dataset.secId),p=s.paragraphs.find(p=>p.idx===+el.dataset.paraIdx);
    returnTo={uid:p.pv,id:el.dataset.change,sec:s.id};
    state.mode='clean';state.onlyChanged=state.onlyMeasurements=false;state.activeSectionId=s.id;
    renderReaderBar();renderOutline();renderPaperStream();
    const item=streamNode(p.pv);
    item?.scrollIntoView({block:'center'});
    item?.querySelector('[data-pv]')?.focus({preventScroll:true});savePrefs(true);
  }
  function streamNode(uid){
    const s=currentMs().sections.find(s=>s.paragraphs.some(p=>p.pv===uid));
    const p=s?.paragraphs.find(p=>p.pv===uid);
    return p&&$('block-'+s.id)?.querySelector('[data-para-idx="'+p.idx+'"]');
  }
  function back(){
    const r=returnTo;if(!r)return;
    state.mode='compare';renderReaderBar();renderOutline();renderPaperStream();
    savePrefs(true);const el=streamNode(r.uid);
    if(el?.dataset.change)jump(visible.find(v=>v.id===el.dataset.change));else (el||$('block-'+r.sec))?.scrollIntoView({block:'center'});
  }
  const cacheKey=keys+'checkpoints:'+initials.content_hash;
  function checkpoints(){try{return JSON.parse(localStorage.getItem(cacheKey)||'[]')}catch{return []}}
  function checkpointList(){
    const data=checkpoints();
    return data.map((s,i)=>'<div class="pv-version"><b>'+esc(s.name)+'</b><span>'+esc(s.time)+' · '+s.comments.length+' 条批注</span>'+(currentMs().is_readonly?'':'<button class="pv-use" data-restore="'+i+'">恢复这版</button>')+'</div>').join('')+(pvLink?.library?'<p>保留最近 8 次重新打开后继续编辑前的精修稿。手动命名记录单独保留。换设备前请下载完整备份。</p>':'<p>换设备前请导出本轮 ZIP。</p>');
  }
  function snapshot(title){
    if(!paperEditor||state.draftBody.trim()||drafts.size||state.editingCommentId){draftNotice('请先提交或放弃未保存的批注');return false}
    const body=paperEditor.captureCopy();if(!body)return false;
    const entries=checkpoints();
    entries.unshift({name:title,time:new Date().toLocaleString('zh-CN',{hour12:false}),body,comments:state.comments,marks});
    try{localStorage.setItem(cacheKey,JSON.stringify(entries));side();return true}
    catch{draftNotice('浏览器空间不足，请先导出本轮 ZIP');return false}
  }
  function choosePane(id){
    pane=id;root.classList.remove('pv-fold');root.classList.add('pv-open');chooser.hidden=true;side();
  }
  $('pv-which').onclick=()=>{chooser.hidden=!chooser.hidden};
  document.addEventListener('click',e=>{
    if(!e.target.closest('.pv-chapter'))chooser.hidden=true;
    if(pvBook&&e.target.closest('[data-view="timeline"]')){
      e.stopImmediatePropagation();if(state.view!=='review')switchView('review');choosePane('history');return;
    }
    const btn=e.target.closest('button');
    if(!btn)return;
    const a=btn.dataset;
    if(btn.id==='btn-exit-custom-diff'&&pvBook){
      e.stopImmediatePropagation();
      if(pvHistory)return go(pvIndex,pvGroup.versions.length-1);
      delete state.compareBaseByLang[state.lang];state.mode='compare';state.selectedParaKey='';
      renderReaderBar();renderOutline();renderPaperStream();renderInspector();return;
    }
    if(a.pane)return choosePane(a.pane);
    if(a.status){focusFlag=a.status;side();return}
    if(a.chapter!=null){const n=+a.chapter;chooser.hidden=true;return go(n,chapters[n].versions.length-1)}
    if(a.version!=null)return go(pvIndex,+a.version);
    if(a.base!=null){
      const sel=$('sel-compare-base');
      if(sel){sel.value=a.base;sel.dispatchEvent(new Event('change',{bubbles:true}))}
      document.querySelector('[data-mode="compare"]')?.click();return;
    }
    if(a.jumpChange){jump(all.find(x=>x.id===a.jumpChange));root.classList.remove('pv-open');return}
    if(a.restore!=null&&!currentMs().is_readonly){
      const item=checkpoints()[+a.restore];
      if(!item||!confirm('恢复“'+item.name+'”的正文、批注与阅读进度？恢复前会先保存当前进度。'))return;
      if(!snapshot('恢复前自动保存'))return;
      paperEditor.restoreCopy(item.body,item.comments);
      marks=item.marks;localStorage.setItem(storage,JSON.stringify(marks));renderPaperStream();draftNotice('已恢复精修记录');return;
    }
    if(a.desk==='snapshot'&&!currentMs().is_readonly){
      const title=prompt('为这次精修命名','第 '+(checkpoints().length+1)+' 次精修');
      if(title?.trim()&&snapshot(title.trim()))draftNotice('已保存到本章版本记录');
    }
    if(a.desk==='menu'){
      if(innerWidth<=960)root.classList.toggle('pv-open');else root.classList.toggle('pv-fold');
    }
    if(a.desk==='edit')precision(btn.closest('.para-wrap'));
    if(a.desk==='back')back();
    if(a.desk==='prev')step(-1);if(a.desk==='next')step(1);
    if(a.desk==='done'||a.desk==='later')mark(a.desk);
    if(a.jumpSec)root.classList.remove('pv-open');
  },true);
  let scrollTimer;
  host.addEventListener('scroll',()=>{
    clearTimeout(scrollTimer);
    scrollTimer=setTimeout(()=>{
      if(state.view!=='review'||!visible.length)return;
      const bounds=host.getBoundingClientRect();
      const selectedBox=visible.find(x=>x.id===selected)?.el.getBoundingClientRect();
      if(selectedBox&&selectedBox.bottom>bounds.top+8&&selectedBox.top<bounds.bottom-8)return;
      const near=visible.find(x=>{const rect=x.el.getBoundingClientRect();return rect.bottom>bounds.top+8&&rect.top<bounds.bottom-8});
      if(near){selected=near.id;badge()}
    },160);
  },{passive:true});
  host.addEventListener('pointerdown',e=>{
    const el=e.target.closest('[data-change]');
    if(!el||e.target.closest('button'))return;
    selected=el.dataset.change;badge();
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){chooser.hidden=true;root.classList.remove('pv-open')}
    if(state.view!=='review'||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('[contenteditable],input,textarea,select,dialog')||document.querySelector('dialog[open]'))return;
    const k=e.key.toLowerCase();
    if(k==='j'||k==='k')step(k==='j'?1:-1);
    if(k==='r'&&visible.length)mark('done');
    if(k==='b'&&visible.length)mark('later');
  });
  return {init,layout,outline,go,step,paint,edited};
})();
