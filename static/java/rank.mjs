// 原始标识先匹配，再对驼峰、下划线和空格做兼容匹配。
const normalize=s=>s.normalize('NFKC').toLowerCase().trim();
const fold=s=>s.replace(/[_\s.-]/g,'');
export function search(index,query) {
 const q=normalize(query), words=q.split(/\s+/).filter(Boolean);
 if(!words.length)return [];
 const exact=s=>normalize(s)===q;
 const match=(s,w)=>s.includes(w)||(!!fold(w)&&fold(s).includes(fold(w)));
 const out=[];
 for(const item of index){
   const {title,tags=[],intro='',text='',keys=[]}=item;
   let score=keys.some(exact)?(item.type==='资料'?1000:500):tags.some(exact)?320:0;
   const fields=[title,tags.join(' '),keys.join(' '),intro,text].map(normalize);
   let found=true;
   for(const w of words){
     const ix=fields.findIndex(s=>match(s,w));
     if(ix<0){found=false;break}
     score+=[100,85,55,24,8][ix];
   }
   if(found)out.push({...item,score:score+(item.type==='条目'?45:0)});
 }
 return out.sort((a,b)=>b.score-a.score);
}
