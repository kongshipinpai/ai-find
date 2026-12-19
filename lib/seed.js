'use strict';
/**
 * 孔爱-AI观测站 · 中文种子库
 * 按 GitHub full_name（小写）索引，覆盖各分类头部知名项目。
 * 联网时以实时数据为准，种子只负责把「中文名 / 十字介绍 / 详细中文介绍」补齐，
 * 未命中的项目由 lib/github.js 用翻译接口 + 中文模板兜底，保证全中文。
 */

// 十字介绍：严格控制在 10 个汉字左右（8-12 可接受），用于列表副标题。
// 详细中文介绍：3-5 句，讲清「是什么 / 能干什么 / 适合谁」。
const SEED = {
  // ===== 人工智能 / 大模型 =====
  'openai/whisper': { cn: '语音识别', intro: '开源语音转文字模型', detail: 'Whisper 是 OpenAI 开源的通用语音识别模型，支持多语种语音转写与翻译。它在大量音频数据上训练，具备较强的抗噪与口音适应能力。开发者可本地部署，用于字幕生成、会议记录、语音助手等场景。' },
  'openai/gpt-oss': { cn: '开放权重大模型', intro: '可本地部署的开放大模型', detail: 'gpt-oss 是 OpenAI 发布的开放权重大语言模型，允许开发者自行部署与微调。它兼顾推理能力与运行效率，适合希望在自有环境中使用大模型的团队。' },
  'huggingface/transformers': { cn: '模型工具库', intro: '主流深度学习模型库', detail: 'Transformers 是 Hugging Face 维护的深度学习模型库，覆盖文本、图像、音频等多模态任务。它提供统一的模型调用接口和海量预训练模型，是自然语言处理和人工智能开发的核心工具之一。' },
  'huggingface/diffusers': { cn: '扩散模型库', intro: '图像生成扩散模型库', detail: 'Diffusers 是 Hugging Face 出品的扩散模型工具库，支持文生图、图生图、图像修复等生成任务。它封装了主流扩散模型，让开发者用几行代码即可完成图像生成。' },
  'langchain-ai/langchain': { cn: '大模型应用框架', intro: '构建智能体应用的框架', detail: 'LangChain 是构建大模型应用的开源框架，提供链式调用、工具调用、记忆管理和智能体编排能力。它帮助开发者快速搭建检索增强、对话系统与自动化智能体。' },
  'langchain-ai/langgraph': { cn: '智能体编排', intro: '有状态智能体编排框架', detail: 'LangGraph 是面向复杂智能体的编排框架，支持有状态、多步骤的工作流与循环控制。它适合构建需要规划、反思和工具协作的高级智能体应用。' },
  'ollama/ollama': { cn: '本地大模型', intro: '一键本地运行大模型', detail: 'Ollama 让用户在个人电脑上一条命令运行大语言模型。它简化了模型下载、量化与推理部署，支持多种开源模型，是本地体验大模型的热门选择。' },
  'ggml-org/llama.cpp': { cn: '推理引擎', intro: '轻量级大模型推理引擎', detail: 'llama.cpp 是用 C/C++ 编写的大模型推理引擎，针对 CPU 与消费级硬件做了深度优化。它支持模型量化，能在普通电脑上高效运行大语言模型。' },
  'vllm-project/vllm': { cn: '高吞吐推理', intro: '高吞吐大模型推理框架', detail: 'vLLM 是面向高并发场景的大模型推理与服务框架，采用 PagedAttention 等技术显著提升吞吐。它适合搭建生产级大模型 API 服务。' },
  'microsoft/DeepSpeed': { cn: '训练加速', intro: '大模型训练加速库', detail: 'DeepSpeed 是微软开源的大模型训练与推理优化库，通过显存优化、并行策略和混合精度等技术降低训练门槛。它广泛应用于超大规模模型的训练。' },
  'facebookresearch/llama': { cn: '开源大模型', intro: 'Meta 开源大语言模型', detail: 'Llama 是 Meta 发布的大语言模型系列，以开放权重和良好性能著称。它推动了开源大模型生态的发展，被广泛用于研究与商业应用。' },
  'QwenLM/Qwen': { cn: '通义千问', intro: '阿里开源大模型系列', detail: '通义千问是阿里开源的大语言模型系列，覆盖不同参数规模与多模态版本。它在中文场景表现突出，支持长文本、代码生成与工具调用。' },
  'THUDM/ChatGLM': { cn: '智谱清言', intro: '清华开源对话大模型', detail: 'ChatGLM 是清华 KEG 实验室开源的对话大模型，支持中英双语，具备较好的对话与推理能力。它提供量化版本，便于在消费级显卡上部署。' },
  'deepseek-ai/DeepSeek-V3': { cn: '深度求索', intro: '高性能开源大模型', detail: 'DeepSeek-V3 是深度求索推出的大语言模型，以高性价比和强推理能力受到关注。它采用混合专家架构，在多项基准测试中表现优异。' },
  'mistralai/mistral-src': { cn: 'Mistral模型', intro: '高效开源大语言模型', detail: 'Mistral 是 Mistral AI 开源的高效大语言模型，参数规模适中但性能出色。它适合本地部署和对推理速度有要求的场景。' },
  'Stability-AI/stablediffusion': { cn: ' Stable扩散', intro: '经典文生图扩散模型', detail: 'Stable Diffusion 是经典的文本生成图像扩散模型，支持文生图、图生图与局部编辑。它推动了 AI 绘画的普及，拥有庞大的插件与模型生态。' },
  'comfyanonymous/ComfyUI': { cn: '节点绘图', intro: '节点式图像生成工具', detail: 'ComfyUI 是基于节点工作流的 AI 图像生成工具，用户可以自由组合模型与处理步骤。它灵活强大，深受进阶 AI 绘画用户喜爱。' },
  'AUTOMATIC1111/stable-diffusion-webui': { cn: '绘图界面', intro: '流行的绘图网页界面', detail: '这是 Stable Diffusion 最流行的网页交互界面之一，提供文生图、图生图、模型管理等丰富功能。它安装简便，是入门 AI 绘画的常用工具。' },
  'fooocus/fooocus': { cn: '简约绘图', intro: '免调参的绘图工具', detail: 'Fooocus 是一款强调开箱即用的 AI 绘画工具，自动优化生成参数，用户只需输入提示词即可获得高质量图像。它降低了 AI 绘画的使用门槛。' },
  'coqui-ai/TTS': { cn: '语音合成', intro: '多语种语音合成工具', detail: 'Coqui TTS 是开源的文本转语音工具，支持多语种与多种声码器。它适合构建语音助手、有声读物和配音等应用。' },

  // ===== 开发工具 =====
  'microsoft/vscode': { cn: '代码编辑器', intro: '主流开源代码编辑器', detail: 'Visual Studio Code 是微软开源的轻量级代码编辑器，支持多种编程语言、调试和扩展插件。它凭借丰富的生态和良好的性能，成为全球最受欢迎的开发工具之一。' },
  'neovim/neovim': { cn: '终端编辑器', intro: '现代化终端文本编辑器', detail: 'Neovim 是 Vim 的现代分支，提供更好的扩展性与异步能力。它深受开发者喜爱，适合在终端中高效编辑代码。' },
  'jetbrains/intellij-community': { cn: '集成开发环境', intro: '智能集成开发环境', detail: 'IntelliJ IDEA 社区版是 JetBrains 开源的集成开发环境，以强大的代码补全、重构和智能提示著称。它是 Java 及其他 JVM 语言开发的主流选择。' },
  'git/git': { cn: '版本控制', intro: '分布式版本控制系统', detail: 'Git 是全球最流行的分布式版本控制系统，由 Linus Torvalds 创建。它高效可靠，是现代软件开发协作的基础工具。' },
  'github/cli': { cn: '命令行工具', intro: 'GitHub 官方命令行工具', detail: 'GitHub CLI 把代码托管、问题管理和拉取请求等操作带进命令行。它能显著提升开发者在终端中的协作效率。' },
  'npm/cli': { cn: '包管理器', intro: 'Node.js 包管理器', detail: 'npm 是 Node.js 的默认包管理器，管理着全球最大的开源软件包生态。开发者用它安装、发布和管理 JavaScript 依赖。' },
  'pnpm/pnpm': { cn: '高效包管理', intro: '节省磁盘的包管理器', detail: 'pnpm 是高性能的 JavaScript 包管理器，通过内容寻址存储大幅节省磁盘空间并提升安装速度。它兼容 npm 生态，适合大型项目。' },
  'yarnpkg/yarn': { cn: '包管理器', intro: '快速可靠的包管理器', detail: 'Yarn 是 Facebook 推出的 JavaScript 包管理器，强调速度、安全与确定性。它曾是前端工程化的重要工具。' },
  'rust-lang/rust': { cn: '系统编程语言', intro: '安全高效的系统语言', detail: 'Rust 是一门注重安全与性能的系统编程语言，通过所有权机制在编译期消除大量内存错误。它被广泛用于系统软件、浏览器组件和基础设施。' },
  'golang/go': { cn: 'Go语言', intro: '简洁高效的编译语言', detail: 'Go 是 Google 开发的开源编程语言，语法简洁、编译快速，天生支持并发。它在云原生、后端服务和命令行工具领域广受欢迎。' },
  'python/cpython': { cn: 'Python语言', intro: '通用编程语言解释器', detail: 'CPython 是 Python 语言的官方参考实现，语法简洁易读，生态极其丰富。它广泛应用于数据分析、人工智能、Web 开发和自动化脚本。' },
  'typescript/typescript': { cn: '类型化脚本', intro: 'JavaScript 的超集语言', detail: 'TypeScript 是 JavaScript 的类型化超集，在编译期提供静态类型检查。它显著提升了大型前端项目的可维护性与开发体验。' },
  'docker/cli': { cn: '容器工具', intro: '容器命令行工具', detail: 'Docker CLI 是容器平台的命令行接口，用于构建、运行和管理容器。它推动了应用交付方式的变革，是 DevOps 的核心工具。' },
  'kubernetes/kubernetes': { cn: '容器编排', intro: '容器编排平台', detail: 'Kubernetes 是开源的容器编排平台，负责自动化部署、扩缩容和管理容器化应用。它是云原生基础设施的事实标准。' },
  'curl/curl': { cn: '网络传输', intro: '命令行网络传输工具', detail: 'curl 是强大的命令行网络请求工具，支持 HTTP、FTP 等多种协议。它几乎预装在所有系统中，是接口调试与数据传输的常备工具。' },

  // ===== Web 框架 =====
  'facebook/react': { cn: '界面框架', intro: '主流前端界面库', detail: 'React 是 Facebook 开源的前端界面库，采用组件化和虚拟 DOM 设计。它是全球使用最广泛的前端框架之一，生态庞大。' },
  'vuejs/core': { cn: '渐进式框架', intro: '渐进式前端框架', detail: 'Vue 是渐进式 JavaScript 框架，易于上手且功能强大。它以响应式数据绑定和单文件组件著称，在中前端广受欢迎。' },
  'angular/angular': { cn: '前端框架', intro: '企业级前端框架', detail: 'Angular 是 Google 维护的前端框架，提供完整的解决方案与强类型支持。它适合构建大型企业级单页应用。' },
  'sveltejs/svelte': { cn: '编译型框架', intro: '无虚拟DOM的前端框架', detail: 'Svelte 是编译型前端框架，在构建时把组件转换为高效原生代码，无需虚拟 DOM。它以体积小、性能好著称。' },
  'solidjs/solid': { cn: '响应式框架', intro: '细粒度响应式框架', detail: 'Solid 是采用细粒度响应式机制的前端框架，性能接近原生 JavaScript。它在保持 JSX 语法的同时提供出色的运行效率。' },
  'nodejs/node': { cn: '运行环境', intro: '服务端 JavaScript 运行环境', detail: 'Node.js 是基于 Chrome V8 的 JavaScript 运行环境，让 JavaScript 能在服务端运行。它支撑了庞大的后端与工具生态。' },
  'expressjs/express': { cn: '后端框架', intro: '简洁的 Node 后端框架', detail: 'Express 是 Node.js 最经典的 Web 框架，轻量灵活，中间件生态丰富。它适合快速搭建 Web 服务与 API。' },
  'nestjs/nest': { cn: '企业级后端', intro: '渐进式 Node 后端框架', detail: 'NestJS 是基于 TypeScript 的企业级 Node 框架，融合面向对象与函数式风格。它提供模块化架构，适合大型后端项目。' },
  'fastify/fastify': { cn: '高性能后端', intro: '高性能 Node Web 框架', detail: 'Fastify 是注重性能的 Node.js Web 框架，强调低开销与强校验。它适合构建高性能 API 服务。' },
  'django/django': { cn: 'Python后端', intro: '全能 Python Web 框架', detail: 'Django 是功能完备的 Python Web 框架，内置后台管理、ORM 和认证系统。它遵循约定优于配置，适合快速开发数据驱动网站。' },
  'pallets/flask': { cn: '轻量后端', intro: '轻量 Python Web 框架', detail: 'Flask 是轻量级 Python Web 框架，核心简洁、扩展灵活。它适合小型项目和微服务，也常用于教学。' },
  'fastapi/fastapi': { cn: '现代API框架', intro: '高性能 Python API 框架', detail: 'FastAPI 是现代 Python Web 框架，基于类型注解自动生成接口文档并具备高性能。它特别适合构建数据接口和机器学习服务。' },
  'spring-projects/spring-boot': { cn: 'Java后端', intro: 'Java 企业级开发框架', detail: 'Spring Boot 简化了 Spring 应用的配置与部署，快速搭建生产级 Java 服务。它是企业后端开发的主流选择。' },
  'rails/rails': { cn: 'Ruby后端', intro: '全栈 Web 应用框架', detail: 'Ruby on Rails 是强调约定优于配置的全栈框架，以开发效率著称。它深刻影响了现代 Web 开发范式。' },
  'laravel/laravel': { cn: 'PHP框架', intro: '优雅的 PHP Web 框架', detail: 'Laravel 是流行的 PHP Web 框架，语法优雅、生态完善。它提供 ORM、模板引擎等完整工具链，适合构建现代 Web 应用。' },

  // ===== 数据库 =====
  'postgres/postgres': { cn: '关系数据库', intro: '强大的开源关系数据库', detail: 'PostgreSQL 是功能强大的开源关系型数据库，支持事务、外键、JSON 与扩展。它以稳定和标准兼容著称，被广泛用于生产环境。' },
  'mysql/mysql-server': { cn: '关系数据库', intro: '流行的开源关系数据库', detail: 'MySQL 是全球最流行的开源关系型数据库之一，性能稳定、生态成熟。它广泛应用于 Web 应用和各类业务系统。' },
  'sqlite/sqlite': { cn: '嵌入式数据库', intro: '轻量级嵌入式数据库', detail: 'SQLite 是轻量级的嵌入式关系数据库，无需服务器即可运行。它被广泛应用于移动应用、浏览器和小型工具中。' },
  'mongodb/mongo': { cn: '文档数据库', intro: '主流文档型数据库', detail: 'MongoDB 是面向文档的 NoSQL 数据库，使用类 JSON 格式存储数据。它灵活可扩展，适合处理非结构化数据。' },
  'redis/redis': { cn: '内存数据库', intro: '高性能内存数据结构库', detail: 'Redis 是高性能的内存数据存储，支持字符串、列表、集合等多种数据结构。它常用于缓存、会话管理和消息队列。' },
  'clickhouse/clickhouse': { cn: '分析数据库', intro: '列式分析型数据库', detail: 'ClickHouse 是面向分析的列式数据库，查询速度快，适合海量数据分析与日志统计。它被广泛应用于实时报表场景。' },
  'duckdb/duckdb': { cn: '分析引擎', intro: '嵌入式分析数据库', detail: 'DuckDB 是嵌入式的分析型数据库，可在本地高效执行 SQL 分析。它适合数据探索和轻量级数据处理。' },
  'influxdata/influxdb': { cn: '时序数据库', intro: '时序数据专用数据库', detail: 'InfluxDB 是专门为时序数据设计的数据库，适合存储监控指标和物联网数据。它支持高效写入与时间范围查询。' },
  'elastic/elasticsearch': { cn: '搜索引擎', intro: '分布式搜索分析引擎', detail: 'Elasticsearch 是分布式搜索与分析引擎，基于 Lucene 构建。它广泛用于全文搜索、日志分析和数据可视化。' },
  'prisma/prisma': { cn: '数据库工具', intro: '现代数据库访问工具', detail: 'Prisma 是现代化的数据库访问层，提供类型安全的查询和直观的数据建模。它显著提升后端数据库开发体验。' },

  // ===== 安全 =====
  'aquasecurity/trivy': { cn: '漏洞扫描', intro: '容器与依赖漏洞扫描', detail: 'Trivy 是开源的漏洞扫描工具，可检测容器镜像、文件系统和依赖库的已知漏洞。它速度快、易于集成到流水线。' },
  'OWASP/zaproxy': { cn: 'Web安全扫描', intro: 'Web 应用安全扫描器', detail: 'OWASP ZAP 是流行的 Web 应用安全扫描工具，可自动发现常见漏洞。它适合安全测试人员和开发者做初步安全评估。' },
  'sqlmapproject/sqlmap': { cn: '注入检测', intro: '自动化 SQL 注入工具', detail: 'sqlmap 是知名的自动化 SQL 注入检测与利用工具，支持多种数据库。它被广泛用于授权范围内的安全测试。' },
  'nmap/nmap': { cn: '网络扫描', intro: '网络发现与安全审计', detail: 'Nmap 是经典的网络扫描与主机发现工具，可探测开放端口、服务与操作系统。它是网络安全审计的常备工具。' },
  'hashcat/hashcat': { cn: '密码恢复', intro: '高级密码恢复工具', detail: 'hashcat 是号称最快的密码恢复工具，支持多种哈希算法与攻击模式。它常用于授权场景下的密码强度评估。' },
  'MetasploitProject/metasploit-framework': { cn: '渗透框架', intro: '渗透测试利用框架', detail: 'Metasploit 是广泛使用的渗透测试框架，提供大量漏洞利用模块。它帮助安全人员在授权范围内验证漏洞风险。' },
  'gobuster/gobuster': { cn: '目录爆破', intro: '目录与文件探测工具', detail: 'gobuster 是用 Go 编写的目录和 DNS 爆破工具，速度快、并发高。它常用于发现 Web 服务器上隐藏的路径。' },
  'ffuf/ffuf': { cn: 'Web模糊测试', intro: '高性能 Web 模糊测试', detail: 'ffuf 是快速的 Web 模糊测试工具，可用于目录、参数和虚拟主机发现。它以高并发和灵活配置著称。' },

  // ===== 云原生/运维 =====
  'prometheus/prometheus': { cn: '监控告警', intro: '开源监控告警系统', detail: 'Prometheus 是开源的系统监控与告警平台，采用时序数据模型和拉取式采集。它是云原生可观测性的核心组件。' },
  'grafana/grafana': { cn: '可视化监控', intro: '监控数据可视化平台', detail: 'Grafana 是流行的监控可视化平台，支持对接多种数据源并制作仪表盘。它广泛用于展示指标、日志与告警。' },
  'ansible/ansible': { cn: '自动化运维', intro: 'IT 自动化运维工具', detail: 'Ansible 是简洁的 IT 自动化工具，无需在被控端安装客户端即可完成配置管理与任务编排。它常用于批量部署与运维。' },
  'terraform/terraform': { cn: '基础设施即代码', intro: '基础设施编排工具', detail: 'Terraform 是基础设施即代码工具，用声明式配置管理云资源。它支持多云环境，是 DevOps 的重要工具。' },
  'helm/helm': { cn: 'K8s包管理', intro: 'Kubernetes 包管理器', detail: 'Helm 是 Kubernetes 的包管理工具，通过 Chart 管理应用模板与发布。它简化了容器化应用在集群中的部署。' },
  'portainer/portainer': { cn: '容器管理', intro: '轻量容器管理界面', detail: 'Portainer 是轻量的容器管理可视化界面，支持 Docker 与 Kubernetes。它让容器运维更直观易用。' },

  // ===== 效率工具 =====
  'obsproject/obs-studio': { cn: '直播录屏', intro: '开源直播录屏软件', detail: 'OBS Studio 是免费的开源直播与录屏软件，支持场景切换、画面合成与多平台推流。它是主播和内容创作者的常用工具。' },
  'ffmpeg/ffmpeg': { cn: '音视频处理', intro: '音视频处理瑞士军刀', detail: 'FFmpeg 是强大的音视频处理工具集，支持转码、剪辑、推流等几乎所有多媒体操作。它被无数软件作为底层引擎。' },
  'gohugoio/hugo': { cn: '静态站点', intro: '高性能静态站点生成器', detail: 'Hugo 是用 Go 编写的静态站点生成器，构建速度极快。它适合搭建博客、文档站和企业官网。' },
  'hexojs/hexo': { cn: '博客框架', intro: '快速简洁的博客框架', detail: 'Hexo 是基于 Node.js 的静态博客框架，支持 Markdown 写作和丰富主题。它深受中文博主喜爱。' },
  'Jermolene/TiddlyWiki5': { cn: '个人知识库', intro: '单文件个人知识库', detail: 'TiddlyWiki 是独特的单文件非线性笔记本，所有内容都存在一个网页文件里。它适合构建灵活的知识管理系统。' },
  'appwrite/appwrite': { cn: '后端即服务', intro: '开源后端服务平台', detail: 'Appwrite 是开源的后端即服务平台，提供认证、数据库、存储等能力。它帮助开发者快速搭建应用后端。' },
  'supabase/supabase': { cn: '开源后端', intro: '开源 Firebase 替代', detail: 'Supabase 是开源的后端服务平台，基于 PostgreSQL 提供数据库、认证和存储。它是 Firebase 的热门开源替代方案。' },
  'n8n-io/n8n': { cn: '自动化工作流', intro: '可视化自动化工作流', detail: 'n8n 是可自托管的自动化工作流工具，通过节点连接各类应用与服务。它适合搭建无代码/低代码的业务流程自动化。' },

  // ===== 游戏 =====
  'godotengine/godot': { cn: '游戏引擎', intro: '开源跨平台游戏引擎', detail: 'Godot 是功能完整的开源游戏引擎，支持 2D 与 3D 开发，编辑器轻量易用。它是独立游戏开发者的热门选择。' },
  'Unity-Build-Support/Unity': { cn: '游戏引擎', intro: '主流商业游戏引擎', detail: 'Unity 是广泛使用的游戏引擎，拥有庞大的资源商店与社区。它适合从独立游戏到大型项目的开发。' },
  'minetest/minetest': { cn: '沙盒游戏', intro: '开源体素沙盒游戏', detail: 'Minetest 是开源的体素沙盒游戏引擎，玩家可以自由建造和探索。它支持高度自定义，社区模组丰富。' },
  'openttd/openttd': { cn: '模拟经营', intro: '开源运输模拟游戏', detail: 'OpenTTD 是经典的运输模拟经营游戏，玩家规划铁路、公路和航线。它开源免费，长期保持活跃更新。' },

  // ===== 数据可视化 / 其他 =====
  'apache/echarts': { cn: '图表库', intro: '强大的数据可视化图表库', detail: 'ECharts 是百度开源的图表库，支持多种图表类型与交互。它在中文数据大屏和分析系统中被广泛使用。' },
  'chartjs/Chart.js': { cn: '图表库', intro: '简洁的网页图表库', detail: 'Chart.js 是轻量易用的 JavaScript 图表库，提供常见图表类型。它适合在网页中快速加入数据可视化。' },
  'd3/d3': { cn: '可视化引擎', intro: '数据驱动文档库', detail: 'D3.js 是强大的数据可视化底层库，通过数据驱动 DOM 实现高度定制的图表。它灵活但学习曲线较陡。' },
  'plotly/plotly.py': { cn: '绘图库', intro: '交互式科学绘图库', detail: 'Plotly 是支持交互的 Python 绘图库，图表可在网页中缩放与查看。它广泛用于数据科学和报表。' },

  // ===== 2026 榜单头部新增（按真实抓取结果补齐中文，避免"英文名+敷衍介绍"）=====
  'affaan-m/ECC': { cn: '智能体框架', intro: '智能体性能优化框架', detail: 'ECC 是面向人工智能智能体的性能优化框架项目，帮助开发者提升智能体的运行效率与表现。它属于近期快速崛起的智能体基础设施类开源项目。' },
  'NousResearch/hermes-agent': { cn: '成长型智能体', intro: '可持续成长的智能体', detail: 'Hermes Agent 是 NousResearch 推出的智能体项目，强调随使用不断成长与适应能力。它面向希望构建长期可用智能体的开发者。' },
  'firecrawl/firecrawl': { cn: '网页抓取', intro: '网页转结构化数据', detail: 'Firecrawl 是把网站转换为大模型可用数据的抓取工具，提供干净的 Markdown 与结构化输出。它常用于为智能体和检索增强应用准备知识数据。' },
  'DietrichGebert/ponytail': { cn: '智能体增强', intro: '让智能体更聪明', detail: 'Ponytail 是一个让 AI 智能体更高效思考的辅助项目，主打轻量与实用。它属于近期热门的智能体增强类工具。' },
  'Graphify-Labs/graphify': { cn: '代码图谱', intro: '代码库转知识图谱', detail: 'Graphify 能把代码库及其文档转换为可查询的知识图谱，帮助开发者理解大型项目结构。它适合代码导航与智能体上下文构建。' },
  'tt-a1i/archify': { cn: '架构分析', intro: '代码架构可视化', detail: 'Archify 把想法、计划或代码库转换为清晰的架构视图，辅助理解与设计。它面向需要梳理复杂系统架构的团队。' },
  'Significant-Gravitas/AutoGPT': { cn: '自主智能体', intro: '自主任务执行智能体', detail: 'AutoGPT 是知名的自主智能体项目，能把目标拆解为连续任务并自动执行。它推动了智能体自主完成任务这一方向的发展。' },
  'f/prompts.chat': { cn: '提示词库', intro: '精选提示词合集', detail: 'Prompts.chat 是广受欢迎的 ChatGPT 提示词合集，收录大量实用提示模板。它适合提升与大模型交互的效果。' },
  'OpenHands/OpenHands': { cn: '开发智能体', intro: 'AI 驱动开发平台', detail: 'OpenHands 是 AI 驱动的开发平台，让智能体协助完成编码、调试与任务执行。它提供开放的智能体开发能力。' },
  'rtk-ai/rtk': { cn: '令牌优化', intro: '降低大模型调用成本', detail: 'RTK 是命令行代理工具，用于减少大模型调用的令牌消耗，从而降低成本。它适合高频使用 AI 编码助手的开发者。' },
  'puppeteer/puppeteer': { cn: '浏览器自动化', intro: '无头浏览器控制库', detail: 'Puppeteer 是 Google 出品的浏览器自动化库，通过代码控制无头 Chrome 完成网页操作。它广泛用于网页测试与数据采集。' },
  'flutter/flutter': { cn: '跨平台框架', intro: '一套代码多端运行', detail: 'Flutter 是 Google 的跨平台 UI 框架，用一套代码构建移动端、网页与桌面应用。它以高性能和一致体验著称。' },
  'expo/expo': { cn: '移动开发', intro: 'React Native 开发平台', detail: 'Expo 是围绕 React Native 的开发平台，简化移动应用的构建、调试与发布。它降低了跨平台移动开发门槛。' },
  'honojs/hono': { cn: '轻量Web框架', intro: '基于 Web 标准的框架', detail: 'Hono 是基于 Web 标准的轻量 Web 框架，运行快、体积小，支持多运行时。它适合构建边缘计算与 API 服务。' },
  'zeromicro/go-zero': { cn: '微服务框架', intro: '云原生 Go 微服务框架', detail: 'go-zero 是面向云原生的 Go 微服务框架，内置服务治理与代码生成。它适合构建高并发后端服务。' },
  'labstack/echo': { cn: '高性能框架', intro: '极简高性能 Web 框架', detail: 'Echo 是 Go 语言的高性能 Web 框架，设计简洁、路由高效。它适合构建 RESTful API 与 Web 服务。' },
  'yewstack/yew': { cn: 'Rust前端', intro: 'Rust 编写的前端框架', detail: 'Yew 是用 Rust 编写的前端框架，基于 WebAssembly 运行。它让 Rust 开发者能构建高性能网页应用。' },
  'netdata/netdata': { cn: '全栈监控', intro: '实时监控与可观测', detail: 'Netdata 是全栈可观测性平台，免费开源，提供秒级指标采集与可视化。它适合服务器与应用的实时监控。' },
  'meilisearch/meilisearch': { cn: '搜索引擎', intro: '极速开源搜索引擎', detail: 'Meilisearch 是速度快、易用的开源搜索引擎，提供即时搜索与容错。它适合为应用加入全文检索。' },
  'etcd-io/etcd': { cn: '键值存储', intro: '分布式可靠键值存储', detail: 'etcd 是分布式键值存储，常用于服务发现与配置共享。它是 Kubernetes 等系统的重要组件。' },
  'dbeaver/dbeaver': { cn: '数据库工具', intro: '通用数据库管理工具', detail: 'DBeaver 是免费通用的数据库管理与 SQL 开发工具，支持多种数据库。它是开发者常用的数据库客户端。' },
  'ClickHouse/ClickHouse': { cn: '分析数据库', intro: '实时分析列式数据库', detail: 'ClickHouse 是面向实时分析的列式数据库，查询性能极强。它广泛用于日志分析与大数据报表。' },
  'metabase/metabase': { cn: '商业智能', intro: '易用的开源 BI 工具', detail: 'Metabase 是开源商业智能工具，让团队无需写 SQL 也能查询与可视化数据。它适合搭建内部数据分析看板。' },
  'apache/superset': { cn: '数据探索', intro: '现代数据探索平台', detail: 'Apache Superset 是开源的数据探索与可视化平台，提供丰富的图表与仪表盘。它适合企业级数据分析。' },
  'morluto/rea': { cn: '逆向工程', intro: '逆向分析与重构工具', detail: 'Rea 是面向逆向工程的项目，帮助分析软件内部结构与行为。它属于安全研究与代码分析类工具。' },
  'trimstray/the-book-of-secret-knowledge': { cn: '知识清单', intro: '安全与运维知识合集', detail: '这是一份广受好评的精选清单，汇总安全、运维与命令行的实用资源。它适合开发者查阅与学习。' },
  'Hack-with-Github/Awesome-Hacking': { cn: '黑客资源', intro: '安全学习资源合集', detail: 'Awesome Hacking 汇总大量安全学习资料与工具。它适合网络安全爱好者系统学习。' },
  'swisskyrepo/PayloadsAllTheThings': { cn: '载荷手册', intro: '安全测试载荷手册', detail: 'PayloadsAllTheThings 汇总各类安全测试载荷与绕过技巧。它是渗透测试人员的常用参考手册。' },
  'caddyserver/caddy': { cn: 'Web服务器', intro: '易用的现代 Web 服务器', detail: 'Caddy 是支持自动 HTTPS 的现代 Web 服务器，配置简单。它适合快速部署网站与反向代理。' },
  'usestrix/strix': { cn: '渗透测试', intro: '开源 AI 渗透测试工具', detail: 'Strix 是开源的 AI 渗透测试工具，能自动发现与验证漏洞。它代表了 AI 驱动安全测试的方向。' },
  'KeygraphHQ/shannon': { cn: 'AI渗透', intro: '白盒 AI 渗透工具', detail: 'Shannon 是面向 Web 应用的 AI 渗透工具，强调有证据才报告漏洞。它适合安全团队做自动化验证。' },
  'bregman-arie/devops-exercises': { cn: '运维题库', intro: '运维面试练习合集', detail: 'DevOps Exercises 汇总运维、SRE 与云计算的练习题与知识点。它适合学习与面试准备。' },
  'traefik/traefik': { cn: '应用代理', intro: '云原生应用代理', detail: 'Traefik 是云原生应用代理，能自动发现服务并配置路由。它广泛用于容器与微服务环境。' },
  'minio/minio': { cn: '对象存储', intro: '高性能对象存储', detail: 'MinIO 是兼容 S3 协议的高性能对象存储，适合自建存储服务。它常用于数据湖与备份场景。' },
  'gogs/gogs': { cn: '自建代码托管', intro: '轻量自助 Git 服务', detail: 'Gogs 是轻量易搭建的自建 Git 代码托管服务。它适合小团队自建代码仓库。' },
  'GitHubDaily/GitHubDaily': { cn: '开源日报', intro: '优质开源项目分享', detail: 'GitHubDaily 坚持分享高质量、有趣实用的开源项目与教程。它适合开发者每日发现好项目。' },
  'ohmyzsh/ohmyzsh': { cn: '终端增强', intro: '社区驱动终端框架', detail: 'Oh My Zsh 是社区驱动的 Zsh 配置框架，提供大量插件与主题。它显著提升终端使用体验。' },
  'excalidraw/excalidraw': { cn: '手绘白板', intro: '在线手绘白板工具', detail: 'Excalidraw 是开源的手绘风格白板工具，适合画流程图与草图。它支持多人协作与本地使用。' },
  'ayghri/i-have-adhd': { cn: '智能体辅助', intro: '防止智能体跑偏', detail: '该项目用于帮助编码智能体保持专注、避免偏离任务。它属于智能体行为辅助类工具。' },
  'files-community/Files': { cn: '文件管理', intro: '现代文件管理器', detail: 'Files 是现代化的 Windows 文件管理器，界面清爽、功能实用。它适合替代系统自带文件管理器。' },
  'sxyazi/yazi': { cn: '终端文件管理', intro: '极速终端文件管理器', detail: 'Yazi 是速度极快的终端文件管理器，支持预览与批量操作。它深受终端用户喜爱。' },
  'ShareX/ShareX': { cn: '截图工具', intro: '开源截图录屏工具', detail: 'ShareX 是功能强大的开源截图与录屏工具，支持标注与上传。它是 Windows 上流行的截图软件。' },
  'ocornut/imgui': { cn: '图形界面库', intro: '轻量即时模式界面库', detail: 'Dear ImGui 是即时模式的图形界面库，轻量且易于集成。它广泛用于游戏与工具开发。' },
  'bevyengine/bevy': { cn: '游戏引擎', intro: '数据驱动游戏引擎', detail: 'Bevy 是 Rust 编写的数据驱动游戏引擎，设计简洁、易于上手。它适合用 Rust 开发游戏。' },
  'raysan5/raylib': { cn: '游戏库', intro: '简单易用的游戏库', detail: 'raylib 是简单易用的游戏开发库，适合初学者与快速原型。它跨平台且依赖少。' },
  '4ian/GDevelop': { cn: '无代码游戏', intro: '跨平台游戏开发工具', detail: 'GDevelop 是无代码的跨平台游戏开发工具，无需编程即可制作 2D/3D 游戏。它适合教育与独立开发者。' },
  'BabylonJS/Babylon.js': { cn: '3D引擎', intro: '强大网页 3D 引擎', detail: 'Babylon.js 是功能强大的网页 3D 引擎，支持物理、动画与 VR。它适合在浏览器构建 3D 应用。' },
  'libgdx/libgdx': { cn: '游戏框架', intro: '跨平台游戏开发框架', detail: 'libGDX 是 Java 编写的跨平台游戏框架，支持桌面、移动与网页。它是 Java 游戏开发的常用选择。' },
  'leereilly/games': { cn: '游戏资源', intro: '开源游戏资源清单', detail: '这是一份开源游戏与资源的精选清单，收录大量可玩游戏与素材。它适合寻找开源游戏。' },
  'cathrynlavery/diagram-design': { cn: '图表设计', intro: '专业图表设计资源', detail: '该项目整理专业的图表设计方法与实践。它适合提升数据可视化的设计质量。' },
  'pixijs/pixijs': { cn: '2D渲染', intro: '高性能 2D 渲染引擎', detail: 'PixiJS 是高性能的 2D 渲染引擎，基于 WebGL。它适合构建交互性强的网页图形应用。' },
  'langgenius/dify': { cn: '智能体平台', intro: '开源大模型应用平台', detail: 'Dify 是开源的大模型应用开发平台，提供可视化编排、提示词管理与智能体构建。它让开发者快速搭建 AI 应用。' },
  'open-webui/open-webui': { cn: '模型界面', intro: '自托管大模型网页界面', detail: 'Open WebUI 是可自托管的大模型网页界面，支持多种模型后端与对话管理。它提供接近商业产品的使用体验。' },
  'browser-use/browser-use': { cn: '浏览器智能体', intro: '让 AI 操控浏览器', detail: 'Browser Use 让大模型能够操控浏览器完成网页任务，如填写表单与信息检索。它是智能体自动化的重要工具。' },
  'unclecode/crawl4ai': { cn: '智能爬虫', intro: '面向大模型的爬虫', detail: 'Crawl4AI 是专为大模型设计的网页爬取工具，输出适合智能体使用的结构化内容。它常用于知识库构建。' },
  'hiyouga/LlamaFactory': { cn: '模型微调', intro: '统一的大模型微调框架', detail: 'LlamaFactory 是整合多种微调方法的框架，支持众多开源模型。它简化了大模型微调流程，深受中文开发者欢迎。' },
  'unslothai/unsloth': { cn: '高效微调', intro: '快速大模型微调', detail: 'Unsloth 是大模型微调加速工具，显著降低显存占用并提升训练速度。它让消费级显卡也能微调大模型。' },
  'datawhalechina/hello-agents': { cn: '智能体教程', intro: '从零构建智能体教程', detail: 'Hello Agents 是 Datawhale 出品的智能体学习教程，系统讲解智能体原理与实践。它适合入门大模型智能体开发。' },
  'rasbt/LLMs-from-scratch': { cn: '模型教程', intro: '从零实现大模型', detail: '这是从零实现大语言模型的经典教程，通过代码讲透模型原理。它适合想深入理解大模型的学习者。' },
  'bytedance/deer-flow': { cn: '深度研究', intro: 'AI 深度研究框架', detail: 'DeerFlow 是字节跳动开源的 AI 深度研究框架，能自动检索、分析并生成研究报告。它是多智能体协作研究工具。' },
  'mlabonne/llm-course': { cn: '大模型课程', intro: '大模型学习路线', detail: 'LLM Course 是系统化的大模型学习路线图，涵盖基础、训练与应用。它适合自学者规划学习路径。' },
  'harry0703/MoneyPrinterTurbo': { cn: '短视频生成', intro: 'AI 短视频自动生成', detail: 'MoneyPrinterTurbo 能利用大模型一键生成短视频，包括文案、配音与字幕。它适合内容创作者批量生产视频。' },
  'TauricResearch/TradingAgents': { cn: '交易智能体', intro: '多智能体交易框架', detail: 'TradingAgents 是多智能体协作的金融交易框架，模拟分析师团队进行决策。它用于研究与策略探索。' },
  'blader/humanizer': { cn: '文本优化', intro: '让 AI 文本更自然', detail: 'Humanizer 用于把 AI 生成的文本改写得更自然、更像人写的。它适合提升文案质量。' },
  'paperclipai/paperclip': { cn: 'AI助手', intro: '开源 AI 助手', detail: 'Paperclip 是开源的个人 AI 助手项目，帮助处理日常任务与信息。它属于个人生产力工具。' },
  'Ebony-Vinyl/dsh-our-free-model': { cn: '免费模型', intro: '免登录使用大模型', detail: '该项目提供免登录、免注册、无需 API Key 使用大模型的方式。它降低了普通用户使用大模型的门槛。' },
};

// 分类定义：id / 中文名 / GitHub 搜索主题词 / 图标 / 一句话说明
const CATEGORIES = [
  { id: 'ai',        name: '人工智能',   topics: ['artificial-intelligence'], icon: '🤖', desc: '大模型、智能体与AI应用' },
  { id: 'llm',       name: '大语言模型', topics: ['llm'],                 icon: '🧠', desc: '大模型训练、微调与推理' },
  { id: 'ml',        name: '机器学习',   topics: ['machine-learning'],    icon: '📈', desc: '算法框架与训练工具' },
  { id: 'devtools',  name: '开发工具',   topics: ['developer-tools'],     icon: '🛠️', desc: '编辑器、命令行与效率工具' },
  { id: 'web',       name: 'Web框架',    topics: ['web-framework'],       icon: '🌐', desc: '前后端与全栈框架' },
  { id: 'frontend',  name: '前端界面',   topics: ['frontend'],            icon: '🎨', desc: '界面库与设计系统' },
  { id: 'database',  name: '数据库',     topics: ['database'],            icon: '🗄️', desc: '关系型、文档与分析数据库' },
  { id: 'security',  name: '网络安全',   topics: ['security'],            icon: '🔐', desc: '安全测试、扫描与防护' },
  { id: 'devops',    name: '云原生运维', topics: ['kubernetes'],          icon: '☁️', desc: '容器、监控与自动化运维' },
  { id: 'productivity', name: '效率工具', topics: ['productivity'],       icon: '⚡', desc: '自动化、笔记与知识管理' },
  { id: 'game',      name: '游戏开发',   topics: ['game-engine'],         icon: '🎮', desc: '引擎、沙盒与模拟游戏' },
  { id: 'viz',       name: '数据可视化', topics: ['data-visualization'],  icon: '📊', desc: '图表、大屏与可视化引擎' },
  { id: 'mobile',    name: '移动开发',   topics: ['android'],             icon: '📱', desc: '安卓与跨平台移动开发' },
  { id: 'desktop',   name: '桌面应用',   topics: ['desktop-app'],         icon: '🖥️', desc: '桌面程序与跨平台框架' },
  { id: 'robotics',  name: '机器人',     topics: ['robotics'],            icon: '🦾', desc: '机器人系统与仿真' },
  { id: 'blockchain',name: '区块链',     topics: ['blockchain'],          icon: '⛓️', desc: '公链、合约与去中心化应用' },
  { id: 'iot',       name: '物联网',     topics: ['iot'],                 icon: '🔌', desc: '嵌入式设备与智能家居' },
  { id: 'compiler',  name: '编译器语言', topics: ['compiler'],            icon: '⚙️', desc: '编程语言与编译工具' },
  { id: 'media',     name: '音视频',     topics: ['video'],               icon: '🎬', desc: '音视频处理与流媒体' },
  { id: 'image',     name: '图像处理',   topics: ['image-processing'],    icon: '🖼️', desc: '图片编辑与计算机视觉' },
  { id: 'testing',   name: '测试工具',   topics: ['testing'],             icon: '🧪', desc: '单元测试与自动化测试' },
  { id: 'search',    name: '搜索引擎',   topics: ['search-engine'],       icon: '🔍', desc: '全文检索与搜索服务' },
  { id: 'network',   name: '网络代理',   topics: ['proxy'],               icon: '🔗', desc: '代理、网关与网络工具' },
  { id: 'education', name: '教育学习',   topics: ['education'],           icon: '📚', desc: '编程教程与学习资源' },
  { id: 'awesome',   name: '资源合集',   topics: ['awesome-list'],        icon: '📋', desc: '精选资源与清单' },
  { id: 'browser',   name: '浏览器扩展', topics: ['browser-extension'],   icon: '🧩', desc: '浏览器插件与脚本' },
];

/** 分类多语种名称/简介：en/ko/ja/fr/ru，zh 沿用 name/desc。
 *  统一合并进 CATEGORIES，API 直接返回 nameEn/descEn 等平铺字段。 */
const CAT_I18N = {
  ai: {
    en: ['Artificial Intelligence', 'LLMs, agents & AI applications'],
    ko: ['인공지능', '대규모 언어 모델·에이전트·AI 애플리케이션'],
    ja: ['人工知能', '大規模言語モデル・エージェント・AIアプリ'],
    fr: ['Intelligence artificielle', 'Grands modèles, agents et applications IA'],
    ru: ['Искусственный интеллект', 'Большие языковые модели, агенты и ИИ-приложения'],
  },
  llm: {
    en: ['Large Language Models', 'Training, fine-tuning & inference'],
    ko: ['대규모 언어 모델', '학습·파인튜닝·추론'],
    ja: ['大規模言語モデル', '学習・微調整・推論'],
    fr: ['Grands modèles de langage', 'Entraînement, réglage fin et inférence'],
    ru: ['Большие языковые модели', 'Обучение, тонкая настройка и вывод'],
  },
  ml: {
    en: ['Machine Learning', 'Algorithms, frameworks & training tools'],
    ko: ['머신러닝', '알고리즘·프레임워크·학습 도구'],
    ja: ['機械学習', 'アルゴリズム・フレームワーク・学習ツール'],
    fr: ['Apprentissage automatique', 'Algorithmes, frameworks et outils d’entraînement'],
    ru: ['Машинное обучение', 'Алгоритмы, фреймворки и инструменты обучения'],
  },
  devtools: {
    en: ['Developer Tools', 'Editors, CLIs & productivity tools'],
    ko: ['개발 도구', '편집기·CLI·생산성 도구'],
    ja: ['開発ツール', 'エディタ・CLI・生産性ツール'],
    fr: ['Outils de développement', 'Éditeurs, CLI et outils de productivité'],
    ru: ['Инструменты разработчика', 'Редакторы, CLI и инструменты продуктивности'],
  },
  web: {
    en: ['Web Frameworks', 'Frontend, backend & full-stack frameworks'],
    ko: ['웹 프레임워크', '프론트엔드·백엔드·풀스택 프레임워크'],
    ja: ['Webフレームワーク', 'フロントエンド・バックエンド・フルスタック'],
    fr: ['Frameworks Web', 'Front-end, back-end et full-stack'],
    ru: ['Веб-фреймворки', 'Фронтенд, бэкенд и фулстек'],
  },
  frontend: {
    en: ['Frontend UI', 'UI libraries & design systems'],
    ko: ['프론트엔드 UI', 'UI 라이브러리·디자인 시스템'],
    ja: ['フロントエンド UI', 'UIライブラリ・デザインシステム'],
    fr: ['Interface front-end', 'Bibliothèques UI et systèmes de design'],
    ru: ['Фронтенд и интерфейсы', 'UI-библиотеки и дизайн-системы'],
  },
  database: {
    en: ['Databases', 'Relational, document & analytical databases'],
    ko: ['데이터베이스', '관계형·문서·분석 데이터베이스'],
    ja: ['データベース', 'リレーショナル・ドキュメント・分析DB'],
    fr: ['Bases de données', 'Bases relationnelles, documentaires et analytiques'],
    ru: ['Базы данных', 'Реляционные, документные и аналитические БД'],
  },
  security: {
    en: ['Cybersecurity', 'Security testing, scanning & defense'],
    ko: ['사이버보안', '보안 테스트·스캔·방어'],
    ja: ['サイバーセキュリティ', 'セキュリティテスト・スキャン・防御'],
    fr: ['Cybersécurité', 'Tests de sécurité, analyse et défense'],
    ru: ['Кибербезопасность', 'Тестирование безопасности, сканирование и защита'],
  },
  devops: {
    en: ['Cloud Native & DevOps', 'Containers, monitoring & automation'],
    ko: ['클라우드 네이티브·데옵스', '컨테이너·모니터링·자동화'],
    ja: ['クラウドネイティブ・DevOps', 'コンテナ・監視・自動化'],
    fr: ['Cloud native et DevOps', 'Conteneurs, supervision et automatisation'],
    ru: ['Cloud Native и DevOps', 'Контейнеры, мониторинг и автоматизация'],
  },
  productivity: {
    en: ['Productivity', 'Automation, notes & knowledge management'],
    ko: ['생산성 도구', '자동화·노트·지식 관리'],
    ja: ['生産性ツール', '自動化・ノート・知識管理'],
    fr: ['Productivité', 'Automatisation, notes et gestion des connaissances'],
    ru: ['Инструменты продуктивности', 'Автоматизация, заметки и управление знаниями'],
  },
  game: {
    en: ['Game Development', 'Engines, sandboxes & simulation'],
    ko: ['게임 개발', '엔진·샌드박스·시뮬레이션'],
    ja: ['ゲーム開発', 'エンジン・サンドボックス・シミュレーション'],
    fr: ['Développement de jeux', 'Moteurs, bacs à sable et simulation'],
    ru: ['Разработка игр', 'Движки, песочницы и симуляция'],
  },
  viz: {
    en: ['Data Visualization', 'Charts, dashboards & visualization engines'],
    ko: ['데이터 시각화', '차트·대시보드·시각화 엔진'],
    ja: ['データ可視化', 'チャート・ダッシュボード・可視化エンジン'],
    fr: ['Visualisation de données', 'Graphiques, tableaux de bord et moteurs de visualisation'],
    ru: ['Визуализация данных', 'Графики, дашборды и движки визуализации'],
  },
  mobile: {
    en: ['Mobile Development', 'Android & cross-platform development'],
    ko: ['모바일 개발', '안드로이드·크로스플랫폼 개발'],
    ja: ['モバイル開発', 'Android・クロスプラットフォーム開発'],
    fr: ['Développement mobile', 'Android et développement multiplateforme'],
    ru: ['Мобильная разработка', 'Android и кроссплатформенная разработка'],
  },
  desktop: {
    en: ['Desktop Apps', 'Desktop apps & cross-platform frameworks'],
    ko: ['데스크톱 앱', '데스크톱·크로스플랫폼 프레임워크'],
    ja: ['デスクトップアプリ', 'デスクトップ・クロスプラットフォーム'],
    fr: ['Applications de bureau', 'Applications de bureau et frameworks multiplateformes'],
    ru: ['Десктопные приложения', 'Десктопные приложения и кроссплатформенные фреймворки'],
  },
  robotics: {
    en: ['Robotics', 'Robot systems & simulation'],
    ko: ['로보틱스', '로봇 시스템·시뮬레이션'],
    ja: ['ロボティクス', 'ロボットシステム・シミュレーション'],
    fr: ['Robotique', 'Systèmes robotiques et simulation'],
    ru: ['Робототехника', 'Робототехнические системы и моделирование'],
  },
  blockchain: {
    en: ['Blockchain', 'Public chains, contracts & dApps'],
    ko: ['블록체인', '퍼블릭체인·컨트랙트·dApp'],
    ja: ['ブロックチェーン', 'パブリックチェーン・コントラクト・dApp'],
    fr: ['Blockchain', 'Chaînes publiques, contrats et dApps'],
    ru: ['Блокчейн', 'Публичные цепочки, контракты и dApps'],
  },
  iot: {
    en: ['Internet of Things', 'Embedded devices & smart home'],
    ko: ['사물인터넷', '임베디드·스마트홈'],
    ja: ['IoT', '組み込みデバイス・スマートホーム'],
    fr: ['Internet des objets', 'Appareils embarqués et maison connectée'],
    ru: ['Интернет вещей', 'Встроенные устройства и умный дом'],
  },
  compiler: {
    en: ['Compilers & Languages', 'Programming languages & compilers'],
    ko: ['컴파일러·언어', '프로그래밍 언어·컴파일러'],
    ja: ['コンパイラ・言語', 'プログラミング言語・コンパイラ'],
    fr: ['Compilateurs et langages', 'Langages de programmation et compilateurs'],
    ru: ['Компиляторы и языки', 'Языки программирования и компиляторы'],
  },
  media: {
    en: ['Audio & Video', 'Media processing & streaming'],
    ko: ['오디오·비디오', '미디어 처리·스트리밍'],
    ja: ['音声・動画', 'メディア処理・ストリーミング'],
    fr: ['Audio et vidéo', 'Traitement média et streaming'],
    ru: ['Аудио и видео', 'Обработка медиа и стриминг'],
  },
  image: {
    en: ['Image Processing', 'Image editing & computer vision'],
    ko: ['이미지 처리', '이미지 편집·컴퓨터 비전'],
    ja: ['画像処理', '画像編集・コンピュータビジョン'],
    fr: ['Traitement d’images', 'Édition d’images et vision par ordinateur'],
    ru: ['Обработка изображений', 'Редактирование изображений и компьютерное зрение'],
  },
  testing: {
    en: ['Testing Tools', 'Unit & automated testing'],
    ko: ['테스트 도구', '단위·자동화 테스트'],
    ja: ['テストツール', '単体・自動化テスト'],
    fr: ['Outils de test', 'Tests unitaires et automatisés'],
    ru: ['Инструменты тестирования', 'Модульное и автоматизированное тестирование'],
  },
  search: {
    en: ['Search Engines', 'Full-text search & search services'],
    ko: ['검색 엔진', '전문검색·검색 서비스'],
    ja: ['検索エンジン', '全文検索・検索サービス'],
    fr: ['Moteurs de recherche', 'Recherche plein texte et services de recherche'],
    ru: ['Поисковые системы', 'Полнотекстовый поиск и поисковые сервисы'],
  },
  network: {
    en: ['Network & Proxy', 'Proxies, gateways & network tools'],
    ko: ['네트워크·프록시', '프록시·게이트웨이·네트워크 도구'],
    ja: ['ネットワーク・プロキシ', 'プロキシ・ゲートウェイ・ネットワークツール'],
    fr: ['Réseau et proxy', 'Proxys, passerelles et outils réseau'],
    ru: ['Сеть и прокси', 'Прокси, шлюзы и сетевые инструменты'],
  },
  education: {
    en: ['Education', 'Programming tutorials & learning resources'],
    ko: ['교육·학습', '코딩 튜토리얼·학습 자료'],
    ja: ['教育・学習', 'プログラミングチュートリアル・学習リソース'],
    fr: ['Éducation', 'Tutoriels de programmation et ressources'],
    ru: ['Образование', 'Учебники по программированию и ресурсы'],
  },
  awesome: {
    en: ['Awesome Lists', 'Curated resources & lists'],
    ko: ['Awesome 리스트', '큐레이션 리소스·목록'],
    ja: ['Awesome リスト', '厳選リソース・リスト'],
    fr: ['Listes Awesome', 'Ressources curatées et listes'],
    ru: ['Подборки Awesome', 'Подборки ресурсов и списки'],
  },
  browser: {
    en: ['Browser Extensions', 'Browser add-ons & userscripts'],
    ko: ['브라우저 확장', '브라우저 플러그인·스크립트'],
    ja: ['ブラウザ拡張', 'ブラウザプラグイン・スクリプト'],
    fr: ['Extensions de navigateur', 'Modules complémentaires et scripts'],
    ru: ['Расширения браузера', 'Дополнения и пользовательские скрипты'],
  },
};

// 合并到 CATEGORIES：name/desc 仍是中文兜底，新增 nameEn/descEn 等平铺字段
for (const c of CATEGORIES) {
  const tr = CAT_I18N[c.id] || {};
  for (const lang of ['en', 'ko', 'ja', 'fr', 'ru']) {
    const pair = Array.isArray(tr[lang]) ? tr[lang] : [];
    const cap = lang.charAt(0).toUpperCase() + lang.slice(1); // en->En, ko->Ko ...
    c['name' + cap] = String(pair[0] || c.name);
    c['desc' + cap] = String(pair[1] || c.desc);
  }
}

// 建立全小写索引，避免 key 含大写字母（如 ECC / ClickHouse）时命中失败
const LOWER_INDEX = {};
for (const k of Object.keys(SEED)) LOWER_INDEX[k.toLowerCase()] = SEED[k];

function lookup(fullName) {
  return LOWER_INDEX[String(fullName || '').toLowerCase()] || null;
}

module.exports = { SEED, CATEGORIES, lookup };
