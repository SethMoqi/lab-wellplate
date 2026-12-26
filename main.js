const {Plugin, Modal, Notice, MarkdownView} = require('obsidian');
const sizes = {6:2,12:3,24:4,48:6,96:8};
const letter = r => 'ABCDEFGH'[r];
function node(parent,tag,text='',cls=''){
  const el=parent.ownerDocument.createElement(tag);
  el.className=cls;
  el.textContent=text;
  parent.appendChild(el);
  return el;
}
function button(parent,text,action,cls){
  const b=node(parent,'button',text,cls);
  b.type='button';
  b.onclick=action;
  return b;
}
function decode(raw){
  const p=JSON.parse(raw);
  if(p.v!==1 || !Number.isInteger(p.n) || !sizes[p.n] || typeof p.title!=='string' ||
     !Array.isArray(p.cells) || p.cells.length!==p.n || !p.cells.every(x=>typeof x==='string')) throw Error('孔板格式有误，请检查源码');
  return p;
}
function encode(p){
  const c=p.n/sizes[p.n], rows=[];
  for(let i=0;i<p.n;i+=c) rows.push('  '+JSON.stringify(p.cells.slice(i,i+c)).slice(1,-1));
  return '```wellplate\n'+JSON.stringify({...p,cells:undefined}).slice(0,-1)+',"cells":[\n'+rows.join(',\n')+'\n]}\n```';
}
function blocks(text){
  return Array.from(text.matchAll(/^```wellplate[ \t]*\r?\n([\s\S]*?)^```[ \t]*(?=\r?$)/gm));
}
const tones=['#6386ad','#709981','#bd8669','#9380ae','#bc7589','#b09a55','#528e96','#808796'];
function grid(root,p,select){
  const rows=sizes[p.n], cols=p.n/rows;
  const box=node(root,'div','','wp-scroll'), g=node(box,'div','','wp-grid');
  g.style.setProperty('--cols',cols);
  g.style.setProperty('--plate-width',({6:500,12:560,24:660,48:760,96:900})[p.n]+'px');
  g.style.setProperty('--well-min',cols===12?'44px':'54px');
  g.setAttribute('aria-label',p.n+' 孔板');
  const header=(label,ids)=>select?button(g,label,ev=>select(ids,ev),'wp-head'):node(g,'span',label,'wp-head');
  const ids=p.cells.map((_,i)=>i);
  node(g,'span','','wp-corner').setAttribute('aria-hidden','true');
  for(let j=0;j<cols;j++) header(j+1,ids.filter(i=>i%cols===j)).classList.add('wp-col');
  const wells=[];
  for(const i of ids){
    const row=Math.floor(i/cols);
    if(i%cols===0) header(letter(row),ids.slice(i,i+cols)).classList.add('wp-row');
    const w=node(g,select?'button':'div','','wp-cell');
    if(select) w.type='button';
    wells.push(w);
  }
  function paint(){
    const groups=new Map();
    wells.forEach((w,i)=>{
      const val=p.cells[i], addr=letter(Math.floor(i/cols))+(i%cols+1);
      if(val && !groups.has(val)) groups.set(val,groups.size);
      w.replaceChildren();
      node(w,'span',val,val.length>10?'wp-label wp-long':'wp-label');
      w.title=addr+(val?'  '+val:'');
      w.setAttribute('aria-label',w.title);
      const group=groups.get(val);
      if(val) w.style.setProperty('--wp-tone',tones[group] || ('hsl('+(group*137%360)+' 28% 52%)'));
      else w.style.removeProperty('--wp-tone');
      w.classList.toggle('wp-filled',!!val);
    });
  }
  paint();
  return {wells,paint,cols,g};
}
// Excel TSV supports quoted cells containing line breaks and escaped quotes.
function parseTSV(s){
  s=s.replace(/\r\n?/g,'\n').replace(/\n$/,'');
  const out=[[]];
  let field='', quoted=false;
  for(let k=0;k<s.length;k++){
    const ch=s[k];
    if(quoted){
      if(ch!=='"') field+=ch;
      else if(s[k+1]==='"'){field+='"';k++;}
      else quoted=false;
    }else if(ch==='"' && !field) quoted=true;
    else if(ch==='\t'||ch==='\n'){
      out.at(-1).push(field);field='';
      if(ch==='\n') out.push([]);
    }else field+=ch;
  }
  out.at(-1).push(field);
  if(quoted || out.some(r=>r.length!==out[0].length)) throw Error('请复制完整的矩形区域');
  return out;
}
class PlateModal extends Modal {
  constructor(app,p,save){
    super(app);
    this.p=p;
    this.savePlate=save;
  }
  onOpen(){
    const p=this.p, root=this.contentEl;
    this.modalEl.classList.add('wp-modal');
    this.titleEl.textContent=p.n+' 孔板';
    const title=node(root,'input','','wp-title');
    title.placeholder='实验名称或板号（可选）';
    title.value=p.title;
    node(root,'p','点选或拖选孔位，按 ⌘ / Ctrl 加选，Shift 连选。点击行列编号可整行、整列选择。','wp-tip');
    let chosen=new Set(), anchor=0,drag=null;
    const history=[];
    const {wells,paint,cols,g}=grid(root,p,(ids,e)=>{
      anchor=ids[0];
      show(e.metaKey||e.ctrlKey?[...chosen,...ids]:ids);
    });
    const bar=node(root,'div','','wp-bar'), count=node(bar,'strong');
    button(bar,'全选',()=>{commit();anchor=0;show(wells.map((_,i)=>i));});
    const undo=button(bar,'撤销填写',()=>{
      if(history.length){p.cells=history.pop();paint();show(chosen);}
    });
    const input=node(root,'textarea','','wp-input');
    input.rows=2;
    input.placeholder='输入内容，按 ⌘ / Ctrl + Enter 填写。也可从起始孔粘贴 Excel 区域。';
    let pending=false;
    input.oninput=()=>{ pending=true; };
    const footer=node(root,'div','','wp-bar');
    const address=i=>letter(Math.floor(i/cols))+(i%cols+1);
    function show(ids){
      chosen=new Set(ids);
      wells.forEach((w,i)=>w.setAttribute('aria-pressed',String(chosen.has(i))));
      const list=[...chosen], first=p.cells[list[0]];
      count.textContent=chosen.size===1?address(list[0]):'已选 '+chosen.size+' 孔';
      input.value=list.every(i=>p.cells[i]===first)?first:'';
      pending=false;
      undo.disabled=!history.length;
    }
    function rect(a,b){
      const ids=[];
      for(let r=Math.floor(Math.min(a,b)/cols);r<=Math.floor(Math.max(a,b)/cols);r++)
        for(let c=Math.min(a%cols,b%cols);c<=Math.max(a%cols,b%cols);c++) ids.push(r*cols+c);
      return ids;
    }
    function change(entries){
      history.push(p.cells.slice());
      for(const [i,val] of entries) p.cells[i]=val;
      paint();show(entries.map(([i])=>i));
    }
    function fill(val=input.value){change([...chosen].map(i=>[i,val]));}
    function commit(){if(pending) fill();}
    g.addEventListener('click',e=>{if(e.target.closest('.wp-head'))commit();},true);
    wells.forEach((w,i)=>{
      w.onpointerdown=e=>{
        if(e.button!==0)return;
        commit();
        if(!e.shiftKey)anchor=i;
        const add=e.metaKey||e.ctrlKey;
        drag={base:add?[...chosen]:[],remove:add&&chosen.has(i)};
        move(i);
      };
      w.onpointerenter=e=>{if(drag && e.buttons===1)move(i);};
      w.onclick=e=>{if(e.detail===0){commit();anchor=i;show([i]);}input.focus();input.select();};
    });
    function move(i){
      const ids=rect(anchor,i);
      const next=drag.remove?drag.base.filter(j=>!ids.includes(j)):[...drag.base,...ids];
      if(next.length)show(next);
    }
    root.onpointerup=()=>{
      if(drag){input.focus({preventScroll:true});input.select();}
      drag=null;
    };
    root.onpointercancel=()=>{drag=null;};
    input.onkeydown=e=>{
      if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();fill();}
      if(e.key==='Tab'&&!e.altKey){
        const next=Math.max(...chosen)+(e.shiftKey?-1:1);
        if(next>=0&&next<p.n){e.preventDefault();commit();anchor=next;show([next]);input.select();}
      }
    };
    root.onpaste=e=>{
      if(e.target===title)return;
      const s=e.clipboardData?.getData('text/plain');
      if(!s || (e.target===input&&!/[\t\n\r]/.test(s)))return;
      e.preventDefault();e.stopPropagation();
      try{
        const data=parseTSV(s), start=Math.min(...chosen);
        if(data.length===1&&data[0].length===1){fill(data[0][0]);return;}
        if(start%cols+data[0].length>cols || Math.floor(start/cols)+data.length>sizes[p.n])
          throw Error('粘贴区域超出孔板，未修改任何孔位');
        change(data.flatMap((row,r)=>row.map((v,c)=>[start+r*cols+c,v])));
      }catch(err){new Notice(err.message);}
    };
    button(footer,'填写所选',()=>fill(),'mod-cta');
    button(footer,'清空所选',()=>fill(''));
    button(footer,'取消',()=>this.close(),'wp-cancel');
    const save=button(footer,'保存孔板',async()=>{
      commit();p.title=title.value.trim();save.disabled=true;
      try{await this.savePlate(encode(p));this.close();}
      catch(err){new Notice(err.message);save.disabled=false;}
    },'mod-cta');
    show([0]);
  }
}
module.exports=class WellPlate extends Plugin{
  onload(){
    const insert=(editor,n)=>{
      const pos=editor.getCursor('to'), before=editor.getValue();
      const p={v:1,id:crypto.randomUUID(),n,title:'',cells:Array(n).fill('')};
      new PlateModal(this.app,p,block=>{
        if(before!==editor.getValue())throw Error('笔记已变化，请重新定位后插入');
        editor.replaceRange((pos.ch?'\n\n':'')+block+'\n\n',pos);
      }).open();
    };
    const edit=(view,m)=>{
      const p=decode(m[1]), file=view.file;
      new PlateModal(this.app,p,async block=>{
        const locate=text=>{
          const matches=blocks(text).filter(b=>b[0].replace(/\r/g,'')===m[0].replace(/\r/g,''));
          const hit=matches.length===1?matches[0]:matches.find(b=>b.index===m.index);
          if(!hit)throw Error('原孔板已变化，请重新打开');
          return hit;
        };
        if(view.file!==file)throw Error('当前笔记已切换');
        if(view.getMode()==='source'){
          const ed=view.editor, hit=locate(ed.getValue());
          ed.replaceRange(block,ed.offsetToPos(hit.index),ed.offsetToPos(hit.index+hit[0].length));
        }else await this.app.vault.process(file,text=>{
          const hit=locate(text);
          return text.slice(0,hit.index)+block+text.slice(hit.index+hit[0].length);
        });
      }).open();
    };
    const atCursor=ed=>{
      const offset=ed.posToOffset(ed.getCursor());
      return blocks(ed.getValue()).find(m=>offset>=m.index&&offset<=m.index+m[0].length);
    };
    const openAt=(ed,view)=>{
      try{
        const m=atCursor(ed);
        if(!m || !(view instanceof MarkdownView))throw Error('请把光标放在孔板代码块内');
        edit(view,m);
      }catch(err){new Notice(err.message);}
    };
    this.registerEvent(this.app.workspace.on('editor-menu',(menu,ed,view)=>{
      menu.addItem(item=>{
        item.setTitle('插入孔板').setIcon('grid-3x3');
        const sub=item.setSubmenu?.();
        const populate=target=>Object.keys(sizes).forEach(k=>target.addItem(i=>i.setTitle(k+' 孔板').onClick(()=>insert(ed,+k))));
        if(sub)populate(sub);
        else item.onClick(e=>{const m=new (require('obsidian').Menu)();populate(m);m.showAtMouseEvent(e);});
      });
      if(atCursor(ed))menu.addItem(i=>i.setTitle('编辑孔板').onClick(()=>openAt(ed,view)));
    }));
    for(const n of Object.keys(sizes))this.addCommand({id:'insert-'+n,name:'插入 '+n+' 孔板',editorCallback:ed=>insert(ed,+n)});
    this.addCommand({id:'edit',name:'编辑当前孔板',editorCallback:openAt});
    this.registerMarkdownCodeBlockProcessor('wellplate',(src,el,ctx)=>{
      try{
        const p=decode(src), box=node(el,'div','','wp-board'), bar=node(box,'div','','wp-bar');
        node(bar,'strong',p.title||p.n+' 孔板');
        node(bar,'span',p.cells.filter(Boolean).length+' / '+p.n+' 已填','wp-tip');
        const b=button(bar,'编辑孔板',async e=>{
          e.stopPropagation();
          try{
            const view=this.app.workspace.getActiveViewOfType(MarkdownView);
            if(!view?.file || view.file.path!==ctx.sourcePath)throw Error('请在孔板所在的原笔记中编辑');
            const line=ctx.getSectionInfo(el)?.lineStart;
            const text=view.getMode()==='source'?view.editor.getValue():await this.app.vault.read(view.file);
            const hits=blocks(text).filter(m=>m[1].trim().replace(/\r/g,'')===src.trim().replace(/\r/g,''));
            const m=hits.length===1?hits[0]:hits.find(x=>text.slice(0,x.index).split('\n').length-1===line);
            if(!m)throw Error('无法定位孔板，请在源码中右键编辑');
            edit(view,m);
          }catch(err){new Notice(err.message);}
        },'wp-cancel');
        b.onmousedown=e=>{e.preventDefault();e.stopPropagation();};
        grid(box,p);
      }catch(err){node(el,'pre','孔板数据格式异常\n'+src);}
    });
  }
};
