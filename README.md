# English Island · 英语小岛

面向小学二至四年级，尤其是刚开始系统学习英语的孩子的手机 Web 学习产品。通过单词、听力、拼写、简单句型和间隔复习建立长期记忆，使用探险、奖励与宠物成长鼓励持续学习。

目前是无需登录的浏览器本地应用：教材与学习记录保存在各自浏览器，没有服务端账号或云同步。源代码包版本为 `1.0.0`，现有学习引擎方案见 [V1.2 开发依据](docs/LEARNING_ENGINE_V1_2.md)。

## 当前功能

- **单词学习**：每节最多 5 个新词，图片、中文、可选音标、英文例句和中文例句。
- **听力训练**：听音选图、听音选词、句子听力，支持重复与慢速播放。
- **拼写练习**：缺字、字母排序与完整拼写，按能力安排练习。
- **句子练习**：句子填空与词块排序；例句优先教材内容，再使用单元句型与固定模板，学习时不调用 AI。
- **学习引擎**：理解、听力、拼写、句子四项能力；多次 Session、即时错题再练、跨天复习与学习推荐。
- **探险与成长**：课程地图、星星金币、奖励领取账本、宠物蛋与伙伴。
- **家长管理**：课程/单元/单词/句型编辑、批量和 JSON 教材导入、图片上传、内容检查、学习数据导出与恢复。
- **安装与离线支持**：Web App Manifest 与 Service Worker；已缓存页面和资源可离线使用，不代表所有教材或音频首次访问即可离线。

## 技术栈

| 项目 | 方案 |
| --- | --- |
| 前端 | React 19、React Router 7 |
| 语言 | TypeScript 5.9，严格类型检查 |
| 构建 | Vite 7、npm、提交的 `package-lock.json` |
| 样式 | Tailwind CSS 4 + 自定义 CSS；Lucide React 功能图标 |
| 状态 | Zustand 5，`useGameStore` |
| 存储 | LocalStorage 保存结构化数据，IndexedDB 保存媒体 |
| 音频 | HTMLAudioElement 固定录音 + 浏览器 Speech Synthesis |
| 测试 | Vitest 3；另有需要 Playwright 环境的浏览器验收脚本 |

精确依赖版本以 `package-lock.json` 为准。

## 本地运行

### 环境

安装 Node.js（附带 npm）。当前 Vite 的版本要求为 Node.js `20.19+` 或 `22.12+`；本次体检使用 Node.js `24.16.0`、npm `11.13.0`。

在包含 `package.json` 的项目根目录打开终端。

### 安装依赖

```bash
npm install
```

已有锁文件，在另一台机器复现依赖时也可以使用 `npm ci`。

### 启动开发环境

```bash
npm run dev
```

打开终端显示的 Local 地址，通常是 `http://localhost:5173/`。端口占用时 Vite 可能选择另一个端口，以实际输出为准。当前脚本监听 `0.0.0.0`，同一局域网可通过电脑地址访问；这不等于已经发布到外网。

### 检查、测试与构建

```bash
npm run typecheck
npm test
npm run build
```

构建产物位于 `dist/`，无需提交 Git。

### 预览生产构建

```bash
npm run preview
```

预览地址通常为 `http://localhost:4173/`，以终端输出为准。这里是本机预览；手机流量访问还需要正式托管。

## 项目结构

```text
src/
  app/router/             路由和启动恢复
  pages/                  首页、学习、单词本、我的、数据恢复
    admin/                家长内容管理和备份
  components/             地图、导航等共享组件
    learning/             学习布局、单词卡、答案卡、反馈与音频按钮
    rewards/              宠物和宠物蛋插画
  services/               内容、会话、存储、媒体、备份、迁移等服务
    learningEngine/       能力、排课、出题、复习、错题、句型与推荐
  store/                  Zustand 状态管理
  types/                  教材、学习、进度、奖励与设置类型
  utils/                  ID 与数据校验
  data/                   可公开的示范课程
  testing/                合成测试数据与验收入口
public/
  audio/en/               示范课程固定录音
  sw.js                   离线缓存
  manifest.webmanifest    安装信息
scripts/                  验收、图标与录音生成工具
docs/                     需求、工程体检、测试报告与 GitHub 指引
```

测试文件目前与对应模块放在一起。当前目录无需为上传 GitHub 强行搬迁。

## 使用与数据保护

首次运行有 cat、dog、bird、fish、rabbit 共 5 个动物词的示范课程。正式学习在“我的 → 家长设置”录入教材，单元设为“可学习”后即可开始。

- LocalStorage 键是 `english-island:v1`，当前 schema 为 3；版本升级入口在 `src/services/migrationService.ts`。
- IndexedDB 数据库为 `english-island-media`，保存上传图片及备份恢复的媒体。
- 学习数据备份请通过“家长设置 → 备份”导出完整 JSON。GitHub 保存程序版本，**不会备份手机里的教材与学习进度**。
- 换设备、浏览器或网站域名，需要从旧网址导出，再到新网址导入。不要清除旧网址数据。
- 用户备份、私人教材、凭据和本地发布快照不应进入源代码仓库；`.gitignore` 已包含对应规则。

## 音频与兼容性

发音顺序为词条固定音频 → 精确匹配的示范录音 → 设备英文语音合成。随程序提供 20 段动物单词及完整句子录音，不通过拼接单词伪造句子。其他自定义内容仍需设备英文语音或固定音频支持。

新词按“单词 → 600ms → 例句”播放；自动播放受浏览器权限影响，手动按钮始终可用。录音重新生成脚本 `scripts/generate-bundled-audio.ps1` 依赖 Windows 英文语音，普通运行不需要执行它。

## 部署状态与要求

已有 Sites 发布地址在手机流量直连时被平台拦截，目前不能作为已验证的日常入口，详情见 [外网访问记录](docs/ONLINE_ACCESS.md)。新的腾讯云部署尚未完成。

应用使用 BrowserRouter，正式托管需要把 `/study`、`/my` 等路由回退到 `index.html`；建议 HTTPS 与域名根路径部署。开发预览正常不代表公网手机访问已经验证。

## 验证与工程资料

2026-10-13 工程体检：安装依赖、本地启动、类型检查、生产构建通过；Vitest **16 个测试文件、162 项测试通过**。

- [项目体检与结构建议](docs/PROJECT_HEALTH_REPORT.md)
- [GitHub Desktop 新手指引](docs/GITHUB_DESKTOP_GUIDE.md)
- [本轮检查记录](docs/PROJECT_HEALTH_CHECK.json)
- [学习引擎开发依据](docs/LEARNING_ENGINE_V1_2.md)
- [历史学习引擎验收](docs/LEARNING_ENGINE_FINAL_REPORT.md)
- [手机兼容修复](docs/MOBILE_LAN_FIX_REPORT.md)

浏览器验收脚本 `scripts/verify-mobile-experience.mjs` 和 `scripts/verify-lan-compatibility.mjs` 需要额外 Playwright 与浏览器环境，当前未列入项目依赖。新机器仅运行 `npm install` 不足以执行这些脚本；可通过 `CODEX_RUNTIME_NODE_MODULES` 指定已有工具环境。这是体检记录的待整理事项，本轮未添加依赖。

## 许可

当前尚未选择开源许可证。公开仓库前需确定代码许可及图片、录音等素材的使用与再分发范围，本轮不替作者指定许可证。
