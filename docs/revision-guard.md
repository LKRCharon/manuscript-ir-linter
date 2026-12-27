# 改写哪些内容需要退回

只对一次物理行内的编辑做保守检查。原行从本地原稿读取，不从 Agent 的答卷获取。输入为 UTF-8 正文，不要执行不受信任的 TeX 或渲染外部 HTML。

```sh
node --input-type=module <<'JS'
import {checkLine} from './scripts/revision-guard.mjs'
console.log(checkLine('只有晴天才能用。','晴天能用。'))
console.log(checkLine('延迟为 4 毫秒。','延迟为 4 秒。'))
JS
node --test tests/revision-guard.test.mjs
```

| 状态 | 示例 | 下一步 |
| --- | --- | --- |
| blocked | 数量、单位、公式、引用、受保护词次数、标记或行结构变化 | 退回，保留原稿。真正的勘误单独核对 |
| logic-review | 可能性、否定、适用范围、方向、因果线索、拉丁术语顺序或句数减少 | 回到原始证据，另行处理 |
| author-review | 未发现上述差异 | 交作者逐条决定 |

比较按原顺序进行。三种状态的 meaning 都是 UNKNOWN。找不到词面变化并不能排除调换中文主客体、错配数字与对象、隐性因果变化、改动汉字数词等问题。必要时把专业名词列入 locks。锁只检查出现次数。任何一方都可添加限制，只有作者决定能否接受。

proseLines 依据原始行号返回 UTF-16 半开区间。原稿不经规范化。跳过常见围栏、ourcode、公式环境及结构行。行内引用和代码在提示匹配时遮盖。此实现不解析任意嵌套 TeX、宏展开、逐行断开的内联语法或完整 Markdown 方言。混合格式、未闭合环境、含百分号的 TeX 注释和源文件先在本地复核，可能漏报或多跳过行。范围不明时只提交独立正文段落。

词面检查与学术检查可独立运行。对改稿仍建议运行已有的 `mil diff` 和 `lint --profile academic`。它们也不能判定引文是否足以支持结论。

## 对换和数量

遇到汉字数词与常见量词组合的增删改，检查会返回 number-classifier。即使数字不变，可见字母和数字（含汉字）纯换序会触发 permutation，常见组别称呼顺序变化触发 group-labels。两者均转交逻辑复核。合法倒装也可能触发。换同义词再对调主客体仍可能漏过。不要据此自动接受。
