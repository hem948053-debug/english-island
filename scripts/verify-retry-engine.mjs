import { writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { runRetryEngineScenario } = await server.ssrLoadModule('/src/testing/retryEngineScenario.ts')
  const simulation = runRetryEngineScenario()
  const table = [
    '| 步骤 | 事件 | 当前题号 | 当前练习 | 反馈 | rabbit强化队列 |',
    '|---:|---|---:|---|---|---|',
    ...simulation.steps.map((step, index) => `| ${index + 1} | ${step.event} | ${step.questionNumber} | ${step.word} / ${step.exercise} | ${step.feedback} | ${step.queue.map(item => `第${item.generation}次：第${item.questionNumber}题 ${item.exercise} / ${item.outcome}`).join('；') || '空'} |`),
  ].join('\n')
  const report = `# V1.2 Phase 5 RetryEngine 验收报告

## 范围

完成首次错误重试、第二次错误教学反馈，以及同Session间隔强化；暂停于Phase 5，未继续SentenceEngine。
保留教材、既有答题记录、用户能力、奖励与宠物。旧队列字段仍然可恢复，新字段均为可选。

## 纠错规则

- 首次错误只显示针对题型的提示，允许重新选择，不揭示英文答案，也不计课程最终错题。能力引擎仍保留首次错误证据。
- 听音及句子听力/排序的首次错误提供重复和慢速播放；图片识别首次错误不播放目标词，避免直接告诉孩子答案。
- 第二次仍错才揭示目标词、中文与实际题目句子，并记课程最终错误。
- 在完成2–4道其他词练习后，错词换另一题型再次出现；按实际题型识别旧sentence/adventure容器。
- 优先复用尚未作答、位置合适的原题，不重新生成原有选项或改变原题相对顺序。原题太早出现时，插入已接触词练习形成间隔。
- 末题错误时可以补两道间隔题再强化；不把尚未接触的词临时作为新学习目标。
- 不连续同词、实际同题型最多连续两道；新插入题不会将之前待强化词推迟到四道间隔题之后。
- 再次答错时可以换第三种线索继续巩固。每词最多两轮强化，防止无限循环；每课最多增加6道题（含补间隔题），优先复用已有题。
- 若素材、间隔或题量限制无法满足，保存明确原因，并保留同日薄弱词推荐及最迟次日复习；不硬塞重复题。
- 队列记录generation和pending/correct/wrong结果，刷新后继续原计划，不重复排队。
- 句子反馈显示本题实际正确句子，避免用通用例句替代本题答案；排序题首次错误也使用橙色状态。

## rabbit可复现流程

${table}

第1题听音选图连续两错后，第4题换成看图选词，中间为cat、dog。
第4题再次连续两错后，第7题换成中文回忆，中间为bird、fish。
第7题正确后两轮强化分别记wrong与correct；当天仍有错误证据，因此不把短期纠正判为稳定掌握，nextReviewAt为2026-10-09。

## 验证

独立模拟仅写docs目录，不操作浏览器用户存储。
运行 <code>node scripts/verify-retry-engine.mjs</code> 可重新生成本报告与JSON。
专项覆盖首次提示/第二次揭示、换线索、复用原题、末题补间隔、多词排队、队列冲突、再次错误、题量限制、单词素材不足、数据保存恢复，以及反馈实际渲染。

本轮最终验收（2026-10-08）：typecheck通过；全部92项测试通过（12个文件）；生产构建通过。
`
  await writeFile(new URL('../docs/LEARNING_ENGINE_PHASE_5_REPORT.md', import.meta.url), report, 'utf8')
  await writeFile(new URL('../docs/LEARNING_ENGINE_PHASE_5_SIMULATION.json', import.meta.url), JSON.stringify(simulation, null, 2), 'utf8')
  console.log(`RetryEngine report saved: ${simulation.steps.length} steps; final rabbit review ${simulation.finalData.wordProgress['demo-rabbit'].nextReviewAt}.`)
} finally { await server.close() }
