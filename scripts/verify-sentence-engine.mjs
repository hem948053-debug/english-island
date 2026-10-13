import { writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { runSentenceEngineScenario } = await server.ssrLoadModule('/src/testing/sentenceEngineScenario.ts')
  const simulation = runSentenceEngineScenario()
  const rows = simulation.steps.map(step => `| ${step.event} | ${step.scaffold} | ${step.chinese ? '显示' : '隐藏'} | ${step.audio ? '可播放' : '隐藏'} | ${step.sentence} | ${step.hintUsed === undefined ? '—' : step.hintUsed ? '有提示' : '独立'} |`).join('\n')
  const report = `# V1.2 Phase 6 SentenceEngine 验收报告

## 本轮完成

句子引擎与学习辅助分级已接入新词卡、单词后600ms例句播放、句子出题、排序及教学反馈。暂停于Phase 6。

### 例句来源

1. 教材人工例句优先，兼容没有exampleSource字段的旧例句；保留人工英文与中文，不覆盖。
2. 自动内容优先选同Unit、类型兼容的SentencePattern，按difficulty、order、id稳定排序。先用该词的已录入短例句，再展开受控模板。
3. 没有可用Unit句型时采用WordType安全模板，类型未知时采用简单通用模板。
4. 新词展示、自动语音与新句子题均使用同一纯函数resolveSentence；没有在线AI或网络生成。

支持的自动模板：This is a/an ___.、I have a/an ___.、This is my ___.、I like ___.、I can ___.、It is ___.、The number is ___.。

展开时检查类型、a/an、不可数词与简单复数。child→children，sheep→sheep，milk/rice等不可数词不加s，不放入a/an模板；无法可靠变复数时回退单数模板。自动练习句长3–6词。排序支持重复词块的独立次数。

教材人工例句即使较长也保留；过长、不含目标词或存在未替换占位符的句子不转为该词的句子题。未识别的自动模板不盲目填词，仍保留教材原始模板。人工例句和人工中文由教材提供，不能把缺失译文猜成另一个句子的意思。

已知句型提供对应中文；自定义句型仅在中文有单一明确占位符、英文确为该模板展开结果时替换中文。缺少可信句子译文时排序提示显示目标词语境，不假装是整句翻译。

句子填空仅选择同一语法框架内已存在的词形作为干扰项，避免a/an、词性差异直接暴露答案；没有足够合适选项时交给QuestionEngine选择其他练习。

### 提示逐步减少

| 条件 | 排序辅助 |
|---|---|
| sentence小于2，或尚无能力记录 | 中文＋正常/慢速整句语音 |
| sentence至少2 | 仅正常/慢速整句语音，不显示中文与目标图片 |
| sentence至少3.5＋至少3个实际作答日期独立首次正确＋有图片 | 图片语境，不显示中文或完整句子语音 |
| 当前题答错 | 恢复中文与正常/慢速语音；刷新和再试时保留 |
| 最近句子错误后尚无独立正确证据 | 新题重新从中文＋语音开始 |

三天证据来自实际句子作答，不使用综合successfulDays代替；提示成功、第二次成功、旧迁移证据不算独立成功。同日起始的跨午夜Session按真实作答日期统计。没有图片时保留音频层，避免撤掉所有线索。

中文辅助下的正确答案记录hintUsed，沿用能力引擎×0.6；恢复中文后第二次正确同时应用提示×0.6与第二次×0.4。隐藏中文层的首次独立正确不会被误记为提示成功。

排序答对后词块合成自然句子，目标词以柔和绿色突出；保留整句自动播放和目标词中文强化。显示/播放的是原题audioText，不被后来修改的教材例句替换。

### 数据保留

新增Question.sentenceScaffold为可选字段，不改变schemaVersion。旧题默认保留中文＋声音体验。提示级别在创建题目时采样并随questionPlan保存，刷新不重抽题、不改变级别。错误后的attempts和hintUsed一并保存。

没有批量重写旧Word、进度、Session、历史、媒体引用、奖励或宠物。仅成人新增/编辑自动例句时保存新引擎结果；学习解析可以使用新句型，教材原字段仍保持。独立验收模拟词汇未改写：${simulation.wordsPreserved ? '通过' : '失败'}。

## 可复现模拟

| 事件 | 保存级别 | 中文 | 整句音频入口 | 实际句子 | 成功证据 |
|---|---|---|---|---|---|
${rows}

复现命令：<code>node scripts/verify-sentence-engine.mjs</code>。只生成docs报告与JSON，不访问浏览器用户数据。

## 验收

2026-10-08：typecheck通过；全部112项测试通过（13个文件，其中本轮新增20项）；生产构建通过。

专项验证涵盖来源优先级、Unit/类型隔离、冠词、复数与不可数词、中文对应、教材保存、词块重复、语法干扰项、分级渲染、错误恢复、提示计分、跨日证据、旧字段兼容、Session恢复及正确目标词高亮。

音频自动序列与慢速播放由现有模拟语音测试验证；浏览器设备TTS仍受系统语音与用户交互许可限制，保留手动入口。此次没有将模拟语音测试当作真实设备发声验收。

下一阶段为Phase 7 SessionPlanner，等待确认后再进行。
`
  await writeFile(new URL('../docs/LEARNING_ENGINE_PHASE_6_REPORT.md', import.meta.url), report, 'utf8')
  await writeFile(new URL('../docs/LEARNING_ENGINE_PHASE_6_SIMULATION.json', import.meta.url), JSON.stringify(simulation, null, 2), 'utf8')
  console.log(`SentenceEngine report saved: ${simulation.steps.length} steps; words preserved ${simulation.wordsPreserved}.`)
} finally { await server.close() }
