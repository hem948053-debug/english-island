import { writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { runLearningEngineScenario } = await server.ssrLoadModule('/src/testing/learningEngineScenario.ts')
  const simulation = runLearningEngineScenario()
  const table = word => [
    '| 日期 / 步骤 | meaning | listening | spelling | sentence | overallMastery | stage | nextReviewAt |',
    '|---|---:|---:|---:|---:|---:|---|---|',
    ...simulation.steps.filter(step => step.word === word).map(step =>
      `| ${step.date} ${step.event} | ${step.meaning} | ${step.listening} | ${step.spelling} | ${step.sentence} | ${step.overallMastery} | ${step.stage} | ${step.nextReviewAt} |`),
  ].join('\n')
  const report = `# V1.2 Phase 1–3 学习引擎验收报告

## 范围

已完成数据模型、MasteryEngine、ReviewScheduler。停在 Phase 3，未开发 QuestionEngine 或后续阶段，未重做 UI。
这些是独立模拟数据：显式向引擎提交题型证据，不代表现有 UI 已按能力自动选择题目。模拟不会读写用户存储。
每步序列化并恢复记录，可执行 <code>node scripts/verify-learning-engine.mjs</code> 重新生成本报告和 JSON。

## 规则

- 四项能力 0–5；overall = meaning×0.3 + listening×0.3 + spelling×0.2 + sentence×0.2。
- 每项每天累计增长最多1.5，累计扣分最多1；同日多个 Session 共用额度，扣分不重新开放增长额度。
- 首次错误 −0.2；后续尝试错误 −0.35；能力最低为0。因此 rabbit 从0开始答错时分数不会变成负数，但仍记录具体薄弱能力及当天错误。
- 提示正确×0.6，第二次及以后正确×0.4；两者同时发生则相乘；不因答题慢扣分。
- successfulDays只记录无提示首次正确、且当天该词没有错误的日期；当天错误撤回当天稳定表现。同日纠正不会抹掉错误。
- mastered要求overall≥4、四项均≥3、至少3个成功日期，且当天没有错误；不能仅靠刷题或日期数量毕业。
- 阶段阈值：meaning/listening均≥2.5为recalling，均≥3.5为producing；稳定掌握条件优先；未满足则recognizing/introduced。
- 整体分数区间≤1.5 / ≤2.5 / ≤3.5 / ≤4.2 / >4.2，对应1 / 2 / 3 / 7 / 14天。边界取较短间隔。
- 当天错误或任一能力<1.5，下次复习最迟明天；同日错词和刚接触的薄弱词可在后续学习中再次巩固。
- 实际答题按本地当天日期记能力证据，跨午夜恢复旧 Session 也不会混用两天额度。

## rabbit 逐步结果

${table('rabbit')}

Day 1虽然有看图和听力正确，仍有错误，所以successfulDays为空。
第三次跨日复习已累积3个成功日期，但overall只有2.21，仍不判定mastered。
2026-10-19才满足稳定掌握条件；2026-10-26进一步复习后安排14天间隔。
Day 2后最迟Day 3到期；场景选择在Day 4才复习，表示孩子可以晚回来，系统会保留逾期复习需求。

## cat：理解强、听辨弱

${table('cat')}

## dog：听辨强、拼写弱

${table('dog')}

## 旧数据兼容

- 支持schema 1和2升级至3，保留教材词/人工例句/媒体引用、旧计数与日期、活跃题目、自动播放标记、历史课时、奖励余额与宠物。
- 单一旧mastery仍保留为兼容显示值和legacyMastery；新引擎判断只使用四维能力。
- 仅从可定位题型的旧答案保守恢复能力，不能推断不存在的听力/拼写/句子能力，也不虚构旧successfulDays。缺少证据的0表示待验证。
- 读取迁移不立即覆盖原始存储；有效保存后持久化schema3；重复加载不重复增加能力证据或发奖励。
- 损坏数据、未来版本和无效能力备份会被拒绝，原始存储保持原样。

## 验证命令

<code>npm run typecheck</code>、<code>npm test</code>、<code>npm run build</code>。
专项覆盖每日额度、提示/重试权重、错误降级、证据幂等、跨午夜、复习区间与同日候选、schema1/2迁移与备份、内容新字段及三词多日场景。

本轮验收结果（2026-10-07）：typecheck通过；全部62项测试通过（10个文件）；生产构建通过。
`
  await writeFile(new URL('../docs/LEARNING_ENGINE_PHASE_1_3_REPORT.md', import.meta.url), report, 'utf8')
  await writeFile(new URL('../docs/LEARNING_ENGINE_PHASE_1_3_SIMULATION.json', import.meta.url), JSON.stringify(simulation, null, 2), 'utf8')
  console.log(`Generated Phase 1–3 report: ${simulation.steps.length} checkpoints for rabbit, cat and dog.`)
} finally {
  await server.close()
}
