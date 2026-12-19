# KongAI Trending (孔爱 · AI观测站)

<div align="center">

<img src="screenshots/avatar-200.png" alt="KongAI Trending" width="110" />

**15,000+ open-source projects, packed into a local workbench you can filter, compare, and use offline.**

[![License: KongAI Non-Commercial](https://img.shields.io/badge/license-NonCommercial-ff69b4.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-0078D4.svg)](https://github.com/kongshipinpai/kongai-trending/releases)
[![Version](https://img.shields.io/badge/version-v1.0.0-ff69b4.svg)](https://github.com/kongshipinpai/kongai-trending/releases)
[![GitHub stars](https://img.shields.io/github/stars/kongshipinpai/kongai-trending?style=social)](https://github.com/kongshipinpai/kongai-trending/stargazers)
[![Downloads](https://img.shields.io/github/downloads/kongshipinpai/kongai-trending/total?style=flat-square)](https://github.com/kongshipinpai/kongai-trending/releases)

[中文](README.md) · [English](README.en.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [Русский](README.ru.md)

**· [📥 Download](https://github.com/kongshipinpai/kongai-trending/releases) · [🗺️ Roadmap](#-roadmap) · [🤝 Contributing](#-contributing) · [💬 Discussions](https://github.com/kongshipinpai/kongai-trending/discussions) ·**

</div>

<div align="center">
  <img src="screenshots/demo.gif" alt="KongAI Trending live demo" width="800" />
  <br/><sub>Live demo: All-projects board → New arrivals → Search → Details → Six-language switch</sub>
</div>

> ⭐ If it saved you one afternoon of research, a **Star** is the best support you can give.

---

## 🎯 Why it exists (30-second version)

GitHub Trending shows you "today's 25 hottest repos". **KongAI Trending gives you a decision map you can filter, compare, bookmark, take offline, and export.**

| Your problem | Web trend tools | KongAI Trending |
| --- | --- | --- |
| Too few results | Daily only, capped | All-projects board + 26 categories × 7 rankings, **10,000 rows per board** |
| Find brand-new projects | Almost impossible | New Arrivals board, real GitHub `created:` date, last 7 days |
| Who is *actually* gaining stars | Daily delta only | Trending + Weekly + Monthly + Rising Stars + 90-day sparkline |
| Can't read English | All English | **Six-language UI and six-language summaries** (CN/EN/KO/JA/FR/RU) |
| Fake stars & dead repos | No signal | Noise filter + health score + last update / issues / archived state |
| Need the installer | Hunt through Releases yourself | **Built-in fast downloader**, picks the Windows installer from Releases |
| Offline | Always online | Local cache — works offline after first fetch |
| Share with your team | Screenshots | CSV / JSON / PNG export + Feishu / DingTalk / Slack webhooks |

> Publisher: Xuzhou Kongshi Brand Development Co., Ltd. · KongAI software brand
> Website: [kongai.kongshi.vip](https://kongai.kongshi.vip) · [kongshi.asia](https://kongshi.asia)

---

## 👥 Three everyday use cases

**1. Tech selection — stop gambling with search engines**
Filter by category, language, license, update time and topic; read health signals at a glance; compare two candidates side by side before adopting one.

**2. Early discovery — spot a project before it blows up**
New Arrivals uses GitHub's real `created:` date and can sort by newest / stars. Rising Stars catches "about-to-be-popular" projects. Daily / Weekly / Monthly boards reuse the open-source [doforce/github-trending](https://github.com/doforce/github-trending) (MIT) ranking logic, taking real `change` values; GitHub Archive `WatchEvent` is the second source.

**3. Team intelligence — push signals into your chat**
Onboard alerts support desktop notifications and Feishu / DingTalk / Slack webhooks. Export CSV / JSON / PNG straight into your weekly report.

---

## 📸 Screenshots

| Main UI · category stars board | New Arrivals |
| --- | --- |
| [![Main UI](screenshots/01-main.png)](screenshots/01-main.png) | [![New Arrivals](screenshots/02-new-arrivals.png)](screenshots/02-new-arrivals.png) |

| Global search | Project details |
| --- | --- |
| [![Global search](screenshots/03-search.png)](screenshots/03-search.png) | [![Details](screenshots/04-detail.png)](screenshots/04-detail.png) |

---

## ✨ Key features

### 📊 Data: all-projects board + 26 categories × 7 rankings

- 🌐 **All Projects** — default view, merged and deduplicated across all categories
- ⭐ **Stars** — real GitHub stargazers
- 📥 **Downloads** — release asset downloads (real + clearly labeled "estimated")
- 🚀 **Trending** — daily star gains, first from the open-source GitHub Trending API's real `change`, then GitHub Archive `WatchEvent` (3-hour window)
- 🆕 **New Arrivals** — recently created high-star repos, sortable by newest / stars
- 📅 **Weekly / Monthly** — real `change` from the open-source GitHub Trending API, falling back to 7/30-day local snapshots
- 🐎 **Rising Stars** — sorted by growth rate, catching "about-to-be-popular" projects

### 🔍 Discover & filter
Global search across names / descriptions / topics / languages · four filters (language, license, update time, topic) · noise filter with 5 rules · health score · community signals and alternatives.

### ⚖️ Decide & keep
- ⚡ **Built-in fast download** — in-house downloader kernel with multi-thread acceleration, resume and integrity checks. Prefers Release installers (.exe/.msi/.zip, x64 first); falls back to source zip only when none exists
- 📈 **Star history chart** — SVG sparkline from rolling snapshots (up to 90 days)
- 🤖 **Four-part summaries** — what it is / who it's for / learning curve / risks, in the current UI language
- ⚖️ **Compare projects** · ⭐ **Three-level bookmarks** · 🔔 **Onboard alerts** · 🌙 **Dark mode** · ⌨️ **Shortcuts** · ▦ **Grid view** · ⬇️ **CSV / JSON / PNG export**

### 🌍 Internationalization
**Chinese / English / Korean / Japanese / French / Russian**, one-click switch that updates the entire interface — navigation, rankings, filters, descriptions, summaries and hints.

### 🔄 Always fresh
Boards refresh every 10 minutes; live heat refreshes in the background every 10 minutes. New repos (`created:` within 7 days) enter the board within 10 minutes. Real-data entries always rank before estimated ones.

---

## 🚀 Quick start (3 minutes)

1. Download `KongAI-Trending-Setup-v1.0.0.exe` from [Releases](https://github.com/kongshipinpai/kongai-trending/releases). The Gitee release provides a 3-part split — see the merge note there.
2. Run the installer. **No registration, no license key, no device binding.**
3. First launch fetches 26 categories (about 30–60 seconds); the UI is usable while it loads.
4. After that it opens instantly from cache and refreshes silently every 10 minutes, or press **Refresh now**.
5. Local service runs on `127.0.0.1:18788` and auto-picks the next free port if busy.

**Free forever · no signup · no license key · no in-app purchases · donations are optional.**

---

## ⚙️ Settings

- **Download folder** — default `Downloads/孔爱观测站下载`, changeable in Settings.
- **GitHub Personal Access Token (optional)** — raises API quota; stored only in local `data/token.txt`.
- **Webhook push** — Feishu / DingTalk / Slack bots for onboarding alerts.

---

## 🔧 Run from source

```bash
# Node.js 18+
git clone https://github.com/kongshipinpai/kongai-trending.git
cd kongai-trending
npm install
node server.js        # http://127.0.0.1:18788
npm start             # Electron desktop app
npm run dist:win      # package the Windows installer
```

---

## ❓ FAQ

- **First launch slow?** It fetches 26 categories (30–60 seconds); later launches open instantly from cache.
- **Chinese left after switching language?** UI, categories, board descriptions and summaries all switch; original repo names and logos stay as-is.
- **Where are downloads saved?** Default `Downloads/孔爱观测站下载`; pause / resume / delete supported.
- **Update frequency?** Boards and live heat both refresh every 10 minutes.
- **Antivirus warning?** Unsigned Electron apps may trigger it — allow/trust.
- **macOS / Linux?** The release ships a Windows installer; source mode runs cross-platform on Node.js 18+.

---

## 📊 Data notes

GitHub does **not** publish project download counts. Values labeled "estimated" are derived from stars / forks / age / language. Daily / Weekly / Monthly gains come from the open-source GitHub Trending API (`change`, MIT implementation) with `/sponsors/` links filtered out; GitHub Archive `WatchEvent` is the second source, and estimated entries rank after real ones. Boards and live heat refresh every 10 minutes; New Arrivals uses real `created:` dates. Only local caches, bookmarks and an optional token are stored on your machine.

---

## 🗺️ Roadmap

- [x] All-projects board + 26 categories × 7 rankings, 10,000 rows per board
- [x] Six-language UI and four-part summaries
- [x] Open-source GitHub Trending API (real daily / weekly / monthly `change`) + GitHub Archive star gains + live heat
- [x] New Arrivals (real creation date) + Rising Stars
- [x] Built-in fast downloader (Release installer first)
- [x] Bookmarks / compare / alerts / export / webhooks
- [ ] Longer history snapshots and finer trend granularity
- [ ] Team workspaces and shared boards
- [ ] Installers for more platforms

See [CHANGELOG.md](CHANGELOG.md) and propose features in [Discussions](https://github.com/kongshipinpai/kongai-trending/discussions).

---

## 🤝 Contributing

Issues, ideas and PRs are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first; conduct is in [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

- 🐛 [Report a bug](https://github.com/kongshipinpai/kongai-trending/issues/new/choose)
- 💡 [Suggest a feature](https://github.com/kongshipinpai/kongai-trending/discussions/categories/ideas)
- 💬 [Join Discussions](https://github.com/kongshipinpai/kongai-trending/discussions)

A **Star** is the cheapest and most effective contribution.

---

## 📮 Contact

- 📧 Email: kongdexin@kongshi.vip
- 🎧 [Live support](https://kongshi.cc/cs.html?platform=kongai&from=aiobs)　💬 [Feedback](https://kongshi.cc/feedback.html?product=aiobs)
- 🌐 Website: [kongai.kongshi.vip](https://kongai.kongshi.vip)

---

## 📄 License

This software is **for learning and personal use only. Commercial use is prohibited.** Reuse requires: (1) credit "KongAI" and Xuzhou Kongshi Brand Development Co., Ltd.; (2) a prominent clickable link to **https://kongai.kongshi.vip**; (3) keeping the in-app "About Us" and "Donate" entries. See [LICENSE](LICENSE).

> Free to use · No commercial use · Credit + official link required for reuse

---

<div align="center">

**孔爱 KONGAI · 把好工具装在本机**

**⭐ Star it so more people can find it ⭐**

</div>
