const table=[
 ['查询成功，返回内容',200,'OK'],['已创建新资源',201,'Created'],['已受理，稍后处理',202,'Accepted'],['成功，无响应体',204,'No Content'],
 ['请求格式错误',400,'Bad Request'],['需要身份认证',401,'Unauthorized'],['无权访问',403,'Forbidden'],['未找到资源',404,'Not Found'],['不支持这个方法',405,'Method Not Allowed'],['与当前状态冲突',409,'Conflict'],['请求过于频繁',429,'Too Many Requests'],['服务器内部错误',500,'Internal Server Error'],['服务暂不可用',503,'Service Unavailable']
];
const wrap=document.querySelector('[data-tool]');
if(wrap){
 const selects=wrap.querySelectorAll('select'),out=wrap.querySelector('output');
 if(wrap.dataset.tool==='status')table.forEach(([label],i)=>selects[0].add(new Option(label,i)));
 function refresh(){
  if(wrap.dataset.tool==='commit'){
    const [area,title]=[...wrap.querySelectorAll('input')].map(el=>el.value.trim());
    out.textContent=title?selects[0].value+(area?'('+area+')':'')+': '+title:'请填写改动说明';
    wrap.querySelector('.copy').disabled=!title;
  }
  if(wrap.dataset.tool==='status'){
   const [,code,phrase]=table[selects[0].value];
   out.textContent=code+' '+phrase;
   wrap.querySelector('.explain').textContent='按接口实际约定核对响应头、响应体和调用端处理。';
  }
  if(wrap.dataset.tool==='lint'){
   const levels=['info','warning','error'];
   out.textContent=levels.indexOf(selects[0].value)>=levels.indexOf(selects[1].value)?'计入违规数':'低于统计级别，不计入';
   wrap.querySelector('.explain').textContent='这里只比较级别。最终结果还取决于任务是否执行、排除规则和允许的违规数量。';
  }
 }
 wrap.addEventListener('input',refresh);refresh();
}
