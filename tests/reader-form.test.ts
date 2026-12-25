import {test,expect} from "bun:test";
import {readerForm} from "../scripts/reader-form.mjs";
const sample={code:"001",text:"</script><b>示例</b>",questions:["谁","为什么","边界"],version:"secret"};
test("strip assignment metadata and escape script boundaries",()=>{
 const html=readerForm([sample]);
 expect(html).not.toContain("secret");
 expect(html).not.toContain(sample.text);
 const s=html.split('type="application/json">')[1].split("</script>")[0];
 expect(JSON.parse(s)[0].text).toBe(sample.text);
});
test("reject empty, duplicate and malformed reader items",()=>{
 for(const rows of [[],[sample,sample],[{...sample,questions:[]}],[{...sample,text:""}]])
   expect(()=>readerForm(rows)).toThrow();
});