const localStorage=Object.create(null);
pvLink=await (async()=>{
  const $=id=>document.getElementById(id);
  const hash=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))),v=>v.toString(16).padStart(2,'0')).join('');
  const seed=$('workbench-data').textContent, key='paper-viewer-library-'+pvBook.chapters[0].versions[0].data.project_id;
  const original=JSON.parse(seed).paper_book;
  const seedKey=await hash(JSON.stringify(original.chapters.map(c=>c.versions.map(v=>v.data.project_id))));
  const request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const opening=indexedDB.open(key+'-'+seedKey,1);
  opening.onupgradeneeded=()=>opening.result.createObjectStore('records');
  const db=await request(opening);
  const read=k=>request(db.transaction('records').objectStore('records').get(k));
  const transact=fn=>new Promise((ok,no)=>{
    const tx=db.transaction('records','readwrite');
    tx.oncomplete=ok;tx.onabort=()=>no(tx.error);fn(tx.objectStore('records'));
  });
  await new Promise(resolve=>navigator.locks.request(db.name,{ifAvailable:true},async lock=>{
    if(!lock){
      const d=document.createElement('dialog');d.innerHTML='<p>这份论文已在其他标签页打开，请关闭原页面后重试。</p><button>重试</button>';
      document.body.append(d);d.showModal();d.oncancel=e=>e.preventDefault();d.querySelector('button').onclick=()=>location.reload();return;
    }
    resolve();await new Promise(done=>window.addEventListener('pagehide',done,{once:true}));
  }));
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  let imports=await read('imports')||[], handle=await read('file'), current=await read('current');
  const build=(book,list)=>{
    for(const v of list){
      if(!Number.isInteger(v.chapter)||v.chapter<0||v.chapter>book.chapters.length||typeof v.title!=='string'||typeof v.label!=='string'||
         !/^[a-f0-9]{32}$/.test(v.id)||typeof v.source!=='string'||typeof v.name!=='string'||!/\.(md|docx)$/i.test(v.name)||/[\\/]/.test(v.name)||
         !Array.isArray(v.figs)||v.figs.some(f=>!/^data:image\/(png|jpeg|svg\+xml|webp);base64,[\w+/=]+$/.test(f.url)))throw Error('章节文件无效');
      if(!book.chapters[v.chapter])book.chapters.push({title:v.title,versions:[]});
      const group=book.chapters[v.chapter];
      if(group.title!==v.title)throw Error('章名不一致');
      if(v.previous&&group.versions.length)group.versions.at(-1).refined=v.previous;
      group.versions.push({...v});
    }
  };
  build(pvBook,imports);
  if(!location.hash&&current)history.replaceState(null,'',current);
  const args=new URLSearchParams(location.hash.slice(1)),ci=Number(args.get('chapter'))||0;
  const group=pvBook.chapters[ci]||pvBook.chapters[0];
  let vi=args.has('version')?Number(args.get('version')):group.versions.length-1;
  if(!group.versions[vi])vi=group.versions.length-1;
  const entry=group.versions[vi];
  if(entry.source)pvBuild(entry,group,vi);
  let firstEdit=true;
  let stateKey,record,dirty=false,saving,paused=false,timer,copying,stamp=0,last=0,problem='',indicator;
  function status(s,bad=false){
    if(!indicator)return;
    indicator.textContent=s;indicator.classList.toggle('pv-failed',bad);
  }
  async function open(){
    stateKey='state/'+pvEntry.data.project_id;
    record=await read(stateKey)||{};
    current='#chapter='+pvIndex+'&version='+pvVersion;
    await transact(s=>s.put(current,'current'));
  }
  localStorage.getItem=k=>record[k]??null;
  localStorage.removeItem=k=>set(k,null);
  localStorage.setItem=(k,v)=>set(k,String(v));
  function set(k,v){
    if(paused||record[k]===v)return;
    if(firstEdit&&k.includes(':body:')&&record[k]&&pvEntry.editor){
      firstEdit=false;
      const [base,hash]=k.split(':body:'),cache=base+':read:checkpoints:'+hash;
      const entries=JSON.parse(record[cache]||'[]'),body=JSON.parse(record[k]),comments=JSON.parse(record[base]||'[]');
      if(JSON.stringify(body)!==JSON.stringify(pvEntry.editor.blocks)&&
         (JSON.stringify(entries[0]?.body)!==record[k]||JSON.stringify(entries[0]?.comments)!==JSON.stringify(comments))){
        const readKey=Object.keys(record).find(t=>t.startsWith(base+':read:'+hash+':')&&t.endsWith(':default'));
        entries.unshift({auto:true,name:'上次离开时的精修稿',body,comments,marks:JSON.parse(record[readKey]||'{}'),time:record.revisedAt?JSON.parse(record.revisedAt):''});
        let count=0;
        record[cache]=JSON.stringify(entries.filter(e=>!e.auto||++count<=8));
      }
    }
    if(k.includes(':body:'))record.revisedAt=JSON.stringify(new Date().toLocaleString('zh-CN',{hour12:false}));
    if(v===null)delete record[k];else record[k]=v;
    dirty=true;status('正在保存…');
    if(!saving)queueMicrotask(()=>flush().catch(()=>{}));
  }
  function flush(){
    if(saving)return saving;
    if(!dirty)return Promise.resolve();
    saving=(async()=>{
      while(dirty){
        dirty=false;
        await transact(s=>s.put(record,stateKey));
        stamp++;
      }
      status(problem||(handle?'已存浏览器 · 待备份':'已存浏览器'),!!problem);
      if(handle){clearTimeout(timer);timer=setTimeout(auto,2200)}
    })().catch(e=>{dirty=true;status('保存失败 · 请导出',true);throw e}).finally(()=>saving=null);
    return saving;
  }
  async function pack(){
    await flush();
    const tx=db.transaction('records').objectStore('records');
    const [keys,items]=await Promise.all([request(tx.getAllKeys()),request(tx.getAll())]);
    const records=Object.fromEntries(keys.map((k,i)=>[k,items[i]]).filter(([k])=>k.startsWith('state/')));
    const payload=JSON.stringify({seedKey,initial:original,imports,records,current,time:new Date().toISOString()});
    return new Blob([JSON.stringify({format:'paper-viewer/2.1',sha256:await hash(payload),payload})],{type:'application/json'});
  }
  let savedFileTime=null;
  async function auto(){
    clearTimeout(timer);
    if(!handle)return;
    if(copying){await copying;if(stamp!==last&&!problem)return auto();return}
    copying=(async()=>{
      try{
        if(await handle.queryPermission({mode:'readwrite'})!=='granted')throw Error('点击备份重新授权');
        await flush();
        const rev=stamp,blob=await pack(),file=await handle.getFile();
        if(savedFileTime!==null&&file.lastModified!==savedFileTime)throw Error('备份文件已被外部修改，请另选新文件');
        if(savedFileTime===null&&file.size){
          const existing=JSON.parse(await file.text());
          if(existing.format!=='paper-viewer/2.1'||JSON.parse(existing.payload).seedKey!==seedKey)throw Error('请选择新的备份文件');
        }
        const stream=await handle.createWritable();
        try{await stream.write(blob);await stream.close()}catch(e){await stream.abort().catch(()=>{});throw e}
        savedFileTime=(await handle.getFile()).lastModified;
        await transact(s=>s.put(savedFileTime,'modified'));
        last=rev;problem='';
        status('已备份 '+new Date().toLocaleTimeString('zh-CN',{hour12:false}));
      }catch(e){problem='备份暂停';status(problem,true);$('pv-result').textContent=e.message}
    })().finally(()=>copying=null);
    await copying;
  }
  savedFileTime=(await read('modified'))??null;
  async function leave(next){
    savePrefs(true);await flush();if(handle)await auto();
    paused=true;await transact(s=>s.put(next,'current'));location.replace(next);location.reload();
  }
  function go(next){leave(next).catch(e=>{paused=false;status('切换失败 · '+e.message,true)})}
  function saveBlob(blob){
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download='论文工作台_'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.pv.json';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
  }
  function check(){
    if(state.draftBody.trim()||state.editingCommentId||drafts.size||state.storageWarning)throw Error('请先保存当前批注或放弃未提交的草稿');
    if(!pvHistory&&paperEditor&&!paperEditor.captureCopy())throw Error('请先完成当前编辑，检查正文提示');
  }
  async function restore(file){
    check();
    const outer=JSON.parse(await file.text());
    if(outer.format!=='paper-viewer/2.1'||await hash(outer.payload)!==outer.sha256)throw Error('文件格式或校验值不一致，未恢复');
    const data=JSON.parse(outer.payload);
    if(data.seedKey!==seedKey||!/^#chapter=\d+(&version=\d+)?$/.test(data.current))throw Error('请选择与本工作台匹配的备份');
    const book=structuredClone(original);build(book,data.imports);
    for(const ch of book.chapters)for(const [i,v] of ch.versions.entries())if(v.source)pvBuild(v,ch,i);
    for(const [k,v] of Object.entries(data.records)){
      if(!/^state\/(?:[a-f0-9]{12}|[a-f0-9]{32})$/.test(k)||!v||typeof v!=='object')throw Error('记录不完整');
      for(const [name,str] of Object.entries(v)){
        if(!['refined','revisedAt'].includes(name)&&!/^spv_(comments|prefs)_v1_/.test(name)||typeof str!=='string')throw Error('审阅数据无效');
        if(!name.endsWith(':current'))JSON.parse(str);
      }
    }
    if(!confirm('恢复 '+new Date(data.time).toLocaleString('zh-CN')+' 的 '+book.chapters.length+' 章？将替换当前记录，先自动下载恢复前的备份。恢复后须重新设置文件备份。'))return;
    await flush();if(copying)await copying;
    saveBlob(await pack());paused=true;clearTimeout(timer);
    try{await transact(s=>{
      s.clear();s.put(data.imports,'imports');s.put(data.current,'current');
      for(const [k,v] of Object.entries(data.records))s.put(v,k);
    })}catch(e){paused=false;throw e}
    location.replace(data.current);location.reload();
  }
  async function add(){
    check();
    const f=$('pv-file').files[0],chapter=+$('pv-to').value,g=pvBook.chapters[chapter];
    const title=g?.title||$('pv-new-title').value.trim(),label=$('pv-label').value.trim();
    if(!f||!title||!label)throw Error('请选择稿件，填写章名与版本名');
    if(!g&&pvBook.chapters.some(c=>c.title.trim()===title))throw Error('已有同名章节，请选择追加版本');
    if(g?.versions.some(v=>v.label===label))throw Error('本章已有同名版本，请修改版本名');
    const word=/\.docx$/i.test(f.name);
    if(!word&&!/\.md$/i.test(f.name))throw Error('请选择 .md 或 .docx');
    if(f.size>(word?48:4)*1024*1024)throw Error('Markdown 上限 4 MB，Word 上限 48 MB');
    const raw=new Uint8Array(await f.arrayBuffer());
    const parsed=word?await pvReadWord(raw):{source:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(raw),figs:[]};
    if(!word){
      for(const img of $('pv-assets').files){
        if(parsed.figs.some(v=>v.name===img.name))throw Error('配图有重复文件名');
        if(parsed.source.includes(img.name))parsed.figs.push({name:img.name,url:await pvImage(img,img.name)});
      }
    }
    if(word)parsed.docx=await pvData(f,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    await append(chapter,title,label,f.name,parsed);
  }
  function chapterNo(title){
    const n=title.match(/第\s*([一二三四五六七八九十两零〇\d]+)\s*章/)?.[1];
    if(!n)return 0;
    if(/^\d+$/.test(n))return Number(n);
    const [t,u]=n.replace('两','二').replaceAll('〇','零').split('十');
    const digit=s=>'零一二三四五六七八九'.indexOf(s);
    return u===undefined?digit(t):(digit(t)||1)*10+digit(u);
  }
  async function bundle(file){
    check();
    const {name,source,figs}=await pvReadBundle(file);
    const g=pvBook.chapters[pvIndex],target=chapterNo(g.title);
    const heading=source.match(/^#\s+(.+)$/m)?.[1]||name;
    const actual=chapterNo(heading)||chapterNo(name);
    if(actual&&target&&actual!==target)throw Error('这是第'+actual+'章的修订包，请先切换至对应章节再导入');
    if(g.versions.some(x=>(x.source||x.editor?.source)===source&&(!x.figs||
      x.figs.length===figs.length&&figs.every(f=>x.figs.some(y=>y.name===f.name&&y.url===f.url)))))
      throw Error('本章已有这份稿件，未重复追加');
    const round=name.match(/第[一二三四五六七八九十\d]+轮/)?.[0];
    const root=round?round+'修订稿':name.replace(/\.md$/i,'').slice(0,90);
    let label=root;
    for(let i=2;g.versions.some(v=>v.label===label);i++)label=root+'（'+i+'）';
    await append(pvIndex,g.title,label,name,{source,figs},true);
  }
  async function append(chapter,title,label,name,parsed,quick=false){
    const g=pvBook.chapters[chapter],id=crypto.randomUUID().replaceAll('-','');
    if(/\r(?!\n)/.test(parsed.source)||/\r\n/.test(parsed.source)&&/(^|[^\r])\n/.test(parsed.source))throw Error('请先统一 Markdown 换行格式');
    await flush();
    const previous=g?.versions.at(-1);
    const previousState=previous?await read('state/'+(previous.id||previous.data.project_id)):null;
    const refined=previousState?.refined?JSON.parse(previousState.refined):null;
    const v={...parsed,id,label,title,chapter,name,date:new Date().toISOString().slice(0,10),hash:(await hash(parsed.source)).slice(0,12),
      previous:refined&&refined!==(previous.source||previous.editor?.source)?refined:null};
    const candidate={...v};pvBuild(candidate,g||{versions:[],title},g?.versions.length||0);
    const missing=candidate.data.diagnostics.missing_figures;
    if(quick&&missing.length)throw Error('配图未能全部匹配，未导入');
    if(missing.length&&!confirm('有 '+missing.length+' 张配图未选择，正文会保留图片路径。继续导入？'))return;
    if(!quick&&g?.versions.some(x=>x.hash===v.hash||x.editor?.source===v.source)&&!confirm('本章已有相同内容，仍保存为独立版本？'))return;
    await flush();
    const next=imports.concat(v);
    await transact(s=>s.put(next,'imports'));
    imports=next;stamp++;
    await leave('#chapter='+chapter+'&version='+(g?.versions.length||0));
  }
  function mount(){
    const d=document.createElement('dialog');d.id='pv-library';
    d.innerHTML='<div class="pv-lib-head"><small>论文工作台　/　本机离线</small><button id="pv-close" aria-label="关闭">×</button></div>'+
      '<h2></h2><section id="pv-import-page"><label>导入到<select id="pv-to"></select></label>'+
      '<label id="pv-title-wrap">新章节名称<input id="pv-new-title" placeholder="例如 第3章 研究设计" maxlength="160"></label>'+
      '<label>选择稿件<input type="file" id="pv-file" accept=".md,.docx"></label>'+
      '<label>版本名称<input id="pv-label" maxlength="100" placeholder="例如 第二轮修订"></label>'+
      '<details id="pv-image-picker"><summary>Markdown 配图（可选）</summary><input type="file" accept=".png,.jpg,.jpeg,.webp,.svg" multiple id="pv-assets"></details>'+
      '<p>Markdown 可直接精修。Word 提取标题、正文、常规表格、脚注和常见插图供对照批注，复杂排版请对照原件。追加版本后，上一版的精修记录和批注保留在原版。</p>'+
      '<button id="pv-add" class="pv-primary">确认导入</button></section>'+
      '<section id="pv-back-page"><p id="pv-back-info"></p><h3>自动备份到文件</h3><p>选择独立的 .pv.json 文件。停止操作约 2 秒后更新。重新打开时，Chrome 可能要求恢复写入权限。</p>'+
      '<button id="pv-bind" class="pv-primary">选择备份文件</button> <button id="pv-resume">恢复权限并备份</button> <button id="pv-stop">停止自动备份</button>'+
      '<h3>完整备份与恢复</h3><p>备份包含各章原稿内容、图片、精修记录、阅读进度及私人批注草稿。请与本页 HTML 一起保存，交给 AI 请用「导出给 AI」。</p>'+
      '<button id="pv-download">下载完整备份</button> <button id="pv-recover">从备份恢复</button><input type="file" accept=".json" hidden id="pv-restore"></section>'+
      '<div id="pv-result" role="status"></div>';
    document.body.append(d);
    $('pv-exports').insertAdjacentHTML('beforebegin','<button id="pv-quick" title="选择一个 ZIP，正文及配图将追加到当前章，以上一版本的精修稿为对照">导入修订包</button><input type="file" id="pv-zip" hidden accept=".zip"><button id="pv-import">＋ 导入</button><button id="pv-backup">本地备份</button><span id="pv-store" role="status"></span>');
    indicator=$('pv-store');
    $('pv-chooser').querySelector('p')?.remove();
    $('pv-chooser').insertAdjacentHTML('beforeend','<button id="pv-create">＋ 新建章节</button>');
    $('pv-to').innerHTML=pvBook.chapters.map((c,i)=>'<option value="'+i+'">'+esc(c.title)+' · 追加版本</option>').join('')+'<option value="'+pvBook.chapters.length+'">＋ 新建章节</option>';
    $('pv-to').onchange=()=>$('pv-title-wrap').hidden=+$('pv-to').value<pvBook.chapters.length;
    $('pv-file').onchange=()=>{
      const f=$('pv-file').files[0];if(!f)return;
      $('pv-label').value=f.name.replace(/\.(md|docx)$/i,'');
      $('pv-image-picker').hidden=/\.docx$/i.test(f.name);
    };
    function info(){
      $('pv-back-info').textContent=pvBook.chapters.length+' 章 · '+pvBook.chapters.reduce((n,c)=>n+c.versions.length,0)+' 个版本 · '+(handle?'已关联 '+handle.name:'仅浏览器自动保存');
      $('pv-bind').hidden=!window.showSaveFilePicker;$('pv-resume').hidden=$('pv-stop').hidden=!handle;
    }
    function show(backup=false,chapter=pvIndex){
      d.querySelector('h2').textContent=backup?'本地备份与恢复':'导入章节或版本';
      $('pv-import-page').hidden=backup;$('pv-back-page').hidden=!backup;$('pv-to').value=chapter;$('pv-to').onchange();
      $('pv-result').textContent=problem;info();d.showModal();
    }
    $('pv-import').onclick=()=>show();$('pv-create').onclick=()=>show(false,pvBook.chapters.length);
    $('pv-backup').onclick=()=>show(true);$('pv-close').onclick=()=>d.close();
    async function run(fn){
      d.inert=true;$('pv-result').textContent='处理中…';
      try{await fn();$('pv-result').textContent=problem||'操作完成';info()}
      catch(e){$('pv-result').textContent=e.name==='AbortError'?'已取消':e.message}
      finally{d.inert=false}
    }
    $('pv-quick').onclick=()=>{$('pv-zip').value='';$('pv-zip').click()};
    $('pv-zip').onchange=()=>{
      const file=$('pv-zip').files[0];if(!file)return;
      d.querySelector('h2').textContent='导入修订包 · '+pvBook.chapters[pvIndex].title;
      $('pv-import-page').hidden=$('pv-back-page').hidden=true;
      d.showModal();
      run(()=>bundle(file));
    };
    $('pv-add').onclick=()=>run(add);
    $('pv-download').onclick=()=>run(async()=>saveBlob(await pack()));
    $('pv-recover').onclick=()=>{$('pv-restore').value='';$('pv-restore').click()};
    $('pv-restore').onchange=e=>{if(e.target.files[0])run(()=>restore(e.target.files[0]))};
    $('pv-bind').onclick=()=>run(async()=>{
      const h=await window.showSaveFilePicker({suggestedName:'论文工作台_'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.pv.json',types:[{description:'论文备份',accept:{'application/json':['.json']}}]});
      if(!h.name.toLowerCase().endsWith('.pv.json')||(await h.getFile()).size)throw Error('请指定新的空白 .pv.json 文件，避免覆盖旧备份');
      if(copying)await copying;
      await transact(s=>{s.put(h,'file');s.delete('modified')});handle=h;savedFileTime=null;await auto();
    });
    $('pv-resume').onclick=()=>run(async()=>{
      if(await handle.requestPermission({mode:'readwrite'})!=='granted')throw Error('未获得文件写入权限');await auto();
    });
    $('pv-stop').onclick=()=>run(async()=>{
      clearTimeout(timer);if(copying)await copying;
      await transact(s=>{s.delete('file');s.delete('modified')});handle=null;problem='';status('已存浏览器');
    });
    status('已存浏览器');
    if(handle)auto();
    const guide=$('pv-instructions').querySelectorAll('p');
    guide[3].textContent='导出给 AI 只下载本地文件。收到 ZIP 后点「导入修订包」，正文和配图自动追加到当前章。单独文件或新章节请用「＋ 导入」。精修和批注自动保存在本机浏览器，建议在「本地备份」设置独立文件备份。';
    window.addEventListener('beforeunload',e=>{if(!paused&&(dirty||saving||copying)){e.preventDefault();e.returnValue=''}});
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused){flush().then(auto).catch(()=>{})}});
  }
  return {mount,open,go,library:true};
})().catch(e=>{
  const msg=document.createElement('p');msg.textContent='离线工作台未打开，请用 Chrome 普通窗口启用本地存储后重试。'+e.message;
  document.body.replaceChildren(msg);throw e;
});
