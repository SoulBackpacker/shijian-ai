import type { CreatorUpdate } from '../types';

type Topic = [name:string, test:RegExp];
interface Area {id:string; name:string; description:string; topics:Topic[]}

// Subject and format are independent. The first strong subject is the primary label.
// Word boundaries matter: "RAG" must not match "storage" and "RL" must not match "world".
export const areas:Area[]=[
  {id:'training',name:'模型训练',description:'从数据、预训练到对齐与蒸馏，追踪改变模型参数的方法和证据。',topics:[
    ['训练数据',/训练数据|语料|数据配比|合成数据|数据清洗|数据去重|数据策展|high.quality human data|training data|pretraining corpus|data curation|synthetic data|fineweb|data mix(?:ing|ture)|data deduplication|pre.?training datasets?/i],
    ['预训练与中期训练',/(?<!分布式)模型训练|预训练|中期训练|继续训练|扩展定律|\b(?:pre|mid|continued)[ -]?train(?:ed|ing)?\b|(?<!swarm )scaling laws?|costly ai training|train(?:ing)? (?:an? |your )?(?:llm|gpt|language model)|from scratch.*(?:llm|gpt)|build gpt: from scratch/i],
    ['监督微调',/监督微调|微调模型|指令微调|指令调优|\bsft\b|instruction[- ]tun(?:ing|ed)|supervised fine[- ]?tun|fine[- ]?tun(?:e|ed|ing)\b|模型微调/i],
    ['高效微调',/\b(?:q?lora|peft|low.rank adapters?|dora)\b|gguf training|低秩适配|参数高效微调|parameter.efficient fine/i],
    ['偏好对齐',/\b(?:rlhf|rlaif|dpo|kto|orpo)\b|human feedback|preference optimi[sz]ation|reward model|偏好对齐|偏好优化|人类反馈|奖励模型/i],
    ['强化学习与推理训练',/\b(?:rl|grpo|ppo|rlvr|rft)\b|reinforcement learning|reward hacking|reasoning training|强化学习|可验证奖励|推理训练|过程监督/i],
    ['蒸馏与后训练',/distill(?:ation|ing|ed)\b|post[- ]?training|knowledge transfer|蒸馏|后训练|自训练/i],
    ['分布式训练',/训练框架|分布式训练|并行训练|训练稳定性|\b(?:fsdp|megatron[- ]lm|deepspeed|zero-3)\b|distributed training|training (?:benchmarks|framework|cluster|stability|infrastructure)|parallel training|data parallelism|gradient checkpoint|模型并行/i],
  ]},
  {id:'models',name:'基础模型与架构',description:'区分模型发布、内部结构、推理能力和长上下文，比较能力演进。',topics:[
    ['网络结构与注意力',/\b(?:transformers?|attention|moe|mamba|jepa|ssm|rnn|lstm|backpropagation|neural networks?)\b|mixture of experts|model architecture|神经网络|模型架构|注意力|混合专家|稀疏激活|残差连接/i],
    ['推理与数学能力',/reasoning|chain.of.thought|test.time (?:compute|scaling)|\b(?:cot|imo|math|maths|theorem|mathematics)\b|推理能力|数学推理|思维链|逻辑推理|数学证明/i],
    ['长上下文',/long.context|context (?:length|window)|million tokens? context|长上下文|上下文窗口|超长文本/i],
    ['模型发布与迭代',/\b(?:gpt-ada|lfm3|gpt[- ]?\d|gpt-oss|claude (?:opus|sonnet|haiku|\d)|gemini[- ]?(?:\d|pro|flash|titanium)|qwen\d|llama[- ]?\d|deepseek[- ]?[vr]?\d|grok[- ]?\d|(?:opus|sonnet|haiku|astra|fable|muse)[- ]?\d)|\b(?:new|frontier|open.weight|foundation|open source|language) models?\b|基座模型|模型发布|发布.*模型|开放权重/i],
  ]},
  {id:'agents',name:'Agent 架构',description:'分开看任务规划、工具调用、持久记忆、多智能体协作和执行环境。',topics:[
    ['规划与执行',/harness engineering|agentic engineering|agent (?:loop|harness|architecture|framework|design|planning)|agentic (?:systems?|architectures?|frameworks?)|task decomposition|plan.and.execute|\breact agent|long.running agent|agent 架构|agent架构|智能体架构|任务拆解|任务规划|智能体框架|自主规划/i],
    ['多智能体协作',/multi[ -]?agent|\bswarms?\b|agent teams?|sub[ -]?agents?|agents collaborate|多智能体|多代理|智能体协作|子智能体/i],
    ['工具调用与 MCP',/\b(?:mcp|a2a|function calling|tool (?:use|calling)|agent skills?|skills\.md|skills? for (?:claude|agents))\b|model context protocol|工具调用|函数调用|工具协议|智能体技能/i],
    ['记忆与状态',/agent.{0,18}memor(?:y|ies)|memor(?:y|ies).{0,18}agent|long.term memory|persistent memory|stateful agent|长期记忆|智能体记忆|记忆系统|状态管理/i],
    ['浏览器与电脑操作',/computer use|browser[ -]use|browser agents?|web agents?|gui agents?|desktop agents?|浏览器智能体|电脑操作|操作电脑/i],
    ['工作流与自动化',/workflow|\b(?:n8n|dify|langgraph|zapier|automations?)\b|automate\b|自动化|工作流|流程编排/i],
    ['智能体实践',/\bagents?\b|\bagentic\b|\bopenclaw\b|智能体|自主代理/i],
  ]},
  {id:'knowledge',name:'知识与上下文',description:'从文档解析到检索、重排、引用和上下文管理，追踪外部知识怎样进入回答。',topics:[
    ['检索增强与知识库',/\b(?:rag|graphrag|retrieval|knowledge base|notebooklm|agentic search)\b|知识库|检索增强|知识图谱|深度搜索|deep research/i],
    ['向量与搜索',/\b(?:embeddings?|rerank(?:er|ing)?|vector (?:database|search|store)|semantic search|search engine|hybrid search)\b|向量数据库|向量检索|语义搜索|重排序/i],
    ['提示与上下文工程',/\bprompts?\b|prompting|context engineering|context management|context compaction|structured outputs?|提示词|提示工程|上下文工程|上下文压缩|结构化输出/i],
    ['文档与数据解析',/\b(?:ocr|pdfs?|document parsing|document understanding|text extraction)\b|文档解析|文字识别|文档理解/i],
  ]},
  {id:'media',name:'多模态与具身智能',description:'区分视觉理解、图像、视频、声音及现实世界中的感知与行动。',topics:[
    ['多模态理解',/multimodal|multi-modal|vision.language|computer vision|image understanding|\bvlms?\b|多模态|视觉理解|计算机视觉/i],
    ['图像与设计',/\b(?:images?|midjourney|photos?|photoshop|figma|nano banana|comfyui|illustration|text.to.image)\b|diffusion models?|image generation|图像|图片|生图|绘画|平面设计/i],
    ['视频与三维生成',/video (?:generation|editing|models?|creation|generator|ai)|(?:ai|generative|generating|edit|make) videos?\b|text.to.video|\b(?:sora|seedance|veo|kling|3d|animation|cinematic)\b|视频生成|生成视频|视频模型|剪辑|动画|三维生成/i],
    ['语音与音乐',/\b(?:speech|audio|tts|asr|music|voice|voices|suno|lyria|elevenlabs|whisper)\b|语音|声音合成|音乐|音频/i],
    ['机器人与世界模型',/\b(?:robots?|robotics|humanoids?|waymo|embodied|world models?|self.driving|autonomous driving)\b|具身智能|机器人|世界模型|自动驾驶/i],
  ]},
  {id:'systems',name:'算力与推理部署',description:'把芯片、集群、推理加速和端侧部署分开，观察成本与性能约束。',topics:[
    ['芯片与数据中心',/\b(?:gpus?|tpus?|nvidia|h100|h200|b200|gb200|gb300|cuda|blackwell|amd|asic|hbm|datacenters?|data centers?|semiconductors?|chips?|dgx|ai factories|power grid)\b|算力|英伟达|芯片|数据中心|显存/i],
    ['推理加速与服务',/\b(?:inference|kv cache|vllm|sglang|throughput|latency|prefill|speculative decoding|flash ?attention|serving llms|tensor parallelism)\b|推理加速|推理服务|生成速度|吞吐量|推理引擎/i],
    ['量化与端侧部署',/\b(?:quantization|quantized|gguf|ollama|llama\.cpp|on.device|edge ai|local (?:llms?|ai|models?)|mlx|4.bit)\b|量化|本地部署|端侧|设备端/i],
  ]},
  {id:'engineering',name:'开发与工程',description:'关注编程助手、软件交付、工具链与生产环境中的可靠性。',topics:[
    ['AI 编程',/\b(?:codex|claude code|coding|cursor|copilot|vibe cod\w+|programming|code review|software engineers?|software development|software factor(?:y|ies)|aider|cline|openhands)\b|AI 编程|编程助手|写代码|程序员|代码审查/i],
    ['API 与开发工具',/\b(?:api|sdk|cli|python|pull request|sandbox.runtime|github|open.source|javascript|typescript|sqlite|sql|datasette|rust|web components?|ide|pytorch|hugging face|docker|devtools|repository)\b|开源项目|开发工具|开发者平台|代码库/i],
    ['运维与可观测性',/\b(?:llmops|mlops|tracing|observability|deployment|monitoring|debugging|production ai|model routing)\b|可观测性|运维|监控|生产部署|模型路由/i],
  ]},
  {id:'industry',name:'行业应用',description:'按使用场景找案例，区分行业需求、产品落地与通用技术。',topics:[
    ['教育与学习',/\b(?:education|teachers?|classrooms?|ai in schools|tutors?|student learning|teaching|tutoring|homework|edtech)\b|教育|老师|教学|课堂|教研|教材|学生|辅导/i],
    ['医疗与生命科学',/\b(?:medical|medicine|doctors?|healthcare|health care|clinical|biotech|drug discovery|hospitals?|radiology|patients?)\b|医疗|医学|临床|制药|医生|生命科学/i],
    ['金融与法律',/\b(?:fintech|lawyers?|legal tech|law firms?|accounting|banking|insurance|financial services|financial analysis|equity analysts?|stock research|retail investors?|wall street)\b|金融|法律|银行|保险|律所|财务/i],
    ['电商与营销',/\b(?:e-?commerce|marketing|advertising|sales teams?|shopify|retail(?! investors?)|customer support|customer service|shopping)\b|零售|电商|广告投放|营销|客服|销售团队/i],
    ['办公与企业流程',/\b(?:productivity|spreadsheets?|excel|powerpoint|slides|gmail|meetings?|google workspace|office 365|enterprise ai|notion|slack)\b|办公|表格|汇报|会议纪要|企业应用|企业流程/i],
    ['创意与娱乐',/\b(?:filmmaking|filmmakers?|games?(?! theory)|gaming|storytelling|content creation|content creators?|creativity|creative writing|hollywood|film production)\b|影视|游戏|内容创作|创作者|短剧|娱乐/i],
    ['工业与科研',/\b(?:manufacturing|logistics|industrial automation|materials science|scientific discovery|ai in science|physics research|physicists|ai for science|weather forecasting|scientific research|supply chain)\b|制造业|科学发现|科研|工厂|物流|供应链|气象/i],
  ]},
  {id:'trust',name:'评测、安全与治理',description:'分清能力测试、事实性、对齐风险、隐私和监管边界。',topics:[
    ['评测与基准',/\b(?:evals?|evaluat(?:e|ion|ing|ions)|benchmarks?|leaderboards?|swe-bench|mmlu|arc-agi|arena|system card|model card)\b|评测|基准|评估|榜单/i],
    ['可靠性与可解释性',/\b(?:hallucinations?|interpretability|explainability|factuality|sycophancy|mechanistic|reliability|reward hacking)\b|幻觉|可解释性|事实性|可靠性|奖励黑客/i],
    ['安全与隐私',/\b(?:safety|security|adversarial attacks?|cyber\w*|privacy|jailbreaks?|red.team\w*|prompt injection|alignment|misalignment|deception|safeguards?|vulnerabilities|encryption)\b|安全|隐私|越狱|提示注入|对齐风险/i],
    ['政策、版权与社会',/\b(?:regulation|policy|copyright|governance|geopolitic\w*|democracy|lawsuit|regulators?|ethics|legislation|society|job losses|unemployment)\b|监管|法律法规|政策|版权|伦理|治理|就业|地缘政治/i],
  ]},
  {id:'business',name:'产品与产业',description:'跟踪应用产品、商业模式、创业融资与组织变化。',topics:[
    ['产品与交互',/\b(?:apps?|products?|user experience|user interface|ux|ui|chatgpt|chatbots?|ai tools?|ai assistant|perplexity|google search|ai browser|claude duet|claude widgets?|gemini live|chat gpt|hci|subscriptions?)\b|产品|应用更新|用户体验|交互|助手/i],
    ['商业模式与投资',/\b(?:startups?|founders?|funding|capital|revenue|business|venture|investment|investors?|valuation|pricing|monetization|ipo|acquisition|acquired|vc|y combinator|billion)\b|商业|融资|创业|估值|投资|营收|定价|收购/i],
    ['公司与组织',/\b(?:hiring|jobs?|careers?|ceos?|leadership|employees?|organizations?|companies|management|enterprise|executives?|workforce|layoffs?|engineers?)\b|公司|招聘|组织|管理者|团队|人力资源/i],
  ]},
  {id:'basics',name:'数学与模型入门',description:'从词元、向量和损失函数开始，理解模型如何学习并逐字生成。',topics:[
    ['分词与词表',/分词器|词元化|词表|字节对编码|\b(?:tokenization|tokenizers?|bpe|sentencepiece)\b/i],
    ['向量与矩阵',/矩阵乘法|线性代数|词向量|点积|linear algebra|matrix multiplication|word embeddings?|dot product/i],
    ['概率与损失',/交叉熵|损失函数|困惑度|负对数似然|cross.entropy|loss function|perplexity|negative log.likelihood|softmax/i],
    ['反向传播与优化',/梯度下降|学习率|反向传播|优化器|backpropagation|gradient descent|learning rate|optimizers?|\badamw\b/i],
    ['解码与采样',/贪心解码|核采样|温度采样|采样策略|nucleus sampling|greedy decoding|beam search|top.p sampling|sampling temperature/i],
  ]},
  {id:'digest',name:'前沿与综合',description:'跨领域综述、通识课程及暂时缺乏明确主题的动态。',topics:[
    ['论文与课程',/\b(?:papers?|lectures?|neurips|icml|iclr|cs\d+|machine learning|deep learning|algorithm|arxiv|course|tutorial|seminar)\b|论文|课程|算法|深度学习|机器学习/i],
    ['综合观察',/\b(?:weekly|roundup|newsletter|agi|ai news|artificial intelligence|ainews|chinai|ai #|the sequence|year in review|predictions?|ai labs?|ai progress|generative ai|future of ai|superintelligence)\b|周报|综述|人工智能|前沿|大模型趋势/i],
    ['其他动态',/(?!)/],
  ]}
];

export const labels=areas.flatMap(a=>a.topics.map(([name])=>name));
const projects:Record<string,string>={
  'gh-llama-cpp':'量化与端侧部署','gh-ollama':'量化与端侧部署','gh-vllm':'推理加速与服务','gh-sglang':'推理加速与服务',
  'gh-mcp-sdk':'工具调用与 MCP','gh-browser-use':'浏览器与电脑操作','gh-langgraph':'工作流与自动化',
  'gh-dify':'工作流与自动化','gh-n8n':'工作流与自动化','gh-cline':'AI 编程','gh-openhands':'AI 编程',
  'gh-aider':'AI 编程','gh-comfyui':'图像与设计','gh-transformers':'API 与开发工具',
  'gh-unsloth':'API 与开发工具','gh-open-webui':'产品与交互',
};
const cache=new WeakMap<CreatorUpdate,string[]>();
export function subjects(u:CreatorUpdate):string[] {
  const cached=cache.get(u);
  if(cached)return cached;
  const title=[u.title,u.analysis?.displayTitle,u.translation?.titleZh].filter(Boolean).join(' ');
  const body=(u.analysis?.cleanExcerpt || u.analysis?.oneLiner || u.rawExcerpt || '').slice(0,420);
  const scores=new Map<string,number>();
  if(u.sourceType==='manual_clip' && u.analysis?.category) scores.set(u.analysis.category,100);
  if(projects[u.creatorSlug]) scores.set(projects[u.creatorSlug],8);
  for(const area of areas)for(const [label,rule] of area.topics) {
    const hit=rule.test(title);
    if(!hit&&!rule.test(body))continue;
    if(!hit && /^(?:字幕|related videos|subscribe|赞助)/i.test(body))continue;
    if(!hit && area.id==='industry' && u.platform==='github')continue;
    if(area.id==='training' && (!hit && !/\b(?:pre.training|pretraining|post.training|fine.tuning|rlhf|grpo|distillation|reinforcement learning|high.quality human data|training data|distributed training)\b|预训练|微调|强化学习|蒸馏/i.test(body)))continue;
    if(!hit && area.id==='training' && /adversarial attacks?|human feedback|harness engineering/i.test(title) && !/training|reinforcement/i.test(title))continue;
    const score=(hit?10:3)-(area.id==='digest'?6:0)-(label==='智能体实践'?2:0);
    scores.set(label,Math.max(score,scores.get(label)??-10));
  }
  // Physical-control demos should not appear as language-model reasoning experiments.
  if(u.creatorSlug==='ai-warehouse' && /ai learns/i.test(title) && !/llms?|language model/i.test(title)){
    scores.delete('强化学习与推理训练');
    scores.set('机器人与世界模型',11);
  }
  if(!scores.size && /\b(?:anthropic|deepmind|openai|google|microsoft|meta|xai)\b/i.test(title))scores.set('公司与组织',2);
  if(!scores.size && /\b(?:claude|gemini|gpt|grok|qwen|deepseek|llama|llms?|models?)\b/i.test(title))scores.set('综合观察',2);
  if(scores.has('智能体实践')&&areas.find(a=>a.id==='agents')!.topics.slice(0,-1).some(([label])=>scores.has(label)))scores.delete('智能体实践');
  if(scores.has('高效微调') && !/\bsft\b|supervised fine|监督微调/i.test(title))scores.delete('监督微调');
  if(!scores.size && /\b(?:ai|genai|intelligence)\b/i.test(title))scores.set('综合观察',1);
  const sorted=[...scores].sort((a,b)=>b[1]-a[1]);
  const result=sorted.filter(([name,score],i)=>!i||score>=Math.min(7,sorted[0][1])||(score>=3&&/训练|蒸馏|微调/.test(name)&&/training|distillation|fine.tuning/i.test(title))).slice(0,4).map(([label])=>label);
  if(!result.some(t=>labels.includes(t)))result.push('其他动态');
  cache.set(u,result);
  return result;
}
export function matches(u:CreatorUpdate,label:string) {
  const area=areas.find(a=>a.name===label);
  return area?area.topics.some(([t])=>subjects(u).includes(t)):subjects(u).includes(label)||(!labels.includes(label)&&u.analysis?.category===label);
}
export function subjectText(u:CreatorUpdate) {
  return [...subjects(u),...areas.filter(a=>matches(u,a.name)).map(a=>a.name)].join(' ');
}
