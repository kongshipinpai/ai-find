# 孔爱 · AI观测站 — 各平台发布文案（一键复制版）

> 仓库：https://github.com/kongshipinpai/kongai-trending
> 每条都是**完整成文**，复制后按平台语气微调即可发布。

---

## 一、私人网络私信（发给 30~50 个真实认识的人）

### 中文版

> 哥们，我做了个本地运行的 GitHub 项目发现工具，把 26 个分类、每榜 1 万条开源项目整理成可筛选、可对比、可离线看的桌面工作台，六语种，免费无注册。
>
> 如果你平时也要找开源项目做选型，能不能帮我点个 Star 支持一下？链接：https://github.com/kongshipinpai/kongai-trending
>
> 用着有任何问题直接跟我说，我当天回。

### 英文版（发给海外朋友）

> Hey — I built a local desktop app that organizes 15,000+ GitHub projects into filterable, comparable, offline-ready workbench with six languages. Free, no signup.
>
> If you ever pick open-source libs for projects, could you drop a Star? https://github.com/kongshipinpai/kongai-trending
>
> Any feedback welcome, I reply within a day.

---

## 二、掘金

### 标题

我做了一个本地运行的 GitHub 开源项目决策工作台，附 26 分类 × 7 榜数据

### 正文

> GitHub Trending 每天只给你 25 个项目，看完就没了。想做技术选型的时候，还得自己去搜、去翻 Releases、去对比 star 曲线——一套流程下来，半天就没了。
>
> 我做了个桌面工具解决这个问题：**孔爱 · AI观测站（KongAI Trending）**。
>
> #### 它能干什么
>
> - **全站总榜**：15,000+ 个项目，每榜稳定 10,000 条，不是抽样预览
> - **26 个分类 × 7 个榜单**：星标榜、下载榜、飙升榜、新上架、周榜、月榜、黑马榜
> - **每日新上架**：按 GitHub `created:` 真实创建日期抓最近 7 天，比 Trending 早一步发现好项目
> - **真实涨星**：飙升/周/月榜抄 GitHub Trending 开源实现的 API，用 `change` 拿真实日/周/月新增星，Archive `WatchEvent` 兜底，不是估算
> - **六语种界面 + 六语种解读**：中 / 英 / 韩 / 日 / 法 / 俄，看不懂英文项目也能看懂
> - **内置极速下载器**：自动挑 Release 里的 Windows 安装包，不给源码 zip
> - **离线可用**：首次拉取后本地缓存，断网也能筛选对比
> - **导出与推送**：CSV / JSON / PNG 导出，Webhook 推飞书 / 钉钉 / Slack
>
> #### 技术实现
>
> - 榜单用 GitHub Search API，按分页拉满 10,000 条/榜
> - 涨星数据优先来自 GitHub Trending 开源实现 API 的真实 `change`，Archive `WatchEvent` 作 3 小时兜底窗口
> - 前端原生 JS，无框架依赖；Electron 打包 Windows 安装包
> - 10 分钟自动刷新，缓存 + 快照双层
>
> #### 截图
>
> ![主界面](https://raw.githubusercontent.com/kongshipinpai/kongai-trending/main/screenshots/01-main.png)
>
> #### 下载
>
> Windows 安装包：https://github.com/kongshipinpai/kongai-trending/releases
> 源码：https://github.com/kongshipinpai/kongai-trending
>
> 免费、无注册、无卡密。如果对你有用，点个 Star 支持一下 🙏

---

## 三、V2EX

### 标题

分享一个自己做的开源项目发现工具：全站总榜 + 26 分类 × 7 榜，免费无注册

### 正文

> 自己平时找开源项目做选型，总觉得 GitHub Trending 太短（一天 25 个），各种趋势网站又都是英文、条数受限、还要联网。
>
> 所以做了个本地桌面工具：孔爱 · AI观测站。
>
> - 全站总榜 15,000+ 项目，26 个分类，每榜 1 万条
> - 星标 / 下载 / 飙升 / 新上架 / 周 / 月 / 黑马 7 个榜单
> - 飙升/周/月榜用 GitHub Trending 开源实现真实 `change`，Archive 真实 `WatchEvent` 兜底
> - 六语种界面 + 六语种解读（中英韩日法俄）
> - 本地缓存，首次拉取后离线可看
> - 内置下载器，自动拿 Release 安装包，不给源码
> - CSV / JSON / PNG 导出 + 飞书 / 钉钉 / Slack Webhook
>
> Windows 安装包和源码都在：https://github.com/kongshipinpai/kongai-trending
>
> 免费无注册。欢迎提 issue，也欢迎 Star。

---

## 四、SegmentFault

### 标题

不止 Trending：如何把 GitHub 15,000+ 项目变成一张可筛选的决策地图

### 正文

> 这篇文章讲我怎么把 GitHub 的开源项目数据，变成一张可筛选、可对比、可离线查看的决策地图，以及中间踩的坑。
>
> #### 一、为什么要做
>
> GitHub Trending 只有日榜 25 条；各类趋势网站数据口径不透明、条数受限、全英文。做技术选型时，我需要的是：按分类/语言/许可证/更新时间四维筛选，并排对比两个候选，然后一键拿到安装包。
>
> #### 二、数据从哪来
>
> 1. **榜单**：GitHub Search API，分页拉满 10,000 条/榜，26 分类 × 7 榜
> 2. **新上架**：`created:>=近7天`，按仓库真实创建日期，不是"今天 star 最多"
> 3. **真实涨星**：GitHub Trending 开源实现（doforce/github-trending，MIT）的 `change`，GitHub Archive `data.githubarchive.org/YYYY-MM-DD-HH.json.gz`，聚合 `WatchEvent`。最新一小时归档常未生成，所以默认拉 3 小时兜底
> 4. **离线缓存**：首次拉取后落本地 JSON，断网可看
>
> #### 三、几个坑
>
> - 本机直连 GitHub Trending `socket hang up`，于是直接抄 doforce/github-trending 开源榜单实现（MIT）的公开 API，用 `change` 拿真实日/周/月增量；Archive 真实事件流作第二数据源
> - Search API 无令牌 403，加网页通道 `releases/latest` + `expanded_assets` 兜底
> - 安装包识别要 x64 优先，排除 arm64/aarch64/32 位
> - `slimBoards()` 一开始只下发星标榜，导致 week/month/velocity 拿不到，已修
>
> #### 四、产品形态
>
> 六语种界面 + 六语种四段式解读、本地缓存、内置下载器（优先 Release 安装包）、CSV/JSON/PNG 导出、Webhook 推送。
>
> 源码与安装包：https://github.com/kongshipinpai/kongai-trending

---

## 五、知乎（回答式）

### 问题

有没有比 GitHub Trending 更适合做技术选型的工具？

### 回答

> 有，推荐我自己做的 **孔爱 · AI观测站**（开源免费）。
>
> GitHub Trending 的问题是：只有日榜 25 条，看完就没了；想做选型还得自己去搜、翻 Releases、对比 star 曲线。
>
> 这个工具把 15,000+ 个项目整理成一张可筛选的决策地图：
>
> - 全站总榜 + 26 分类 × 7 榜，每榜 1 万条
> - 每日新上架按真实创建日期抓，比 Trending 早一步
> - 飙升/周/月榜用 GitHub Trending 开源实现真实 `change`，Archive 真实 `WatchEvent` 兜底
> - 六语种界面和解读，看不懂英文项目也能用
> - 本地缓存，断网可看
> - 内置下载器直接拿 Release 安装包，不给源码 zip
>
> Windows 安装包：https://github.com/kongshipinpai/kongai-trending/releases
>
> 免费无注册，欢迎 Star。

---

## 六、Show HN（英文）

### Title

Show HN: KongAI Trending – a local, six-language workbench to discover 15,000+ open-source projects

### First comment（自己发，置顶）

> Hi HN — I built this because GitHub Trending only shows 25 repos a day and I kept losing good projects.
>
> KongAI Trending is a local desktop app that organizes 15,000+ GitHub projects into an all-projects board plus 26 categories × 7 rankings (10,000 rows each). It supports six languages, works offline from cache, uses real daily/weekly/monthly gains from the open-source GitHub Trending API plus GitHub Archive `WatchEvent`, and has a built-in downloader that prefers Release installers over source zips.
>
> Free, no signup, no license key. Windows installer and source available here: https://github.com/kongshipinpai/kongai-trending
>
> Happy to answer questions about the data pipeline, the downloader, or the six-language design.

---

## 七、Dev.to / Hashnode / Medium（英文）

### Title

I Built a Local Workbench to Find Open-Source Projects Before They Trend

### Body

> GitHub Trending gives you 25 repos a day. That's it. If you're doing technical selection, you still have to search, dig through Releases, and compare star curves — half a day gone.
>
> So I built **KongAI Trending**, a local desktop workbench.
>
> #### Three scenarios
>
> 1. **Technical selection** — filter by category, language, license, update time, and domain tags. Compare two candidates side by side.
> 2. **Early discovery** — New Arrivals board uses GitHub `created:` date for the last 7 days. Daily / weekly / monthly boards use real `change` from the open-source GitHub Trending API, backed by GitHub Archive `WatchEvent`.
> 3. **Team intelligence** — desktop notifications + Feishu/DingTalk/Slack webhooks. Export CSV/JSON/PNG for weekly reports.
>
> #### Technical details
>
> - GitHub Search API, paginated to 10,000 rows per board
> - open-source GitHub Trending API `change` for real daily / weekly / monthly gains, with GitHub Archive `WatchEvent` as a 3-hour fallback
> - Native JS frontend, no framework; Electron packaging
> - 10-minute auto refresh with local cache
>
> #### Screenshots
>
> ![Main UI](https://raw.githubusercontent.com/kongshipinpai/kongai-trending/main/screenshots/01-main.png)
>
> #### Try it
>
> Windows installer + source: https://github.com/kongshipinpai/kongai-trending
>
> Free, no signup. Star if useful 🙏
>
> Tags: `#showdev` `#opensource` `#github` `#devtools` `#productivity`

---

## 八、Reddit（r/opensource、r/github）

### Title

I built a local tool that turns 15,000+ GitHub repos into a filterable decision map (six languages, offline)

### Body

> GitHub Trending only shows 25 repos daily. I wanted something for actual technical selection — filter by category/language/license, compare candidates side by side, work offline.
>
> KongAI Trending does that: all-projects board + 26 categories × 7 rankings (10k rows each), six-language UI and summaries, real daily / weekly / monthly gains from the open-source GitHub Trending API and GitHub Archive WatchEvent, built-in downloader that prefers Release installers over source zips.
>
> Free, no signup, Windows installer + source: https://github.com/kongshipinpai/kongai-trending
>
> Happy to answer questions.

---

## 九、Product Hunt

### Tagline

KongAI Trending — 开源项目决策工作台

### Description

> 把 GitHub 上 15,000+ 个开源项目，装进一台可离线、可筛选、可对比的本地工作台。
>
> - 全站总榜 + 26 分类 × 7 榜，每榜 1 万条
> - 六语种界面 + 六语种解读
> - Trending 开源实现真实涨星 + WatchEvent 真实事件数据
> - 内置下载器优先拿 Release 安装包
> - CSV / JSON / PNG 导出 + Webhook 推送
>
> 免费、无注册、Windows 安装包开箱即用。

### First comment

> Hey Product Hunt! I'm the maker of KongAI Trending. I built it because GitHub Trending only shows 25 repos a day and I kept losing good projects. Would love your feedback — especially on the data pipeline and the six-language design.

---

## 十、Awesome Lists PR

### 标题

Add KongAI Trending

### 正文

> - **Repo**: https://github.com/kongshipinpai/kongai-trending
> - **One-line**: A local, six-language workbench to discover and compare 15,000+ GitHub projects, with offline cache and real star gains from the open-source GitHub Trending API and GitHub Archive WatchEvent.
> - **Why fit**: Open-source project discovery / developer tools category. Free, no signup, Windows installer available.

---

## 十一、朋友圈 / 微信公众号

### 短版（朋友圈）

> 做了个本地运行的 GitHub 开源项目发现工具：26 分类 × 7 榜、每榜 1 万条、六语种、离线可看、内置下载器直接拿安装包。免费无注册。
>
> https://github.com/kongshipinpai/kongai-trending
>
> 点个 Star 就是最大支持 🙏

### 长版（公众号）

> **标题：我把 GitHub 上 15,000 个开源项目，装进了一台离线工作台**
>
> GitHub Trending 每天只给你 25 个项目。做技术选型时，这远远不够。
>
> 我做了个桌面工具：**孔爱 · AI观测站**。
>
> 它把 15,000+ 个项目整理成一张决策地图：全站总榜 + 26 分类 × 7 榜，每榜 1 万条；每日新上架按真实创建日期抓；飙升/周/月榜抄 GitHub Trending 开源实现 API，日/周/月真实 `change`，Archive `WatchEvent` 兜底；六语种界面 + 六语种解读；本地缓存断网可看；内置下载器自动挑 Release 安装包；支持 CSV / JSON / PNG 导出和飞书 / 钉钉 / Slack Webhook。
>
> 免费、无注册、无卡密。
>
> Windows 安装包：https://github.com/kongshipinpai/kongai-trending/releases
>
> 如果它帮你省下一次选型时间，点个 Star 就是最大的支持。
