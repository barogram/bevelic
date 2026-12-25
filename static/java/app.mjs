import {search} from './rank.mjs';
const $=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const base=document.body.dataset.base, input=$('#q'), results=$('#results');
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v);return true}catch{return false}}};
$('#theme').onclick=()=>{const theme=document.documentElement.classList.toggle('dark')?'dark':'light';store.set('java-theme',theme);store.set('bevelic-theme',theme);const meta=$('meta[name="theme-color"]');if(meta)meta.content=theme==='dark'?'#101729':'#F7F9FD'};
const protectedPage=!!$('#signout');
if(protectedPage){
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('java-logout'):null;
 channel?.addEventListener('message',()=>location.replace('/java/'));
 $('#signout').addEventListener('submit',()=>channel?.postMessage('logout'));
}
let next;
function toast(s){$('#toast').textContent=s;$('#toast').hidden=false;clearTimeout(next);next=setTimeout(()=>$('#toast').hidden=true,2300)}
async function copy(s){
 try{await navigator.clipboard.writeText(s);toast('已复制')}
 catch{prompt('浏览器未允许复制，请手动复制',s)}
}
if($('#share'))$('#share').onclick=()=>copy(location.origin+location.pathname);
for(const b of all('.copy'))b.onclick=()=>copy(b.previousElementSibling.textContent);
for(const p of all('article:not(.archive) pre')){
 const b=document.createElement('button');b.textContent='复制代码';b.className='snippet';
 b.onclick=()=>copy(p.innerText);p.before(b);
}
for(const table of all('table')){
 const box=document.createElement('div');box.className='overflow';box.tabIndex=0;
 table.before(box);box.append(table);
}
for(const panel of all('.panel')){
 const items=[...panel.querySelectorAll('[data-check]')];
 const progressStore=protectedPage?{
   get(k){try{return sessionStorage.getItem(k)}catch{return null}},
   set(k,v){try{sessionStorage.setItem(k,v);return true}catch{return false}}
 }:store;
 const key=x=>'guide-v2:'+base+x.dataset.check;
 function count(){
  const left=items.filter(x=>!x.checked);
  panel.querySelector('.progress').textContent=left.length?'还剩 '+left.length+' 项':'全部已查';
  panel.querySelector('.missing').disabled=!left.length;
  panel.querySelector('.clear').disabled=items.length===left.length;
 }
 function load(){for(const x of items)x.checked=progressStore.get(key(x))==='1'; count()}
 function save(){for(const x of items)if(!progressStore.set(key(x),x.checked?'1':'0'))toast('浏览器未允许保存，刷新后进度会丢失');count()}
 panel.onchange=save;load();window.addEventListener('pageshow',load);window.addEventListener('storage',load);
 panel.querySelector('.clear').onclick=()=>{if(confirm('重置这一组的核对进度？')){for(const x of items)x.checked=false;save()}};
 panel.querySelector('.missing').onclick=()=>copy(items.filter(x=>!x.checked).map(x=>'- [ ] '+x.nextElementSibling.textContent).join('\n'));
}
// 小屏保留手册名。书本回到速查，房子回到博客。
const compactBrand=line('span','Java','brand-short');
compactBrand.append(line('span',' 规范','qualifier'));
$('.brand').append(compactBrand);
const mobile=matchMedia('(max-width:760px)');
function compactSearch(){
 input.placeholder=mobile.matches?'搜问题、代码、术语或编号':'搜问题、代码、术语或资料编号';
}
compactSearch();
mobile.addEventListener('change',compactSearch);

// 软键盘出现后只使用输入框下方的可见区域。用户滚动结果时不抢回焦点。
function fitResults(reposition=false){
 if(results.hidden||!mobile.matches)return;
 const view=window.visualViewport;
 const height=view?.height??innerHeight;
 const available=()=>height+(view?.offsetTop??0)-input.getBoundingClientRect().bottom-20;
 if(reposition&&available()<Math.min(240,height*.62)&&input===document.activeElement){
  $('.finder').scrollIntoView({block:'start'});
 }
 results.style.setProperty('--results-room',Math.max(100,Math.floor(available()))+'px');
}
window.visualViewport?.addEventListener('resize',()=>fitResults(true));
window.visualViewport?.addEventListener('scroll',()=>fitResults());

// 长目录在手机上按需展开。脚本未运行时保留所有原始锚点。
const chapters=$('.jump:has(+.library)');
const glossary=$('.jump:has(+.taskgrid .term)');
const taskList=$('.jump:has(+.checks)');
for(const list of [chapters,glossary].filter(Boolean)){
 const toggle=line('button',list===chapters?'按章节跳转':'按缩写跳转','jump-toggle');
 list.id='jump-list';
 toggle.append(line('small',list.childElementCount+' 项'));
 toggle.setAttribute('aria-controls',list.id);
 const expand=open=>toggle.setAttribute('aria-expanded',String(open));
 expand(false);
 list.before(toggle);
 toggle.onclick=()=>expand(toggle.getAttribute('aria-expanded')!=='true');
 list.onclick=e=>{
  if(mobile.matches&&e.target.closest('a')&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey)expand(false);
 };
 list.onkeydown=e=>{if(e.key==='Escape'&&mobile.matches){expand(false);toggle.focus()}};
}

// 检查清单和资料索引的侧栏跟随当前章节。
for(const list of [chapters,taskList].filter(Boolean)){
 const links=[...list.querySelectorAll('a')];
 const sections=links.map(a=>document.getElementById(a.hash.slice(1)));
 let current=-1,scheduled=false;
 function mark(){
  scheduled=false;
  const threshold=Math.min(150,innerHeight*.25);
  let index=Math.max(0,sections.findLastIndex(s=>s.getBoundingClientRect().top<=threshold));
  if(scrollY+innerHeight>=document.documentElement.scrollHeight-2)index=sections.length-1;
  if(index===current)return;
  links[current]?.removeAttribute('aria-current');
  links[index].setAttribute('aria-current','location');
  current=index;
 }
 function sync(){if(!scheduled){scheduled=true;requestAnimationFrame(mark)}}
 window.addEventListener('scroll',sync,{passive:true});
 window.addEventListener('resize',sync);
 window.addEventListener('pageshow',sync);
 mark();
}
const headings=all('article.archive + .related a[href*="#"]');
if(headings.length>1){
 const toc=line('details','','local-contents');
 toc.append(line('summary','本页目录'),...headings.map(a=>a.cloneNode(true)));
 toc.onclick=e=>{if(e.target.closest('a'))toc.open=false};
 $('article.archive .prose').before(toc);
}

let version=0, selected=0, composing=false, indexPromise, worker, initial=[],term='',more=0, grouping='全部',failure=false,loading=false,extra=[];
const get=async path=>{const res=await fetch(base+'search/'+path+'.json');if(!res.ok)throw Error();return res.json()};
function close(){version++;results.hidden=true;input.setAttribute('aria-expanded','false')}
function line(tag,text,cls=''){const el=document.createElement(tag);el.textContent=text;el.className=cls;return el}
function draw(){
 const list=[...initial,...extra].filter(x=>grouping==='全部'||x.type===grouping);
 const frag=document.createDocumentFragment(),top=line('div','','tabs');
 for(const t of ['全部','条目','术语','资料',...(worker?['正文']:[])]){
  const b=line('button',t);b.setAttribute('aria-pressed',String(grouping===t));
  b.onclick=()=>{grouping=t;more=0;selected=0;draw();input.focus()};top.append(b)
 }
 frag.append(top);
 const status=line('p',failure?'部分索引未载入，仍可按目录查阅。':loading?'正在查正文…':list.length?list.length+' 项结果':'没找到匹配项。试试更短的词，或查看资料索引。');
 status.setAttribute('role','status');frag.append(status);
 if(!list.length||failure){
   const a=line('a','打开资料索引','fallback');a.href=base+'library/';frag.append(a);
   if(failure){const retry=line('button','重新加载');retry.onclick=()=>{worker?.terminate();worker=null;indexPromise=null;run()};frag.append(retry)}
 }
 list.slice(0,9+more).forEach((e,i)=>{
   const a=line('a','','hit');a.href=e.url;a.dataset.i=i;
   a.append(line('small',e.type),line('strong',e.title),line('span',e.intro));
   if(i===selected)a.setAttribute('aria-current','true');
   a.onclick=()=>history.replaceState({guideSearch:term,grouping,selected:i,more,offset:results.scrollTop},'');
   frag.append(a);
 });
 if(list.length>9+more){const b=line('button','显示更多');b.onclick=()=>{more+=15;draw()};frag.append(b)}
 results.replaceChildren(frag);results.hidden=false;input.setAttribute('aria-expanded','true');fitResults(true);
}
async function run(restore){
 const current=++version;term=input.value.trim();
 if(!term){close();return}
 if(!restore){selected=more=0;grouping='全部';results.scrollTop=0}
 initial=[];extra=[];failure=false;loading=false;
 try{
  const index=await(indexPromise??=get('index'));
  if(current!==version)return;
  initial=search(index.items,term);
  if(index.parts.length&&term.length>=2){
    if(!worker){
      worker=new Worker(base+'fulltext.mjs',{type:'module'});
      worker.onmessage=({data})=>{
       if(data.version!==version)return;
       failure=data.failed;loading=false;extra=data.matches;draw()
      };
      worker.onerror=()=>{failure=true;loading=false;if(!results.hidden)draw()};
    }
    loading=true;worker.postMessage({term,version,base,parts:index.parts,library:index.items.filter(x=>x.type==='资料')});
  }
 }catch{if(current!==version)return;indexPromise=null;failure=true}
 draw();if(restore)results.scrollTop=restore.offset||0;
}
input.oncompositionstart=()=>{composing=true;close()};
input.oncompositionend=()=>{composing=false;run()};
input.oninput=()=>{if(!composing)run()};
input.onfocus=()=>{if(results.hidden&&input.value)run()};
input.onclick=()=>{if(results.hidden&&input.value)run()};
for(const el of all('[data-query]'))el.onclick=()=>{input.value=el.dataset.query;input.focus();input.scrollIntoView({block:'center'});run()};
document.addEventListener('click',e=>{if(!e.target.closest('.finder,[data-query]')&&!e.composedPath().includes(results))close()});
document.addEventListener('keydown',e=>{
 if(composing||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='/'&&!e.target.matches('input,select,textarea,[contenteditable]')){e.preventDefault();input.select();input.scrollIntoView({block:'center'})}
 if(e.key==='Escape'&&(!results.hidden||e.target===input)){
   if(!results.hidden){input.focus();close()}else {input.value='';input.blur()}
 }
 if(e.target!==input||results.hidden)return;
 const links=all('.hit');
 if(!links.length)return;
 if(e.key==='Enter'){e.preventDefault();links[selected]?.click()}
 if(['ArrowDown','ArrowUp'].includes(e.key)){
  e.preventDefault();selected=Math.max(0,Math.min(links.length-1,selected+(e.key==='ArrowUp'?-1:1)));
  links.forEach(a=>a.removeAttribute('aria-current'));links[selected].setAttribute('aria-current','true');links[selected].scrollIntoView({block:'nearest'});
 }
});
window.addEventListener('pageshow',e=>{
 const state=history.state;
 if(!e.persisted&&state?.guideSearch){
  input.value=state.guideSearch;grouping=state.grouping;selected=state.selected;more=state.more;run(state)
 }
});
for(const b of document.querySelectorAll('[data-lang]'))b.onclick=()=>{
 for(const x of document.querySelectorAll('[data-lang]'))x.setAttribute('aria-pressed',String(x===b));
 document.querySelector('#zh').hidden=b.dataset.lang==='1';
 document.querySelector('#en').hidden=b.dataset.lang==='0';
};
