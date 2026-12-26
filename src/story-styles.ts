// An author can customize these prompts without changing the shared checks.
export interface StoryStyle {
  name: string;
  guide: string;
  moves: { id: string; prompt: string }[];
}

export const styles = {
  open: {
    name: "自由组织",
    guide: "保留作者已有的叙述方式。只核对读者能否理解问题、依据和适用范围。",
    moves: [],
  },
  mechanism: {
    name: "从机制推导研究分支",
    guide: "从一项有价值的活动出发。解释技术如何起作用、任务又限制了哪一步。按条件分出研究问题，允许并列和回扣。宏观开场须与后文有实际联系。",
    moves: [
      { id: "stakes", prompt: "同一活动怎样带来收益和风险？删掉背景数据后，哪一步推理会失去依据？" },
      { id: "alternative", prompt: "最直接的办法在哪些条件下够用？本文面对的条件少了什么？" },
      { id: "tension", prompt: "技术依赖什么选择或信息？任务在哪一步限制了它，从而影响了谁的判断？" },
      { id: "fork", prompt: "沿处理过程改变一个条件，哪些量从已知变为未知？换用另一分支的证据，为什么答不出这一问？" },
      { id: "return", prompt: "最后一项研究的独有约束在前文哪里出现过？不同指标如何各自衡量共同目标？" },
    ],
  },
  case: {
    name: "从具体决策展开",
    guide: "先让读者看到某人在什么处境下必须作决定，再按决策需要展开。允许全篇只讲一个案例。",
    moves: [
      { id: "choice", prompt: "谁必须在什么选项间作决定？误判有什么后果？" },
      { id: "missing", prompt: "这个人手里已有的材料为什么无法消除歧义？" },
      { id: "payoff", prompt: "回到原问题，补上什么信息会改变这个人的行动？哪些仍然无法判断？" },
    ],
  },
  question: {
    name: "问题先行",
    guide: "直接提出可检验的问题。用不同解释推导可区分的预测，按证据组织后文。",
    moves: [
      { id: "rival", prompt: "还有哪种解释能产生相同现象？" },
      { id: "test", prompt: "什么观察能区分这些解释？什么结果会迫使作者改口？" },
    ],
  },
} satisfies Record<string, StoryStyle>;
