export const ADAPT_SAMPLE_ZH = {
  exemplarName: "大模型推理实践 · vLLM 范本 (PagedAttention)",
  targetName: "大模型推理实践 · SGLang 初稿 (RadixAttention)",
  exemplarText: `\\section{实践与应用}
前文介绍的 PagedAttention 分页显存管理与连续批处理调度，需要结合真实推理服务负载，才能观察显存利用率、首字延迟（TTFT）与吞吐收益。本节以开源推理引擎 vLLM\\footnote{\\url{https://github.com/vllm-project/vllm}}为例，演示从环境安装、服务部署、基准压测到交互监控的完整流程。

\\subsection{引擎简介及安装}
vLLM 涵盖 PagedAttention 非连续块表管理（对应\\autoref{sec:paged-attention}）、连续批处理调度（见\\autoref{sec:continuous-batching}）与自动前缀缓存（APC，见\\autoref{sec:prefix-caching}），并支持 FP8/AWQ 量化与 OpenAI 兼容接口。

\\mypara{环境安装}
工具包需要 Python 3.10 或以上版本及 CUDA 12.1+ 运行环境。通过 pip 安装发行版：
\\begin{lstlisting}
python -m venv .venv && source .venv/bin/activate
python -m pip install -U vllm
\\end{lstlisting}

vLLM 提供命令行服务与 Python 离线推理两种核心入口：命令行适合在线 API 服务与压测，Python 接口适合离线批处理与自定义采样控制。

\\subsection{命令行与压测调用}
\\mypara{启动服务与单次验证}
从命令行可一键启动兼容 OpenAI 协议的推理服务并开启自动前缀缓存：
\\begin{lstlisting}
vllm serve Qwen/Qwen2.5-7B-Instruct --enable-prefix-caching --gpu-memory-utilization 0.90 --port 8000
vllm bench serve --model Qwen/Qwen2.5-7B-Instruct --dataset-name sharegpt --num-prompts 200 --request-rate 8
\\end{lstlisting}

压测命令默认输出吞吐与延迟摘要，以下是一次单卡 A100-80GB 的运行输出示例：
\\begin{lstlisting}
============ Serving Benchmark Result ============
Successful requests:                     200
Request throughput (req/s):              7.84
Output token throughput (tok/s):         1412.60
Mean TTFT (ms):                          68.40
P99 TTFT (ms):                           194.20
Mean TPOT (ms):                          18.75
==================================================
\\end{lstlisting}
其中 TTFT（Time To First Token）反映预填充排队与计算延迟，TPOT（Time Per Output Token）反映逐词解码速度；单次离线压测指标受输入长度分布影响，不能直接等同于线上长尾 SLA。

除单次压测外，还支持按并发梯度批量评测，并使用 --checkpoint 与 --resume 保存可恢复压测记录：
\\begin{lstlisting}
vllm bench sweep --model Qwen/Qwen2.5-7B-Instruct --rates 2,4,8,16 --checkpoint runs/vllm.ckpt.json --out runs/vllm.json
\\end{lstlisting}

系统还提供 SLA 阈值校准流程，在验证负载上确定最大安全并发并在独立测试流量上复核 P99 延迟：
\\begin{lstlisting}
python scripts/calibrate_sla.py --val runs/val_latency.jsonl --target-p99 250 --eval runs/heldout_latency.jsonl
\\end{lstlisting}

\\mypara{Python 离线推理调用}
也可以在 Python 中直接调用 LLM 与 SamplingParams 执行离线批处理并保存 JSON 报告：
\\begin{lstlisting}
from vllm import LLM, SamplingParams
llm = LLM(model="Qwen/Qwen2.5-7B-Instruct", enable_prefix_caching=True)
outputs = llm.generate(["请简要说明 PagedAttention 如何减少显存碎片。"], SamplingParams(temperature=0.0, max_tokens=128))
print(outputs[0].outputs[0].text)
\\end{lstlisting}
终端摘要示例：
\\begin{lstlisting}
Processed prompts: 100% | 1/1 [00:00<00:00, 3.12 req/s]
KV cache utilization: 94.8% | Prefix cache hit: 0.0%
\\end{lstlisting}

\\subsection{在线演示与监控面板}
完成服务启动后可访问内置 Prometheus 指标接口并启动可视化压测看板（如\\autoref{fig:serving-dashboard} 所示）：
\\begin{lstlisting}
curl -s http://localhost:8000/metrics | grep vllm:gpu_cache_usage_perc
\\end{lstlisting}
\\begin{figure}
\\caption{推理服务显存与延迟监控面板。}
\\end{figure}
看板提供预设回放和实时压测两种模式。

\\subsubsection{环境与显存配置}
如\\autoref{fig:serving-config} 所示，面板支持配置并行度、KV Cache 显存占比、块大小（block\_size=16）与前缀缓存开关。
\\begin{figure}
\\caption{服务参数与显存配置界面。}
\\end{figure}

\\subsubsection{前缀缓存命中对比}
\\mypara{运行共享系统提示词测试}
固定 2048 词元系统提示词，连续发送 32 条多轮问答请求并观察缓存命中率。
\\mypara{查看实测结果}
在预设回放中，开启自动前缀缓存后平均 TTFT 由 186.4 ms 降至 54.2 ms，KV Cache 命中率达到 78.5%。真实硬件上的加速比应以实际运行结果为准。
\\begin{figure}
\\caption{前缀缓存开启前后 TTFT 对比。}
\\end{figure}

\\subsubsection{并发梯度吞吐权衡}
\\mypara{扫描请求到达率}
固定模型与输入分布，将请求速率依次设为 2、4、8 和 16 req/s，比较输出吞吐与 P99 TTFT 的变化。
\\mypara{查看权衡结果}
预设回放展示速率从 2 增至 8 req/s 时吞吐近线性提升，但超过 12 req/s 后排队延迟显著抬升。
\\begin{figure}
\\caption{并发速率与 P99 延迟权衡曲线。}
\\end{figure}`,

  targetText: `\\section{实践与应用}
将前面的前缀树缓存（RadixAttention）用于大模型推理，需要把 KV Cache 组织为可复用的前缀树，并在调度层优先匹配共享前缀的请求。本节以 SGLang 框架为例，演示启动推理服务、发送多轮请求与调整并发参数。

\\subsection{准备模型与启动配置}
RadixAttention 在请求结束后不会立即释放 KV Cache，而是以基数树（Radix Tree）形态保留在显存中并按 LRU 淘汰。首先准备配置文件 sglang-demo.json，指定模型路径、显存占比 mem\_fraction\_static=0.88 与最大并发数，保存后即可运行后续 Python 代码。
\\begin{lstlisting}
{
  "model_path": "Qwen/Qwen2.5-7B-Instruct",
  "mem_fraction_static": 0.88,
  "max_running_requests": 64,
  "chunked_prefill_size": 4096
}
\\end{lstlisting}

\\subsection{发送带共享前缀的推理请求}
推理接口对应前文前缀树匹配机制。对同一段长系统提示词连续发送多轮请求，即可复用已计算的 KV Cache：
\\begin{lstlisting}
import openai
client = openai.Client(base_url="http://127.0.0.1:30000/v1", api_key="EMPTY")
resp = client.chat.completions.create(
    model="Qwen/Qwen2.5-7B-Instruct",
    messages=[{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": "总结要点"}],
    temperature=0.0,
)
print(resp.choices[0].message.content)
\\end{lstlisting}

\\subsection{观察并发与延迟的权衡}
保持模型、提示词和显存占比不变，依次将并发数设为 4、16、32 和 64，可以看到吞吐量逐步上升，同时首字延迟可能出现波动。单次短请求的响应速度不能代替系统性的长尾延迟与显存稳定性评估，在多租户混合长短输入场景下前缀命中率也会明显变化。`,
};
