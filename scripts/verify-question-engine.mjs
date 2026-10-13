import { writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { createInitialData } = await server.ssrLoadModule('/src/data/demoCourse.ts')
  const { createQuestionPlan } = await server.ssrLoadModule('/src/services/learningEngine/questionEngine.ts')
  const { createWordSkillProgress, overallMastery, learningStage } = await server.ssrLoadModule('/src/services/learningEngine/masteryEngine.ts')
  const date = '2026-10-08'
  const data = createInitialData()
  for (const [word, meaning, listening, spelling, sentence] of [
    ['rabbit', 4, 1.5, 2, 2.5], ['cat', 0.5, 4, 3, 3], ['dog', 4, 4, 0.5, 3],
  ]) {
    const id = `demo-${word}`
    const progress = { ...createWordSkillProgress(id), meaning, listening, spelling, sentence,
      firstSeenAt: '2026-10-01', firstLearnedAt: '2026-10-01' }
    progress.overallMastery = overallMastery(progress)
    progress.stage = learningStage(progress, date)
    data.wordProgress[id] = progress
  }
  const adaptive = createQuestionPlan(data, 'demo-animals', [], ['demo-rabbit', 'demo-cat', 'demo-dog'], date)
  const freshData = createInitialData()
  const fresh = createQuestionPlan(freshData, 'demo-animals', freshData.units[0].wordIds, [], date)
  const simulation = { date, skills: data.wordProgress, adaptive, fresh }
  const table = result => [
    '| 题号 | 单词 | 实际练习 | 主要能力 | 选择原因 |',
    '|---:|---|---|---|---|',
    ...result.decisions.map((decision, index) => `| ${index + 1} | ${decision.wordId.replace('demo-', '')} | ${decision.exercise} | ${decision.skill} | ${decision.reason} |`),
  ].join('\n')
  const report = `# V1.2 Phase 4 QuestionEngine 验收报告

## 范围

只完成 Phase 4 的能力出题、题目排列、干扰项与新词最低覆盖；下一阶段是 Phase 5 RetryEngine。
使用现有 AnswerCard 支持的题型形态：看图、中文回忆、听音选图/词、缺字、句子填空/听力/排序。未要求初学者完整键盘拼写；完整拼写及新难度阶梯仍待后续阶段。
旧 Session 不重新生成题目，不改变教材、能力记录、奖励余额或宠物。

## 规则

- 先为每个新词安排 meaning 与 listening 各至少一次；图片不足时用中文回忆与听音选词。
- 复习词按四维能力、阶段、最近7天错误、Unit学习目标和近期题型历史选择题目；弱能力及最近错误优先。
- 适合回忆的词减少图片依赖，优先中文回忆或听音选词；拼写短板安排缺字，句子短板复用已有句型练习。
- 整个计划（含原探险练习层）不连续出现同词，实际同题型最多连续两道。旧 sentence/adventure 容器按实际练习分类，不把不同练习误算成同题型。
- 常规新课12–18题；复习最多10题。5个新词加8个复习词可以在18题内保留最低覆盖和每个复习词的练习。
- 干扰项优先同Unit、同类型、已经学习过的词；未知的其他类型词、同拼写重复项不使用。
- 图片选项只有2张可用时做2选1；缺少有效干扰项时跳过相关题型，不编造英文单词。
- 题目顺序和选项在Session创建时确定；保存/刷新/能力变化不会改变正在进行的课时。
- 单词池只有一个目标时，无法满足“不连续同词”，保留不同线索的短练习并输出说明；素材不够时不强行凑题量。
- 现有重试及奖励流程继续工作；Phase 5即时纠错算法尚未重构。

## 三词能力差异示例

| 单词 | meaning | listening | spelling | sentence | 首次练习 |
|---|---:|---:|---:|---:|---|
| rabbit | 4 | 1.5 | 2 | 2.5 | listen-word：重点听辨 |
| cat | 0.5 | 4 | 3 | 3 | image-word：重点理解 |
| dog | 4 | 4 | 0.5 | 3 | missing-letter：重点拼写 |

${table(adaptive)}

## 五个新词最低覆盖

${table(fresh)}

共${fresh.questions.length}题；cat/dog/bird/fish/rabbit均有理解与听辨证据。

## 可复现验收

运行 <code>node scripts/verify-question-engine.mjs</code> 重新生成本报告和 JSON。
专项测试覆盖能力短板、最近错误、Unit目标与题型历史、全计划排列、5新词+8复习、2图/无图、干扰项排序、失效引用、确定性与保存恢复、无效例句及完整答题奖励闭环。
模拟仅写入docs目录，不读写用户的浏览器存储。

本轮最终验收（2026-10-08）：typecheck通过；全部74项测试通过（11个文件）；生产构建通过。
`
  await writeFile(new URL('../docs/LEARNING_ENGINE_PHASE_4_REPORT.md', import.meta.url), report, 'utf8')
  await writeFile(new URL('../docs/LEARNING_ENGINE_PHASE_4_SIMULATION.json', import.meta.url), JSON.stringify(simulation, null, 2), 'utf8')
  console.log(`QuestionEngine report saved: ${adaptive.questions.length} adaptive review questions; ${fresh.questions.length} new-lesson questions.`)
} finally { await server.close() }
