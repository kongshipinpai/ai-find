# 孔爱-AI观测站 · 站外发布文案（可直接复制）

> 三个渠道，按平台调性写好。发布前把仓库链接 `https://github.com/kongshipinpai/kongai-trending` 带上。
> 核心原则：讲「解决了什么问题」，不讲「我做了个软件」；文末自然带链接，不求 star。

---

## 一、Show HN（Hacker News，英文）

**标题（二选一）：**
```
Show HN: A desktop dashboard that tracks GitHub trends across 26 categories in real time
```
```
Show HN: KongAI Observatory – 6-language open-source radar with real star deltas, no API key needed
```

**正文：**
```
Hi HN,

I built a desktop app that answers one question I kept having: "what is actually
trending on GitHub right now, beyond the homepage?"

GitHub's own trending page only shows daily/weekly/monthly for a fixed set. I
wanted per-category rankings, real star deltas, and new-arrival detection —
without needing a GitHub token or hitting rate limits.

What it does:
- 26 topic categories x 7 boards (stars, downloads, rising, weekly, monthly,
  velocity, new arrivals), plus a cross-repo global board.
- Real star deltas from the open-source doforce/github-trending API (parses
  GitHub Trending "change"), with GitHub Archive WatchEvent as fallback.
  Estimated values are labeled as such — no silent fake numbers.
- 6 languages (zh/en/ja/ko/fr/ru), dark mode, compare, watchlist, alerts,
  CSV/JSON/PNG export, 10-minute auto refresh.
- Ships as a single Windows installer with an embedded local server — click
  and run, no Node or Python setup.

The interesting engineering bit: most "trending" apps just call the Search API
and show star counts. Here the weekly/monthly/rising deltas come from parsing
real Trending change data, and the download board uses Releases asset counts
(GitHub does not expose clone counts) with estimates clearly marked.

Repo: https://github.com/kongshipinpai/kongai-trending
Windows installer is in Releases.

It's a free tool, no account, no key. Feedback on the data sources or the
ranking methodology very welcome — I'm especially curious what other public
signals people use for "trending" beyond stars.
```

> 发布要点：Show HN 标题务必以 `Show HN:` 开头；发布后留守 2 小时回复评论，HN 的排名很吃早期互动。

---

## 二、V2EX（中文，技术向）

**节点：** 分享创造 / 程序员

**标题：**
```
分享一个自制的 GitHub 开源项目观测站：26 分类实时榜单 + 真实涨星数据
```

**正文：**
```
做了个桌面小工具，解决我自己一个需求：想看 GitHub 各个细分领域的实时热点，
但官方 Trending 只有日/周/月、分类不全，而且很多同类工具只是拿 Search API
的 star 数排序，看不到「今天真正涨了多少」。

核心实现：
- 涨星数据接的是 doforce/github-trending 这个开源项目的公开 API，它爬
  Trending 页面解析真实的 change（日/周/月涨星），沙盒里直连 Trending 页面
  不通，用这个源最稳；GitHub Archive 的 WatchEvent 做兜底。
- 估算值全部标注 estimated，不把推算数伪装成真实数——这个坑我踩过，
  之前下载榜被估算值淹没，真实 releases 数据反而排在后面。
- 26 分类 × 7 榜（星标/下载/飙升/周/月/黑马/新上架）+ 全站总榜，
  六语言、暗色模式、对比、收藏、提醒、CSV/JSON/图片导出。
- 打包成单个 Windows 安装包，内嵌本地服务，双击即用，不用装 Node/Python。

踩了个有意思的坑分享下：整轮抓取串行要 120 秒，但硬超时写了 90 秒，
每次都在写缓存前被掐断，表现就是「点更新没反应、时间始终不刷新」。
把超时提到 240 秒、下载量候选砍半加预算上限才修好。有做数据聚合的
同学可以留意这类超时 > 流水线的隐性 bug。

仓库：https://github.com/kongshipinpai/kongai-trending
免费工具，无需账号和 key，安装包在 Releases。

欢迎拍砖数据源和排序口径。
```

---

## 三、掘金（中文，技术文章向）

**标题：**
```
我怎么用开源 Trending API 做了一个实时 GitHub 榜单工具（附踩坑记录）
```

**正文（技术文章骨架，可直接展开）：**
```
## 缘起
想做一个能看到「细分领域今天真正在涨什么」的桌面工具。官方 Trending 分类少，
大部分同类产品只是 star 数排序，看不到增量。

## 数据源选型
- 真实涨星：doforce/github-trending（MIT）的公开 API，爬 Trending 页面解析
  change 字段，日/周/月三周期全有，不受 GitHub API 限流影响。
- 兜底：GitHub Archive 的 WatchEvent（过去 3h 真实 star 事件）。
- 下载量：GitHub 从不公开 clone 数，只能用 Releases 的 assets.download_count
  近似，其余基于星标/复刻/活跃度估算——关键是必须标注 estimated。

## 架构
Electron 主进程内嵌本地 HTTP 服务，双击即用；服务端 26 分类并行抓取 +
concurrency limiter 防限流；week/month/velocity 由 stars 现场派生，落盘只存
三榜，把 258MB 响应压到约 30MB。

## 踩坑（最值得看的部分）
1. 真实数据被估算淹没：下载榜排序必须优先 downloadsEstimated === false。
2. 超时 < 流水线：抓取串行 120s，硬超时 90s，每次写缓存前被掐断，
   表现是「更新了但数据没变」。修法：超时 240s + 前端轮询窗口更长 +
   非核心字段加预算上限。
3. 镜像池：单一直连 GitHub 慢，并发探测最快镜像 + 失败轮换。

## 结果
26 分类 × 7 榜，六语言，单文件安装包，10 分钟自动更新。

仓库：https://github.com/kongshipinpai/kongai-trending
```

> 掘金要点：发「技术复盘」而非「产品发布」，把踩坑部分写足，读者更买账；文末自然带仓库链接。

---

## 发布节奏建议

| 顺序 | 渠道 | 时机 | 目标 |
|---|---|---|---|
| 1 | Show HN | 工作日上午（美东） | 拿第一批海外开发者 star |
| 2 | V2EX | Show HN 后 1-2 天 | 中文技术圈精准用户 |
| 3 | 掘金 | V2EX 后 2-3 天 | 技术文章沉淀，长尾搜索流量 |

渠道之间错开，每个渠道发完观察 2 天数据（traffic/referrers）再发下一个，
才能看清哪个渠道有效。
