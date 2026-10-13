import assert from 'node:assert/strict'
import { networkInterfaces } from 'node:os'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createServer } from 'vite'

const playwright = process.env.CODEX_RUNTIME_NODE_MODULES
  ? await import(pathToFileURL(resolve(process.env.CODEX_RUNTIME_NODE_MODULES, 'playwright/index.mjs')).href)
  : await import('playwright')
const addresses = Object.values(networkInterfaces()).flat().filter(item => item && item.family === 'IPv4' && !item.internal).map(item => item.address)
const address = process.env.QA_LAN_ADDRESS ?? addresses.find(ip => ip.startsWith('192.168.')) ?? addresses[0]
const publicUrl = process.env.QA_SITE_URL
assert.ok(publicUrl || address, 'A LAN address is needed to test the HTTP insecure context')
const server = await createServer({ server:{ host:'0.0.0.0', port:4195, strictPort:true }, appType:'spa' })
let browser
const evidenceFile = publicUrl ? 'ONLINE_ACCESS_CHECK.json' : 'LAN_COMPATIBILITY_CHECK.json'
const evidence = { origin:publicUrl ?? `http://${address}:4195`, viewport:{ width:390, height:844 }, recordings:[], checks:[], errors:[] }
try {
  await server.listen()
  const { createInitialData } = await server.ssrLoadModule('/src/data/demoCourse.ts')
  browser = await playwright.chromium.launch({ headless:true, channel:process.env.QA_BROWSER_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : undefined) })
  const context = await browser.newContext({ viewport:evidence.viewport, serviceWorkers:'block' })
  await context.addInitScript(data => {
    if (!localStorage.getItem('english-island:v1')) localStorage.setItem('english-island:v1', JSON.stringify(data))
    Object.defineProperty(window, 'speechSynthesis', { value:undefined, configurable:true })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value:undefined, configurable:true })
    window.__mediaEvents = []
    const originalPlay = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      const record = phase => window.__mediaEvents.push({ phase, src:this.src, rate:this.playbackRate, at:performance.now() })
      this.addEventListener('playing', () => record('playing'), { once:true })
      this.addEventListener('ended', () => record('ended'), { once:true })
      return originalPlay.call(this)
    }
  }, createInitialData())
  const page = await context.newPage()
  page.on('pageerror', error => evidence.errors.push(error.message))
  await page.goto(evidence.origin)
  const capabilities = await page.evaluate(() => ({ secure:window.isSecureContext, uuid:typeof crypto.randomUUID, speech:typeof speechSynthesis }))
  assert.deepEqual(capabilities, { secure:!!publicUrl, uuid:publicUrl ? 'function' : 'undefined', speech:'undefined' })
  evidence.capabilities = capabilities
  await page.getByRole('button', { name:'认识下一组新词', exact:true }).click()
  await page.locator('.lesson-word-card').waitFor()
  const firstSession = await page.evaluate(() => JSON.parse(localStorage.getItem('english-island:v1')).activeSession)
  assert.ok(firstSession.id); assert.equal(firstSession.newWordIds.length, 5)
  evidence.checks.push(publicUrl ? '公开HTTPS地址、无需登录、设备TTS关闭，仍可创建课程' : '真实局域网HTTP、不具备randomUUID与设备TTS，仍可创建课程')
  async function playToEnd(button, filename, expectedRate = 1) {
    const before = await page.evaluate(file => window.__mediaEvents.filter(item => item.phase === 'ended' && item.src.endsWith(`/${file}`)).length, filename)
    await page.getByRole('button', { name:button, exact:true }).click()
    await page.waitForFunction(({ filename, before }) => window.__mediaEvents.filter(item => item.phase === 'ended' && item.src.endsWith(`/${filename}`)).length > before, { filename, before }, { timeout:10000 })
    const event = await page.evaluate(file => window.__mediaEvents.filter(item => item.phase === 'ended' && item.src.endsWith(`/${file}`)).at(-1), filename)
    assert.ok(Math.abs(event.rate - expectedRate) < 0.001)
  }
  await playToEnd('听单词', 'cat.wav')
  await playToEnd('听句子', 'this-is-a-cat.wav')
  await playToEnd('慢速', 'this-is-a-cat.wav', 0.8)
  evidence.checks.push('真实HTMLAudio播放单词、完整句子、慢速句子，均触发playing和ended')
  await page.reload(); await page.locator('.lesson-word-card').waitFor()
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('english-island:v1')).activeSession.id), firstSession.id)
  evidence.checks.push('刷新后保持原Session与教材内容')
  await page.goto(`${evidence.origin}/wordbook`)
  const heardBefore = await page.evaluate(() => window.__mediaEvents.length)
  await page.getByRole('button', { name:'播放 cat', exact:true }).click()
  await page.waitForFunction(before => window.__mediaEvents.slice(before).some(item => item.phase === 'ended' && item.src.endsWith('/cat.wav')), heardBefore, { timeout:10000 })
  assert.equal(await page.getByText('暂时无法播放声音', { exact:true }).count(), 0)
  evidence.checks.push('单词本按钮在无TTS环境实际播放成功')
  const directory = resolve(publicUrl ? '验收截图/外网访问' : '验收截图/手机兼容修复')
  await mkdir(directory, { recursive:true })
  await page.screenshot({ path:resolve(directory, publicUrl ? '单词本-外网.png' : '单词本-局域网无TTS.png'), fullPage:true })
  evidence.recordings = await page.evaluate(() => window.__mediaEvents)
  for (const filename of ['cat.wav','dog.wav','bird.wav','fish.wav','rabbit.wav','this-is-a-cat.wav']) {
    const file = await readFile(resolve('public/audio/en', filename))
    assert.equal(file.subarray(0, 4).toString(), 'RIFF')
    assert.ok(file.length > 1000)
  }
  assert.deepEqual(evidence.errors, [])
  await writeFile(resolve('docs', evidenceFile), JSON.stringify(evidence, null, 2))
  console.log(`${publicUrl ? 'Public HTTPS' : 'LAN'} compatibility passed at ${evidence.origin}, without device TTS.`)
} catch (error) {
  await writeFile(resolve('docs', evidenceFile), JSON.stringify({ ...evidence, failure:String(error) }, null, 2))
  throw error
} finally { await browser?.close(); await server.close() }
