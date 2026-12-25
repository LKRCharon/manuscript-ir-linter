import {readFileSync,writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

// Serialize only a single reader's content. No study key, author metadata or external resources.
export function readerForm(items){
  if(!Array.isArray(items)||!items.length||new Set(items.map(x=>x.code)).size!==items.length)throw Error("Expected a unique, non-empty form");
  const data=items.map(({code,text,questions})=>{
    if(!Array.isArray(questions)||questions.length!==3||![code,text,...questions].every(s=>typeof s==="string"&&s.trim()))throw Error("Invalid reading item");
    return {code,text,questions};
  });
  return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>绪论读者复述</title>'+String.raw`
<style>
*{box-sizing:border-box}body{color:#183339;background:#f6f5f0;font:16px/1.7 system-ui,sans-serif;margin:auto;max-width:1340px;padding:0 3vw 36px}
header,footer{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:16px 0}
h1{font-size:22px;margin:0}nav{display:flex;gap:6px;flex-wrap:wrap}
button,.open{color:#165d57;font-size:15px;border:1px solid #a6b8b1;background:#fff;padding:7px 15px;border-radius:6px;cursor:pointer}
button[aria-current=true],#finish{background:#10554f;color:white}button:disabled{opacity:.5;cursor:default}
main{display:grid;grid-template-columns:1.25fr 1fr;gap:28px}
article{white-space:pre-wrap;font:18px/1.97 "Songti SC",serif;padding:24px 28px;border-top:3px solid #10554f;background:white;max-height:72vh;overflow:auto;overflow-wrap:anywhere}
section{padding:4px}label{display:block;font-weight:550}textarea{margin:7px 0 14px;display:block;font:16px/1.55 system-ui;width:100%;height:108px;border-radius:5px;border:1px solid #bbc9c2;padding:10px}
small,#state{color:#42625e}p{margin:0 0 14px}#msg{min-height:1.7em;color:#90400e}
@media(max-width:840px){main{display:block}article{max-height:50vh;padding:15px;font-size:16px}section{padding-top:20px}}
</style>
<header><h1>绪论读者复述</h1><nav aria-label="文稿"></nav><span id="state" role="status"></span></header>
<p>按自己的理解回答，指出依据或写“未说明”。[…] 表示省略段落。部分材料经过编辑，不能作为原文引用。请勿查找来源。</p>
<main><article tabindex="0" aria-label="阅读材料"></article><section id="sheet"></section></main>
<footer><button id="save">保存进度</button><label class="open">导入进度 <input type="file" id="load" accept=".json" style="max-width:140px"></label>
<button id="next">下一篇</button><button id="finish">导出完整答卷</button></footer>
<small>本页离线运行。关闭或刷新前请保存进度。仅将完整答卷交给组织者。</small><div role="alert" id="msg"></div>
<script id="payload" type="application/json">`+JSON.stringify(data).replaceAll("<","\\u003c")+String.raw`</script>
<script>
const $=s=>document.querySelector(s);
const items=JSON.parse($("#payload").textContent);
let i=0,rows=items.map(x=>({code:x.code,answers:["","",""]}));
function refresh(){
 const filled=rows.flatMap(x=>x.answers).filter(s=>s.trim()).length;
 $("#state").textContent="已答 "+filled+" / "+rows.length*3;
 $("#finish").disabled=filled!==rows.length*3;
 $("#next").disabled=i===rows.length-1;
}
function show(k){
 i=k;
 $("article").textContent=items[k].text;
 $("article").scrollTop=0;
 $("nav").replaceChildren();
 items.forEach((x,j)=>{
   const b=document.createElement("button");b.textContent=j+1;b.setAttribute("aria-current",String(k===j));b.onclick=()=>show(j);$("nav").append(b);
 });
 $("#sheet").replaceChildren();
 items[k].questions.forEach((q,j)=>{
   const l=document.createElement("label"),a=document.createElement("textarea");
   l.textContent=(j+1)+". "+q;a.value=rows[k].answers[j];
   a.oninput=()=>{rows[k].answers[j]=a.value;refresh()};l.append(a);$("#sheet").append(l);
 });
 refresh();
}
function download(name){
 const b=new Blob([JSON.stringify(rows,null,2)],{type:"application/json"});
 const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=name+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
$("#next").onclick=()=>show(i+1);
$("#save").onclick=()=>download("progress");
$("#finish").onclick=()=>download("answers");
$("#load").onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
   const incoming=JSON.parse(await file.text());
   if(!Array.isArray(incoming)||incoming.length!==rows.length||!incoming.every((x,j)=>x.code===rows[j].code&&Array.isArray(x.answers)&&x.answers.length===3&&x.answers.every(s=>typeof s==="string")))throw Error();
   if(rows.some(r=>r.answers.some(Boolean))&&!confirm("用文件中的进度替换当前回答？"))return;
   rows=incoming.map(({code,answers})=>({code,answers}));show(0);$("#msg").textContent="已导入进度。";
 }catch{$("#msg").textContent="进度文件与本问卷不匹配，当前回答已保留。"}
 finally{e.target.value=""}
};
show(0);
</script></html>`;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [file,out]=process.argv.slice(2);
 writeFileSync(out,readerForm(JSON.parse(readFileSync(file,"utf8"))),{flag:"wx",mode:0o600});
}