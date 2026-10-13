可以。现在应该把项目从“继续加页面”切换到真正的 **学习引擎阶段**。

目标用户正式收窄为：

> **小学二至四年级，尤其是刚开始系统学习英语的孩子。**

现阶段不考虑账号、云同步、商业化、支付等上线基础设施，核心目标只有一个：

> **先让这个软件真正帮助你妹妹把课内单词听懂、认出、记住、会拼，并能放进简单句子里。**

下面这份建议直接保存为：

`docs/LEARNING_ENGINE_V1_2.md`

然后让 Codex 以它作为下一阶段唯一开发依据。

---

# 《英语小岛 V1.2》核心学习引擎开发方案

## 1. 本阶段开发目标

现有产品已经具备不错的 UI、探险、多次学习、奖励、宠物蛋和基础题型。

下一阶段不要继续大量增加视觉功能。

重点把学习流程从：

> 学5个词 → 做一些随机题 → 完成

升级成：

> **认识 → 理解 → 听辨 → 回忆 → 拼写 → 句子运用 → 错误强化 → 间隔复习 → 真正掌握**

最终系统必须能够回答三个问题：

**这个孩子哪些词已经会了？**

**这个词具体是哪方面不会？**

**下一道题最应该让她练什么？**

---

# 2. 一个非常重要的原则

以后不要只有：

```ts
mastery = 3
```

因为：

一个孩子可能看到 🐰 知道是 `rabbit`，

但是：

听到 `rabbit` 不知道是什么；

看到“兔子”想不起 `rabbit`；

也不会拼写 `rabbit`。

所以：

**“会不会一个单词”必须拆成多个能力。**

---

# 3. WordSkillProgress：核心能力模型

替换原来单一 mastery 逻辑。

建议：

```ts
interface WordSkillProgress {
  wordId: string

  meaning: number
  listening: number
  spelling: number
  sentence: number

  overallMastery: number

  firstSeenAt?: string
  lastReviewedAt?: string
  nextReviewAt?: string

  successfulDays: string[]

  correctCount: number
  wrongCount: number

  recentErrors: SkillError[]

  stage:
    | "introduced"
    | "recognizing"
    | "recalling"
    | "producing"
    | "mastered"
}
```

四项能力范围统一：

```text
0 ～ 5
```

分别代表：

| 能力 | 含义 |
|---|---|
| meaning | 看图/中文能否认出英文 |
| listening | 听声音能否认出意思或拼写 |
| spelling | 是否能正确拼写 |
| sentence | 是否能理解和使用简单句型 |

妹妹不需要看到这些数字。

儿童端仍然可以只显示：

`★★★☆☆`

复杂数据只用于内部决定下一步学什么。

---

# 4. overallMastery 不要简单平均

建议：

```ts
overallMastery =
  meaning * 0.30 +
  listening * 0.30 +
  spelling * 0.20 +
  sentence * 0.20
```

对于二至四年级初学者：

**理解与听力优先于完整拼写。**

因此：

meaning 和 listening 权重稍高。

---

# 5. 一个词不能在一天内直接“五星毕业”

这是非常关键的。

即使妹妹今天把 rabbit 连续答对10次，

也不能判断：

> 已完全掌握。

真正记住必须经过：

**跨天复习。**

增加：

```ts
successfulDays: string[]
```

建议：

```text
★☆☆☆☆
认识过

★★☆☆☆
当天能够基本认出

★★★☆☆
能够看懂 + 听懂

★★★★☆
至少跨2天正确回忆

★★★★★
至少跨3个不同日期稳定表现，
并且没有明显能力短板
```

这样才不会出现：

今天疯狂刷题 → 所有词五星。

---

# 6. WordLearningStage

每个词自动经历五个阶段：

```text
introduced
↓
recognizing
↓
recalling
↓
producing
↓
mastered
```

## introduced

第一次接触。

主要做：

图片 + 英文 + 中文 + 发音 + 简单例句。

例如：

> 🐰  
> rabbit  
> 兔子  
> 🔊 rabbit  
> This is a rabbit.

---

## recognizing

目标：

**能够识别。**

题型：

图片 → 英文

听声音 → 图片

英文 → 中文/图片

这一阶段辅助最多。

---

## recalling

目标：

**不靠图片也能想出来。**

题型：

中文 → 英文

声音 → 英文

简单缺字：

> r _ bbit

此时开始减少视觉辅助。

---

## producing

目标：

**主动输出。**

题型：

拼单词

完整拼写

句子填空

词块排序

---

## mastered

进入：

间隔复习。

不会天天刷。

但：

1天、3天、7天、14天以后重新出现。

如果之后答错：

自动退回：

recalling / producing。

---

# 7. QuestionEngine 不再“随机出题”

这是整个 V1.2 最重要的改造。

目前如果只是：

```ts
randomQuestionType()
```

需要废弃。

新逻辑：

```text
WordSkillProgress
+
WordLearningStage
+
最近错误
+
Unit教学目标
+
题型历史
↓
QuestionEngine
↓
决定最值得练的一题
```

例如：

rabbit：

```text
meaning = 4
listening = 1.5
spelling = 2
sentence = 2.5
```

系统应该优先：

> 🔊 rabbit → 选择 rabbit

而不是继续：

> 🐰 → rabbit

因为孩子已经会看图识别了。

---

# 8. 正式定义题型与能力

建议支持：

| 题型 | 主要训练 |
|---|---|
| image-word | meaning |
| listen-image | listening |
| listen-word | listening + recognition |
| chinese-word | recall |
| missing-letter | spelling |
| letter-order | spelling |
| full-spelling | spelling |
| sentence-fill | sentence |
| sentence-order | sentence |
| sentence-listening | listening + sentence |

暂时不要加入语音识别。

---

# 9. 难度必须逐渐提升

例如 `rabbit`：

### 第一次

```text
🐰

rabbit
兔子
🔊
```

### 简单

```text
🐰

cat
dog
rabbit
fish
```

### 稍难

```text
🔊 rabbit

cat
rabbit
bird
dog
```

### 再难

```text
兔子

cat
rabbit
dog
bird
```

### 拼写

```text
r _ bbit

a / e / i
```

### 主动输出

```text
🐰

输入：
rabbit
```

不要孩子刚认识 rabbit 就马上让她完整输入。

---

# 10. QuestionEngine 出题约束

必须加入以下规则：

### 同一个单词

不能连续两题出现。

### 同一种题型

最多连续两题。

### 新词

本 Session 至少获得：

一次 meaning 练习

+

一次 listening 练习。

### 错词

在：

2～4题以后

再次出现。

不能马上重复原题。

### 再次出现时

尽量更换题型。

例如：

第一次：

```text
🔊 rabbit → 图片
```

答错。

后面：

```text
🐰 → rabbit
```

而不是再把原题复制一次。

---

# 11. Distractor 错误选项也要变聪明

不要完全随机选错误答案。

优先级：

```text
当前Unit单词
↓
同类型词
↓
已经学习过的词
```

例如：

目标：

rabbit

错误选项：

cat / dog / bird

合理。

不要：

rabbit / pencil / mother / red

这种完全无关联组合。

---

# 12. 新词 Session 结构

一个普通新课 Session：

建议控制：

**8～12分钟。**

5个新词。

流程：

```text
认识5个词
↓
基础识别
↓
听力
↓
回忆
↓
少量拼写/句子
↓
薄弱词再次出现
↓
总结
```

正式题目：

约：

12～16题。

最多：

18题左右。

不是所有5个词：

每种题型全部做一次。

否则会非常疲劳。

---

# 13. QuestionPlan 在 Session 创建时确定

不要刷新页面以后：

重新随机。

创建 LearningSession 时生成：

```ts
questionPlan
```

然后持久化。

确保：

刷新

退出再回来

页面重渲染

都不会改变：

题目顺序和选项。

---

# 14. LearningSession 正式定义

一天允许无限多个 Session。

建议：

```ts
interface LearningSession {
  id: string

  date: string

  type:
    | "lesson"
    | "review"
    | "practice"
    | "unit-review"

  courseId: string
  unitId: string
  lessonId?: string

  newWordIds: string[]
  reviewWordIds: string[]

  questionPlan: Question[]

  currentQuestionIndex: number

  answers: AnswerRecord[]

  retryQueue: RetryItem[]

  autoPlayedWordIds: string[]
  autoPlayedQuestionIds: string[]

  startedAt: string
  completedAt?: string

  status:
    | "active"
    | "completed"
    | "abandoned"
}
```

App：

```ts
activeSession?: LearningSession

sessionHistory: LearningSession[]
```

同一时间只允许：

一个 activeSession。

---

# 15. 多 Session 调度

## 第一次学习

建议：

```text
5个新词
+
今天到期的少量复习词
```

---

## 第二次继续学习

如果妹妹主动选择继续：

```text
下一组5个新词
+
上一Session中的2～3个薄弱词
```

---

## 第三次及以后

系统默认推荐：

> 复习一下

优先：

今天错过的词

+

历史到期词。

但仍然提供：

> 继续学习新词

不硬锁。

---

# 16. 每日新词只做“软上限”

默认：

```ts
RECOMMENDED_NEW_WORDS_PER_DAY = 10
```

学习到10个以后：

首页：

> 今天已经认识10个新朋友啦！

> 复习一下，会记得更牢～

主按钮：

**复习一下**

次按钮：

**继续学习新词**

绝对不要：

> 今日学习次数已用完。

---

# 17. RetryQueue：同一次学习里的即时纠错

错误以后：

不能只：

`wrongCount++`

第一次答错：

不给正确答案。

显示针对题型的提示。

例如看图题：

> 再看看图片，想想它的英文～

第二次仍然错误：

显示：

> rabbit = 兔子  
> 🔊 rabbit  
> This is a rabbit.

然后：

```ts
retryQueue.push(...)
```

重新出现位置：

当前题后：

2～4题。

---

# 18. RetryQueue 必须改变题型

例如：

第一次：

听声音选图片。

第二次：

图片选单词。

第三次后续复习：

中文选英文。

形成：

```text
不同线索
↓
同一个记忆
```

而不是：

不断背答案位置。

---

# 19. mastery 更新不要太激进

建议每种题型设置证据权重。

例如：

| 表现 | 能力变化参考 |
|---|---:|
| 图片选词首次正确 | +0.45 meaning |
| 听音选图首次正确 | +0.55 listening |
| 听音选词首次正确 | +0.65 listening |
| 缺字正确 | +0.65 spelling |
| 完整拼写 | +0.9 spelling |
| 句子填空 | +0.65 sentence |
| 词块排序 | +0.7 sentence |

第一次错误：

不要立刻大幅扣分。

例如：

```text
-0.15 ～ -0.3
```

第二次仍错误：

才记录明显薄弱。

---

# 20. 使用提示后答对，权重降低

例如：

孩子第一次不会。

点击：

> 提示

然后答对。

这不等于完全掌握。

可以：

```text
正常正确 × 0.6
```

第二次尝试才答对：

```text
正常正确 × 0.4
```

这样学习引擎不会误判。

---

# 21. 同一天能力增长设上限

建议某个能力：

一天最多增长：

约：

```text
+1.0 ～ +1.5
```

原因：

同一天连续答对很多次，

主要是短期记忆。

不能等同长期掌握。

---

# 22. ReviewScheduler：真正的间隔复习

根据整体掌握程度：

```text
非常薄弱
→ 今天晚些时候 + 明天

刚认识
→ 明天

初步掌握
→ 2～3天

比较熟
→ 7天

稳定掌握
→ 14天
```

建议：

| overallMastery | 下次复习 |
|---|---|
| 0–1.5 | 次日 |
| 1.5–2.5 | 2天 |
| 2.5–3.5 | 3天 |
| 3.5–4.2 | 7天 |
| 4.2–5 | 14天 |

但是：

任何关键能力答错：

```text
nextReviewAt ≤ 明天
```

---

# 23. 跨天成功比同天成功重要

successfulDays：

只记录不同日期。

例如：

rabbit：

今天答对10次：

```text
successfulDays = ["2026-10-07"]
```

仍然只有一天。

明天又正确：

增加一天。

这样五星真正代表：

长期记忆。

---

# 24. Review Session

新增专门：

**快速复习**

时间：

3～6分钟。

题数：

约：

6～10题。

只选择：

- 到期词
- 薄弱词
- 最近错词

不添加新词。

首页文案：

> 巩固最容易忘的词

---

# 25. Free Practice

自由练习：

让孩子自己选择：

动物

学校

食物

某个Unit。

不改变教材进度。

但：

正常更新能力数据。

奖励很轻或者没有。

目的：

**因为她自己想练。**

---

# 26. Unit 与 Lesson 必须彻底分开

解决现在出现的：

`Unit 1 Animals`

却学习：

pencil / ruler

这种问题。

正式结构：

```text
Course
↓
Unit
↓
Lesson
↓
LearningSession
```

例如：

```text
Unit 1 Animals

Lesson 1
cat
dog
bird
fish
rabbit

Lesson 2
panda
monkey
tiger
elephant
duck

Lesson 3
Sentence Practice

Lesson 4
Unit Review
```

School 单词：

绝不能作为 Animals 新词出现。

---

# 27. 可以跨 Unit 复习，但必须标识

如果：

Unit 2 School

正在学习。

复习题出现：

cat。

题目可以显示一个很轻的：

> 🔄 以前学过

不能误认为：

cat 属于 School Unit 新内容。

---

# 28. Unit 不再只是单词集合

每个 Unit 需要：

```ts
learningObjectives
```

例如：

```text
Unit 1 Animals

词汇：
cat
dog
bird
fish
rabbit

句型：
This is a ___.
I like ___.

目标：
能听懂常见动物词
能看图说出英文
能理解 This is a ___.
```

QuestionEngine：

必须参考：

Unit 的学习目标。

---

# 29. SentencePattern 正式成为课程核心对象

```ts
interface SentencePattern {
  id: string
  unitId: string

  template: string

  chinese: string

  examples: string[]

  compatibleWordTypes: WordType[]

  difficulty: number
}
```

Animals：

```text
This is a ___.
I like ___.
```

School：

```text
This is my ___.
I have a ___.
```

---

# 30. 自动例句不再单纯根据 WordType

现在：

```text
pencil
→ This is my pencil.
```

很好。

以后优先：

```text
Unit SentencePattern
↓
选择与单词类型兼容的模板
↓
生成例句
```

Fallback 才使用：

通用模板。

这样孩子学的：

单词

和：

学校句型

真正结合。

---

# 31. SentenceGenerator 优先级

```text
教材人工例句
↓
Unit SentencePattern生成
↓
WordType安全模板
↓
通用简单模板
```

绝不：

运行时开放式 AI 随机生成。

---

# 32. 句子辅助需要逐渐撤掉

目前排序题同时显示：

中文

+

完整语音。

第一次学习很好。

但熟练后太容易。

建议：

## 初学

显示：

中文 + 声音。

## 第二阶段

只显示：

声音。

## 第三阶段

只显示：

图片/上下文。

## 答错以后

再显示：

中文提示。

这叫：

**逐步撤除脚手架。**

---

# 33. 词块排序正确后的反馈

保持现在好的部分。

答对：

词块合并：

> This is a bird.

然后：

自动播放整句。

目标单词：

`bird`

绿色轻微高亮。

再显示：

> bird = 鸟

这样完成：

**结构 + 声音 + 意思**

三重强化。

---

# 34. 拼写题也要分层

根据 spelling 能力：

### Level 1

缺一个字母：

> d _ g

### Level 2

多个字母缺失：

> r _ bb _ t

### Level 3

字母排序：

> g / d / o

### Level 4

完整输入：

> 🐶 → ______

对于二三年级：

Level 4 不必大量出现。

---

# 35. 中文辅助不能永远显示

同样遵循：

**会了就少给提示。**

例如：

第一次：

```text
rabbit
兔子
```

后续听力题：

只播放 rabbit。

如果答错：

才显示：

> 提示：兔子

让孩子逐渐摆脱：

“先翻译中文，再理解英语”。

---

# 36. Session 结束页应该反映学习引擎结果

不要只：

> 完成19题。

显示：

### 今天认识了

cat / dog / bird...

### 已经比较熟

cat / dog

### 还需要再见几次

rabbit

### 今天主要进步

> 听英语动物词更熟练啦！

系统根据：

WordSkillProgress

自动生成。

不显示：

82分

63%正确率。

---

# 37. 首页学习建议由引擎生成

首页不应该永远人工固定：

“复习一下”。

新增：

```ts
LearningRecommendationService
```

输出：

```ts
type Recommendation =
  | "continue-new"
  | "review-due"
  | "review-weak"
  | "unit-review"
  | "free-practice"
```

例如：

大量到期词：

> 今天先复习以前学过的词吧～

新词不足10：

> 去认识下一组新朋友！

当前Unit完成：

> 动物王国最后挑战准备好啦！

---

# 38. 推荐不等于限制

LearningRecommendation：

只决定：

主按钮。

孩子仍然可以选择：

其他模式。

保持自主性。

---

# 39. Content Validation 必须同步完善

学习引擎再好，

垃圾内容也没有意义。

正式进入 Lesson 前检查：

```text
English
Chinese
WordType
Unit关系
SentencePattern
Example
```

具体名词建议检查图片。

缺失内容：

成人管理页面提示。

不要让：

broken image

进入儿童学习页面。

---

# 40. 图片题只有在素材足够时生成

例如：

当前只有2个有图片的词。

QuestionEngine：

不要硬生成4选1。

可以：

2选1。

素材更少：

跳过 image question。

页面不能 broken。

---

# 41. ContentValidation 增加跨 Unit 警告

例如：

Unit：

Animals

里面新词：

pencil。

如果 category 明显不一致：

显示：

> ⚠ pencil 可能与当前 Animals 单元主题不一致。

允许成人确认，

但不能悄悄发生。

---

# 42. 学习引擎 Service 架构

建议拆分：

```text
learningEngine/

sessionPlanner.ts
questionEngine.ts
masteryEngine.ts
reviewScheduler.ts
retryEngine.ts
recommendationEngine.ts
sentenceEngine.ts
difficultyEngine.ts
contentValidator.ts
```

不要把学习规则全部塞：

`useGameStore.ts`

或页面组件。

---

# 43. 每个 Service 的职责

`sessionPlanner`

决定：

这一次学哪些词。

`questionEngine`

决定：

出什么题。

`masteryEngine`

更新：

meaning/listening/spelling/sentence。

`reviewScheduler`

决定：

什么时候再复习。

`retryEngine`

决定：

错误词本节课什么时候重新出现。

`recommendationEngine`

决定：

首页下一步推荐。

`sentenceEngine`

管理：

句型和自动例句。

`difficultyEngine`

决定：

提示、题型和难度。

`contentValidator`

检查：

教材质量。

---

# 44. 不允许页面直接修改 mastery

例如：

AnswerCard：

不能：

```ts
word.mastery += 1
```

统一：

```ts
masteryEngine.recordAnswer(...)
```

页面只告诉引擎：

```text
谁
做了什么题
第几次尝试
是否正确
是否用了提示
```

引擎自己决定怎么更新。

---

# 45. AnswerRecord 正式扩展

```ts
interface AnswerRecord {
  questionId: string
  wordId?: string

  questionType: QuestionType

  skill:
    | "meaning"
    | "listening"
    | "spelling"
    | "sentence"

  correct: boolean

  attemptNumber: number

  hintUsed: boolean

  answeredAt: string

  responseTimeMs?: number
}
```

responseTime：

现在可以保存。

暂时不要用于惩罚。

以后可以辅助判断熟练程度。

---

# 46. 不要因为孩子答得慢就扣分

小学低年级：

阅读速度差异大。

所以：

`responseTimeMs`

只记录。

不要：

> 超过10秒所以 mastery降低。

正确性优先。

---

# 47. 掌握状态切换建议

例如：

```text
introduced
第一次完成学习卡
```

```text
recognizing
meaning/listening 有基础
```

```text
recalling
meaning ≥ 2.5
listening ≥ 2.5
```

```text
producing
meaning/listening ≥ 3.5
且开始训练 spelling/sentence
```

```text
mastered
overall ≥ 4
并且所有关键能力 ≥ 3
并且 successfulDays ≥ 3
```

不要只看 overall。

避免：

听力满5，

拼写0，

结果仍然“掌握”。

---

# 48. 对二至四年级不要过度强调拼写

特别是二年级。

系统未来应该支持：

```ts
gradeBand
```

目前目标：

```text
Grade 2–4
```

建议默认：

二年级：

听 + 看 + 简单字母。

三年级：

开始拼写和简单句。

四年级：

增加主动拼写和句子。

暂时可以先实现：

```ts
difficultyProfile:
"beginner-primary"
```

以后再拆年级。

---

# 49. 疲劳控制

允许一天学习多次。

但如果：

连续3个 Session

或者：

学习约30分钟，

首页轻提示：

> 今天已经学很久啦 🌱

> 休息一下眼睛，等会儿再回来吧～

主按钮：

休息一下。

仍允许：

> 我还想继续

这是软提醒。

---

# 50. 宠物蛋规则保持

即使：

一天完成5个 Session。

宠物成长：

每天最多：

+1。

因为它奖励：

**坚持天数**

而不是刷题量。

---

# 51. 奖励与学习引擎分离

学习引擎：

负责学会。

奖励系统：

负责激励。

禁止：

为了金币改变学习算法。

也就是说：

QuestionEngine 不能因为：

“这个题奖励高”

就多出题。

---

# 52. 本阶段暂时不做

这一轮不要做：

账号

云同步

家长报告大改

OCR教材

AI聊天

语音识别

付费

排行榜

社交

商城

复杂宠物养成

市场埋点

先把：

**一个孩子真正学会英语**

这件事做好。

---

# 53. Codex 开发阶段

## Phase 1 — 数据模型升级

完成：

WordSkillProgress  
LearningSession  
AnswerRecord  
SentencePattern  
Unit objectives

以及旧数据 migration。

完成后：

现有学习记录不得丢失。

---

## Phase 2 — MasteryEngine

完成：

四维能力更新。

题型权重。

多次尝试。

提示权重。

每天能力增长限制。

successfulDays。

---

## Phase 3 — ReviewScheduler

完成：

同日弱词

+

跨日：

1 / 2 / 3 / 7 / 14 天复习。

---

### 到这里先测试

不要急着改 UI。

使用开发数据验证：

rabbit 连续答对。

rabbit 连续答错。

跨天模拟。

不同能力差异。

---

## Phase 4 — QuestionEngine

实现：

根据能力选择题型。

避免连续词。

避免连续题型。

合理 distractor。

新词最低覆盖。

---

## Phase 5 — RetryEngine

第一次错：

重试。

第二次错：

教学反馈。

2–4题以后：

换题型重新出现。

---

## Phase 6 — SentenceEngine

完成：

Unit SentencePattern。

自动例句优先级。

句子脚手架逐渐撤除。

---

## Phase 7 — SessionPlanner

完成：

第一 Session

第二 Session

第三 Session

Quick Review

Free Practice

Unit Review。

---

## Phase 8 — RecommendationEngine

首页：

自动推荐下一步。

---

## Phase 9 — ContentValidator

防止：

Animals → pencil。

防止：

图片缺失进入图片题。

---

## Phase 10 — UI接入

最后才调整：

首页推荐

课程总结

单词星级

句子提示

复习入口。

---

# 54. Codex 必须增加自动测试

至少覆盖：

| 测试 | 预期 |
|---|---|
| cat 看图答对 | meaning增加 |
| cat 听音答对 | listening增加 |
| cat 拼写答错 | spelling降低/进入复习 |
| 同一天答对10次 | 不直接五星 |
| 跨3天正确 | 可进入高 mastery |
| 连续两次错 rabbit | retryQueue |
| retryQueue | 2–4题后再次出现 |
| 再出现 | 尽量换题型 |
| listening低 | QuestionEngine优先听力 |
| spelling低 | 后期优先拼写 |
| 已会看图 | 减少image-word |
| 达10个新词 | 默认推荐复习 |
| 用户仍点继续 | 允许继续新词 |
| 一天3 Session | 正常保存 |
| 一天3 Session | 宠物蛋仍只+1 |
| Animals Unit | 不抽 School 新词 |
| 图片缺失 | 不生成image question |
| 刷新 | questionPlan不变化 |
| 旧数据 | migration后保留 |

---

# 55. 最核心的验收场景

Codex 完成以后，请使用 `rabbit` 做完整模拟。

### Day 1

第一次认识 rabbit。

能够：

看图认出。

听音答错一次。

拼写不会。

系统内部应该类似：

```text
meaning：较高
listening：较低
spelling：低
sentence：初始
```

---

### 同一天第二 Session

系统应该：

适度再次出现 rabbit。

优先：

听音相关练习。

而不是疯狂重复看图选词。

---

### Day 2

rabbit 自动进入复习。

如果：

听音答对，

听力能力提高。

---

### Day 4

再次出现。

难度开始增加：

中文 → 英文

或者缺字拼写。

---

### 后续

跨多个日期稳定正确，

才逐渐：

★★★★★

如果这个过程成立：

说明学习引擎真正开始工作。

---

# 56. 给 Codex 的第一条执行指令

把文档放进：

```text
docs/LEARNING_ENGINE_V1_2.md
```

然后给 Codex：

> 请完整阅读 `docs/LEARNING_ENGINE_V1_2.md`。本阶段不要继续做市场上线基础设施，也不要大规模重新设计 UI。本轮目标是把英语小岛从“题目集合”升级成真正面向小学二至四年级初学者的学习引擎。
>
> 先审查现有 Course / Unit / Lesson / LearningSession / Question / Progress 数据结构与相关代码。
>
> 首先只完成：
>
> **Phase 1 数据模型升级 → Phase 2 MasteryEngine → Phase 3 ReviewScheduler。**
>
> 必须为旧版本数据编写 migration，不允许清空现有教材与妹妹的学习记录。
>
> 完成以后暂停，不要继续 Phase 4。
>
> 请使用至少三个模拟单词构造测试，其中 rabbit 必须模拟：
>
> 1. 看图正确  
> 2. 听力错误  
> 3. 拼写错误  
> 4. 同日再次学习  
> 5. 模拟第二天  
> 6. 模拟第三次跨日复习
>
> 最后向我报告每一步以后 meaning / listening / spelling / sentence / overallMastery / stage / nextReviewAt 的变化，并运行全部测试确认数据逻辑正确。
>
> 在这一阶段验证通过之前，不要继续 QuestionEngine。

我尤其建议你**不要一次让 Codex 把 Phase 1～10 全部做完**。

这次学习引擎是整个项目真正最重要的一层。先把 **数据模型 + 熟练度判断 + 间隔复习** 三件事做准，再让它做“下一题应该出什么”。这样以后不管页面怎么改、加入多少教材、甚至以后做成正式产品，底层都不用重新推翻。