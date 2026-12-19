# 콩애 AI 관측소 (KongAI Trending)

<div align="center">

<img src="screenshots/avatar-200.png" alt="KongAI Trending" width="110" />

**GitHub의 15,000+ 오픈소스 프로젝트를 필터·비교·오프라인 열람까지 되는 로컬 워크벤치에 담았습니다.**

[![License: 콩애 비상업 라이선스](https://img.shields.io/badge/license-NonCommercial-ff69b4.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-0078D4.svg)](https://github.com/kongshipinpai/kongai-trending/releases)
[![Version](https://img.shields.io/badge/version-v1.0.0-ff69b4.svg)](https://github.com/kongshipinpai/kongai-trending/releases)
[![GitHub stars](https://img.shields.io/github/stars/kongshipinpai/kongai-trending?style=social)](https://github.com/kongshipinpai/kongai-trending/stargazers)
[![Downloads](https://img.shields.io/github/downloads/kongshipinpai/kongai-trending/total?style=flat-square)](https://github.com/kongshipinpai/kongai-trending/releases)

[中文](README.md) · [English](README.en.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [Русский](README.ru.md)

**· [📥 설치판 다운로드](https://github.com/kongshipinpai/kongai-trending/releases) · [🗺️ 로드맵](#-로드맵) · [🤝 기여하기](#-기여하기) · [💬 디스커션](https://github.com/kongshipinpai/kongai-trending/discussions) ·**

</div>

<div align="center">
  <img src="screenshots/demo.gif" alt="KongAI Trending 데모" width="800" />
  <br/><sub>데모: 전체 프로젝트 → 신규 등록 → 검색 → 상세 정보 → 6개 언어 전환</sub>
</div>

> 유용하다면 ⭐ **Star**를 눌러 주세요. 최신 소식을 놓치지 않는 가장 쉬운 방법입니다.

## 왜 필요한가요 (30초 요약)

> GitHub Trending은 "오늘 가장 뜨거운 25개"만 보여줍니다. AI 관측소는 **필터·비교·즐겨찾기·오프라인 열람·내보내기까지 되는 의사결정 지도**를 제공합니다.

- 📊 전체 순위 + 26개 카테고리 × 7가지 순위, **각 순위 10,000건**
- 🆕 신규 등록: GitHub 실제 생성일 기준 최근 7일, 10분마다 반영
- 🌍 6개 언어 인터페이스와 6개 언어 프로젝트 해설
- ⚡ Release 설치판 우선 내부 고속 다운로더 · 캐시로 오프라인 열람

---


## 소개

콩애 AI 관측소는 GitHub의 오픈소스 프로젝트를 26개 카테고리, **7가지 순위**(스타 / 다운로드 / 급상승 / 신규 등록 / 주간 / 월간 / 라이징 스타)로 정리하는 **로컬 데스크톱 앱**입니다. 각 순위 10,000건, 전체 15,000+ 프로젝트, 6개 언어 인터페이스와 프로젝트 설명을 제공합니다.

웹 기반 트렌드 도구와 달리 내 컴퓨터에서 실행되며, 더블클릭으로 실행하고 캐시를 통해 오프라인으로도 볼 수 있으며, 사용자 데이터를 업로드하지 않습니다. **발견 → 필터 → 판단 → 즐겨찾기 → 비교 → 내보내기** 전체 흐름을 지원하는 워크벤치입니다.

> 발행사: 서주 콩시 브랜드 개발 유한공사 · 콩애 소프트웨어 브랜드
> 웹사이트: [kongai.kongshi.vip](https://kongai.kongshi.vip) · [kongshi.asia](https://kongshi.asia)

![메인 화면](screenshots/01-main.png)

## 주요 기능

### 데이터 (전체 순위 + 26 카테고리 × 7 순위)
- 🌐 **전체 순위** — 모든 카테고리를 합쳐 중복 제거 후 전체 랭킹 (기본 보기)
- ⭐ **스타 순위** — GitHub 실제 스타 수
- 📥 **다운로드 순위** — 릴리즈 첨부파일 다운로드 수 (실제 + 추정 표시)
- 🚀 **급상승 순위** — 일일 스타 증가량
- 🆕 **신규 등록** — 최근 7일 내 생성된 고스타 프로젝트
- 📅 **주간 / 📆 월간** — 로컬 스냅샷 기반 7/30일 증가량
- 🐎 **라이징 스타** — 성장률 기준, 떠오르는 프로젝트 발견

### 검색 & 필터
- 🔍 **전체 검색** — 한글명 / 원래 이름 / 설명 / 태그 / 언어
- 🎛 **4가지 필터** — 언어 / 라이선스 / 업데이트 시각 / 태그
- 🚫 **노이즈 필터** — awesome 목록, 스타 조작, 방치 저장소, 보관된 저장소 5가지 규칙
- 📊 **건강도** — 포크/스타 비율, 마지막 업데이트, 이슈 수, 보관 상태
- 💬 **커뮤니티** — 구독자, 포크 네트워크, 대안 프로젝트 추천

### 판단 & 보관
- 📈 **스타 추이 그래프** — 내장 SVG 스파크라인 (최대 90일 로컬 스냅샷)
- ⚡ **내장 고속 다운로드** — KongAI가 자체 개발한 초고속 다운로더 커널(멀티스레드 가속·이어받기·무결성 검증). 프로젝트 Release의 Windows 설치 패키지(.exe/.msi/.zip, x64 우선)를 먼저 받고, 릴리스가 없을 때만 소스 zip으로 대체합니다. 목록이나 상세에서 원 클릭 다운로드
- 🤖 **설명** — 무엇인가 / 누구에게 / 학습 난이도 / 주의사항
- ⚖️ **프로젝트 비교** — 나란히 지표 비교
- ⭐ **3단계 즐겨찾기** — 심층 탐색 / 저장 / 관찰 + 나중에 읽기
- 🔔 **등록 알림** — 데스크톱 알림 + 페이슈 / 딩톡 / Slack 웹훅
- 🌙 **다크 모드** · ⌨️ **단축키** · ▦ **그리드 보기** · ⬇️ **CSV / JSON / PNG 내보내기**

### 다국어
인터페이스가 **한국어 / 중국어 / 영어 / 일본어 / 프랑스어 / 러시아어** 6개 언어를 지원합니다.

## 다운로드

[Releases](https://github.com/kongshipinpai/kongai-trending/releases)에서 설치 프로그램을 받으세요. **영구 무료 — 회원가입, 라이선스 키, 기기 연결 없음.**

## 소스에서 실행

```bash
git clone https://github.com/kongshipinpai/kongai-trending.git
cd kongai-trending
npm install
node server.js        # http://127.0.0.1:18788
npm start             # Electron 데스크톱 앱
npm run dist:win      # 설치 프로그램 패키징
```

## 데이터 안내

GitHub는 프로젝트 다운로드 수를 공개하지 않습니다. "추정" 표시된 수치는 스타 / 포크 / 나이 / 언어 기반 계산값입니다. 공개 GitHub 요청 외에는 모든 데이터가 로컬에 저장됩니다.

## 로드맵

- [x] 전체 순위 + 26개 카테고리 × 7가지 순위, 각 10,000건
- [x] 6개 언어 인터페이스와 4단계 프로젝트 해설
- [x] GitHub Trending 오픈소스 API(일/주/월 실제 `change`) + GitHub Archive 실제 스타 증가 + 실시간 열도
- [x] 신규 등록(실제 생성일) + 라이징 스타
- [x] Release 설치판 우선 내부 고속 다운로더
- [x] 즐겨찾기 / 비교 / 알림 / 내보내기 / 웹훅
- [ ] 더 긴 히스토리 스냅샷과 세분화된 추이
- [ ] 팀 워크스페이스와 공유 순위
- [ ] 더 많은 플랫폼 설치판

전체 기록은 [CHANGELOG.md](CHANGELOG.md), 기능 제안은 [Discussions](https://github.com/kongshipinpai/kongai-trending/discussions)에서.

## 기여하기

이슈, 기능 제안, PR 모두 환영합니다. 먼저 [CONTRIBUTING.md](CONTRIBUTING.md)를 읽어 주세요.

- 🐛 [버그 신고](https://github.com/kongshipinpai/kongai-trending/issues/new/choose)
- 💡 [기능 제안](https://github.com/kongshipinpai/kongai-trending/discussions/categories/ideas)
- ⭐ Star 도 가장 좋은 기여입니다.

## 사용 라이선스 (필독)

본 소프트웨어는 **학습 및 개인 사용만 허용되며 상업적 사용은 금지됩니다.** 재사용·참고·2차 개발 시 반드시 ① 「콩애 KONGAI」와 서주 콩시 브랜드 개발 유한공사를 명시하고, ② 눈에 띄는 곳에 **https://kongai.kongshi.vip** 를 클릭 가능한 링크로 표시하고, ③ 앱 내 「정보」 및 「후원」 항목을 유지해야 합니다. [LICENSE](LICENSE) 참조.

> 무료 사용 · 상업적 사용 금지 · 재사용 시 출처 및 공식 링크 필수

