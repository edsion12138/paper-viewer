const localStorage = Object.create(null);
pvLink = await (async () => {
  const cfg=pvBook.handoff, key='paper-viewer/'+cfg.id;
  const $=id=>document.getElementById(id);
  const directory=(parent,name,create=false)=>parent.getDirectoryHandle(name,{create});
  const file=async(parent,name)=>(await parent.getFileHandle(name)).getFile();
  const json=async(parent,name)=>JSON.parse(await (await file(parent,name)).text());
  async function optional(parent,name){
    try{return await json(parent,name)}catch(e){if(e.name!=='NotFoundError')throw e;return null}
  }
  async function write(parent,name,body){
    const handle=await parent.getFileHandle(name,{create:true});
    const stream=await handle.createWritable();
    try{await stream.write(body);await stream.close()}catch(e){await stream.abort().catch(()=>{});throw e}
  }
  const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
  const css=document.createElement('style');
  css.textContent='#pv-gate{border:1px solid #cadad0;padding:28px 32px;border-radius:12px;width:min(470px,88vw);color:#203d35;box-shadow:0 12px 60px #17372820}#pv-gate::backdrop{background:#eaf0ec}#pv-gate h2{font-size:21px;margin:12px 0}#pv-gate p{font-size:14px;line-height:1.8;overflow-wrap:anywhere}#pv-gate small{color:#25725c;letter-spacing:1px}#pv-gate button,#pv-header #pv-submit{background:#125d49;color:white;border:none;padding:8px 13px;border-radius:6px;font-size:13px;cursor:pointer;white-space:nowrap}#pv-header #pv-submit:disabled{cursor:default;background:#e2eee7;color:#2c6856}#pv-sync{font-size:12px;color:#316d59;cursor:pointer;max-width:210px;line-height:1.45}#pv-sync.warn{color:#a13c22}#pv-header #save-round{color:#36544a;background:transparent;padding:6px}#pv-header #pv-heading small{display:none}#pv-header{flex-wrap:wrap}#pv-header [hidden]{display:none!important}@media(max-width:1050px){#pv-header #save-md{display:none}#pv-sync{max-width:120px}}';
  document.head.append(css);
  const gate=document.createElement('dialog');gate.id='pv-gate';
  gate.innerHTML='<small>PAPER VIEWER　/　2.0　离线工作台</small><h2></h2><p></p><button type="button">连接工作台目录</button>';
  gate.querySelector('h2').textContent=cfg.title;
  document.body.append(gate);
  gate.oncancel=e=>e.preventDefault();
  gate.showModal();
  const message=gate.querySelector('p'),choose=gate.querySelector('button');
  message.textContent='正在读取本地工作台…';choose.hidden=true;
  const request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  let home,db,remembered;
  const rw={mode:'readwrite'};
  async function validate(dir){
    if((await json(dir,'工作台配置.json')).id!==cfg.id)throw Error('不是本工作台的目录');
    home=dir;
    if(db)await request(db.transaction('folders','readwrite').objectStore('folders').put(dir,key)).catch(()=>{});
  }
  try{
    const opening=indexedDB.open('paper-viewer-directories',1);
    opening.onupgradeneeded=()=>opening.result.createObjectStore('folders');
    db=await request(opening);
    remembered=await request(db.transaction('folders').objectStore('folders').get(key));
    if(remembered&&await remembered.queryPermission(rw)==='granted')await validate(remembered);
  }catch{remembered=null}
  if(!home)await new Promise(resolve=>{
    message.textContent='请选择存放本页和「工作台配置.json」的 '+cfg.dirname+' 文件夹。只访问该工作台的章节目录，精修和批注保存在本机。';
    choose.hidden=false;
    if(remembered)choose.textContent='恢复目录权限';
    choose.onclick=async()=>{
      choose.disabled=true;
      try{
        if(remembered){
          if(await remembered.requestPermission(rw)!=='granted')throw Error('未获读写权限');
          await validate(remembered);
        }else await validate(await window.showDirectoryPicker(rw));
        resolve();
      }catch(e){
        remembered=null;choose.textContent='重新选择目录';
        message.textContent='连接未完成，请选择 '+cfg.dirname+' 文件夹并允许读写。'+e.message;
      }finally{choose.disabled=false}
    };
  });
  choose.hidden=true;message.textContent='正在核对已发布的版本…';
  const folders=[],indices=[];
  const args=new URLSearchParams(location.hash.slice(1)), requested=Number(args.get('chapter'));
  const ci=pvBook.chapters[requested]?requested:0;
  for(const [i,ch] of cfg.chapters.entries()){
    const folder=await directory(home,ch.folder), index=await json(folder,'版本.json');
    const versions=pvBook.chapters[i].versions;
    folders.push(folder);indices.push(index);
    const last=index.versions.length-1, target=Number(args.get('version'));
    const selected=args.has('version')&&Number.isInteger(target)&&target>=0&&target<=last?target:last;
    if(versions.length+2*index.rounds.length!==last+1)throw Error('目录版本与工作台不匹配');
    for(const round of index.rounds){
      const start=versions.length;
      if(round.parent!==versions.at(-1).data.project_id)throw Error('修订顺序不匹配');
      const meta=index.versions.slice(start,start+2);
      async function loadPair(){
        const dest=await directory(await directory(folder,'04_AI修订稿'),round.parent);
        const payload=await (await file(dest,'对照.json')).text();
        if(await digest(payload)!==round.sha256)throw Error('对照文件校验失败，请核对发布结果');
        const pair=JSON.parse(payload);
        if(pair.length!==2||!pair.every((v,j)=>v.data.project_id===meta[j].id))throw Error('版本编号不匹配');
        pair[1].priorTask=round.parent;
        pair[1].manuscriptHash=meta[1].sha256;
        versions.splice(start,2,...pair);
      }
      let loading;
      const load=()=>loading??=loadPair().catch(e=>{loading=null;throw e});
      versions.push(...meta.map(v=>({name:v.path.split('/').pop(),label:v.label,data:{project_id:v.id,figures:[]},load})));
      if(i===ci&&selected>=start&&selected<start+2)await loadPair();
    }
    if(versions.length!==index.versions.length||versions.at(-1).data.project_id!==index.versions.at(-1).id)throw Error('目录版本与工作台不匹配');
  }
  const pendingID=args.get('waiting');
  if(pendingID&&indices[ci]?.rounds.some(r=>r.parent===pendingID)){
    history.replaceState(null,'','#chapter='+ci);
  }
  let folder,working,tasks,pending=false,record={},timer,writing,dirty=false,swapping=false,checkBusy=false;
  let sync,submit,ready=false,revision=0;
  const stringify=obj=>JSON.stringify(obj,null,2);
  const status=(s,bad=false)=>{if(sync){sync.textContent=s;sync.classList.toggle('warn',bad)}};
  function change(k,v){
    if(record[k]===v)return;
    if(v==null)delete record[k];else record[k]=v;
    if(!working||pending)return;
    revision++;dirty=true;
    clearTimeout(timer);timer=setTimeout(()=>flush().catch(error),900);
    deadline??=setTimeout(()=>flush().catch(error),4000);
    status('正在保存…');
  }
  localStorage.getItem=k=>record[k]??null;
  localStorage.setItem=(k,v)=>change(k,String(v));
  localStorage.removeItem=k=>change(k,null);
  async function open(){
    folder=folders[pvIndex];
    const id=pvEntry.data.project_id;
    if(!/^[a-f0-9]{32}$/.test(id))throw Error('版本标识不正确');
    if(pvEntry.priorTask){
      try{
        const id=pvEntry.priorTask, dir=await directory(await directory(folder,'03_待修订'),id);
        const rec=await json(dir,'提交.json'), raw=await (await file(dir,'待处理批注.json')).text();
        const pack=JSON.parse(raw);
        if(rec.id!==id||pack.project_id!==id||rec.workspace!==cfg.id||rec.comments!==await digest(raw)||
           rec.text!==await digest(await (await file(dir,'精修稿.md')).text())||!rec.text.startsWith(pack.revised_hash)||
           !Array.isArray(pack.comments)||pack.comments.length!==rec.count)throw Error();
        pvEntry.priorNotes=pack.comments;
        pvEntry.priorHash=rec.comments;
      }catch{pvEntry.priorError='上轮批注文件缺失或校验未通过'}
      if(pvEntry.priorNotes?.length){
        try{
          const dir=await directory(await directory(folder,'04_AI修订稿'),pvEntry.priorTask);
          const answer=await optional(dir,'批注回应.json');
          if(answer){
            if(answer.task!==pvEntry.priorTask||answer.comments!==pvEntry.priorHash||answer.manuscript!==pvEntry.manuscriptHash)throw Error();
            pvEntry.replies=answer.items;
          }
        }catch{pvEntry.replyError='本轮回应文件无法核对，请检查批注编号和稿件版本。'}
      }
    }
    if(!pvHistory){
      await new Promise(resolve=>navigator.locks.request(key+'/'+id,{ifAvailable:true},async lock=>{
        if(!lock){message.textContent='该章已在另一窗口打开。请关闭另一窗口后重试。';choose.textContent='重试';choose.hidden=false;choose.onclick=()=>location.reload();return}
        resolve();await new Promise(done=>window.addEventListener('pagehide',done,{once:true}));
      }));
      tasks=await directory(folder,'03_待修订');
      let existing;
      try{existing=await directory(tasks,id)}catch(e){if(e.name!=='NotFoundError')throw e}
      pending=!!(existing&&await optional(existing,'提交.json'));
      working=await directory(await directory(folder,'02_当前精修'),id,true);
      const saved=await optional(working,'审阅记录.json');
      if(saved){
        if(saved.id!==id)throw Error('精修记录不匹配');
        record=saved.state;
      }
    }else{
      try{
        const prior=await directory(await directory(folder,'02_当前精修'),id);
        record=(await optional(prior,'审阅记录.json'))?.state||{};
      }catch(e){if(e.name!=='NotFoundError')throw e}
    }
  }
  let lastText,lastComments,lastRecord,deadline;
  async function flush(){
    clearTimeout(timer);clearTimeout(deadline);deadline=null;
    if(writing)await writing;
    if(!ready||!dirty||pending||!working)return;
    if(writing)return flush();
    writing=(async()=>{
      while(dirty){
        const r=revision,text=paperEditor?.manuscript(),comments=buildExportJson(true);
        const data=JSON.stringify({id:DATA.project_id,state:record});
        const content=comments.replace(/"exported_at":\s*"[^"]*"/,'');
        if(text!==undefined&&text!==lastText){
          await write(working,'当前稿.md',text);lastText=text;
        }
        if(content!==lastComments){
          await write(working,'批注意见.json',comments);lastComments=content;
        }
        if(data!==lastRecord){
          await write(working,'审阅记录.json',data);lastRecord=data;
        }
        if(r===revision)dirty=false;
      }
      status('已存本机 · '+new Date().toLocaleTimeString('zh-CN',{hour12:false}));
    })();
    try{await writing}finally{writing=null}
  }
  function error(e){status('未同步 · 点击重试',true);sync.title=String(e.message||e);console.error(e)}
  async function go(hash){
    if(swapping)return;
    swapping=true;
    try{await flush();location.replace(hash);location.reload()}catch(e){swapping=false;error(e)}
  }
  async function send(){
    if(pending||swapping||currentMs().is_readonly||!paperEditor)return;
    if(state.draftBody.trim()||drafts.size||state.editingCommentId||state.savingDraft){draftNotice('先保存或放弃未提交的批注草稿。');return}
    if(!paperEditor.captureCopy()){status('请先检查正文或批注',true);return}
    if(!confirm('提交「'+pvGroup.title+'」本轮精修稿及待处理批注？提交后固定此版本，等待 Codex 发布新稿。'))return;
    swapping=true;submit.disabled=true;document.body.inert=true;
    try{
      savePrefs(true);await flush();
      const id=DATA.project_id, snapshot=await paperEditor.handoffCopy();
      const list=snapshot.list;
      for(const c of list.comments){
        if(c.file===list.revised_file)c.file='精修稿.md';
        for(const q of c.points||[])if(q.file===list.revised_file)q.file='精修稿.md';
      }
      list.revised_file='精修稿.md';
      const notes=stringify(list),dir=await directory(tasks,id,true);
      if(await optional(dir,'提交.json'))throw Error('该轮已提交，不能覆盖');
      await write(dir,'精修稿.md',snapshot.text);
      await write(dir,'待处理批注.json',notes);
      await write(dir,'提交.json',stringify({workspace:cfg.id,id,chapter:pvGroup.title,count:list.comments.length,
        text:await digest(snapshot.text),comments:await digest(notes),time:new Date().toISOString()}));
      pending=true;
      location.replace('#chapter='+pvIndex+'&waiting='+id);location.reload();
    }catch(e){document.body.inert=false;submit.disabled=false;swapping=false;error(e)}
  }
  async function check(currentOnly=false){
    if(checkBusy||swapping||document.hidden)return;
    checkBusy=true;
    try{
      for(let i=0;i<folders.length;i++){
        if(currentOnly&&i!==pvIndex)continue;
        const index=await json(folders[i],'版本.json');
        if(index.versions.at(-1).id===indices[i].versions.at(-1).id)continue;
        if(i===pvIndex&&pending&&!pvHistory){await go('#chapter='+i);return}
        const badge=document.querySelector('#pv-chooser [data-chapter="'+i+'"] small');
        if(badge)badge.textContent='新版本';
        status('有新版本 · 切换章节查看');
        const btn=badge?.parentElement;
        if(btn)btn.onclick=e=>{
          e.stopPropagation();
          if(state.draftBody.trim()||drafts.size||state.editingCommentId){draftNotice('请先保存当前批注');return}
          go('#chapter='+i);
        };
      }
    }finally{checkBusy=false}
  }
  function mount(){
    gate.close();gate.remove();
    document.getElementById('pv-header').insertAdjacentHTML('beforeend','<button type="button" id="pv-sync" role="status"></button><button type="button" id="pv-submit">提交本轮修订</button>');
    sync=$('pv-sync');submit=$('pv-submit');
    submit.hidden=!!pvHistory||!paperEditor;submit.disabled=pending;
    if(pending){
      submit.textContent='已提交 · 等待 Codex';
      history.replaceState(null,'','#chapter='+pvIndex+'&waiting='+DATA.project_id);
      document.querySelector('#pv-heading strong').textContent=pvGroup.title+' · 已提交';
      $('btn-exit-custom-diff').hidden=true;
      const banner=document.querySelector('.readonly-banner span');
      if(banner)banner.textContent='本轮已固定。请告诉 Codex 落实本章已提交的批注，新稿发布后将自动对照。';
    }
    const guide=$('pv-instructions').querySelectorAll('p');
    guide[guide.length-1].textContent='精修和批注自动写入所选工作台目录。保存最后一条批注后点「提交本轮修订」，再告诉 Codex 处理本章待修订任务。发布后自动打开新旧对照。';
    $('pv-chooser').querySelector('p')?.remove();
    if($('save-round'))$('save-round').textContent='备用 ZIP';
    sync.title=cfg.dirname+' / '+pvGroup.title+' · 点击检查同步';
    submit.onclick=send;
    sync.onclick=()=>flush().then(check).catch(error);
    ready=true;
    if(working&&!pending){dirty=true;flush().catch(error)}else status(pending?'自动检查新稿':'历史版本');
    window.addEventListener('beforeunload',e=>{if(dirty||writing){e.preventDefault();e.returnValue=''}});
    document.addEventListener('visibilitychange',()=>{(document.hidden?flush():check()).catch(error)});
    window.addEventListener('focus',()=>check().catch(error));
    setInterval(()=>check().catch(error),30000);
    if(pending&&!pvHistory)setInterval(()=>check(true).catch(error),5000);
  }
  return {open,mount,go,get pending(){return pending}};
})().catch(e=>{
  const box=document.querySelector('#pv-gate p');
  if(box)box.textContent='工作台未载入。请检查目录、权限和版本文件后刷新。'+e.message;
  throw e;
});
