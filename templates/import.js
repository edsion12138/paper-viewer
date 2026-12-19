function pvArchive(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
  const dec=new TextDecoder(),files=new Map();
  let end=bytes.length-22;
  while(end>=0&&end>bytes.length-65559&&u32(end)!==0x06054b50)end--;
  if(end<0||u32(end)!==0x06054b50)throw Error('未读到压缩目录，请选择完整的 ZIP 或 DOCX 文件');
  let pos=u32(end+16),total=0;
  for(let i=0;i<u16(end+10);i++){
    if(pos+46>end||u32(pos)!==0x02014b50)throw Error('压缩目录损坏');
    const size=u32(pos+24),n=u16(pos+28),name=dec.decode(bytes.subarray(pos+46,pos+46+n)).replaceAll('\\','/');
    if(u16(pos+8)&1)throw Error('请先解除压缩包密码');
    if(files.has(name))throw Error('压缩包内路径重复，请检查文件名');
    files.set(name,{size,method:u16(pos+10),len:u32(pos+20),at:u32(pos+42),crc:u32(pos+16)});
    pos+=46+n+u16(pos+30)+u16(pos+32);
  }
  async function read(name,limit=Infinity){
    const f=files.get(name);if(!f)return null;
    if(f.size>limit)throw Error('Markdown 文件上限为 4 MB');
    if((total+=f.size)>96*1024*1024||![0,8].includes(f.method))throw Error('文档解压超过 96 MB 或压缩格式不支持');
    if(f.at+30>end||u32(f.at)!==0x04034b50)throw Error('压缩包内文件头损坏');
    const i=f.at+30+u16(f.at+26)+u16(f.at+28),data=bytes.subarray(i,i+f.len);
    if(i+f.len>end||(!f.method&&f.len!==f.size))throw Error('压缩包内文件不完整');
    let out=data;
    if(f.method){
      const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      out=new Uint8Array(f.size);let off=0;
      for(;;){const r=await reader.read();if(r.done)break;out.set(r.value,off);off+=r.value.length}
      if(off!==f.size)throw Error('压缩包内文件不完整');
    }
    let crc=-1;
    for(const n of out){crc^=n;for(let k=0;k<8;k++)crc=crc>>>1^((crc&1)?0xedb88320:0)}
    if((~crc>>>0)!==f.crc)throw Error('文件校验失败，请重新获取压缩包');
    return out;
  }
  return {files,read};
}

async function pvReadBundle(file){
  if(!/\.zip$/i.test(file.name)||file.size>48*1024*1024)throw Error('请选择不超过 48 MB 的 ZIP 修订包');
  const {files,read}=pvArchive(new Uint8Array(await file.arrayBuffer()));
  const docs=[...files.keys()].filter(path=>/\.md$/i.test(path)&&!/(^|\/)(__MACOSX\/|\.)/.test(path)&&
    !/(?:批注处理说明|引文核验台账|引文核验台帐|修改说明|修订说明|README)\.md$/i.test(path));
  if(!docs.length)throw Error('未找到 Markdown 正文，请检查修订包');
  if(docs.length>1)throw Error('包内有多份候选正文，请解压后用「＋ 导入」指定稿件');
  const path=docs[0],name=path.split('/').at(-1),base=path.slice(0,-name.length);
  if(/(^\/|:|\uFFFD|(?:^|\/)\.\.\/)/.test(path))throw Error('路径无效，请使用 UTF-8 文件名和相对路径');
  const source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await read(path,4*1024*1024));
  const figs=[],seen=new Set();
  for(const rel of new Set(pvParse(source).missing)){
    const leaf=rel.split('/').at(-1);
    if(!leaf||rel.includes('..')||/^\/|:/.test(rel)||!files.has(base+rel))throw Error('未找到有效配图「'+rel+'」，请检查正文相对路径');
    if(seen.has(leaf))throw Error('配图同名「'+leaf+'」，请先区分文件名');
    seen.add(leaf);
    const img=await read(base+rel);
    if(!img.length)throw Error('配图为空「'+rel+'」');
    const url=await pvImage(new Blob([img]),leaf);
    const preview=new Image();preview.src=url;
    try{await preview.decode()}catch{throw Error('无法预览配图「'+rel+'」，请检查图片文件')}
    figs.push({name:leaf,url});
  }
  return {name,source,figs};
}

async function pvReadWord(bytes){
  const {read}=pvArchive(bytes),dec=new TextDecoder();
  async function xml(path){
    const a=await read('word/'+path);if(!a)return null;
    const x=new DOMParser().parseFromString(dec.decode(a),'application/xml');
    if(x.querySelector('parsererror')||x.doctype)throw Error('无法识别 Word 部件 '+path);
    return x;
  }
  const all=(p,t)=>Array.from(p?.getElementsByTagNameNS('*',t)||[]),first=(p,t)=>all(p,t)[0];
  const attr=(p,t='val')=>p?.getAttribute('w:'+t)||p?.getAttribute(t)||'';
  const text=p=>Array.from(p.getElementsByTagNameNS('*','*')).map(e=>{
    if(e.localName==='t')return e.textContent;
    if(e.localName==='footnoteReference')return '[^'+attr(e,'id')+']';
    return ['br','tab'].includes(e.localName)?' ':'';
  }).join('').trim();
  const doc=await xml('document.xml'),body=first(doc,'body'),styles=new Map(),notes=[],figs=[];
  if(!body)throw Error('没有找到 Word 正文');
  for(const s of all(await xml('styles.xml'),'style'))styles.set(attr(s,'styleId'),attr(first(s,'name')));
  const rels=new Map(all(await xml('_rels/document.xml.rels'),'Relationship').map(r=>[attr(r,'Id'),attr(r,'Target')]));
  const pieces=[];
  for(const p of body.children){
    if(p.localName==='tbl'){
      const rows=Array.from(p.children).filter(r=>r.localName==='tr').map(r=>Array.from(r.children).filter(c=>c.localName==='tc').map(c=>text(c).replaceAll('|','\\|')));
      if(!rows[0]?.length)continue;
      const width=Math.max(...rows.map(r=>r.length));
      rows.splice(1,0,Array(width).fill('---'));
      pieces.push(rows.map(r=>'| '+r.concat(Array(width-r.length).fill('')).join(' | ')+' |').join('\n'));continue;
    }
    if(p.localName!=='p')continue;
    const t=text(p),style=attr(first(p,'pStyle')),label=styles.get(style)||style;
    const h=label.match(/^(?:heading|标题)\s*([1-6])/i),outline=attr(first(p,'outlineLvl'));
    const level=h?+h[1]:outline!==''&&+outline<6?+outline+1:/^(title|标题)$/i.test(label)||/^第[一二三四五六七八九十\d]+章\s/.test(t)?1:/^\d+(\.\d+){1,4}\s+.{1,55}$/.test(t)?t.split(/\s/)[0].split('.').length:0;
    if(t)pieces.push((level?'#'.repeat(level)+' ':'')+t);
    for(const blip of all(p,'blip')){
      const path=rels.get(blip.getAttribute('r:embed'));
      if(!/^media\/[^/]+\.(png|jpe?g|webp|svg)$/i.test(path||''))continue;
      const img=await read('word/'+path);if(!img)continue;
      const name=path.slice(6);figs.push({name,url:await pvImage(new Blob([img]),name)});
      pieces.push('![插图'+figs.length+']('+name+')');
    }
  }
  for(const f of all(await xml('footnotes.xml'),'footnote')){
    const id=attr(f,'id');if(!attr(f,'type')||attr(f,'type')==='normal')notes.push('[^'+id+']: '+text(f));
  }
  if(!pieces.length)throw Error('未读到 Word 正文，扫描图或文本框请先转成 Markdown');
  return {source:pieces.concat(notes).join('\n\n'),figs};
}
function pvImage(file,name){
  const ext=name.split('.').pop().toLowerCase(),type={png:'png',jpeg:'jpeg',jpg:'jpeg',svg:'svg+xml',webp:'webp'}[ext];
  if(!type)throw Error('请选择 PNG、JPEG、WebP 或 SVG 图片');
  return pvData(file,'image/'+type);
}
function pvData(file,type){
  return new Promise((ok,no)=>{
    const r=new FileReader();r.onload=()=>ok('data:'+type+';base64,'+r.result.split(',')[1]);r.onerror=()=>no(r.error);r.readAsDataURL(file);
  });
}

function pvParse(source,assets=[]){
  const lines=source.replace(/^\ufeff/,'').split(/\r?\n/),sections=[],figures=[],missing=[];
  let sec;
  function add(heading,head){sec={heading,head,paras:[]};sections.push(sec)}
  const cells=t=>t.trim().slice(1,-1).split(/(?<!\\)\|/).map(s=>s.trim().replaceAll('\\|','|'));
  const head=t=>t.trim().match(/^(#{1,6})\s+(.+)$/);
  for(let a=0;a<lines.length;){
    const raw=lines[a],t=raw.trim(),h=head(t);
    if(!t){a++;continue}
    if(h){add(h[2],{k:'h',id:'h'+a,a,b:a+1,level:h[1].length,text:h[2]});a++;continue}
    if(!sec)add('题头');
    let b=a+1;
    const fence=t.match(/^(?:```|\$\$)/)?.[0];
    if(fence){
      if(t===fence||!t.endsWith(fence)){
        while(b<lines.length&&!lines[b].trim().startsWith(fence))b++;
        if(b<lines.length)b++;
      }
    }else while(b<lines.length&&lines[b].trim()&&!head(lines[b]))b++;
    const txt=lines.slice(a,b).join('\n').trim(),id='p'+a,block={a,b,id,k:'r'};
    let html=esc(txt).replaceAll('\n','<br>'),kind='text',embed='';
    const img=txt.match(/^!\[([^\]]*)\]\(([^)\n]+)\)$/);
    if(img){
      const rel=img[2].trim().replaceAll('\\','/').replace(/^\.\//,'');
      const f=assets.find(x=>x.name===rel.split('/').at(-1));
      if(f&&!rel.includes('..')&&!/^\/|:/.test(rel)){
        const label=(img[1]||f.name).match(/图\s*\d+(?:-\d+)?/)?.[0]||'插图'+(figures.length+1);
        embed=figures.some(x=>x.label===label)?label+'-'+a:label;
        figures.push({label:embed,name:f.name,rel_path:rel,dir:'',size:'',mtime:'',format_tag:f.name.split('.').pop(),previewable:true,thumb_src:f.url,full_src:f.url,history:[],versions:[]});
        html=esc(img[1]||f.name);
      }else missing.push(rel);
    }else if(!fence&&b-a>=2&&lines.slice(a,b).every(s=>/^\|.*\|$/.test(s.trim()))){
      const grid=lines.slice(a,b).map(cells),align=grid.splice(1,1)[0];
      if(align.every(s=>/^:?-{3,}:?$/.test(s))&&grid.every(row=>row.length===align.length)){
        kind='table';Object.assign(block,{k:'t',align,rows:grid.map((row,i)=>row.map((text,j)=>({id:id+'c'+i+'_'+j,text})))});
        const row=(r,g)=>'<tr>'+r.map(t=>'<'+g+'>'+esc(t)+'</'+g+'>').join('')+'</tr>';
        html='<div class="sci-table-wrap"><table class="sci-table"><thead>'+row(grid[0],'th')+'</thead><tbody>'+grid.slice(1).map(r=>row(r,'td')).join('')+'</tbody></table></div>';
      }
    }else if(!fence&&b===a+1&&raw===t&&!/^(?:\[\^.+?\]:|[-+*]\s|[>|#]|---$|<)/.test(t)){
      const bold=/^\*\*[^*]+\*\*$/.test(t);
      if(bold||!/(?:\*\*|`|\]\(|\$[^$]+\$|<\/?\w)/.test(t)){
        Object.assign(block,{k:'p',text:bold?t.slice(2,-2):t,bold});
        if(bold)html='<strong>'+esc(block.text)+'</strong>';
      }
    }
    sec.paras.push({block,plain:txt,html,kind,embed});a=b;
  }
  if(!sections.length)throw Error('文件中没有可显示的文字');
  return {sections,figures,missing};
}
function pvAlign(before,after,key){
  const a=before.map(key),b=after.map(key);
  const pairs=[],n=a.length,m=b.length;
  if(n*m>4000000)throw Error('单节段落过多，请分节后导入');
  const score=Array.from({length:n+1},()=>new Float32Array(m+1));
  const weight=(i,j)=>a[i]===b[j]?4:a[i].slice(0,9)===b[j].slice(0,9)||a[i].slice(-9)===b[j].slice(-9)?2:0.4;
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)
    score[i][j]=Math.max(score[i+1][j],score[i][j+1],score[i+1][j+1]+weight(i,j));
  for(let i=0,j=0;i<n||j<m;){
    if(i<n&&j<m&&score[i+1][j+1]+weight(i,j)>=score[i][j]-0.001)pairs.push([before[i++],after[j++]]);
    else if(i===n||j<m&&score[i][j+1]>=score[i+1][j])pairs.push([null,after[j++]]);
    else pairs.push([before[i++],null]);
  }
  return pairs;
}

function pvCompare(old,now,blocks){
  const key=h=>h.match(/^(?:第[一二三四五六七八九十\d]+章|\d+(?:\.\d+)*)(?=\s)/)?.[0]||h;
  const pairs=pvAlign(old||now,now,s=>key(s.heading));
  return pairs.map(([a,b],i)=>{
    const id='sec-'+i,heading=(b||a).heading;
    const sec={id,key:key(heading),heading,prev_heading:a&&b&&a.heading!==b.heading?a.heading:'',new_only:!a,old_only:!b,added:0,deleted:0,reasons:[]};
    if(b?.head&&blocks)blocks.push({...b.head,sid:id});
    let target=0;
    sec.paragraphs=pvAlign(a?.paras||[],b?.paras||[],p=>p.plain).map(([x,y],idx)=>{
      const p=y||x,kind=!x?'insert':!y?'delete':x.plain===y.plain?'equal':'replace';
      if(kind!=='equal'){sec.added+=y?.plain.length||0;sec.deleted+=x?.plain.length||0}
      if(y&&blocks)blocks.push({...y.block,sid:id,index:idx});
      return {idx,target_idx:y?target++:null,kind,block_kind:p.kind,embed_fig:y?.embed||'',plain:p.plain,
        before_html:x?.html||'',clean_html:y?.html||'',diff_html:kind==='replace'?'<del>'+x.html+'</del> <ins>'+y.html+'</ins>':p.html,reasons:[]};
    });
    sec.has_changes=!!(sec.prev_heading||!a||!b||sec.added||sec.deleted);
    return sec;
  });
}
function pvPrevious(v){
  if(v.refined)return pvParse(v.refined).sections;
  if(v.source)return pvParse(v.source).sections;
  if(v.editor)return pvParse(v.editor.source).sections;
  return v.data.manuscripts[0].sections.filter(s=>!s.old_only).map(s=>({heading:s.heading,paras:s.paragraphs.filter(p=>p.kind!=='delete').map(p=>({plain:p.plain,html:p.clean_html,kind:p.block_kind}))}));
}
function pvBuild(v,group,idx){
  const chapter=group.title,now=pvParse(v.source,v.figs),prior=group.versions.slice(0,idx),prev=prior.at(-1);
  const blocks=[],sections=pvCompare(prev?pvPrevious(prev):null,now.sections,blocks);
  const pair=old=>(old.label+(old.refined?' · 精修':'')+' → '+v.label);
  const counts=secs=>({total_added:secs.reduce((a,s)=>a+s.added,0),total_deleted:secs.reduce((a,s)=>a+s.deleted,0)});
  const ms={lang:'zh',label:'中文',curr_rel:v.name,curr_name:v.name,prev_rel:prev?.name||'',pair_label:prev?pair(prev):v.label,source_kind:prev?'version':'none',
    content_hash:v.hash,sections,...counts(sections),all_versions:[],compare_baselines:[]};
  prior.forEach((old,i)=>{
    const primary=old===prev;
    const base={id:primary?'default':'past-'+i,label:old.label,display_label:old.label,pair_label:pair(old),prev_rel:old.name,source_kind:'version',use_primary:primary};
    if(primary)Object.assign(base,counts(sections));
    else Object.defineProperty(base,'sections',{get(){const s=pvCompare(pvPrevious(old),now.sections);Object.assign(base,counts(s));return s}});
    ms.compare_baselines.unshift(base);
  });
  v.data={project_id:v.id,project_name:chapter,venue:'',version_tag:v.label,latest_date:v.date,share_mode:false,ledger_path:'',
    diagnostics:{missing_figures:now.missing},manuscripts:[ms],figures:now.figures,timeline:[],word_index:{},settled:[],guards:[],decisions:[],comment_results:{},
    active_files:[],companions:[],workspace_substantive:[],noise_changes:[],archives:[],archive_cmd:''};
  if(/\.md$/i.test(v.name))v.editor={source:v.source,rel:v.name,blocks};
}
