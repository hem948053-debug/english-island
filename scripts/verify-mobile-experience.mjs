import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createServer } from 'vite'

const playwright = process.env.CODEX_RUNTIME_NODE_MODULES
  ? await import(pathToFileURL(resolve(process.env.CODEX_RUNTIME_NODE_MODULES, 'playwright/index.mjs')).href)
  : await import('playwright')
const server = await createServer({ server: { host: 'localhost', port: 4194, strictPort: true }, appType: 'spa' })
const directory = resolve('验收截图/学习引擎最终验收')
await mkdir(directory, { recursive: true })
let browser
const evidence = { viewport: { width:390, height:844 }, screenshots: [], layouts: [], checks: [], errors: [] }
const date = '2026-10-08'
try {
  await server.listen()
  const { createInitialData } = await server.ssrLoadModule('/src/data/demoCourse.ts')
  const sessions = await server.ssrLoadModule('/src/services/sessionService.ts')
  const { buildWordQuestion, exerciseType } = await server.ssrLoadModule('/src/services/learningEngine/questionFactory.ts')
  const { sessionPlannerFixture, markPlannerWord, finishPlannerSession } = await server.ssrLoadModule('/src/testing/sessionPlannerScenario.ts')
  const { overallMastery } = await server.ssrLoadModule('/src/services/learningEngine/masteryEngine.ts')
  browser = await playwright.chromium.launch({ headless: true, channel: process.env.QA_BROWSER_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : undefined) })
  async function open(data, route = '/study') {
    const context = await browser.newContext({ viewport: evidence.viewport, deviceScaleFactor: 1, serviceWorkers: 'block' })
    await context.addInitScript(({ data, date }) => {
      const NativeDate = Date
      class FixedDate extends NativeDate { constructor(...args) { super(...(args.length ? args : [`${date}T12:00:00`])) } static now() { return new NativeDate(`${date}T12:00:00`).getTime() } }
      window.Date = FixedDate
      if (!localStorage.getItem('english-island:v1')) localStorage.setItem('english-island:v1', JSON.stringify(data))
      window.__heard = []; window.__activeVoices = new Set(); window.__maxVoices = 0
      class Utterance { constructor(text) { this.text = text; this.rate = 1 } }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true })
      Object.defineProperty(window, 'speechSynthesis', { configurable:true, value: {
        cancel() { window.__activeVoices.clear() }, getVoices() { return [] },
        speak(utterance) { window.__activeVoices.add(utterance); window.__maxVoices = Math.max(window.__maxVoices, window.__activeVoices.size); window.__heard.push({ text:utterance.text, rate:utterance.rate, at:performance.now() }); setTimeout(() => { window.__activeVoices.delete(utterance); utterance.onend?.() }, 8) },
      } })
      window.Audio = class {
        constructor(src) { this.src = src; this.playbackRate = 1; this.listeners = new Map(); this.timer = null }
        addEventListener(name, listener) { this.listeners.set(name, listener) }
        removeEventListener(name) { this.listeners.delete(name) }
        pause() { clearTimeout(this.timer); window.__activeVoices.delete(this) }
        play() {
          const raw = this.src.split('/').at(-1).replace(/\.wav$/, '').replace(/-/g, ' ')
          const text = raw.includes(' ') ? raw[0].toUpperCase() + raw.slice(1) + '.' : raw
          window.__activeVoices.add(this); window.__maxVoices = Math.max(window.__maxVoices, window.__activeVoices.size)
          window.__heard.push({ text, rate:Math.round(this.playbackRate * 0.85 * 100) / 100, at:performance.now() })
          this.timer = setTimeout(() => { window.__activeVoices.delete(this); this.listeners.get('ended')?.() }, 8)
          return Promise.resolve()
        }
      }
    }, { data, date })
    const page = await context.newPage()
    page.on('pageerror', error => evidence.errors.push(error.message))
    await page.goto(`http://localhost:4194${route}`)
    await page.locator('main').waitFor()
    return { page, context }
  }
  async function screenshot(page, name, lesson = true) {
    await page.getByRole('heading').first().waitFor()
    await page.evaluate(async () => { await Promise.all(document.getAnimations().filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity).map(animation => animation.finished.catch(() => {}))) })
    if (lesson) {
      const metric = await page.evaluate(() => {
        const main = document.querySelector('.lesson-main'), footer = document.querySelector('.lesson-footer')
        const box = footer.getBoundingClientRect()
        return { scroll:main.scrollHeight - main.clientHeight, footerBottom:box.bottom, horizontal:document.documentElement.scrollWidth - innerWidth }
      })
      evidence.layouts.push({ name, ...metric })
      assert.ok(metric.scroll <= 2, `${name}: lesson needs ${metric.scroll}px scrolling`)
      assert.ok(metric.footerBottom <= 845, `${name}: footer outside viewport`)
      assert.ok(metric.horizontal <= 1, `${name}: horizontal overflow`)
    }
    const path = resolve(directory, `${name}.png`)
    await page.screenshot({ path, fullPage: !lesson })
    evidence.screenshots.push(path)
  }
  async function storage(page) { return page.evaluate(() => JSON.parse(localStorage.getItem('english-island:v1'))) }
  function questions(type, target = 'demo-cat') {
    let data = sessions.beginSession(createInitialData(), date)
    while (data.activeSession.stage === 'learn') data = sessions.advanceLearn(data, date)
    const word = data.words.find(word => word.id === target)
    const first = buildWordQuestion(data, word, type, 0)
    data.activeSession.questionPlan = [first, buildWordQuestion(data, data.words[1], 'listen-word', 1), buildWordQuestion(data, data.words[2], 'image-word', 2), buildWordQuestion(data, data.words[3], 'missing-letter', 3)]
    data.activeSession.currentQuestionIndex = 0; data.activeSession.currentQuestionId = first.id
    data.activeSession.stage = type.startsWith('listen') ? 'listen' : type.includes('letter') || type === 'full-spelling' ? 'spell' : type.startsWith('sentence') ? 'sentence' : 'imageWord'
    return data
  }
  {
    const { page, context } = await open(sessions.beginSession(createInitialData(), date))
    await page.waitForFunction(() => window.__heard.length === 2)
    const heard = await page.evaluate(() => window.__heard)
    assert.deepEqual(heard.map(item => item.text), ['cat','This is a cat.'])
    assert.ok(heard[1].at - heard[0].at >= 600)
    await screenshot(page, '01-新词-音标关闭')
    await page.getByRole('button', { name:'听单词', exact:true }).click()
    await page.waitForFunction(() => window.__heard.length === 3)
    assert.equal((await page.evaluate(() => window.__heard.at(-1).text)), 'cat')
    await page.getByRole('button', { name:'听句子', exact:true }).click()
    await page.waitForFunction(() => window.__heard.length === 4)
    assert.equal((await page.evaluate(() => window.__heard.at(-1).text)), 'This is a cat.')
    await page.getByRole('button', { name:'慢速', exact:true }).click()
    await page.waitForFunction(() => window.__heard.length === 5)
    assert.equal((await page.evaluate(() => window.__heard.at(-1).rate)), 0.68)
    await page.reload(); await page.getByRole('button', { name:'下一个单词' }).waitFor()
    assert.equal((await page.evaluate(() => window.__heard.length)), 0)
    await page.getByRole('button', { name:'下一个单词' }).click()
    await page.waitForFunction(() => window.__heard.length === 2)
    assert.deepEqual(await page.evaluate(() => window.__heard.map(item => item.text)), ['dog','This is a dog.'])
    assert.equal(await page.evaluate(() => window.__maxVoices), 1)
    evidence.checks.push('单词→600ms→例句、独立按钮、慢速、刷新不重复、切词不重叠')
    await context.close()
  }
  {
    const data = sessions.beginSession(createInitialData(), date); data.settings.showPhonetic = true
    const { page, context } = await open(data)
    await page.locator('.lesson-phonetic').waitFor()
    await screenshot(page, '02-新词-音标开启'); await context.close()
  }
  for (const correct of [true, false]) {
    const data = questions('image-word'), question = data.activeSession.questionPlan[0]
    const { page, context } = await open(data)
    await page.getByRole('button', { name:'检查', exact:true }).waitFor()
    assert.equal(await page.getByRole('button', { name:'检查', exact:true }).isEnabled(), false)
    if (correct) await screenshot(page, '03-看图选词-Default')
    const index = question.optionIds.indexOf(correct ? question.correctAnswer : question.optionIds.find(option => option !== question.correctAnswer))
    await page.locator('.lesson-answer').nth(index).click()
    assert.equal((await storage(page)).activeSession.answers.length, 0)
    if (correct) await screenshot(page, '04-看图选词-Selected')
    await page.getByRole('button', { name:'检查', exact:true }).click()
    await page.locator(`.lesson-feedback.${correct ? 'correct' : 'retry'}`).waitFor()
    await screenshot(page, correct ? '05-Correct-Feedback' : '06-第一次-Wrong-Feedback')
    if (correct) assert.equal(await page.locator('.lesson-answer.correct').count(), 1)
    else {
      assert.equal(await page.locator('.lesson-answer.wrong').nth(0).evaluate(element => getComputedStyle(element).borderColor), 'rgb(240, 170, 86)')
      await page.getByRole('button', { name:'再试一次', exact:true }).click()
      await page.locator('.lesson-answer').nth(index).click()
      await page.getByRole('button', { name:'检查', exact:true }).click()
      await page.locator('.lesson-feedback.reveal').waitFor()
      await screenshot(page, '07-第二次-Wrong-Feedback')
      assert.equal(await page.locator('.lesson-answer.correct').count(), 1)
      const state = await storage(page), retry = state.activeSession.retryQueue[0]
      assert.ok(retry)
      assert.notEqual(exerciseType(state.activeSession.questionPlan[retry.scheduledIndex]), 'image-word')
      assert.ok(retry.scheduledIndex >= 3 && retry.scheduledIndex <= 5)
    }
    await context.close()
  }
  evidence.checks.push('选择后检查、绿色正确、橙色首次错误可重选、二错揭示、错词2–4题后换题型')
  for (const [type, name] of [['listen-image','08-听音选图'],['listen-word','09-听音选词']]) {
    const { page, context } = await open(questions(type))
    await page.waitForFunction(() => window.__heard.length === 1)
    await screenshot(page, name)
    await page.reload(); await page.getByRole('button', { name:'再听一次' }).waitFor()
    assert.equal(await page.evaluate(() => window.__heard.length), 0)
    await page.getByRole('button', { name:'再听一次' }).click()
    await page.waitForFunction(() => window.__heard.length === 1)
    await page.getByRole('button', { name:'慢速' }).click()
    await page.waitForFunction(() => window.__heard.length === 2)
    assert.equal(await page.evaluate(() => window.__heard.at(-1).rate), 0.68)
    await context.close()
  }
  evidence.checks.push('听力自动一次、恢复不重播、正常及慢速重复播放')
  for (const [type, name] of [['sentence-order','10-句子排序'],['missing-letters','11-多个缺字'],['letter-order','12-字母排序'],['full-spelling','13-完整拼写']]) {
    const { page, context } = await open(questions(type, 'demo-rabbit'))
    await page.getByRole('button', { name:'检查', exact:true }).waitFor()
    await screenshot(page, name)
    if (type === 'full-spelling') {
      await page.getByRole('textbox', { name:'英文单词' }).fill('Rabbit')
      await page.getByRole('button', { name:'检查', exact:true }).click()
      await page.locator('.lesson-feedback.correct').waitFor()
      await page.setViewportSize({ width:390,height:520 })
      const bottom = await page.locator('.lesson-footer').evaluate(element => element.getBoundingClientRect().bottom)
      assert.ok(bottom <= 521)
    }
    await context.close()
  }
  const dueData = sessionPlannerFixture()
  const newData = createInitialData()
  const summaryData = finishPlannerSession(sessions.beginSession(createInitialData(), date), true)
  const bookData = structuredClone(summaryData)
  markPlannerWord(bookData, 'demo-cat', 4.5); bookData.wordProgress['demo-cat'].successfulDays = ['2026-10-01','2026-10-03','2026-10-05']; bookData.wordProgress['demo-cat'].overallMastery = overallMastery(bookData.wordProgress['demo-cat'])
  for (const [data, route, name] of [[newData,'/','14-首页-认识新词'],[dueData,'/','15-首页-到期推荐'],[summaryData,'/study','16-课程总结'],[bookData,'/wordbook','17-单词本与复习入口']]) {
    const { page, context } = await open(data, route)
    await screenshot(page, name, false)
    if (route === '/wordbook') {
      await page.getByRole('button', { name:'复习这些学过的词' }).click()
      await page.getByRole('button', { name:'检查', exact:true }).waitFor()
      assert.equal((await storage(page)).activeSession.type, 'review')
    }
    if (route === '/' && data === newData) {
      await page.getByRole('button', { name:'认识下一组新词' }).click()
      await page.getByRole('button', { name:'下一个单词' }).waitFor()
      for (let i = 0; i < 4; i++) await page.getByRole('button', { name:'下一个单词' }).click()
      await page.getByRole('button', { name:'开始练习' }).click()
      let safety = 0
      while ((await storage(page)).activeSession?.stage !== 'reward') {
        assert.ok(++safety < 30)
        const state = await storage(page), question = state.activeSession.questionPlan[state.activeSession.currentQuestionIndex]
        if (question.variant === 'order') for (const chunk of JSON.parse(question.correctAnswer)) await page.locator('.lesson-chunks button:not([disabled])').filter({ hasText:new RegExp(`^${chunk.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}$`) }).first().click()
        else if (question.type === 'full-spelling') await page.getByRole('textbox', { name:'英文单词' }).fill(question.correctAnswer)
        else await page.locator('.lesson-answer').nth(question.optionIds.indexOf(question.correctAnswer)).click()
        await page.getByRole('button', { name:'检查', exact:true }).click()
        await page.getByRole('button', { name:'继续', exact:true }).click()
        await page.waitForFunction(() => { const data = JSON.parse(localStorage.getItem('english-island:v1')); return !data.activeSession?.questionFeedback })
      }
      await page.getByRole('button', { name:'完成并领取奖励' }).click()
      await page.getByRole('heading', { name:'完成一次学习！' }).waitFor()
      const state = await storage(page)
      assert.equal(state.sessionHistory.length, 1); assert.equal(state.userProgress.coins, 20); assert.equal(state.petState.egg.progress, 1)
      await page.reload(); await page.getByRole('heading', { name:'完成一次学习！' }).waitFor()
      assert.equal(await page.getByRole('button', { name:'完成并领取奖励' }).count(), 0)
      evidence.checks.push('真实页面整课完成、奖励单次领取、刷新保持历史与奖励')
    }
    await context.close()
  }
  const invalid = createInitialData(); invalid.words[0].english = 'pencil'; invalid.words[0].wordType = 'school'
  {
    const { page, context } = await open(invalid, '/admin')
    await page.getByRole('heading', { name:'学习内容检查' }).waitFor()
    await screenshot(page, '18-家长内容检查', false)
    await page.getByRole('button', { name:'我已核对教材，确认这些词属于本单元' }).click()
    assert.ok((await storage(page)).units[0].contentAcknowledgements.length)
    await context.close()
  }
  {
    const data = createInitialData()
    data.dailyStats[date] = { date, sessionsCompleted:1, newWordsLearned:0, reviewWordsCompleted:0, questionsCompleted:0, studyMinutes:30 }
    const { page, context } = await open(data, '/')
    await page.getByRole('button', { name:'休息一下', exact:true }).waitFor()
    await screenshot(page, '19-休息提醒', false)
    await page.getByRole('button', { name:'休息一下', exact:true }).click()
    assert.equal((await storage(page)).activeSession, undefined)
    await page.getByRole('button', { name:'我准备好啦，继续学习', exact:true }).click()
    await page.getByRole('button', { name:'下一个单词', exact:true }).waitFor()
    assert.equal((await storage(page)).activeSession.type, 'lesson')
    evidence.checks.push('休息提醒不锁定新课，休息按钮不改存储，准备好可主动继续')
    await context.close()
  }
  assert.deepEqual(evidence.errors, [])
  evidence.checks.push('家长确认主题归属、旧数据不覆盖、页面无异常')
  await writeFile(resolve('docs/LEARNING_ENGINE_FINAL_UI_CHECK.json'), JSON.stringify(evidence, null, 2), 'utf8')
  console.log(`Mobile QA passed: ${evidence.screenshots.length} screenshots, ${evidence.layouts.length} lesson layouts.`)
} catch (error) {
  await writeFile(resolve('docs/LEARNING_ENGINE_FINAL_UI_CHECK.json'), JSON.stringify({ ...evidence, failure:String(error) }, null, 2), 'utf8')
  throw error
} finally { await browser?.close(); await server.close() }
