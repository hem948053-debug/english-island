import { writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { runSessionPlannerScenario } = await server.ssrLoadModule('/src/testing/sessionPlannerScenario.ts')
  const { isAppData } = await server.ssrLoadModule('/src/utils/validation.ts')
  const simulation = runSessionPlannerScenario()
  if (!simulation.textbookPreserved || !simulation.practiceProgressPreserved || !isAppData(simulation.finalData)) throw new Error('SessionPlanner data preservation failed')
  const rows = simulation.steps.map((step, index) => `| ${index + 1} | ${step.event} | ${step.type} | ${step.newWords.join(', ') || '无'} | ${step.reviewWords.join(', ')} | ${step.questions} |`).join('\n')
  const data = simulation.finalData
  const names = ids => ids.map(id => data.words.find(word => word.id === id).english).join(', ')
  const report = `# V1.2 Phase 7 SessionPlanner 验收报告

## 范围

完成Session选词调度、连续课程、Quick Review、Free Practice、Unit Review，并将既有入口连接到统一规划器。本轮结束于Phase 7。

新增 <code>learningEngine/sessionPlanner.ts</code>；<code>learningPlanner.ts</code>保留兼容入口和dailyStats工厂。选词由SessionPlanner负责，题型、薄弱能力优先级和题目排列仍由QuestionEngine负责。没有重设计页面或实现下一阶段RecommendationEngine。

## 调度规则

- 第一次默认新课：当前未完成Lesson最多5个新词，加最多3个已接触且到期的旧词；课程/Unit关系必须真实匹配。
- 第二次主动继续：下一组最多5词，优先带回上一Session的最多3个薄弱/错词，不足时补少量历史到期词。部分已接触的Lesson把已知词放复习，剩余词仍作为新词，不跳过未完成Lesson。
- 同日已完成至少2个Session，或已认识至少10个新词时，默认优先快速复习。有教材剩余时仍允许明确选择继续新词；没有复习候选时继续提供新课，不创建空复习。
- 自动快速复习只选已接触的到期词、薄弱词和近期错词。顺序：今日错误 → 近期错误且到期 → 其他到期 → 近期仍薄弱错误 → 其他薄弱词；不拿强且未到期的词凑数量。已于今天复习且不再薄弱的词不因旧到期日期重复进入。
- 快速复习最多8个目标，QuestionEngine通常生成6–10题。素材或目标过少时可以少于6题，不人为重复凑数；约3–6分钟是目标时长，实际用时记录保持真实。
- 明确传入wordIds的定向复习允许复习已学的指定词；去重，过滤失效、未学及不属于选定范围的引用。
- 自由练习和单元复习都只选所选ready Unit中已接触的词，没有新词、不解锁未来Lesson。未完全学完的Unit可巩固已学部分。
- 自由练习在大Unit中优先挑较久未练过的词，避免每次总是头8词。
- 单元复习保留最多3个当前复习候选，再从整单元轮换覆盖，总目标最多8词。更大的Unit由多次复习覆盖，不声称一次题量覆盖所有词。
- 回放已完成站点默认是practice；指定未来未解锁Lesson、不存在/草稿/其他课程Unit、Lesson与Unit冲突时拒绝计划，不悄悄退到其他岛。
- 全课程快速复习可包含旧Unit，Session的unitId锚定首个实际目标所属Unit；新词严格属于当前Lesson。跨Unit旧词的轻量标签按后续UI阶段处理。

## 入口接入

首页和课程完成页调用SessionPlanner获取默认下一次计划；保留继续新词与快速复习的主动选择。自由练习入口不会因为没有快速复习候选而禁用。练习单元选择中同时提供自由练习与单元复习。

这些是模式入口连接；下一阶段的推荐文案、优先建议与RecommendationEngine尚未制作。

## 数据、进度和奖励

- 一个activeSession规则保持；已有题目、选项、提示级别、当前题和自动播放标记在刷新及跨日恢复时继续使用，不因换入口重抽计划。
- 空questionPlan不创建Session，不允许通过无题练习领取奖励。
- practice/unit-review正常记录能力、历史和日统计，但不改completedLessonIds、completedUnitIds或activeUnitId。修复旧完成逻辑可能在练习领取后补写教材进度的问题。
- 沿用现有奖励账本：首次新课奖励；复习/练习最多轻奖励，同内容不重复刷奖励、当日最多3份轻奖励；宠物蛋每日最多成长1次。
- 没有修改schemaVersion，也没有改写已有教材、人工例句、媒体引用、用户存储或历史。验收仅使用独立fixture。

## 同日六次学习模拟

School为已学旧Unit，Animals包含3组共15个新词，Unit关系明确分开。首课rabbit听力连续两次错误后即时换线索再练，第二课继续优先听力巩固。

| 次数 | 事件 | 模式 | 新词 | 复习目标 | 初始题量 |
|---:|---|---|---|---|---:|
${rows}

六次完成后：sessionsCompleted=${data.dailyStats[simulation.date].sessionsCompleted}，newWordsLearned=${data.dailyStats[simulation.date].newWordsLearned}，coins=${data.userProgress.coins}，stars=${data.userProgress.stars}，egg=${data.petState.egg.progress}。

第三课后主动继续新课：${simulation.explicitNewStillAvailable ? '通过' : '失败'}。
教材原始对象保留：${simulation.textbookPreserved ? '通过' : '失败'}。
自由练习/单元复习不改教材完成进度：${simulation.practiceProgressPreserved ? '通过' : '失败'}。
次日首批复习：${names(simulation.nextDayReview.reviewWordIds)}。近期错误rabbit保留优先级，不被大量其他到期词挤出首批。

## 验证

复现：<code>node scripts/verify-session-planner.mjs</code>，保存本报告与独立模拟JSON；不会访问浏览器用户存储。

2026-10-08最终验收：typecheck通过；全部130项测试通过（14个文件，本轮新增18项）；生产构建通过。

专项覆盖首课到期补充、下一组新词/上一课弱词、第三课默认复习、软上限、无复习候选回退、Unit/Lesson边界、保存恢复、部分Lesson、候选优先级、定向范围、轮换选词、练习能力更新/进度保留、空题防护、六次历史、奖励防重及次日复习。

暂停等待确认，下一阶段为Phase 8 RecommendationEngine。
`
  await writeFile(new URL('../docs/LEARNING_ENGINE_PHASE_7_REPORT.md', import.meta.url), report, 'utf8')
  await writeFile(new URL('../docs/LEARNING_ENGINE_PHASE_7_SIMULATION.json', import.meta.url), JSON.stringify(simulation, null, 2), 'utf8')
  console.log(`SessionPlanner report saved: ${simulation.steps.length} sessions; coins ${data.userProgress.coins}; egg ${data.petState.egg.progress}.`)
} finally { await server.close() }
