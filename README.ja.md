# 孔愛AI観測所 (KongAI Trending)

<div align="center">

<img src="screenshots/avatar-200.png" alt="KongAI Trending" width="110" />

**GitHub の 15,000+ オープンソースプロジェクトを、絞り込み・比較・オフライン閲覧までできるローカルワークベンチに。**

[![License: 孔愛非商用ライセンス](https://img.shields.io/badge/license-NonCommercial-ff69b4.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-0078D4.svg)](https://github.com/kongshipinpai/kongai-trending/releases)
[![Version](https://img.shields.io/badge/version-v1.0.0-ff69b4.svg)](https://github.com/kongshipinpai/kongai-trending/releases)
[![GitHub stars](https://img.shields.io/github/stars/kongshipinpai/kongai-trending?style=social)](https://github.com/kongshipinpai/kongai-trending/stargazers)
[![Downloads](https://img.shields.io/github/downloads/kongshipinpai/kongai-trending/total?style=flat-square)](https://github.com/kongshipinpai/kongai-trending/releases)

[中文](README.md) · [English](README.en.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [Русский](README.ru.md)

**· [📥 インストーラーをダウンロード](https://github.com/kongshipinpai/kongai-trending/releases) · [🗺️ ロードマップ](#-ロードマップ) · [🤝 コントリビュート](#-コントリビュート) · [💬 ディスカッション](https://github.com/kongshipinpai/kongai-trending/discussions) ·**

</div>

<div align="center">
  <img src="screenshots/demo.gif" alt="KongAI Trending デモ" width="800" />
  <br/><sub>デモ：全プロジェクト → 新着 → 検索 → 詳細 → 6言語切り替え</sub>
</div>

> 役に立ったら ⭐ **Star** をお願いします。更新を見逃さない一番簡単な方法です。

## なぜ必要か（30秒でわかる）

> GitHub Trending は「今日の hottest 25」だけを表示します。AI観測所は **絞り込み・比較・お気に入り・オフライン閲覧・エクスポートができる意思決定マップ** です。

- 📊 全体ランキング + 26カテゴリ × 7ランキング、**各ランキング 10,000件**
- 🆕 新規登録は GitHub の実際の作成日に基づく直近7日、10分ごとに反映
- 🌍 6言語のインターフェースと6言語のプロジェクト解説
- ⚡ Release インストーラー優先の内部高速ダウンローダー・キャッシュでオフライン閲覧

---


## 概要

孔愛AI観測所は、GitHubのオープンソースプロジェクトを26カテゴリ、**7種類のランキング**（スター / ダウンロード / 急上昇 / 新規登録 / 週間 / 月間 / ライジングスター）に整理する**ローカルデスクトップアプリ**です。各ランキング 10,000件、全体 15,000+ プロジェクト、6言語のインターフェースとプロジェクト解説を提供します。

Webベースのトレンドツールと異なり、自分のPC上で動作し、ダブルクリックで起動、キャッシュによりオフラインでも閲覧可能、ユーザーデータは一切アップロードしません。**発見 → 絞り込み → 判断 → お気に入り → 比較 → エクスポート**の全フローを支援するワークベンチです。

> 発行元：徐州孔氏ブランド発展有限公司 · 孔愛ソフトウェアブランド
> サイト：[kongai.kongshi.vip](https://kongai.kongshi.vip) · [kongshi.asia](https://kongshi.asia)

![メイン画面](screenshots/01-main.png)

## 主な機能

### データ（全体ランキング + 26カテゴリ × 7ランキング）
- 🌐 **全体ランキング** — 全カテゴリを統合して重複を除いた全体順位（デフォルト表示）
- ⭐ **スター順位** — GitHubの実際のスター数
- 📥 **ダウンロード順位** — リリース添付ファイルのダウンロード数（実測＋推定表示）
- 🚀 **急上昇順位** — 1日あたりのスター増加数
- 🆕 **新規登録** — 直近7日以内に作成された高スタープロジェクト
- 📅 **週間 / 📆 月間** — ローカルスナップショットによる7/30日増加量
- 🐎 **ライジングスター** — 成長率順、これから人気になるプロジェクトを発見

### 検索＆フィルタ
- 🔍 **全体検索** — 日本語名 / 原名 / 説明 / タグ / 言語
- 🎛 **4つのフィルタ** — 言語 / ライセンス / 更新日時 / タグ
- 🚫 **ノイズフィルタ** — awesomeリスト、スター操作、放置リポジトリ、アーカイブを5ルールで検出
- 📊 **健全性** — フォーク/スター比、最終更新、issue数、アーカイブ状態
- 💬 **コミュニティ** — ウォッチャー、フォークネットワーク、代替プロジェクト推奨

### 判断＆保存
- 📈 **スター推移グラフ** — 内蔵SVGスパークライン（最長90日のローカルスナップショット）
- ⚡ **内蔵高速ダウンロード** — KongAI 独自開発の超高速ダウンローダーカーネル（マルチスレッド加速・レジューム・整合性検証）。プロジェクトの Release にある Windows インストーラー（.exe/.msi/.zip、x64 優先）を取得し、リリースがない場合のみソース zip にフォールバック。リストまたは詳細からワンクリック
- 🤖 **解説** — とは / 対象者 / 学習難易度 / 注意点
- ⚖️ **プロジェクト比較** — 指標を並べて比較
- ⭐ **3段階お気に入り** — じっくり調べる / 保存 / ウォッチ＋後で読む
- 🔔 **登録通知** — デスクトップ通知＋Feishu / DingTalk / Slack Webhook
- 🌙 **ダークモード** · ⌨️ **ショートカット** · ▦ **グリッド表示** · ⬇️ **CSV / JSON / PNG エクスポート**

### 多言語
UIは**日本語 / 中国語 / 英語 / 韓国語 / フランス語 / ロシア語**の6言語に対応します。

## ダウンロード

[Releases](https://github.com/kongshipinpai/kongai-trending/releases)からインストーラーを取得してください。**永久無料 — 登録・ライセンスキー・端末紐付けは不要です。**

## ソースから実行

```bash
git clone https://github.com/kongshipinpai/kongai-trending.git
cd kongai-trending
npm install
node server.js        # http://127.0.0.1:18788
npm start             # Electronデスクトップアプリ
npm run dist:win      # インストーラーをパッケージ
```

## データについて

GitHubはプロジェクトのダウンロード数を公開していません。「推定」表示の数値はスター/フォーク/eren年/言語から算出した参考値です。公開GitHub取得以外のデータはすべてローカルに保存されます。

## ロードマップ

- [x] 全体ランキング + 26カテゴリ × 7ランキング、各 10,000件
- [x] 6言語インターフェースと4段階プロジェクト解説
- [x] GitHub Trending オープンソース API（日/週/月の実際の `change`） + GitHub Archive の実際のスター増加 + リアルタイム熱度
- [x] 新規登録（実際の作成日）+ ライジングスター
- [x] Release インストーラー優先の内部高速ダウンローダー
- [x] お気に入り / 比較 / 通知 / エクスポート / Webhook
- [ ] より長い履歴スナップショットと細かな推移
- [ ] チームワークスペースと共有ランキング
- [ ] より多くのプラットフォーム向けインストーラー

全記録は [CHANGELOG.md](CHANGELOG.md)、機能提案は [Discussions](https://github.com/kongshipinpai/kongai-trending/discussions)へ。

## コントリビュート

Issue・機能提案・PR を歓迎します。まず [CONTRIBUTING.md](CONTRIBUTING.md) をお読みください。

- 🐛 [バグ報告](https://github.com/kongshipinpai/kongai-trending/issues/new/choose)
- 💡 [機能提案](https://github.com/kongshipinpai/kongai-trending/discussions/categories/ideas)
- ⭐ Star も立派な貢献です。

## 利用ライセンス（必読）

本ソフトウェアは**学習および個人利用のみ許可し、商用利用は禁止します。** 再利用・参照・二次開発の場合は、① 「孔愛 KONGAI」と徐州孔氏ブランド発展有限公司を明記し、② 目立つ場所に **https://kongai.kongshi.vip** をクリック可能なリンクとして表示し、③ アプリ内の「私たちについて」「応援する」を維持してください。詳細は [LICENSE](LICENSE)。

> 無料利用 · 商用禁止 · 再利用時は出典と公式リンク必須

