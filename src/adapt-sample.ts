export const ADAPT_SAMPLE_ZH = {
  exemplarName: "TrustLLM 第六章 · 实践与应用 (HalluLLM 范本)",
  targetName: "TrustLLM 第七章 · 实践与应用 (MarkSec 当前稿)",
  exemplarText: `\\section{实践与应用}
前文介绍的幻觉检测与缓解方法，需要结合模型实际生成的回答，才能观察检测信号与推理干预效果。本节以配套的 HalluLLM 工具包\\footnote{\\url{https://github.com/ZJU-TrustAID/HalluLLM}}为例，演示从安装、代码调用到在线演示的完整流程。

\\subsection{工具包简介及安装}
HalluLLM 涵盖白盒检测（MTP、LNTP、词元熵、EigenScore）与黑盒检测（FActScore、P(True)、语义熵、SelfCheck），这些方法对应\\autoref{sec:hallucination-detection} 的介绍；缓解方法包含 DoLa、ITI（见\\autoref{sec:factuality-decoding}）、CAD（见\\autoref{sec:faithfulness-decoding}）与 CoVe。

\\mypara{工具包安装}
工具包需要 Python 3.10 或以上版本。获取源码后安装依赖：
\\begin{lstlisting}
git clone https://github.com/ZJU-TrustAID/HalluLLM.git
cd HalluLLM
python -m pip install -e ".[all]"
\\end{lstlisting}

HalluLLM 提供代码调用与在线演示两种功能：代码调用支持命令行与 Python 包，在线演示包含预设回放与实时模型两种模式。

\\subsection{代码调用功能}
\\mypara{命令行调用}
从命令行入口可分别调用检测和缓解方法：
\\begin{lstlisting}
hallullm detect --method mtp --model Qwen/Qwen2.5-1.5B-Instruct --prompt "请介绍蓝鲸的食性。" --device auto
hallullm mitigate --method dola --model Qwen/Qwen2.5-1.5B-Instruct --prompt "请介绍蓝鲸的食性。" --device auto
\\end{lstlisting}

检测命令默认输出 Markdown 报告，以下是一次运行的输出示例：
\\begin{lstlisting}
# Hallucination detection report
- **risk**: 0.7925
- **score**: 0.2075
- **is_hallucinated** (threshold=0.5): True
| method | signal | level | risk | score |
| mtp | generation_confidence | response | 0.7925 | 0.2075 |
\\end{lstlisting}
其中 score 为最低词元概率，risk 为换算风险信号；is_hallucinated 并不能代替事实核验。

除单次调用外，工具包还支持在数据集上进行批量评估，并使用 --checkpoint 与 --resume 保存可恢复进度：
\\begin{lstlisting}
hallullm detect benchmark --dataset example.jsonl --method mtp --checkpoint runs/mtp.checkpoint.json --out runs/mtp.json
\\end{lstlisting}

工具包还提供阈值校准功能，在 validation_risks.jsonl 上确定阈值并在 heldout_risks.jsonl 上评估：
\\begin{lstlisting}
hallullm calibrate --scores validation_risks.jsonl --score-name mtp --method threshold --evaluation-scores heldout_risks.jsonl --out runs/mtp-calibration.json
\\end{lstlisting}

\\mypara{Python 包调用}
也可以在 Python 中调用 Detector 与 Mitigator 并保存完整 JSON 报告：
\\begin{lstlisting}
from hallullm.detection import Detector
detector = Detector(method="mtp", model="Qwen/Qwen2.5-1.5B-Instruct")
report = detector.detect("请介绍蓝鲸的食性。")
report.save("detection_report.json")
print(report)
\\end{lstlisting}
终端摘要示例：
\\begin{lstlisting}
Detection result 1/1
Methods: mtp
Response: 蓝鲸主要以海藻为食。
Score: 0.2075 | Risk: 0.7925
Threshold decision: True (threshold 0.5)
\\end{lstlisting}

\\subsection{在线演示功能}
完成安装后运行以下命令启动前端在线演示界面（如\\autoref{fig:chapter7-demo} 所示）：
\\begin{lstlisting}
python web_demo/server.py
\\end{lstlisting}
\\begin{figure}
\\caption{在线演示界面。}
\\end{figure}
在线演示提供预设回放和实时模型两种模式。

\\subsubsection{环境配置}
如\\autoref{fig:chapter7-environment} 所示，工作台支持配置计算设备、精度 dtype、随机种子、空闲释放显存与本地/HuggingFace 模型路径，并可点击校验模型。
\\begin{figure}
\\caption{环境配置界面。}
\\end{figure}

\\subsubsection{语义熵检测方法}
\\mypara{运行语义熵检测}
输入「请介绍蓝鲸的食性。」，选择语义熵并将样本数设为 4 后开始检测。
\\mypara{查看检测结果}
以配套的蓝鲸预设回放为例，五条回答分为三个语义簇，比例为 0.2、0.6、0.2，语义熵约 1.371 比特，归一化风险分数 0.590 超过阈值 0.5。真实模型的聚类与分数应以实际运行结果为准。
\\begin{figure}
\\caption{语义熵检测结果界面。}
\\end{figure}

\\subsubsection{上下文感知解码方法}
\\mypara{运行上下文感知解码}
固定模型与世界杯上下文，将对比强度 $\\alpha$ 依次设为 0、0.5 和 1.0，比较基线回答与缓解后回答的变化。
\\mypara{查看缓解结果}
预设回放展示基线回答「两次」被修正为「三次」，与上下文三个年份一致。
\\begin{figure}
\\caption{CAD 缓解结果界面。}
\\end{figure}`,

  targetText: `\\section{实践与应用}
将前面的水印方法用于文本生成，需要把嵌入算法接入模型的解码过程，并用对应的检测规则读取生成文本中的信号。本节以 MarkSec 工具包\\cite{li2026marksec}为例，演示带水印文本的生成与检测，采用 KGW 红绿水印演示配置、嵌入、检测与强度对照。

\\subsection{准备模型与水印配置}
KGW 在每一步采样前调整候选词元分数，运行环境需允许程序读取和修改模型输出分数。首先固定模型、分词器与生成设置，再指定密钥 $K$、绿名单比例 $\\gamma=0.25$、偏置强度 $\\delta=2.0$ 与前缀长度 $h=1$。将配置保存为 kgw-teaching.json，安装运行依赖后即可运行后续 Python 代码；hash_key 为公开示例值，实际部署需另行管理密钥。
\\begin{lstlisting}
{
  "algorithm_name": "KGW",
  "backend": "marksec_native_v1",
  "gamma": 0.25, "delta": 2.0,
  "hash_key": 15485863,
  "prefix_length": 1,
  "z_threshold": 4.0
}
\\end{lstlisting}

\\subsection{在生成过程中嵌入水印}
带水印生成接口对应\\autoref{eq:kgw_logit} 和\\autoref{fig:kgw_mechanism} 中的生成端。对同一提示词分别调用带水印与无水印接口，得到 $x_w$ 与 $x_0$：
\\begin{lstlisting}
from transformers import set_seed
from src.watermark import load_watermark

wm = load_watermark(algorithm_name="KGW", algorithm_config_path="kgw-teaching.json", model=model, tokenizer=tokenizer)
set_seed(42)
full_w = wm.generate_watermarked_text(prompt)
set_seed(42)
full_0 = wm.generate_unwatermarked_text(prompt)
\\end{lstlisting}
完整实验还应保存生成文本、模型版本、配置与随机种子，不能只凭一次生成判断水印性能。

\\subsection{检测水印并解释结果}
获得 $x_w$ 与 $x_0$ 后，分别调用检测接口：
\\begin{lstlisting}
result_w = wm.detect_watermark(x_w)
result_0 = wm.detect_watermark(x_0)
print(result_w)
print(result_0)
\\end{lstlisting}
检测器按\\autoref{eq:kgw_zscore} 计算 $z$ 值。score 为 $z$ 值，num_tokens_scored 为有效词元数，num_green_tokens 为绿名单命中数，is_watermarked 给出阈值判定。示例配置采用阈值 4 展示判定过程；若要在实际应用中控制误报率，需要另取无水印文本校准阈值，并在独立数据上检验。

\\subsection{比较嵌入强度与可检测性}
完成一次生成与检测后，可以固定提示词集合和其他设置，逐步调整 $\\delta$，重复生成 $x_w$ 与无水印对照 $x_0$。较大的 $\\delta$ 提高可检测性但也改变词语选择，需同时检查回答正确性与自然度。

文本长度提供了另一组对照，可以固定密钥与嵌入强度比较不同续写长度下的检测结果，不能仅凭单个样本的分数高低确定参数优劣。`,
};
