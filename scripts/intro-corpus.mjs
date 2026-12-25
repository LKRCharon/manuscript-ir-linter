import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";
const file=new URL("../fixtures/independent-intros/sources.json",import.meta.url);
const ok=(v,s)=>{if(!v)throw Error(s)};
export function validate(rows){
  ok(Array.isArray(rows)&&rows.length,"Empty corpus");
  for(const r of rows){
    ok(/^d[1-9]\d*$/.test(r.id)&&/^[\w-]+\/[\w.-]+$/.test(r.repo)&&
      /^[\w./-]+\.tex$/.test(r.path)&&!r.path.includes("..")&&!r.path.startsWith("/"),"Bad path");
    ok([r.sha,r.blob].every(x=>/^[0-9a-f]{40}$/.test(x))&&/^[0-9a-f]{64}$/.test(r.source_sha256),"Bad revision");
  }
  for(const field of ["id","source_sha256","blob","repo"])
    ok(new Set(rows.map(r=>r[field])).size===rows.length,"Duplicate "+field);
  return rows;
}
export function verifyBytes(row,b){
  const hash=createHash("sha256").update(b).digest("hex");
  const blob=createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
  ok(hash===row.source_sha256&&blob===row.blob,"Source mismatch "+row.id);
  return hash;
}
export async function corpus(mode,folder){
  ok(["fetch","check"].includes(mode)&&folder,"Use fetch or check and an external directory");
  const rows=validate(JSON.parse(readFileSync(file)));
  if(mode==="fetch")mkdirSync(folder,{mode:0o700});
  for(const r of rows){
    const path=join(resolve(folder),r.id+".tex");
    let b;
    if(mode==="fetch"){
      const remote=await fetch("https://raw.githubusercontent.com/"+r.repo+"/"+r.sha+"/"+r.path,
        {redirect:"error",signal:AbortSignal.timeout(30000)});
      ok(remote.ok,r.id+" HTTP "+remote.status);
      b=Buffer.from(await remote.arrayBuffer());
    }else b=readFileSync(path);
    verifyBytes(r,b);
    if(mode==="fetch")writeFileSync(path,b,{flag:"wx",mode:0o600});
  }
  return rows.length;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  console.log("Verified",await corpus(process.argv[2],process.argv[3]),"sources");
}
