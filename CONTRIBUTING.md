# 贡献指南 / Contributing

感谢你关注孔爱-AI观测站。**本软件仅供学习与自用，禁止商用**；参与贡献即表示你同意遵守 [LICENSE](LICENSE)。

## 你可以怎么贡献

- 🐛 报告 Bug（用 Issue 模板，附系统版本、复现步骤、截图）
- 💡 提功能建议（用 Issue 模板，说明场景与预期效果）
- 🌍 改进翻译（六语种 README 与界面文案，发现错译欢迎纠正）
- 🔧 提交代码（Fork → 分支 → PR）

## 开发环境

```bash
git clone https://github.com/kongshipinpai/kongai-trending.git
cd kongai-trending
npm install
node server.js        # http://127.0.0.1:18788
npm start             # Electron 桌面应用
```

Node.js 18+。零后端依赖，数据层在 `lib/`，前端在 `public/`，桌面入口在 `desktop/main.js`。

## 提交 PR 前

1. `node --check` 检查所有改动的 JS 文件
2. 跑一次回归：`node tools/verify_upgrade.js`（需先启动服务）
3. 不要提交 `data/` 下的缓存、token、webhook 配置（含本机隐私）
4. 不要提交 `dist/` 构建产物
5. 新功能要同步六语种文案（`I18N` 字典 + `README.*.md`）

## 重要约定

- 数据源中文内容（项目中文名/介绍/解读）与界面文案分离，界面跟随语言，数据保持中文
- 任何新抓取都要有超时与失败降级，不能让主流程崩溃
- 端口、缓存、抓取的兜底逻辑不要删——它们是为国内网络与小白用户准备的

## 鸣谢要求

 fork 或借鉴本项目的代码/设计，请按 LICENSE 要求：鸣谢「孔爱 KONGAI」+ 显著位置标注可点击的 https://kongai.kongshi.vip 。

---

© 徐州孔氏品牌发展有限公司 · 孔爱官网 https://kongai.kongshi.vip
