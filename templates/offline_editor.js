paperEditor=(()=>{
  "use strict";
  const $=id=>document.getElementById(id), stream=$('paper-stream'), config=paperConfig;
  const ms=DATA.manuscripts.find(m=>m.curr_rel===config.rel);
  if (!ms || LIVE || DATA.share_mode) return;
  const css=document.createElement("style");
  css.textContent="#edit-strip,.edit-left,.edit-tools{display:flex;align-items:center;gap:7px;flex-wrap:wrap}\n#edit-strip{padding:7px 18px;font:12px/1.55 \"Microsoft YaHei\",sans-serif;background:#f2f8f6;border-bottom:1px solid #d3e5df;justify-content:space-between;flex-shrink:0;color:#26574d}\n#edit-strip button{font:inherit;font-weight:500;background:white;border:1px solid #c8dbd6;padding:4px 9px;color:#24564a;border-radius:5px;cursor:pointer}\n#edit-strip button:hover:not(:disabled){border-color:#277862;background:#e3f1ed}\n#edit-strip #save-round{background:#166452;color:white;border-color:#166452}\n#edit-strip button:disabled{opacity:.4;cursor:default}\n#edit-state{color:#48695f}#edit-state.warn{color:#a02b0f}\n#paper-stream [data-pv]{cursor:text;white-space:pre-wrap;caret-color:#145a49;outline:none;min-height:1.6em}\n#paper-stream [data-pv]:focus{box-shadow:0 0 0 5px #f2f9f7;background:#f2f9f7;border-radius:2px}\n#paper-stream .para-wrap:has([data-edited]){border-left:3px solid #24846b}\n#paper-stream .note-lock{font:600 .74em/1 Arial;color:#386991;vertical-align:super;white-space:nowrap;padding:0 1px}\n#paper-stream .small-head{font-weight:700;font-family:\"Microsoft YaHei\",sans-serif}\n#paper-stream .para-wrap:has(.image-placeholder){display:none}\n#paper-stream [data-line] .cmt-mark{cursor:text}\n#edit-strip #save-round:hover{background:#124b3e}\n#edit-strip strong{color:#0a5945}\n#edit-strip [hidden]{display:none}\n#pv-tools{display:flex;align-items:center;gap:4px;flex-wrap:wrap}\n#edit-strip #pv-tools[hidden],#pv-tools [hidden]{display:none}\n#pv-tools select{color:#244b40;background:white;border:1px solid #a6c2bd;border-radius:4px;padding:3px}\n#edit-strip #pv-tools button{padding:2px 7px}\n#edit-strip #pv-tools button.danger{color:#94382c}\n#paper-stream [data-pv]{cursor:text;overflow-wrap:anywhere}\n#paper-stream .sci-table :is(td,th)[data-pv]:focus{outline:2px solid #24846b;outline-offset:-2px}\n#paper-stream .sci-table [data-pv].pv-comment{background:#fff4ce}\n#paper-stream h2[data-pv]{padding:3px;font-weight:bold;line-height:1.45}\n#paper-stream .para-body[data-pv]:empty::before{content:\"输入正文\";color:#748d86}\n#paper-stream [data-pv] .note-lock{user-select:all}\n#paper-stream .sec-block[data-pv-depth=\"1\"] .sec-h-title{font-size:1.35em}\n#paper-stream .sec-block:is([data-pv-depth=\"4\"],[data-pv-depth=\"5\"],[data-pv-depth=\"6\"]) .sec-h-title{font-size:1em}\n#paper-stream .sec-block[data-pv-depth] .sec-head{align-items:flex-start}\n#paper-stream .sec-head:has([data-edited]){border-left:3px solid #24846b;padding-left:8px}\n#edit-strip{padding:5px 14px;gap:5px;flex-shrink:0}\n#pv-tools{flex-basis:100%}\n#paper-stream [data-pv] .cmt-mark{cursor:text}";
  document.head.append(css);
  $('reader-bar').insertAdjacentHTML('afterend',"<div id=\"edit-strip\">\n<div class=\"edit-left\"><strong id=\"edit-mode\">正文可编辑</strong><span id=\"edit-state\" role=\"status\"></span></div>\n<div class=\"edit-tools\">\n<button id=\"back-edit\" title=\"撤销上一次修改\" disabled>撤销</button><button id=\"next-edit\" title=\"重做上一次修改\" disabled>重做</button>\n<button id=\"save-md\" title=\"下载当前修改后的 Markdown 文件\">导出修订稿</button>\n<button id=\"save-round\" title=\"包含修订稿、已保存的待处理批注及插图\">导出本轮 ZIP</button>\n</div><div id=\"pv-tools\" hidden></div></div>");
  $('pv-tools').style.minHeight='25px';
  const tools=$('pv-tools'), original=structuredClone(ms.sections), originalBlocks=config.blocks;
  const byOrig=new Map(originalBlocks.map(r=>[r.id,r]));
  const nl=config.source.includes('\r\n')?'\r\n':'\n', bom=config.source.startsWith('\ufeff')?'\ufeff':'', lines=config.source.slice(bom.length).split(nl);
  const key=STORAGE_KEY+':body:'+ms.content_hash, undo=[], redo=[];
  const note=/\[\^[^\]\r\n]+\]/g, refs=t=>(t.match(note)||[]).join('|');
  const rich=t=>esc(t).replace(note,m=>'<span class="note-lock" contenteditable="false" title="保留原脚注">'+m+'</span>');
  const definitions=new Map();
  const defLine=/^\s*(\[\^[^\]\r\n]+\]):[ \t]*(.*)$/;
  let noteIssue='';
  function readNotes(){
    definitions.clear();noteIssue='';
    for(const b of doc){
      if(b.gone||b.k!=='r')continue;
      const text=value(b),rows=text.split(nl);
      let at=0;
      for(const line of rows){
        const m=line.match(defLine);if(!m)continue;
        if(definitions.has(m[1]))noteIssue='脚注定义重复 '+m[1]+'，请先核对原稿。';
        if(refs(m[2])||rows.some(t=>!defLine.test(t)))noteIssue='请先把多行或嵌套脚注整理为每条一行的 Markdown 脚注。';
        definitions.set(m[1],{id:b.id,note:m[2],block:b,at,line});
        at+=line.length+nl.length;
      }
      if(refs(text)&&!defLine.test(rows[0])&&!/^\s*(?:```|\$\$)/.test(text))noteIssue='有脚注位于复杂格式中，请先用普通段落或表格整理该处。';
    }
  }
  function fields(){
    const items=[];
    for(const b of doc)if(!b.gone){
      if(b.k==='p'||b.k==='h')items.push(b);
      if(b.k==='t')for(const row of b.rows)items.push(...row);
    }
    return items;
  }
  const id=()=>'n'+crypto.randomUUID().replaceAll('-','');
  const before=r=>lines.slice(r.a,r.b).join(nl);
  const isNew=r=>!byOrig.has(r.id);
  let doc=structuredClone(originalBlocks), byId, cells, parts, dirty, current='', composing=false,busy=false, warning='', conflict=false;
  let lastChange='',lastTime=0;
  state.lang=ms.lang; state.mode='clean'; state.bilingual=false;
  state.onlyChanged=false;state.onlyMeasurements=false;
  function row(cells){return '| '+cells.map(t=>t.replaceAll('|','\\|')).join(' | ')+' |'}
  function value(r){
    if(r.gone)return '';
    if(r.k==='h')return '#'.repeat(r.level)+' '+r.text;
    if(r.k==='p')return r.bold?'**'+r.text+'**':r.text;
    if(r.k==='t'){
      const list=r.rows.map(cs=>row(cs.map(c=>c.text)));list.splice(1,0,row(r.align));return list.join(nl);
    }
    return r.text??before(r);
  }
  function changed(r){
    const old=byOrig.get(r.id);
    if(!old)return !r.gone;
    if(r.k==='t')return JSON.stringify(r.rows)!==JSON.stringify(old.rows)||String(r.align)!==String(old.align);
    return !!r.gone||r.text!==old.text||r.level!==old.level;
  }
  function manuscript(){
    let pos=0;const chunks=[];
    for(const r of doc){
      if(!changed(r))continue;
      chunks.push(...lines.slice(pos,r.a));pos=r.b;
      if(!r.gone){
        if(isNew(r)&&chunks.length&&chunks.at(-1).trim())chunks.push('');
        chunks.push(value(r));
        if(isNew(r)&&lines[pos]?.trim())chunks.push('');
      }
    }
    return bom+chunks.concat(lines.slice(pos)).join(nl);
  }
  const keyOf=t=>{
    const s=t.trim().toLowerCase(), n=s.match(/^§?\s*(\d+(?:\.\d+)*)\b/);
    if(n)return n[1];
    for(const [re,k] of [[/abstract|摘要/,'abstract'],[/introduction|引言/,'1'],[/materials|method|材料|方法/,'2'],[/result|结果/,'3'],[/discussion|讨论/,'4'],[/conclusion|结论/,'5'],[/reference|参考文献/,'references'],[/figure|图题/,'figures'],[/table|表格/,'tables'],[/appendix|附录/,'appendix']])if(re.test(s))return k;
    return s.replace(/[^\p{L}\p{N}_]+/gu,'-').replace(/^-|-$/g,'').slice(0,32)||'front';
  };
  function renderTable(r){
    const grid=r.rows.map((cs,i)=>{
      const tag=i?'td':'th';
      return '<tr>'+cs.map((c,j)=>{
        const a=r.align[j], side=a.endsWith(':')?(a.startsWith(':')?'center':'right'):'left';
        return '<'+tag+' style="text-align:'+side+'">'+rich(c.text)+'</'+tag+'>';
      }).join('')+'</tr>';
    });
    return '<div class="sci-table-wrap"><table class="sci-table"><thead>'+grid.shift()+'</thead><tbody>'+grid.join('')+'</tbody></table></div>';
  }
  function projectText(p,r){
    if(p.kind==='equal'){p.before_html=p.clean_html;p.kind='replace'}
    p.plain=r.k==='t'?value(r):r.text;
    p.clean_html=r.k==='t'?renderTable(r):r.k==='r'?esc(r.text).replaceAll(nl,'<br>'):r.bold?'<strong>'+rich(r.text)+'</strong>':rich(r.text);
    p.diff_html=p.kind==='insert'||r.k==='t'?p.clean_html:'<del>'+p.before_html+'</del> <ins>'+p.clean_html+'</ins>';
    delete p.measurement_changes;
  }
  function project(){
    readNotes();
    byId=new Map();cells=new Map();parts=new Map();dirty=[];
    ms.sections=structuredClone(original);
    const secs=new Map(ms.sections.map(s=>[s.id,s]));
    const ordered=new Map();
    for(const r of doc){
      byId.set(r.id,r);
      const s=secs.get(r.sid);
      if(!s)throw Error('稿件章节不匹配');
      const edit=changed(r);
      if(edit)dirty.push(r);
      if(r.k==='h'){
        s.pvHead=r.id;s.pvLevel=r.level;
        if(edit){s.prev_heading=s.prev_heading||s.heading;s.key=keyOf(r.text);s.heading=r.text;s.has_changes=true}
        continue;
      }
      if(!ordered.has(s))ordered.set(s,[]);
      ordered.get(s).push(r);
    }
    for(const [s,rs] of ordered){
      const old=s.paragraphs, result=[];
      let z=0;
      for(const r of rs){
        let p;
        if(!isNew(r)){
          while(z<r.index)result.push(old[z++]);
          p=old[z++];
        }else{
          if(r.gone)continue;
          p={kind:'insert',before_html:'',block_kind:'text',embed_fig:'',reasons:[]};
        }
        if(changed(r)){
          s.has_changes=true;
          if(r.gone){
            if(p.kind==='insert')continue;
            if(p.kind==='equal')p.before_html=p.clean_html;
            p.kind='delete';p.plain=strip(p.before_html);p.diff_html=p.before_html;p.clean_html='';p.target_idx=null;
          }else projectText(p,r);
        }
        p.pv=r.id;result.push(p);
        if(!r.gone&&r.k==='t')r.rows.forEach((cs,y)=>cs.forEach((c,x)=>cells.set(c.id,{c,r,x,y})));
      }
      s.paragraphs=result.concat(old.slice(z));
      let index=0;
      s.paragraphs.forEach((p,i)=>{
        p.idx=i;
        if(p.kind!=='delete'){
          p.target_idx=index++;parts.set(p.pv,{s,p});
        }
      });
    }
  }
  function strip(t){const el=document.createElement('template');el.innerHTML=t;return el.content.textContent}
  function active(){return !currentMs()?.is_readonly&&state.view==='review'&&['clean','compare'].includes(state.mode)&&!state.bilingual&&currentMs()?.curr_rel===ms.curr_rel&&currentMs()?.active_baseline_id==='default'}
  const rekeyed=r=>!isNew(r)&&!r.gone&&value(r).replace(note,'[^]')===before(r).replace(note,'[^]');
  function show(msg='',alert=false){
    const count=state.comments.filter(c=>c.needs_review).length;
    $('edit-mode').textContent=active()?(state.mode==='compare'?'右栏可编辑':'正文可编辑'):'对照阅读';
    const edits=dirty.filter(r=>!rekeyed(r)).length;
    $('edit-state').textContent=warning||msg||((dirty.length?'已暂存 '+edits+' 处'+(edits<dirty.length?' · 脚注已重排':''):'点击改字 · 选句批注')+(count?' · '+count+' 条待核对':''));
    $('edit-state').classList.toggle('warn',!!(alert||warning||count));
    $('back-edit').disabled=!active()||!undo.length;
    $('next-edit').disabled=!active()||!redo.length;
    if(!active())tools.hidden=true;
  }

  function bind(c){
    if(!c||c.file!==ms.curr_rel||c.anchor_ids||c.needs_review)return;
    if(c.content_hash&&c.content_hash!==ms.content_hash){c.needs_review=true;return}
    const ids=(c.points||[c]).map(q=>{
      const s=ms.sections.find(v=>v.id===q.section_id);
      if(!s)return '';
      if(['title','heading','section'].includes(c.target_type))return s.pvHead||'';
      const p=c.target_type==='revision'?s.paragraphs.find(v=>v.idx===q.diff_index):
        s.paragraphs.find(v=>v.target_idx===q.para_index-(c.target_type==='gap'?1:0));
      return c.target_type==='cell'?byId.get(p?.pv)?.rows?.[q.row]?.[q.column]?.id||'':p?.pv||'';
    });
    c.anchor_ids=JSON.stringify(ids);
  }
  function importAnchor(c,raw){
    delete c.anchor_ids;
    if(c.file!==ms.curr_rel||c.needs_review||c.target_type==='document')return;
    if(c.content_hash!==ms.content_hash||dirty.length){c.needs_review=true;return}
    const secs=ms.sections.filter(s=>!s.old_only);
    (c.points||[c]).forEach((q,i)=>{
      const n=(raw.points?.[i]||raw).section_ordinal;
      const s=Number.isInteger(n)?secs[n]:secs.find(s=>s.id===q.section_id);
      if(!s||s.heading.slice(0,256)!==q.section_heading){c.needs_review=true;return}
      q.section_id=s.id;q.section_key=s.key;
      if(i===0){c.section_id=s.id;c.section_key=s.key}
      if(q.para_index==null||c.target_type==='gap')return;
      const p=s.paragraphs.find(p=>p.target_idx===q.para_index);
      if(!p){c.needs_review=true;return}
      if(c.target_type==='cell'){
        const t=byId.get(p.pv)?.rows?.[q.row]?.[q.column]?.text;
        if(t?.slice(0,512)!==q.quote)c.needs_review=true;
      }else if(q.char_end>q.char_start&&p.plain.slice(q.char_start,q.char_end).slice(0,512)!==q.quote)c.needs_review=true;
    });
    bind(c);
  }
  function targets(){
    return [...new Set([...state.comments,...drafts.values(),state.draftTarget].filter(c=>c&&c.file===ms.curr_rel))];
  }
  function setQuote(q,t,l,r){
    Object.assign(q,{quote:t.slice(l,r).slice(0,512),char_start:l,char_end:r,prefix:t.slice(Math.max(0,l-24),l),suffix:t.slice(r,r+24)});
  }
  function refreshAnchors(footChange=false){
    for(const c of targets()){
      if(c.needs_review||!c.anchor_ids)continue;
      const ids=JSON.parse(c.anchor_ids),points=c.points||[c];
      if(ids.length!==points.length){c.needs_review=true;continue}
      points.forEach((q,j)=>{
        const cell=cells.get(ids[j]), b=cell?.r||byId.get(ids[j]), entry=parts.get(b?.id);
        if(ids[j]&&(!b||b.gone)){c.needs_review=true;return}
        const s=entry?.s||ms.sections.find(s=>s.id===q.section_id);
        if(!s)return;
        q.section_heading=s.heading.slice(0,256);q.section_key=s.key;
        if(['title','heading'].includes(c.target_type))q.quote=s.heading.slice(0,512);
        if(!entry)return;
        const p=entry.p;
        if(c.target_type==='revision'){
          q.diff_index=p.idx;
          if(changed(b)){
            const after=plainSnippet(p.clean_html);
            if(footChange||q.after===after){
              q.after=after;q.quote='改前：'+(q.before||'（无）')+' → 改后：'+(after||'（删除）');
            }else c.needs_review=true;
          }
          return;
        }
        q.para_index=p.target_idx+(c.target_type==='gap'?1:0);
        if(cell){q.row=cell.y;q.column=cell.x;q.quote=cell.c.text.slice(0,512)}
        else if(c.target_type==='gap')q.prefix=p.plain.slice(-48);
        else if(q.char_end>q.char_start){
          const matched=p.plain.slice(q.char_start,q.char_end);
          if(matched.slice(0,512)!==q.quote)c.needs_review=true;
          else setQuote(q,p.plain,q.char_start,q.char_end);
        }else if(b.k==='p'||b.k==='t')q.quote=p.plain.slice(0,140);
      });
      if(c.points){
        const a=c.points[0];
        Object.assign(c,{section_id:a.section_id,section_heading:a.section_heading,section_key:a.section_key,para_index:a.para_index});
      }
    }
  }
  function shiftAnchors(b,op){
    for(const c of targets()){
      if(c.needs_review||!c.anchor_ids)continue;
      let ids=JSON.parse(c.anchor_ids), points=c.points||[c];
      if(!ids.includes(b.id))continue;
      for(let j=ids.length-1;j>=0;j--){
        if(ids[j]!==b.id)continue;
        const q=points[j];let l=q.char_start||0,r=q.char_end||0;
        if(c.target_type==='revision'){if(!op.foot)c.needs_review=true;continue}
        if(op.type==='join'){
          ids[j]=op.to;
          if(r>l){q.char_start+=op.at;q.char_end+=op.at}
          continue;
        }
        if(op.type==='split'){
          if(c.target_type==='gap'){ids[j]=op.to;continue}
          if(r<=l){
            if(c.target_type==='paragraph'){
              c.target_type='range';c.points=[{...point(q)},{...point(q)}];ids.push(op.to);
            }else if(c.target_type==='range'&&j===1)ids[j]=op.to;
          }else if(l>=op.at){
            ids[j]=op.to;q.char_start-=op.at;q.char_end-=op.at;
          }else if(r>op.at){
            if(ids.length>=64){c.needs_review=true;continue}
            const left=point(q),right=point(q);
            setQuote(left,b.text, l,op.at);
            setQuote(right,b.text.slice(op.at),0,r-op.at);
            if(!c.points){c.points=[left,right];c.target_type='linked'}
            else c.points.splice(j,1,left,right);
            ids.splice(j,1,b.id,op.to);
          }
          continue;
        }
        if(!(r>l))continue;
        const {x,y,z,t}=op;
        if(b.text.slice(l,r).slice(0,512)!==q.quote){c.needs_review=true;continue}
        if(y<=l){l+=z-y;r+=z-y}
        else if(x<r){
          if(x<=l&&y>=r){
            if(op.foot&&x===l&&y===r&&z>x&&refs(q.quote))setQuote(q,t,x,z);
            else c.needs_review=true;
            continue;
          }
          l=Math.min(x,l);r=y>=r?z:r+z-y;
        }
        if(r<=l)c.needs_review=true;else setQuote(q,t,l,r);
      }
      c.anchor_ids=JSON.stringify(ids);
    }
  }
  function point(q){
    const {section_id,section_key,section_heading,para_index,quote}=q;
    return {section_id,section_key,section_heading,para_index,quote};
  }
  function persist(){
    if(conflict)return show();
    try{
      localStorage.setItem(key,JSON.stringify(doc));
      if(pvLink?.library)localStorage.setItem('refined',JSON.stringify(manuscript()));
      localStorage.setItem(STORAGE_KEY,JSON.stringify(state.comments));
      if(drafts.size)persistDrafts(true);
      warning='';
    }catch{warning='暂存失败，请立即导出本轮 ZIP'}
    show();
  }
  function snapshot(){
    const anchors={};
    for(const c of targets()){
      bind(c);
      const {body,intent,created_at,updated_at,...anchor}=c;
      anchors[c.comment_id||'draft']=anchor;
    }
    return JSON.stringify({doc,anchors});
  }
  function remember(label){
    const now=Date.now();
    if(!label||label!==lastChange||now-lastTime>800){
      undo.push(snapshot());if(undo.length>60)undo.shift();
    }else targets().forEach(bind);
    lastChange=label;lastTime=now;redo.length=0;
  }
  let outlineTimer;
  function updateText(r){
    const entry=parts.get(r.id);
    if(entry&&changed(r)){
      entry.s.has_changes=true;
      projectText(entry.p,r);
      if(!dirty.includes(r)){
        const i=dirty.findIndex(v=>v.a>r.a);
        dirty.splice(i<0?dirty.length:i,0,r);
      }
    }else project();
    refreshAnchors();persist();
    clearTimeout(outlineTimer);
    outlineTimer=setTimeout(renderOutline,300);
  }
  function update(repaint=false,focus='',at=0,footChange=false){
    clearTimeout(outlineTimer);
    project();refreshAnchors(footChange);persist();renderOutline();
    if(repaint){
      state.selectedParaKey='';
      renderPaperStream();renderInspector();
      if(focus)place(focus,at);
    }
  }
  function replay(back){
    if(!active()||composing)return;
    const stack=back?undo:redo;
    if(!stack.length)return;
    (back?redo:undo).push(snapshot());
    const snap=JSON.parse(stack.pop());doc=snap.doc;
    for(const c of targets()){
      const a=snap.anchors[c.comment_id||'draft'];
      if(a){delete c.points;delete c.needs_review;Object.assign(c,a)}
    }
    lastChange='';update(true,current);
  }
  $('back-edit').onclick=()=>replay(true);
  $('next-edit').onclick=()=>replay(false);
  try{
    const saved=localStorage.getItem(key);
    if(saved)doc=JSON.parse(saved);
    project();
  }catch{doc=structuredClone(originalBlocks);project();conflict=true;warning='暂存记录无法恢复，已暂停写入'}
  state.comments.forEach(bind);
  refreshAnchors();
  window.addEventListener('storage',e=>{
    if(e.key===key||e.key===STORAGE_KEY){conflict=true;warning='另一标签页已更改，请先导出本页副本';show()}
  });
  function install(node,b,text){
    node.dataset.pv=b.id;node.contentEditable='plaintext-only';node.spellcheck=false;
    node.innerHTML=rich(text);
  }
  function mount(root,m){
    show();tools.hidden=!active();
    tools.innerHTML=buttons([['note','插入脚注']])+'<span>先点正文或表格 · Ctrl+Alt+F 插入脚注 · 点注号修改 · Ctrl+Alt+M 批注</span>';
    if(!active())return;
    for(const article of root.querySelectorAll('[data-sec-block]')){
      const s=m.sections.find(v=>v.id===article.dataset.secBlock),h=byId.get(s.pvHead);
      if(h){
        const n=article.querySelector('.sec-h-title');
        install(n,h,h.text);article.dataset.pvDepth=h.level;
        n.toggleAttribute('data-edited',changed(h));
      }
      for(const wrap of article.querySelectorAll('.para-wrap[data-target-idx]')){
        const p=s.paragraphs.find(p=>p.idx===+wrap.dataset.paraIdx),r=byId.get(p?.pv);
        if(!r||r.gone)continue;
        wrap.dataset.blockId=r.id;
        const n=wrap.querySelector('p.para-body');
        if(r.k==='p'&&n){
          install(n,r,r.text);if(r.bold)n.style.fontWeight='bold';
          n.toggleAttribute('data-edited',changed(r));
        }else if(r.k==='t'){
          const table=wrap.querySelector(state.mode==='compare'?'.compare-col--after table.sci-table':'table.sci-table');
          if(!table||table.rows.length!==r.rows.length)continue;
          const label=wrap.querySelector('.tbl-annotate-bar span');
          if(label)label.textContent='点击编辑 · Shift + 点击批注单元格';
          table.toggleAttribute('data-edited',changed(r));
          for(const row of table.rows)for(const td of row.cells){
            const c=r.rows[row.rowIndex]?.[td.cellIndex];if(!c)continue;
            install(td,c,c.text);
            td.classList.toggle('pv-comment',state.comments.some(q=>q.target_type==='cell'&&!q.needs_review&&q.anchor_ids===JSON.stringify([c.id])));
          }
        
        }
      }
    }
  }
  stream.addEventListener('mouseover',e=>{
    const n=e.target.closest('.note-lock');
    if(!n)return;
    const def=definitions.get(n.textContent);
    n.title=def?'脚注 '+n.textContent+' · '+def.note+'（点击编辑或定位）':'请核对脚注定义';
    n.style.cursor=def?'pointer':'help';
  });
  let noteOrigin=null,pendingNote=null;
  const noteBox=document.createElement('dialog');
  noteBox.id='pv-note-dialog';
  noteBox.innerHTML='<form><h3 id="pv-note-title"></h3><label for="pv-note-body">出处及页码</label>'+
    '<textarea id="pv-note-body" rows="5" placeholder="作者. 书名[M]. 出版地: 出版社, 年份: 引用页码."></textarea>'+
    '<p id="pv-note-hint" role="status"></p><div><button type="button" id="pv-note-remove">删除脚注</button>'+
    '<button type="button" id="pv-note-find">定位原注</button><button type="button" id="pv-note-cancel">取消</button>'+
    '<button type="submit" id="pv-note-ok"></button></div></form>';
  noteBox.setAttribute('aria-labelledby','pv-note-title');
  document.body.append(noteBox);
  const noteInput=$('pv-note-body'),hint=$('pv-note-hint');
  css.textContent+='#pv-note-dialog{border:1px solid #b9d2cb;box-shadow:0 18px 60px #193b3940;border-radius:12px;width:min(520px,85vw);padding:22px;color:#173537}#pv-note-dialog::backdrop{background:#10282844}#pv-note-dialog h3{font-size:18px;margin:0 0 14px}#pv-note-dialog label{font-size:14px}#pv-note-body{display:block;box-sizing:border-box;width:100%;resize:vertical;padding:10px;margin:6px 0;border-radius:6px;font-family:inherit;font-size:15px;line-height:1.65;border:1px solid #84a99f}#pv-note-dialog p{font-size:13px;line-height:1.6;color:#48645e;margin:6px 0 18px}#pv-note-dialog div{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px}#pv-note-dialog button{cursor:pointer;background:#fff;border:1px solid #cddcd8;color:#215147;border-radius:5px;padding:7px 12px}#pv-note-dialog #pv-note-ok{background:#116957;color:white}#pv-note-dialog #pv-note-remove{color:#953728;margin-right:auto}#pv-note-dialog #pv-note-hint.warn{color:#953728}';
  function startNote(n){
    if(!active()||conflict||busy||composing||noteBox.open)return;
    const el=n?.closest('[data-pv]')||stream.querySelector('[data-pv="'+CSS.escape(current)+'"]');
    const uid=el?.dataset.pv,field=cells.get(uid)?.c||byId.get(uid);
    if(!el||!field||field.gone||(!cells.has(uid)&&field.k!=='p'))return show('请先将光标放在可编辑的正文或表格里。',true);
    const mark=n?.textContent||'',d=definitions.get(mark);
    let at;
    if(n){
      const r=document.createRange();r.selectNodeContents(el);r.setEndBefore(n);at=r.toString().length;
    }else at=rangeAt(el)?.[1];
    if(at==null||el.textContent!==field.text||mark&&field.text.slice(at,at+mark.length)!==mark)return show('请重新点选脚注或将光标放到句末。',true);
    if(!mark&&[...field.text.matchAll(note)].some(m=>at>m.index&&at<m.index+m[0].length))return show('请在注号外插入脚注。',true);
    const absent=fields().flatMap(b=>b.text.match(note)||[]).find(k=>!definitions.has(k));
    if(noteIssue||absent)return show(noteIssue||'找不到 '+absent+' 的脚注定义，请先核对原稿。',true);
    current=uid;pendingNote={field,at,mark,n};
    $('pv-note-title').textContent=mark?'编辑脚注 '+mark:'插入脚注';
    $('pv-note-remove').hidden=$('pv-note-find').hidden=!mark;
    $('pv-note-ok').textContent=mark?'保存修改':'插入脚注';
    const count=mark?fields().reduce((sum,f)=>sum+f.text.split(mark).length-1,0):0;
    hint.className='';
    hint.textContent=count>1?'本注有 '+count+' 处引用。修改同步到全部引用，删除只移除当前注号。':'按正文顺序自动编号。Ctrl+Enter 保存，Esc 取消。';
    noteInput.value=d?.note||'';
    noteBox.showModal();noteInput.focus();
  }
  function dismissNote(){
    const {field,at,mark}=pendingNote;
    pendingNote=null;noteBox.close();place(field.id,at+mark.length);
  }
  $('pv-note-cancel').onclick=dismissNote;
  noteBox.oncancel=e=>{e.preventDefault();dismissNote()};
  noteBox.onkeydown=e=>{
    e.stopPropagation();
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();noteBox.querySelector('form').requestSubmit()}
  };
  $('pv-note-find').onclick=()=>{
    const {mark,n}=pendingNote;
    const el=stream.querySelector('[data-block-id="'+definitions.get(mark).id+'"]');
    if(!el){hint.textContent='请先取消筛选再定位脚注。';return}
    pendingNote=null;noteBox.close();noteOrigin=n;el.scrollIntoView({block:'center'});
    el.animate([{background:'#ffe5a3'},{background:'transparent'}],{duration:2600});
    show('按 Esc 返回正文');
  };
  function footText(b,start,end,str){
    const text=b.k==='r'?value(b):b.text;
    const t=text.slice(0,start)+str+text.slice(end);
    if(t===text)return;
    if(b.k==='p'||b.k==='r')shiftAnchors({...b,text},{x:start,y:end,z:start+str.length,t,foot:true});
    if(b.k==='r'&&!isNew(b)&&t===before(b))delete b.text;
    else b.text=t;
  }
  function renumber(fresh='',content=''){
    const order=new Map(),list=fields();
    for(const b of list)for(const k of b.text.match(note)||[])if(!order.has(k))order.set(k,'[^'+(order.size+1)+']');
    if(fresh){
      const keys=[...order.keys()],next=definitions.get(keys[keys.indexOf(fresh)+1]);
      const line=fresh+': '+content;
      if(next?.at){
        footText(next.block,next.at,next.at,line+nl);
      }else{
        const i=next?doc.indexOf(next.block):doc.length,at=next?.block.a??doc.at(-1).b;
        doc.splice(i,0,{k:'r',sid:next?.block.sid??doc.at(-1).sid,id:id(),a:at,b:at,text:line});
      }
    }
    readNotes();
    for(const k of definitions.keys())if(!order.has(k))order.set(k,'[^'+(order.size+1)+']');
    for(const [k,d] of [...definitions].reverse()){
      const start=d.at+d.line.indexOf(k);
      footText(d.block,start,start+k.length,order.get(k));
    }
    for(const b of list){
      for(const m of [...b.text.matchAll(note)].reverse())footText(b,m.index,m.index+m[0].length,order.get(m[0]));
    }
    return order;
  }
  function saveNote(remove){
    if(!pendingNote||!active()||busy||conflict)return;
    const {field,at,mark}=pendingNote;
    const text=noteInput.value.trim().replace(/\s*[\r\n]+\s*/g,' ');
    if(!remove&&(!text||refs(text)||text.includes('\0'))){
      hint.className='warn';hint.textContent='请输入出处及页码，无需填写脚注编号。';noteInput.focus();return;
    }
    const d=definitions.get(mark);
    if(remove&&!confirm('删除此处脚注 '+mark+'？若无其他引用，将同时移除对应注释。可用撤销恢复。'))return;
    if(mark&&!remove&&d.note===text)return dismissNote();
    remember('');
    let pos=at;
    if(mark&&!remove){
      const raw=d.line;
      let l=0,r=raw.length,z=mark+': '+text,end=z.length;
      while(l<r&&raw[l]===z[l])l++;
      while(r>l&&end>l&&raw[r-1]===z[end-1]){r--;end--}
      footText(d.block,d.at+l,d.at+r,z.slice(l,end));pos+=mark.length;
    }else{
      const fresh=remove?'':'[^'+id()+']';
      footText(field,at,at+mark.length,fresh);
      if(remove&&!fields().some(f=>f.text.includes(mark))){
        const end=d.at+d.line.length;
        if(value(d.block)===d.line)d.block.gone=true;
        else footText(d.block,d.at?d.at-nl.length:0,d.at?end:end+nl.length,'');
      }
      const order=renumber(fresh,text);
      if(fresh)pos+=order.get(fresh).length;
    }
    pendingNote=null;noteBox.close();noteOrigin=null;
    update(true,field.id,pos,true);
  }
  noteBox.querySelector('form').onsubmit=e=>{e.preventDefault();saveNote(false)};
  $('pv-note-remove').onclick=()=>saveNote(true);
  stream.addEventListener('click',e=>{
    const n=e.target.closest('[data-pv] .note-lock');
    if(!n||!active())return;
    e.preventDefault();e.stopImmediatePropagation();startNote(n);
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&noteOrigin?.isConnected){
      noteOrigin.scrollIntoView({block:'center'});noteOrigin=null;show()
    }
  });
  function place(uid,pos=0){
    const el=stream.querySelector('[data-pv="'+CSS.escape(uid)+'"]');
    if(!el)return;
    el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'});
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    for(let n=walker.nextNode();n;n=walker.nextNode()){
      if(pos<=n.length){
        if(n.parentElement.closest('.note-lock'))getSelection().collapse(el,Array.from(el.childNodes).indexOf(n.parentElement)+(pos>0?1:0));
        else getSelection().collapse(n,pos);
        return;
      }
      pos-=n.length;
    }
    getSelection().collapse(el,el.childNodes.length);
  }

  function rangeAt(el){
    const sel=getSelection();
    if(!sel.rangeCount)return null;
    const range=sel.getRangeAt(0);
    if(!el.contains(range.commonAncestorContainer))return null;
    const pre=range.cloneRange();pre.selectNodeContents(el);pre.setEnd(range.startContainer,range.startOffset);
    return [pre.toString().length,pre.toString().length+range.toString().length];
  }
  function buttons(items){
    return items.map(([action,name])=>'<button type="button" data-op="'+action+'"'+(action.startsWith('del')?' class="danger"':'')+'>'+name+'</button>').join('');
  }
  function context(uid){
    current=uid;
    const cell=cells.get(uid),b=cell?.r||byId.get(uid);
    if(!b||!active())return;
    tools.hidden=false;
    const annotate=['comment','批注'];
    if(cell){
      tools.innerHTML='<strong>第 '+(cell.y+1)+' 行 · 第 '+(cell.x+1)+' 列</strong>'+
        buttons([['row','下方插行'],['col','右侧插列'],['delrow','删除行'],['delcol','删除列'],['note','插入脚注'],['comment','批注单元格']]);
    }else if(b.k==='h'){
      tools.innerHTML='<label>标题层级 <select id="pv-level">'+[1,2,3,4,5,6].map(l=>'<option value="'+l+'" '+(b.level===l?'selected':'')+'>H'+l+'</option>').join('')+'</select></label>'+
        buttons([['after','标题下插段'],['comment','批注标题']]);
    }else{
      tools.innerHTML=buttons([['before','前插段落'],['after','后插段落'],['join','合并上段'],['del','删除本段'],['note','插入脚注'],annotate])+'<span>Enter 拆段 · 段首退格合并</span>';
    }
  }
  function adjacent(r,step){
    const i=doc.indexOf(r);
    for(let j=i+step;j>=0&&j<doc.length;j+=step){
      const q=doc[j];if(q.gone)continue;
      if(q.sid!==r.sid||q.k!=='p'||q.bold||r.bold)return null;
      if(lines.slice(Math.min(q.b,r.b),Math.max(q.a,r.a)).some(t=>t.trim()&&!doc.some(k=>k.gone&&before(k)===t)))return null;
      return q;
    }
    return null;
  }
  function addPara(r,beforeIt,cut){
    if(!r)return;
    if(cut!==undefined){
      if(cut===0)beforeIt=true;
      if(cut<=0||cut>=r.text.length)cut=undefined;
      else if([...r.text.matchAll(note)].some(m=>m.index<cut&&m.index+m[0].length>cut))return show('请在脚注标记外拆段。',true);
    }
    const i=doc.indexOf(r),a=beforeIt?r.a:r.b;
    const q={k:'p',id:id(),sid:r.sid,a,b:a,text:'',bold:false};
    remember('');
    if(cut!==undefined){
      shiftAnchors(r,{type:'split',at:cut,to:q.id});
      q.text=r.text.slice(cut);r.text=r.text.slice(0,cut);
    }
    doc.splice(beforeIt?i:i+1,0,q);
    update(true,q.id);
  }
  function join(a,b){
    if(!a||!b)return show('只能合并同一节中相邻的普通正文段落。',true);
    remember('');
    const at=a.text.length;
    shiftAnchors(b,{type:'join',to:a.id,at});
    a.text+=b.text;b.gone=true;
    update(true,a.id,at);
  }
  function delOK(text,label){
    const markers=refs(text);
    return confirm('删除'+label+'？对应批注会保留并标为待核对。'+(markers?'\n该处含脚注 '+markers+'，引用将随正文删除，脚注定义保留在文件中。':''));
  }
  function action(op){
    if(op==='note')return startNote();
    const cell=cells.get(current),b=cell?.r||byId.get(current);
    if(!active()||!b||b.gone||composing)return;
    const {s,p}=parts.get(b.id)||{s:ms.sections.find(s=>s.id===b.sid)};
    if(op==='comment'){
      if(cell){
        const c=makeTarget(ms,s,'cell',p);
        Object.assign(c,{row:cell.y,column:cell.x,quote:cell.c.text.slice(0,512)});beginScope(c);
      }else if(b.k==='h')beginScope(makeTarget(ms,s,isFront(ms,s)?'title':'heading'));
      else {
        const node=stream.querySelector('[data-pv="'+b.id+'"]'),sel=rangeAt(node);
        if(sel&&sel[1]>sel[0]){
          const c=makeTarget(ms,s,'paragraph',p);setQuote(c,b.text,...sel);beginScope(c);
        }else openParagraphDraft(s.id,p.idx);
      }
      selPill.style.display='none';return;
    }
    if(op==='after'||op==='before')return addPara(b,op==='before');
    if(op==='join')return join(adjacent(b,-1),b);
    if(op==='del'){
      if(b.text&&!delOK(b.text,'本段'))return;
      const next=adjacent(b,1)||adjacent(b,-1);
      remember('');b.gone=true;update(true,next?.id);return;
    }
    if(!cell)return;
    const {x,y}=cell;
    if(op==='delrow'&&y===0)return show('表头不能删除，可直接改写文字。',true);
    if(op==='delcol'&&b.align.length===1)return show('表格至少保留一列。',true);
    if(op==='delrow'&&!delOK(b.rows[y].map(c=>c.text).join(' '),'当前行'))return;
    if(op==='delcol'&&!delOK(b.rows.map(row=>row[x].text).join(' '),'当前列'))return;
    remember('');
    const blank=()=>({id:id(),text:''});
    let yy=y,xx=x;
    if(op==='row')b.rows.splice(++yy,0,b.align.map(blank));
    if(op==='col'){
      b.align.splice(++xx,0,b.align[x]);for(const row of b.rows)row.splice(xx,0,blank());
    }
    if(op==='delrow'){b.rows.splice(y,1);yy=Math.min(y,b.rows.length-1)}
    if(op==='delcol'){b.align.splice(x,1);for(const row of b.rows)row.splice(x,1);xx=Math.min(x,b.align.length-1)}
    update(true,b.rows[yy][xx].id);
  }
  tools.addEventListener('mousedown',e=>{if(e.target.dataset.op)e.preventDefault()});
  tools.addEventListener('click',e=>{if(e.target.dataset.op)action(e.target.dataset.op)});
  tools.addEventListener('change',e=>{
    const h=byId.get(current);
    if(h?.k==='h'&&e.target.id==='pv-level'){
      remember('');h.level=+e.target.value;update(true,h.id,h.text.length);
    }
  });
  const target=e=>e.target.closest?.('[data-pv]');
  stream.addEventListener('focusin',e=>{if(target(e))context(target(e).dataset.pv)});
  stream.addEventListener('focusout',e=>{if(target(e)){lastChange='';if(!composing){renderOutline();if(state.mode==='compare'&&target(e).hasAttribute('data-edited'))desk?.edited(target(e))}}});
  function specialSelection(){
    const el=getSelection()?.anchorNode?.parentElement?.closest('[data-pv]');
    const uid=el?.dataset.pv;
    if(!uid||!active()||getSelection().isCollapsed||(!cells.has(uid)&&byId.get(uid)?.k!=='h'))return false;
    selPill.style.display='none';pendingSel=null;
    show('用上方批注按钮标记当前标题或单元格。');return true;
  }
  let inputPos=null;
  stream.addEventListener('beforeinput',e=>{
    const node=target(e);
    inputPos=node&&!e.isComposing?rangeAt(node):null;
  });
  function capture(el){
    const uid=el.dataset.pv, cell=cells.get(uid),b=cell?.c||byId.get(uid);
    if(!b||b.gone)return;
    const t=el.textContent,a=b.text;
    if(t===a)return;
    if(/[\r\n\0]/.test(t)||refs(t)!==refs(a)||/\[\^[^\]]*$/.test(t)||(!cell&&/^(?:#{1,6}|[-+*])\s/.test(t))){
      el.innerHTML=rich(a);show('保留原脚注和段落结构，请在标记外修改。',true);return;
    }
    remember(uid);
    let x=0,y=a.length,z=t.length;
    const limit=inputPos?.[0]??y;inputPos=null;
    while(x<limit&&x<y&&x<z&&a[x]===t[x])x++;
    while(y>x&&z>x&&a[y-1]===t[z-1]){y--;z--}
    if(b.k==='p')shiftAnchors(b,{x,y,z,t});
    b.text=t;
    if(cell||b.k==='p')updateText(cell?.r||b);else update();
    el.toggleAttribute('data-edited',changed(cell?.r||b));
  }
  stream.addEventListener('compositionstart',e=>{inputPos=null;if(target(e))composing=true});
  stream.addEventListener('compositionend',e=>{composing=false;if(target(e))capture(target(e))});
  stream.addEventListener('input',e=>{if(target(e)&&!composing&&!e.isComposing)capture(target(e))});
  function enter(node){
    const uid=node.dataset.pv,b=byId.get(uid),cell=cells.get(uid);
    if(cell){
      const next=cell.r.rows[cell.y+1]?.[cell.x];
      if(next)place(next.id);else action('row');
    }else if(b.k==='h')addPara(b,false);
    else{
      const r=rangeAt(node);
      if(!r||r[0]!==r[1])return show('请将光标放到要拆分的位置。',true);
      addPara(b,false,r[0]);
    }
  }
  stream.addEventListener('beforeinput',e=>{
    const el=target(e);if(!el||composing)return;
    if(/^(insertParagraph|insertLineBreak)/.test(e.inputType)){e.preventDefault();enter(el)}
    if(/^(insertFromDrop|format)/.test(e.inputType))e.preventDefault();
    if(/^history/.test(e.inputType)){e.preventDefault();replay(e.inputType==='historyUndo')}
  });
  stream.addEventListener('paste',e=>{
    const el=target(e);if(!el)return;
    const text=e.clipboardData.getData('text/plain');
    if(!/[\r\n]/.test(text))return;
    e.preventDefault();
    const b=byId.get(el.dataset.pv),range=rangeAt(el);
    if(b?.k!=='p'||!range||refs(text)||refs(b.text.slice(...range)))return show('请在普通正文粘贴，避免覆盖脚注。',true);
    const rows=text.split(/\r\n?|\n/).filter(t=>t.trim());
    if(!rows.length||rows.some(t=>/^[#>|!]/.test(t)))return show('请粘贴普通正文段落。',true);
    const [l,r]=range,tail=b.text.slice(r);
    remember('');const added=rows.slice(1).map(t=>({k:'p',sid:b.sid,id:id(),a:b.b,b:b.b,text:t}));
    const first=b.text.slice(0,l)+rows[0];
    shiftAnchors(b,{x:l,y:r,z:first.length,t:first+tail});b.text=first+tail;
    if(added.length){
      const last=added.at(-1);
      shiftAnchors(b,{type:'split',at:first.length,to:last.id});b.text=first;
      shiftAnchors({...last,text:tail},{x:0,y:0,z:last.text.length,t:last.text+tail});
      last.text+=tail;doc.splice(doc.indexOf(b)+1,0,...added);
    }
    update(true,added.at(-1)?.id||b.id,added.length?rows.at(-1).length:first.length);
  });
  stream.addEventListener('drop',e=>{if(target(e))e.preventDefault()});
  document.addEventListener('keydown',e=>{
    if(noteBox.open||composing||e.isComposing||!active())return;
    const el=target(e),k=e.key.toLowerCase(),cmd=e.ctrlKey||e.metaKey;
    if(cmd&&k==='s'){e.preventDefault();persist();return}
    if(!el)return;
    if(cmd&&(k==='z'||k==='y')){
      e.preventDefault();e.stopImmediatePropagation();replay(k==='z'&&!e.shiftKey);return;
    }
    if(cmd&&e.altKey&&k==='f'){e.preventDefault();e.stopImmediatePropagation();startNote();return}
    if(cmd&&e.altKey&&k==='m'){e.preventDefault();action('comment');return}
    if(k==='enter'){e.preventDefault();enter(el);return}
    const b=byId.get(el.dataset.pv),r=rangeAt(el);
    if(!b||b.k!=='p'||!r||r[0]!==r[1])return;
    if(k==='backspace'&&r[0]===0){e.preventDefault();join(adjacent(b,-1),b)}
    if(k==='delete'&&r[1]===b.text.length){e.preventDefault();join(b,adjacent(b,1))}
  },true);
  window.addEventListener('beforeunload',e=>{if(warning||composing){e.preventDefault();e.returnValue=''}});
  const bytes=v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0));
  const utf=s=>new TextEncoder().encode(s);
  function download(name,blob){
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  // 仅打包本页少量 UTF-8 文件，采用 ZIP 无压缩格式。
  function bundle(entries){
    const segments=[],index=[];let offset=0,size=0;
    const u16=x=>[x&255,x>>>8&255], u32=x=>[...u16(x),...u16(x>>>16)];
    const d=new Date(),time=d.getHours()<<11|d.getMinutes()<<5|d.getSeconds()>>1, date=(d.getFullYear()-1980)<<9|(d.getMonth()+1)<<5|d.getDate();
    for(const [name,body] of entries){
      const f=utf(name);let crc=-1;
      for(const n of body){crc^=n;for(let k=0;k<8;k++)crc=crc>>>1^((crc&1)?0xedb88320:0)}
      const h=[...u16(20),...u16(2048),0,0,...u16(time),...u16(date),...u32(~crc),...u32(body.length),...u32(body.length),...u16(f.length),0,0];
      const local=new Uint8Array([80,75,3,4,...h]),central=new Uint8Array([80,75,1,2,20,0,...h,...Array(10).fill(0),...u32(offset)]);
      segments.push(local,f,body);index.push(central,f);offset+=local.length+f.length+body.length;size+=central.length+f.length;
    }
    const n=u16(entries.length);
    return new Blob([...segments,...index,new Uint8Array([80,75,5,6,0,0,0,0,...n,...n,...u32(size),...u32(offset),0,0])],{type:'application/zip'});
  }

  const name=ms.curr_name.replace(/\.md$/i,'_本轮修订.md');
  const relative=ms.curr_rel.replace(/[^/]+$/,name);
  function ready(){
    if(composing){draftNotice('请先确认输入法中的文字，再试一次。');return false}
    for(const r of dirty){
      if(r.gone||!['p','h'].includes(r.k))continue;
      let reason='';
      if(!r.text.trim())reason=r.k==='h'?'标题为空，请补全标题。':'这是空段，请补写文字或点击「删除本段」。';
      else if(/^\s/.test(r.text))reason='请移除开头的空白字符。';
      else if(/\s$/.test(r.text)&&(r.k==='h'||r.bold))reason='请移除标题或加粗文字末尾的空白字符。';
      else if(/^(?:\[\^.+?\]:|#{1,6} |[|>]|---$)/.test(r.text))reason='开头含 Markdown 结构标记，请核对段落格式。';
      if(!reason)continue;
      if(!stream.querySelector('[data-pv="'+CSS.escape(r.id)+'"]')&&!currentMs().is_readonly){
        state.mode='clean';state.onlyChanged=state.onlyMeasurements=false;
        renderReaderBar();renderPaperStream();
      }
      place(r.id,reason.includes('末尾')?r.text.length:0);
      const msg='第 '+(r.a+1)+' 行附近 · '+reason;
      show(msg,true);draftNotice(msg);return false;
    }
    return true;
  }
  $('save-md').onclick=()=>{if(ready())download(name,new Blob([manuscript()],{type:'text/markdown;charset=utf-8'}))};
  async function handoffCopy(){
      state.comments.forEach(bind);
      refreshAnchors();
      const text=manuscript(), list=JSON.parse(buildExportJson(false));
      list.source_file=ms.curr_rel;list.source_hash=ms.content_hash;list.revised_file=relative;
      list.edits=dirty.filter(r=>!rekeyed(r)).map(r=>({id:r.id,source_line:r.a+1,section:ms.sections.find(s=>s.id===r.sid).heading,before:before(r),after:value(r)}));
      list.removed_footnotes=doc.filter(r=>r.k==='r'&&r.gone&&!isNew(r)).map(r=>before(r).match(defLine)?.[1]).filter(Boolean);
      list.footnote_count=definitions.size;
      list.footnotes_renumbered=dirty.some(rekeyed);
      const order=ms.sections.filter(s=>!s.old_only).map(s=>s.id);
      list.revised_hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf(text))),x=>x.toString(16).padStart(2,'0')).join('').slice(0,12);
      for(const c of list.comments)if(c.file===ms.curr_rel){
        delete c.anchor_ids;
        for(const q of [c,...(c.points||[])])if(q.section_id)q.section_ordinal=order.indexOf(q.section_id);
        c.file=relative;c.content_hash=list.revised_hash;
        for(const pt of c.points||[]){pt.file=relative;pt.content_hash=list.revised_hash}
      }
      return {text,list};
  }
  $('save-round').onclick=async()=>{
    if(busy||!ready())return;
    if(state.draftBody.trim()||drafts.size||state.editingCommentId){
      show('请先保存最后一条批注或放弃未提交草稿。',true);draftNotice('请先保存最后一条批注。');return;
    }
    busy=true;
    try{
      const {text,list}=await handoffCopy();
      const entries=[[relative,utf(text)],['待处理批注.json',utf(JSON.stringify(list,null,2))]];
      for(const f of DATA.figures)if(f.full_src?.startsWith('data:image/')&&!f.rel_path.split('/').includes('..'))entries.push([f.rel_path,bytes(f.full_src.split(',')[1])]);
      download(name.replace(/_本轮修订\.md$/,'_本轮审阅.zip'),bundle(entries));
      const msg='已打包 '+list.edits.length+' 处修改、'+list.comments.length+' 条批注';
      show(msg);draftNotice(msg+'。按 Ctrl+J 查看下载。');
    }catch(e){const msg='打包失败，请分别导出修订稿和批注。';show(msg,true);draftNotice(msg);console.error(e)}
    finally{busy=false}
  };
  function captureCopy(){
    if(!ready()||busy||composing||conflict)return null;
    return structuredClone(doc);
  }
  function restoreCopy(copy,comments){
    if(conflict||composing)return;
    undo.length=redo.length=0;lastChange='';
    doc=structuredClone(copy);state.comments=comments.map(sanitizeComment).filter(Boolean);
    delete state.compareBaseByLang[ms.lang];if(state.mode!=='compare')state.mode='clean';
    state.onlyMeasurements=state.onlyChanged=false;state.draftTarget=null;
    renderReaderBar();update(true);updateCommentCount();
  }
  return {mount,bind,specialSelection,importAnchor,captureCopy,restoreCopy,manuscript,handoffCopy,
    canEdit:uid=>['p','t'].includes(byId.get(uid)?.k)};
})();
