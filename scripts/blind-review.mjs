// Split reader forms, masked grading, then reveal. Keep key.json with the coordinator.
import {createHash,randomUUID,randomInt} from "node:crypto";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
const questions=[
  "谁需要解决什么问题？最直接的已有做法会在哪种情形下失效？",
  "各项工作如何联系？上一项工作留下什么问题，或下一项改变了什么条件？",
  "文中证据足以支持什么结论？指出一个还不能推出的结论。"
];
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const ok=(b,msg)=>{if(!b)throw Error(msg)};
function shuffle(a){
  for(let i=a.length-1;i>0;i--){
    const j=randomInt(i+1);
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
const nonempty=s=>typeof s==="string"&&!!s.trim();
export function split(pairs){
  ok(Array.isArray(pairs)&&pairs.length,"Expected paired texts");
  const forms=[[],[]],key=[],seen=new Set(),first=randomInt(2);
  for(const [i,p] of shuffle([...pairs]).entries()){
    ok(nonempty(p?.id)&&!seen.has(p.id)&&[p.before,p.after].every(nonempty)&&p.before.trim()!==p.after.trim(),"Invalid or identical pair");
    seen.add(p.id);
    for(const [j,version] of ["before","after"].entries()){
      const code=randomUUID(),text=p[version].trim(),reader=(i+j+first)%2;
      const item={code,text,questions};
      forms[reader].push(item);
      key.push({code,id:p.id,reader,version,hash:digest(item)});
    }
  }
  return {forms:forms.map(shuffle),key:shuffle(key)};
}
function validate(key,forms){
  ok(Array.isArray(key)&&key.length>0&&forms.length===2&&forms.every(a=>Array.isArray(a)&&a.length*2===key.length),"Incomplete study");
  const map=new Map(key.map(k=>[k.code,k]));
  ok(map.size===key.length,"Duplicate codes");
  const seen=new Set(),sides=new Set(),ids=new Set();
  forms.forEach((items,i)=>items.forEach(x=>{
    const k=map.get(x.code);
    ok(k&&k.reader===i&&k.hash===digest(x)&&!seen.has(x.code)&&["before","after"].includes(k.version),"Changed or duplicate form");
    seen.add(x.code);sides.add(JSON.stringify([k.id,k.version]));ids.add(JSON.stringify([k.id,i]));
  }));
  ok(sides.size===key.length&&ids.size===key.length,"Unbalanced key");
}
export function mask(forms,answers){
  const items=forms.flat(),rows=answers.flat();
  const map=new Map(rows.map(a=>[a.code,a]));
  ok(items.length>0&&rows.length===items.length&&map.size===items.length&&new Set(items.map(x=>x.code)).size===items.length,"Missing or duplicate response");
  return shuffle(items.map(x=>{
    const a=map.get(x.code);
    ok(Array.isArray(a?.answers)&&a.answers.length===3&&a.answers.every(nonempty),"Answer all three questions, or record 未说明");
    return {code:x.code,text:x.text,questions:x.questions,answers:a.answers};
  }));
}
export function lock(blind,grades){
  ok(Array.isArray(blind)&&blind.length>0&&new Set(blind.map(x=>x.code)).size===blind.length,"Invalid masked responses");
  const map=new Map(grades.map(g=>[g.code,g]));
  ok(map.size===blind.length&&grades.length===blind.length,"Incomplete or duplicate grades");
  const rows=blind.map(x=>{
    const g=map.get(x.code);
    ok(Array.isArray(g?.scores)&&g.scores.length===3&&g.scores.every(n=>Number.isInteger(n)&&n>=0&&n<=2)&&nonempty(g.reason),"Grades must have three scores (0–2) and a reason");
    return {code:x.code,scores:g.scores,reason:g.reason};
  });
  return {blindHash:digest(blind),rows};
}
export function reveal(key,forms,blind,frozen){
  validate(key,forms);
  ok(frozen.blindHash===digest(blind),"Changed responses");
  const byCode=new Map(blind.map(x=>[x.code,x]));
  for(const x of forms.flat()){
    const b=byCode.get(x.code);
    ok(b&&digest(x)===digest({code:b.code,text:b.text,questions:b.questions}),"Source mismatch");
  }
  const grades=lock(blind,frozen.rows);
  const groups=new Map();
  for(const k of key){
    if(!groups.has(k.id))groups.set(k.id,{id:k.id});
    groups.get(k.id)[k.version]=grades.rows.find(x=>x.code===k.code).scores;
  }
  return [...groups.values()].map(g=>({...g,delta:g.after.map((v,i)=>v-g.before[i])}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [op,dir,...args]=process.argv.slice(2);
  const read=p=>JSON.parse(readFileSync(p,"utf8"));
  const file=n=>join(dir,n+".json");
  const write=(n,v)=>writeFileSync(file(n),JSON.stringify(v,null,2),{flag:"wx",mode:0o600});
  const forms=()=>[read(file("1")),read(file("2"))];
  if(op==="split"){
    const s=split(read(args[0]));
    mkdirSync(dir,{mode:0o700});
    write("key",s.key);s.forms.forEach((v,i)=>write(i+1+"",v));
  }else if(op==="mask"){
    write("masked",mask(forms(),args.map(read)));
  }else if(op==="lock"){
    const v=lock(read(file("masked")),read(args[0]));
    write("locked",v);console.log(digest(v));
  }else if(op==="reveal"){
    const v=read(file("locked"));
    ok(digest(v)===args[0],"Provide the original digest printed by lock");
    write("results",reveal(read(file("key")),forms(),read(file("masked")),v));
  }else throw Error("Choose split, mask, lock or reveal");
}
