# 离线读者问卷

```sh
node scripts/reader-form.mjs run/1.json reader-one.html
node scripts/reader-form.mjs run/2.json reader-two.html
```

每个源文件都是数组。每项包含不透明编号 code、材料 text 和三道题 questions。分别向读者提供单份 HTML，不附编号表和版本说明。文本中的作者、版本线索仍需协调人事先检查。页面支持保存 JSON 进度、导入同一问卷进度、完整答卷导出。关闭浏览器后未导出的内容会丢失。

导出的数组仅含 code 和 answers。请使用页面的导出按钮，不要保存填好答案的网页。组织者核对读者与问卷编号，将两份答卷改为不同文件名再进入评分环节。未完成时不能导出完整答卷。是否实质作答须由评分者判断。
