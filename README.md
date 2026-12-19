# 孔爱 · AI观测站 (KongAI Trending)

<div align="center">

<img src="screenshots/avatar-200.png" alt="KongAI Trending" width="110" />

**把 GitHub 上 15,000+ 个开源项目，装进一台可离线、可筛选、可对比的本地工作台。**

[![License: 孔爱非商用许可](https://img.shields.io/badge/license-NonCommercial-ff69b4.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-0078D4.svg)](https://github.com/kongshipinpai/kongai-trending/releases)
[![Version](https://img.shields.io/badge/version-v1.0.0-ff69b4.svg)](https://github.com/kongshipinpai/kongai-trending/releases)
[![GitHub stars](https://img.shields.io/github/stars/kongshipinpai/kongai-trending?style=social)](https://github.com/kongshipinpai/kongai-trending/stargazers)
[![Downloads](https://img.shields.io/github/downloads/kongshipinpai/kongai-trending/total?style=flat-square)](https://github.com/kongshipinpai/kongai-trending/releases)

[中文](README.md) · [English](README.en.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [Русский](README.ru.md)

**· [📥 下载安装包](https://github.com/kongshipinpai/kongai-trending/releases) · [🗺️ 路线图](#-路线图-roadmap) · [🤝 参与贡献](#-参与贡献-contributing) · [💬 讨论区](https://github.com/kongshipinpai/kongai-trending/discussions) ·**

</div>

<div align="center">
  <img src="screenshots/demo.gif" alt="孔爱 · AI观测站动态演示" width="800" />
  <br/><sub>动态演示：全站总榜 → 每日新上架 → 全站搜索 → 项目详情 → 六语切换</sub>
</div>

> ⭐ 如果它帮你省下了一次选型的时间，点个 **Star** 就是对我们最大的支持。

---

## 🎯 30 秒看懂：为什么需要它

GitHub Trending 只给你「今天最热的 25 个项目」；**AI观测站给你一整张可以筛选、对比、收藏、离线查看、一键导出的开源项目决策地图**。

| 你遇到的问题 | 网页版趋势工具 | 孔爱 · AI观测站 |
| --- | --- | --- |
| 榜单太短，看不过来 | 只有日榜，条数受限 | 全站总榜 + 26 分类 × 7 榜，**每榜稳定 10,000 条** |
| 想找刚冒头的新项目 | 基本看不到 | 每日新上架榜，按真实创建日期抓最近 7 天 |
| 想知道谁在真涨星 | 只有当天增量 | 飙升榜 + 周 / 月榜 + 黑马榜 + 90 天 Star 趋势曲线 |
| 看不懂英文项目 | 全英文 | **六语种界面 + 六语种四段式解读**（中/英/韩/日/法/俄） |
| 担心刷星、僵尸仓 | 无提示 | 噪音过滤 + 健康度评分 + 最后更新 / issue / 归档状态 |
| 看中一个项目要装，还得找下载地址 | 自己翻 Releases | **内置极速下载器**，自动挑 Release 里的 Windows 安装包 |
| 没网就什么也干不了 | 必须联网 | 本地缓存，首次拉取后**离线可看** |
| 想把结果交给团队 | 截图复制 | CSV / JSON / PNG 导出 + Webhook 推送到飞书 / 钉钉 / Slack |

> 发行方：徐州孔氏品牌发展有限公司 · 孔爱软件品牌
> 官网：[kongai.kongshi.vip](https://kongai.kongshi.vip) · 孔氏总站：[kongshi.asia](https://kongshi.asia)

---

## 👥 三个典型场景

**1. 技术选型 —— 不再靠搜索引擎碰运气**
按分类、语言、许可证、更新时间、领域标签四维筛选，一眼看出项目的健康度与替代品；把两个候选并排对比指标，再决定是否引入。

**2. 追新 —— 比别人早一步发现好项目**
每日新上架榜按 GitHub `created:` 真实创建日期抓取，支持「最新上架 / 按星标」排序；黑马榜抓「要红未红」的项目，飙升 / 周 / 月榜抄 [doforce/github-trending](https://github.com/doforce/github-trending)（MIT）开源榜单实现，用 `change` 字段拿到真正的日 / 周 / 月新增星，GitHub Archive 真实 `WatchEvent` 作为第二数据源兜底。

**3. 团队情报 —— 把情报送进群**
上榜提醒支持桌面通知 + 飞书 / 钉钉 / Slack Webhook，项目冒头就推送；导出 CSV / JSON / PNG 直接进周报。

---

## 📸 界面实拍

| 主界面 · 分类星标榜 | 每日新上架 |
| --- | --- |
| [![主界面](screenshots/01-main.png)](screenshots/01-main.png) | [![每日新上架](screenshots/02-new-arrivals.png)](screenshots/02-new-arrivals.png) |

| 全站搜索 | 项目详情 |
| --- | --- |
| [![全站搜索](screenshots/03-search.png)](screenshots/03-search.png) | [![项目详情](screenshots/04-detail.png)](screenshots/04-detail.png) |

---

## ✨ 核心能力

### 📊 数据维度：全站总榜 + 26 分类 × 7 榜

- 🌐 **全站总榜** — 默认视图，跨全部分类合并去重后统一排名；星标 / 下载 / 飙升 / 周 / 月 / 黑马均支持全站口径
- ⭐ **星标榜** — GitHub 真实 Stargazers 数
- 📥 **下载榜** — Releases 附件下载数（真实抓取 + 明确标注「估算」）
- 🚀 **飙升榜** — 每日星标增量；第一优先 GitHub Trending 开源实现 API 的真实 `change`，其次 GitHub Archive 真实 `WatchEvent`（过去 3 小时）
- 🆕 **每日新上架** — 最近 7 天新建的高星项目，按真实创建日期抓取，支持「最新上架 / 按星标」排序
- 📅 **周榜 / 月榜** — GitHub Trending 开源实现 API 的 weekly / monthly 真实 `change`，缺失时回退本地历史快照 7 / 30 天增量
- 🐎 **黑马榜** — 按增长率排序，抓「要红未红」的项目

### 🔍 发现与筛选

- 全站搜索：中文名 / 原名 / 简介 / 标签 / 语言，跨分类跨榜单去重
- 四维筛选：语言 / 许可证 / 更新时间 / 领域标签
- 噪音过滤：5 条规则识别资源合集、疑似刷星、僵尸仓、归档项目
- 健康度：复刻星标比、最后更新、issue 数、归档状态
- 社区评价：关注数、fork 网络、替代品推荐

### ⚖️ 决策与留存

- ⚡ **内置极速下载** — 孔爱自研超快下载器内核，多线程加速 / 断点续传 / 完整性校验。优先获取项目 Release 里的 Windows 安装包（.exe / .msi / .zip，x64 优先）；项目没发布安装包才回退源码 zip
- 📈 **Star 趋势曲线** — 内置 SVG sparkline，基于本地滚动快照（最长 90 天）
- 🤖 **四段式解读** — 是什么 / 适合谁 / 上手门槛 / 风险提示，六种语言均按当前界面语言生成
- ⚖️ **项目对比** — 两项目并排比指标
- ⭐ **三级收藏** — 值得深入 / 可收藏 / 仅围观 + 稍后读
- 🔔 **上榜提醒** — 桌面通知 + 飞书 / 钉钉 / Slack Webhook 推送
- 🌙 暗色模式 · ⌨️ 快捷键 · ▦ 网格视图 · ⬇️ CSV / JSON / PNG 导出

### 🌍 国际化

界面支持 **中文 / English / 한국어 / 日本語 / Français / Русский** 六种语言，一键切换。切换后**整个界面同步**：导航栏、榜单名、筛选器、项目介绍、四段式解读、提示文案全部跟随当前语言（GitHub 原始英文名与中文名互为对照）。

### 🔄 实时性

- 榜单缓存 **10 分钟**自动刷新；实时热度后台 **10 分钟**刷新一次
- 新发布项目按 `created:>=近 7 天` 抓取，10 分钟内进榜
- 飙升 / 周 / 月榜抄 GitHub Trending 开源实现（MIT），用 `change` 字段拿真实增量；真实数据条目强制排在估算条目之前
- GitHub Archive 真实 `WatchEvent` 作为第二数据源，默认回看 3 小时兜底最新小时未归档

---

## 🚀 快速开始（3 分钟）

1. 打开 [Releases](https://github.com/kongshipinpai/kongai-trending/releases)，下载 Windows 安装包 `KongAI-Trending-Setup-v1.0.0.exe`（Gitee 发行版提供三分卷，见 Release 内合并说明）。
2. 双击安装，按向导选择目录。**无需注册、无需卡密、不设一机一码。**
3. 首次启动自动拉取 26 个分类的全球榜单，约 30~60 秒；随后读本地缓存秒开。
4. 数据超过 10 分钟会在后台静默刷新，也可点右上角「立即更新」手动刷新。
5. 软件内置本地服务（`127.0.0.1:18788`），端口被占用会自动顺延，无需手动配置。

**完全免费 · 无注册 · 无卡密 · 无内购 · 打赏纯属自愿。**

---

## ⚙️ 设置说明

左侧「⚙ 设置」里可以配置三项：

- **下载保存路径** — 选择或填写下载文件保存目录，留空使用默认「下载/孔爱观测站下载」。
- **GitHub 个人访问令牌（PAT）** — 可选。填写后提高接口配额与更新速度，只保存在本机 `data/token.txt`。
- **Webhook 推送** — 支持飞书 / 钉钉 / Slack 群机器人，项目上榜等事件自动推送。

---

## 🔧 从源码运行

```bash
# 环境：Node.js 18+
git clone https://github.com/kongshipinpai/kongai-trending.git
cd kongai-trending
npm install

# 方式一：直接跑本地服务
node server.js
# 浏览器打开 http://127.0.0.1:18788

# 方式二：Electron 桌面应用
npm start

# 方式三：打包 Windows 安装包
npm run dist:win
```

可选：填写 GitHub Personal Access Token 提升接口配额（软件内「接口设置」，令牌只存本机 `data/token.txt`）。

---

## ❓ 常见问题

- **首次打开很慢？** 首次要抓取 26 个分类，约 30~60 秒；之后读缓存秒开。
- **切语言后还有中文？** 界面、分类名、榜单简介、项目介绍与四段式解读都会切换；项目原名和官方 logo 保留原文。
- **下载的文件在哪？** 默认「下载/孔爱观测站下载」，可在「设置」里修改；下载支持暂停、继续、删除。
- **数据多久更新？** 榜单缓存 10 分钟自动刷新；实时热度后台 10 分钟刷新一次，Trending 榜抄开源实现 API、Archive 榜走真实事件流。
- **怎么搜到本软件？** 搜索「孔爱」「观测站」「kongai」「observatory」会置顶显示本软件条目。
- **杀毒软件误报？** Electron 应用未签名时个别杀软会提示，选择信任 / 允许即可。
- **软件收费吗？** 完全免费，无注册、无卡密、无内购；打赏纯属自愿。
- **macOS / Linux 能用吗？** 当前发行版只提供 Windows 安装包；源码模式在 Node.js 18+ 环境下可跨平台运行。

---

## 📊 数据说明

- 数据来自 GitHub 公开接口与本地缓存。GitHub 官方**不公开**项目下载量；下载榜中标注「估算」的数值是基于星标 / 复刻 / 项目年龄 / 主语言的推算，仅供参考。
- 榜单真实数据抄自 GitHub Trending 开源实现（MIT）的公开 API，`change` 即日 / 周 / 月真实新增星；同时过滤 `/sponsors/` 等非仓库链接，避免假项目进榜。GitHub Archive 真实 `WatchEvent` 为第二数据源，不可用时才标注「估算」；真实数据条目优先排在估算之前。
- 首次启动需联网抓取，之后读本地缓存秒开，每 10 分钟自动静默刷新一次。
- 软件只在本机保存榜单缓存、收藏与可选令牌，除获取公开榜单外不上传个人信息。

---

## 🗺️ 路线图 Roadmap

- [x] 全站总榜 + 26 分类 × 7 榜，每榜 10,000 条
- [x] 六语种界面与四段式解读
- [x] GitHub Trending 开源榜单实现（日 / 周 / 月真实 `change`）+ GitHub Archive 真实涨星 + 实时热度
- [x] 每日新上架（真实创建日期）+ 黑马榜
- [x] 内置极速下载器（Release 安装包优先）
- [x] 收藏 / 对比 / 提醒 / 导出 / Webhook
- [ ] 更长的历史快照与更细的趋势粒度
- [ ] 团队协作空间与共享榜单
- [ ] 更多平台安装包

完整记录见 [CHANGELOG.md](CHANGELOG.md)，也欢迎在 [Discussions](https://github.com/kongshipinpai/kongai-trending/discussions) 提你想加的功能。

---

## 🤝 参与贡献 Contributing

欢迎提交 Issue、功能建议与 Pull Request。开坑前请先读 [CONTRIBUTING.md](CONTRIBUTING.md)，行为准则见 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

- 🐛 [报告 Bug](https://github.com/kongshipinpai/kongai-trending/issues/new/choose)
- 💡 [提出功能建议](https://github.com/kongshipinpai/kongai-trending/discussions/categories/ideas)
- 💬 [来讨论区聊聊](https://github.com/kongshipinpai/kongai-trending/discussions)

如果只想支持一下，**Star 就是最低成本、最有效的贡献**。

---

## 📮 联系我们

- 📞 电话微信同号：15162002939（10:00–20:00）
- 📧 邮箱：kongdexin@kongshi.vip
- 🎧 [在线客服](https://kongshi.cc/cs.html?platform=kongai&from=aiobs)　💬 [问题反馈](https://kongshi.cc/feedback.html?product=aiobs)
- 🌐 孔爱官网：[kongai.kongshi.vip](https://kongai.kongshi.vip)

软件内「关于我们」有公众号与客服二维码，「打赏支持」有微信 / 支付宝二维码。

---

## 📄 使用授权

本软件**仅供学习与自用，禁止商用**。如需借鉴、参考或二次开发，必须：① 鸣谢「孔爱 KONGAI」与徐州孔氏品牌发展有限公司；② 在显著位置标注官网 **https://kongai.kongshi.vip** 并保留为可点击跳转；③ 保留软件内「关于我们」与「打赏支持」入口。详见 [LICENSE](LICENSE)。

> 免费使用 · 禁止商用 · 借鉴需鸣谢并标注官网

---

<div align="center">

**孔爱 KONGAI · 把好工具装在本机**

**⭐  star 一下，让更多人看到它  ⭐**

</div>
