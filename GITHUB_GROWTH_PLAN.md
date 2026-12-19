# 孔爱 · AI观测站 — GitHub 增长运营方案

> 目标：90 天内从 0 → 100 Star，建立可持续的自然增长通道。
> 本方案只针对 GitHub 仓库与开源社区，**不含官网改动**。

---

## 一、现状基线（2026-12-20 实测）

| 项目 | 现状 |
| --- | --- |
| 仓库 | `kongshipinpai/kongai-trending`，单提交，main 分支 |
| Star / Fork / Watcher | 0 / 0 / 0 |
| Description | 已改为价值导向文案 |
| Topics | 20 个（上限） |
| README | 六语，已重写为高转化结构（Hero / 对比表 / 场景 / 截图 / 路线图 / CTA） |
| Social Preview | 已通过网页后台上传到 Settings，线上 `og:image` 实测 1280×640，像素与本地图逐点一致 |
| Demo GIF | `screenshots/demo.gif`，960×600 / 10 帧 / 11.2 秒，六语 README 首屏已插入 |
| Release | v1.0.0，正文已重写为营销化版本，含 SHA、直链、源码运行 |
| Discussions | 5 个首帖：欢迎 / 路线图 / 功能建议 / 晒成果 / FAQ |
| License | 自定义非商用许可，GitHub 显示 `NOASSERTION`（README 已强说明） |

**核心判断**：项目「功能全」但「曝光为零」。当前瓶颈不是产品，是**发现性（discoverability）**和**首屏转化（conversion）**。

---

## 二、增长模型

开源项目涨星是两阶段游戏：

1. **0 → 100 Star：人工冷启动**。没有人会凭空发现你，必须把链接递到目标用户面前。
2. **100 Star 之后：自然增长**。搜索、推荐、Awesome Lists、口碑开始接力，重点是内容资产与留存。

因此节奏是：**先铺首屏 → 再人工递链接 → 再沉淀内容 → 最后做互推与里程碑**。

---

## 三、第一阶段：首屏转化（已完成）

- [x] README 一句话价值主张 + 三个使用场景 + 痛点对比表
- [x] 四张实拍截图 + 可点击放大
- [x] 3 分钟 Quick Start + 免费无注册声明
- [x] Roadmap / Contributing / Star CTA
- [x] 六语 README 全部同步 Hero、下载 CTA、路线图锚点
- [x] Description / 20 Topics / Release 正文优化
- [x] 5 个 Discussions 首帖建立社区入口
- [x] Social Preview 图已上传 Settings 并生效（Web 后台上传，无 REST 接口）
- [x] 录制 `screenshots/demo.gif`：全站总榜滚动 → 每日新上架 → 搜索 → 详情 → 六语切换，六语 README 首屏已插入
- [x] 各平台发布文案一键复制版 `COMMUNITY_POSTS.md`（私信 / 掘金 / V2EX / SegmentFault / 知乎 / Show HN / Dev.to / Reddit / Product Hunt / Awesome Lists / 朋友圈公众号）
- [x] 每周「本周新上架精选」Discussion 示例帖（#7，用真实 `created:>=近7天` 数据）

---

## 四、第二阶段：人工冷启动（0 → 100 Star）

> 所有平台文案已写成**完整成文**的 `COMMUNITY_POSTS.md`，复制后按平台语气微调即可发布。下面表格只列发布节奏与标题。

### 4.1 第一周：私人网络（目标 20~30 Star）

给 30~50 个真实认识的人发**个性化**消息，不要群发。模板：

> 我做了个本地运行的 GitHub 项目发现工具，把 26 个分类、每榜 1 万条开源项目整理成可筛选、可对比、可离线看的桌面工作台，六语种，免费无注册。
> 如果你平时也要找开源项目，能不能帮我点个 Star 支持一下？链接：https://github.com/kongshipinpai/kongai-trending

要点：
- 说明「为什么对他有用」，而不是「请支持我」
- 只请求 Star，不要求转发
- 收到反馈后 24 小时内回复，并邀请进 Discussions

### 4.2 第二周：中文技术社区（目标 30~50 Star）

| 平台 | 标题 | 要点 |
| --- | --- | --- |
| 掘金 | 我做了一个本地运行的 GitHub 开源项目决策工作台，附 26 分类 × 7 榜数据 | 痛点开头 + 截图 + 功能清单 + 链接 |
| SegmentFault | 不止 Trending：如何把 GitHub 15,000+ 项目变成一张可筛选的决策地图 | 偏技术，讲 Trending 开源榜单实现、Archive WatchEvent、缓存、下载器 |
| V2EX | 分享一个自己做的开源项目发现工具：全站总榜 + 26 分类 × 7 榜 | 简短、真诚、不吹 |
| 知乎 | 有没有比 GitHub Trending 更适合做技术选型的工具？ | 回答式，不硬广 |
| 微信公众号 / 朋友圈 | 同上 | 带二维码图 |

### 4.3 第三周：英文社区（目标 30~50 Star）

**Show HN** 标题：

> Show HN: KongAI Trending – a local, six-language workbench to discover 15,000+ open-source projects

首条评论（自己发，置顶）：

> Hi HN — I built this because GitHub Trending only shows 25 repos a day and I kept losing good projects.
>
> KongAI Trending is a local desktop app that organizes 15,000+ GitHub projects into an all-projects board plus 26 categories × 7 rankings (10,000 rows each). It supports six languages, works offline from cache, uses real daily/weekly/monthly gains from the open-source GitHub Trending API plus GitHub Archive `WatchEvent`, and has a built-in downloader that prefers Release installers over source zips.
>
> Free, no signup, no license key. Windows installer and source available here: https://github.com/kongshipinpai/kongai-trending
>
> Happy to answer questions about the data pipeline, the downloader, or the six-language design.

**Dev.to / Hashnode / Medium** 标题：

> I Built a Local Workbench to Find Open-Source Projects Before They Trend

正文结构：痛点 → 方案 → 三个使用场景 → 技术细节（Trending 开源 API / Archive / 缓存 / 下载器）→ 截图 → 链接 → 请求反馈。

标签：`#showdev` `#opensource` `#github` `#devtools` `#productivity`

**Reddit**（r/opensource、r/github、r/编程相关）：标题短、第一评论讲清楚「为什么不同于 Trending」，避免直接扔链接。

### 4.4 第四周：目录与清单（长尾流量）

- **Awesome Lists**：搜 `awesome-github-tools` / `awesome-open-source-tools` / `awesome-developer-tools`，按贡献指南提 PR，只加一行，写清楚一句价值。
- **GitHub20K**：提交项目，争取被收录进每日推荐。
- **Console.dev**：提交开发者工具简报。
- **Product Hunt**：标题 `KongAI Trending — 开源项目决策工作台`，配 Social Preview 图与 GIF。
- **Star-History / OSS Insight**：生成 star 曲线图，用于里程碑庆祝贴。

---

## 五、第二阶段：留存与放大（100 → 500 Star）

- **里程碑庆祝**：每 100 Star 发一条 Discussion + 社媒帖，附 star 曲线图，感谢前 10 位贡献者。
- **Show & Tell 循环**：鼓励用户在 Discussions 晒发现，每月精选整理进 README「社区精选」。
- **KOL / 播客**：找 3~5 位做开源工具测评的博主，提供安装包 + 一句话卖点，不付费硬广。
- **互推**：给 5 个相似项目提实质性的issue/PR改进建议，再友好请求互推；推广别人的项目， reciprocity 是最有效的增长。
- **内容矩阵**：把「四段式解读」「真实涨星口径」「内置下载器」做成独立文章，标题带搜索词。
- **文档 SEO**：README 标题、Description、Topics 已覆盖 `github trending`、`open source discovery`、`developer tools` 等关键词。

---

## 六、待制作素材（影响转化最大）

### 6.1 GIF / 短视频 demo（已完成）

README 首屏已插入 `screenshots/demo.gif`（960×600，10 帧，11.2 秒，1.4 MB），六语 README 同步。录制路径：

1. 打开软件 → 全站总榜分段滚动（3 帧）
2. 切到「每日新上架」→ 展示真实创建日期抓取（2 帧）
3. 搜索 `openai` → 展示全站搜索（1 帧）
4. 点进详情 → 六语种解读弹窗（1 帧）
5. 切英文 → 切日文 → 界面同步变化（2 帧）

原始帧由 Playwright 对本地服务真实操作截取，PIL 合成 GIF；生成脚本不入库。

### 6.2 Social Preview 上传（已完成）

无公开 REST 接口，已用 GitHub 账号登录网页后台完成：
**Settings → General → Social preview → Upload new image** → 选 `screenshots/social-preview-1280x640.png`。

线上验证：
```text
og:image = https://repository-images.githubusercontent.com/1503294427/b3999c06-0231-47db-b9b5-cbb9f59ffbba
尺寸 1280×640 RGB，与本地图三点像素采样完全一致
(10,10) (85,163,233) / (640,320) (238,243,248) / (1200,600) (218,151,202)
```

### 6.3 License 显示问题

GitHub 对自定义许可显示 `NOASSERTION`。README 已强说明「免费自用、禁止商用、借鉴需鸣谢并标注官网」。如需显示成标准 License，需要改成标准 SPDX 许可，会改变授权条款——**这一步需你确认再做**。

---

## 七、每周固定动作（30 分钟）

| 频率 | 动作 |
| --- | --- |
| 每天 | 回复所有 Issue / Discussion，24 小时内响应 |
| 每周一 | 发一条「本周新上架精选」Discussion |
| 每周三 | 产出一篇技术/使用场景文章，投 1 个平台 |
| 每周五 | 检查 Star / Fork / 流量来源，记录到表格 |
| 每月 | 里程碑贴 + 社区精选 + 路线图更新 |

---

## 八、指标看板

| 指标 | 当前 | 30 天 | 90 天 |
| --- | --- | --- | --- |
| Star | 0 | 50 | 100+ |
| Fork | 0 | 5 | 15 |
| Discussions 帖子 | 5（官方） | 20（含用户） | 50 |
| Release 下载 | — | 100 | 500 |
| 外部文章 | 0 | 5 | 15 |
| Awesome List 收录 | 0 | 1 | 3 |

---

## 九、执行边界

- 本轮只做 GitHub 仓库页、README、Discussions、Release 与运营文案。
- **官网未改动**，如需在官网加入口，需单独确认。
- 不刷 Star、不买 Star、不用机器人；所有增长来自真实曝光与内容。
- 发布文案可直接复制使用，但建议在各自平台按语气微调，避免完全一致被判定为垃圾信息。
