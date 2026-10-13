# English Island 项目体检报告

检查日期：2026-10-13。范围：工程分析、上传准备与运行验证。

## 结论

项目可以作为长期维护的基础：已有 TypeScript 严格检查、独立学习引擎、数据迁移、奖励账本、备份恢复和 162 项测试。当前不是只有页面的演示工程，但仍是单浏览器、单用户、本地存储产品，不能直接视为多用户云服务。

本轮只更新 README、`.gitignore`，新增本报告、GitHub Desktop 指引和检查记录；不移动源文件、不修改 UI、学习算法、类型或教材，不创建主项目 Git 仓库、不提交或上传、不继续部署。

## 一、项目基本信息与技术栈

```yaml
Framework: React 19.3.0 + React Router DOM 7.18.4
Language: TypeScript 5.9.3 (strict)
Build Tool: Vite 7.3.6 + npm 11.13.0
Styling: Tailwind CSS 4.3.3 + custom CSS + Lucide React 1.52.0
State Management: Zustand 5.0.15 (src/store/useGameStore.ts)
Storage: LocalStorage + IndexedDB + Service Worker Cache Storage
Audio: HTMLAudioElement recordings + Web Speech API (Speech Synthesis)
```

版本取自本次 `npm ls --depth=0`，不是把 package.json 中的版本范围当成安装版本。运行环境为 Windows、Node.js 24.16.0；Vite 的 Node 要求为 20.19+ 或 22.12+。

| 项目 | 结果 |
| --- | --- |
| 项目名 / 包版本 | english-island / 1.0.0 |
| 产品文档版本 | 学习引擎 V1.2；与 npm 包版本尚未统一 |
| 源文件 | src 下 84 个文件，约 0.49 MB，含测试 |
| 公共资源 | 25 个文件，约 1.75 MB，含 20 段 WAV |
| 本机工作目录 | 约 438 MB，主要是依赖和安装缓存；不是上传大小 |
| node_modules | 约 145.64 MB |
| .npm-cache | 约 277.73 MB |
| 生产构建 | 28 个文件，约 2.23 MB |
| 初步可提交源文件 | 约 2.71 MB，142 个文件；新报告写入前统计，最终值见检查记录 |
| 启动方式 | 根目录 npm install → npm run dev |
| 构建方式 | npm run build，产物 dist/ |
| 后端 / 登录 / 云同步 | 当前没有 |

大小以十进制 MB 计算，会随缓存与文档增加变化。

## 二、当前真实目录结构

```text
学英语小程序制作/
├── src/
│   ├── app/router/AppRouter.tsx
│   ├── pages/
│   │   ├── FoundationPage.tsx
│   │   ├── StudyPage.tsx
│   │   ├── WordbookPage.tsx
│   │   ├── ProfilePage.tsx
│   │   ├── RecoveryPage.tsx
│   │   └── admin/
│   ├── components/
│   │   ├── learning/
│   │   ├── rewards/
│   │   ├── IslandMap.tsx
│   │   └── BottomNav.tsx
│   ├── services/
│   │   ├── learningEngine/
│   │   ├── sessionService.ts
│   │   ├── contentService.ts
│   │   ├── storageService.ts
│   │   ├── migrationService.ts
│   │   ├── mediaService.ts
│   │   ├── backupService.ts
│   │   └── audioService.ts
│   ├── store/useGameStore.ts
│   ├── types/
│   ├── utils/
│   ├── data/demoCourse.ts
│   ├── testing/
│   ├── main.tsx
│   ├── style.css
│   ├── lesson.css
│   └── island.css
├── public/
│   ├── audio/en/
│   ├── icon.svg、icon-192.png、icon-512.png
│   ├── manifest.webmanifest
│   └── sw.js
├── scripts/
├── docs/
├── node_modules/                 本地依赖，忽略
├── .npm-cache/                   本地缓存，忽略
├── dist/                         构建输出，忽略
├── site-online/                  历史发布快照，含独立 .git，忽略
├── 发布包/                       网站 ZIP，忽略
├── 验收截图/                     本地截图，忽略
├── 原型与参考图片                 留在原处，忽略
├── index.html、qa.html
├── package.json、package-lock.json
├── vite.config.ts、tsconfig*.json
├── README.md
└── .gitignore
```

| 职责 | 当前位置 | 说明 |
| --- | --- | --- |
| 页面 | src/pages | 包含页面与用户操作流程 |
| UI 组件 | src/components | 共享布局、答案反馈、地图与原创 SVG 插画 |
| 教材示例 | src/data | 五个示范动物词；真实录入教材存浏览器 |
| 学习逻辑 | src/services/learningEngine | 四项能力、难度、出题、错题、复习、句型、推荐、总结 |
| 会话与奖励 | src/services/sessionService.ts | 创建会话、提交答案、领取奖励和统计 |
| 持久化与备份 | storage/media/backup/migrationService | 浏览器存储、媒体、备份与 schema 升级 |
| 状态管理 | src/store | Zustand 统一数据入口 |
| 类型 | src/types | 教材、Question、Session、能力、奖励、设置 |
| 工具 | src/utils | 数据校验、兼容 ID 生成 |
| 测试 | 模块旁的 *.test.ts/tsx + src/testing | 单元/集成测试与合成场景 |

## 三、UI 与业务分离检查

总体判断：核心规则大多已在服务层。页面主要调用服务，不直接实现出题优先级、熟练度公式或奖励金额公式；仍有需要未来拆分的流程控制。

### 1. 学习页面承担过多协调任务

**文件：** `src/pages/StudyPage.tsx`。

**问题：** 同一文件包含新词、做题、奖励、孵化、完成界面；同时管理三组自动播放 effect、取消声音、检查/继续、探险过渡计时、下一 Session 和错误提示。金额计算调用 sessionService，题目生成在 questionEngine，这两项已经分离，不应重复重写。

**未来建议：** 在现有测试保护下，把自动播放与会话交互拆成 hooks，把完成/奖励部分拆成组件；保留服务接口与原有教材、进度。风险是播放 effect 和持久化标记的顺序，不是单纯文件行数。

### 2. 内容管理聚合多个编辑器

**文件：** `src/pages/admin/ContentManagerPage.tsx`。

**问题：** 同时包含课程、单元、单词、句型、批量导入、JSON 导入、内容校验与媒体选择。大部分更新已调用 contentService；图片先写 IndexedDB、再保存词条及失败清理仍由页面处理。

**未来建议：** 按编辑对象分离组件，将媒体与教材保存的协调操作放到服务；先明确失败恢复规则，不改变导入格式。

### 3. 首页重复推导课程展示状态

**文件：** `src/pages/FoundationPage.tsx`。

**问题：** 页面读取 planSession/推荐结果，同时自行查找当前课、可练单元、课程地图状态。规则修改时可能需要同时检查首页与引擎。

**未来建议：** 统一只读 selector / view model，让页面读取同一份课程状态；当前不搬迁。

### 4. CSS 存在多轮覆盖

**文件：** `src/style.css`、`src/lesson.css`、`src/island.css`。

**问题：** 已有 Tailwind theme 和学习页变量，但 style.css 保留多轮同名选择器覆盖，部分主题颜色在不同文件重复定义，样式依赖加载顺序。

**未来建议：** 先列出正在使用的选择器、记录截图基准，再逐步集中 token。不能为了整理工程直接删旧样式，避免改变 UI。

## 四、数据结构体检

| 对象 | 当前设计 | 适用性与未来建议 |
| --- | --- | --- |
| Word | id、unitId、英文/中文、音标、wordType、例句来源、媒体 ID | 已支持教材覆盖与自动模板；一般 audio 字段存在，但当前单词编辑器主要提供图片上传。多教材共享词汇将需要稳定词汇 ID 与教材词条 ID 的区分 |
| Unit | courseId、wordIds、句型 ID、主题、草稿/可学习、学习目标 | 支持有序教材与目标驱动出题；未来需要内容版本与引用约束 |
| Lesson | lessonService 按每 5 个词动态切分 LessonOutline | 当前合理，但不是持久化内容实体；ID 是 unitId + 序号，增删/重排词会影响原课的含义 |
| LearningSession | 类型、题目计划、当前题、答案证据、反馈、重试、自动播放 ID | 已支持多 Session、恢复与即时再练，不需要重新从零开发学习引擎；未来可区分不可变计划与运行状态 |
| WordProgress | 理解/听力/拼写/句子、总体熟练度、复习日期、成功天数、错误和证据 | 已有跨天表现与证据去重；未来可验证真实学习效果、优化权重与增长上限 |
| UserProgress | 星星、金币、已完成课/单元、活跃教材 | 没有 learnerId；当前只代表此浏览器的一个学习者 |
| PetState / rewardLedger | 宠物蛋、伙伴、课奖励/复习奖励/每日成长账本 | 防重复领取已实现并有测试；将来多用户与同步需按用户隔离账本 |
| AppData | schemaVersion=3，内容+进度+历史+设置聚合 | 有 1/2 → 3 迁移；当前单用户够用，多用户需要内容库与学习者数据分离 |

### 需要明确的长期约束

1. **教材修订与学习历史：** `buildLessonOutlines` 的课 ID 来自顺序。`contentService` 的 invalidateUnitLessons 在部分词条变更时清除完成标记，奖励账本保留原记录。应先定义“修改教材后是同一课修订还是新课”，再设计内容版本；这里记录的是模型约束，未判定所有场景都错误。
2. **容量与速度：** 每次业务操作常使用 structuredClone；store.save 会同步序列化完整 AppData。sessionHistory、答案与 processedEvidenceIds 没有总容量策略，长期增长可能接近 LocalStorage 配额并增加保存耗时；本轮未做长期容量压力测试。
3. **单用户边界：** 目前没有用户标识、服务端存储或同步协议，换域名也不会共享 LocalStorage。未来多用户不能只新增登录按钮。
4. **媒体与数据恢复：** backupService 先逐个恢复媒体，再保存 AppData，跨 IndexedDB 与 LocalStorage 没有统一事务。中途失败可能留下部分媒体；建议未来做恢复前校验、暂存与失败清理。
5. **家长入口：** 长按是减少儿童误触的交互措施，`/admin` 路由本身不提供身份授权。对于当前本机应用，这不是服务器权限系统；未来有云账户后需重新设计授权。

## 五、未来推荐结构（本轮不执行）

```text
english-island/
├── src/
│   ├── app/router/
│   ├── components/
│   │   ├── learning/
│   │   ├── rewards/
│   │   └── admin/
│   ├── pages/
│   ├── learning-engine/          可由 services/learningEngine 渐进迁入
│   ├── services/                 内容、会话、存储、音频、备份、迁移
│   ├── store/                    现有单 store 无需为了命名改成 stores
│   ├── hooks/                    自动播放与页面流程抽取后再建立
│   ├── types/
│   ├── utils/
│   ├── data/                     可公开且有使用许可的示范数据
│   ├── testing/
│   └── styles/                   未来集中 token 与页面样式
├── public/
│   ├── images/                   有新增文件式插画再建立；现有 SVG 可保留组件
│   └── audio/
├── docs/
│   ├── PRD.md                    将已有开发依据整理为入口索引
│   ├── LearningEngine.md         链接现有 V1.2 文档，不重复改写规则
│   ├── PROJECT_HEALTH_REPORT.md
│   └── GITHUB_DESKTOP_GUIDE.md
├── scripts/
├── .github/workflows/            确认后添加自动 typecheck/test/build
├── package.json
├── package-lock.json
├── README.md
└── .gitignore
```

先建立版本管理，再小步整理。当前只有一份 demoCourse，不需要机械建立空的 data/units、data/lessons 或 hooks；私人教材继续存浏览器，不放进仓库。

## 六、GitHub 上传准备检查

### 当前仓库状态

- 主项目根目录没有 `.git`，本轮保持这个状态。
- `site-online/.git` 是此前发布静态产物的独立仓库，不是完整应用源代码仓库；本次只读取其状态，工作树干净。
- 将来应在包含 src、package.json 的根目录建立源码仓库，排除 site-online。不要把嵌套仓库当作子模块自动提交。

### 应提交与应忽略

| 应提交 | 应保留本机、忽略上传 |
| --- | --- |
| src、public 中的合法示范素材 | node_modules、.npm-cache、dist、coverage、日志 |
| package.json、package-lock.json | .env 及本地凭据（.env.example 可提交空白示例） |
| Vite/TypeScript 配置、index.html、qa.html | site-online 及其 .git / 托管配置 |
| scripts、可公开开发文档与测试 | 发布包、部署归档、原型参考图、本地验收截图 |
| README、.gitignore、本轮报告与指引 | 学习数据备份、私人教材、机器特定发布与浏览器验收 JSON |

不要删除依赖、旧发布目录或验收截图来减小上传大小，忽略规则即可。若未来需要作品集截图，可另挑选合成数据截图放入公开文档目录。

### 凭据检查结果与边界

检查工作目录中的源码、脚本、配置、文档和资源文件名；跳过依赖、缓存、Git 对象与生成代码内容。检查环境文件、私钥/凭据文件名及常见 GitHub/OpenAI/云密钥和直接密码赋值模式。未发现匹配项；`.env` 文件也未发现。

浏览器数据没有被导出或读取；没有发现当前目录中的学习备份文件。任意改名的私有 JSON 不可能仅靠文件名规则全部识别，最终上传仍应查看 Desktop 的文件清单。

`.gitignore` 原来只有 5 条规则，本轮扩展了环境变量、凭据、系统临时文件、嵌套发布仓库、截图和备份规则。用临时 Git 元数据检查真实忽略行为，未初始化主项目：依赖、dist、site-online、备份应被忽略；src、固定录音、锁文件与 `.env.example` 应保留。

额外尝试 npm audit，但响应没有可用的漏洞统计，本轮依赖漏洞审计未完成，不能把结果当作零漏洞；没有运行 audit fix 或升级依赖。

## 七、实际运行验证

| 检查 | 结果 | 证据 / 范围 |
| --- | --- | --- |
| 安装依赖 | Success | npm install --cache .npm-cache --no-audit --no-fund；up to date，退出 0 |
| 本地启动 | Success | npm run dev -- --port 4186 --strictPort；Vite ready |
| 本地响应 | Success | 首页与 src/main.tsx 返回 HTTP 200，页面包含 root 挂载节点 |
| 类型检查 | Success | npm run typecheck，退出 0 |
| 自动测试 | Success | npm test：16 个测试文件，162 项通过 |
| 生产构建 | Success | npm run build，退出 0；JS 414.74 kB / gzip 131.16 kB，CSS 67.24 kB |
| 忽略规则 | Success | 用 Git 检查上传清单与正反例，主目录未创建 .git |

```text
Build: Success
问题：本轮安装、启动、类型检查、自动测试和构建没有失败项。
```

这是现有安装环境验证，不等同于全新机器 npm ci 验证。本轮没有重跑手机截图验收、真实手机流量或全年学习压力测试；也没有改动界面。为了体检启动的临时开发服务会在检查完成后停止。

## 八、工程健康状态

评分是基于本次证据的工程判断，不是自动质量认证。

| 维度 | 分数 | 原因 |
| --- | --- | --- |
| 工程规范 | **7/10** | 标准构建、类型、锁文件、服务分层齐备；尚无根源码 Git、CI、统一格式化/静态规则 |
| 业务分层 | 7/10 | 引擎已独立；StudyPage、内容管理和会话服务仍聚合较多流程 |
| 数据可维护性 | 7/10 | 有迁移、备份与证据账本；单用户、全量保存、教材版本语义仍需完善 |
| 测试基础 | 8/10 | 162 项测试通过；浏览器脚本依赖外部工具环境，缺少自动执行入口 |
| 发布与交接 | 5/10 | 可构建；公网入口被拦、腾讯云未部署、许可证和素材范围未明确 |

### P0

未发现阻断本地启动、现有自动测试或构建的 P0。若验收目标是“手机流量现在能稳定打开”，旧托管平台的访问拦截仍是该目标的阻断项，本轮按用户范围只记录。

### P1

1. **源码版本管理缺失：** 根目录尚无仓库；旧 site-online 只管理发布产物。先建立源码基线，防止后续整理无法回退。
2. **正式部署未闭环：** 旧 Sites 手机直连失败；腾讯云尚未完成。迁移时还需 SPA 回退、HTTPS、音频与直连验证。
3. **学习数据仅在浏览器：** GitHub 不保护手机数据。持续使用需要明确备份流程，云同步另做规划。
4. **教材版本与课 ID：** 按顺序生成课 ID，内容修订会改变其含义；完成标记与奖励账本的修订策略需要明确。

### P2

1. 学习/成人页面流程、长 JSX 与层叠样式的维护复杂度。
2. 全量同步存储、历史增长与跨存储恢复的容量/失败策略。
3. 浏览器验收脚本用到 Playwright，但没有项目依赖与便携安装流程；CI、lint、格式化目前也没有建立。
4. Service Worker 缓存名固定为 shell-v2，非导航资源采用缓存优先；更新同名录音/图标时应设计缓存版本与更新测试。
5. 尚无 LICENSE，内置合成录音与图像公开分发范围需确认；包版本 1.0.0 和产品文档 V1.2 需约定对应关系。
6. 自动播放标记在播放前保存，有利于避免重放；如果播放被禁止，恢复后不会再自动尝试。未来应明确“一次尝试”与“一次成功”的产品语义，保留手动按钮。

这些事项均未自动修复。

## 九、建议下一阶段顺序

1. 阅读本报告，先确认整理范围与仓库公开性。
2. 用 GitHub Desktop 创建根源码仓库，检查文件清单，保存首个版本；指引见 GITHUB_DESKTOP_GUIDE.md。
3. 确认后再建立 typecheck/test/build 自动检查、统一版本和素材说明。
4. 继续腾讯云部署与手机直连验收，安排旧网址学习数据迁移。
5. 再小步抽取页面 hooks / 编辑器、明确教材内容版本与长期存储方案。
6. 学习引擎、熟练度与复习算法已经存在，后续应结合真实使用验证和调优，不重新从零开发。

**本轮到工程文档与上传准备为止，暂停等待下一步指令。**
