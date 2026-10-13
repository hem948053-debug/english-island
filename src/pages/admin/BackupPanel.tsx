import { useState, type ChangeEvent } from 'react'
import type { AppData } from '../../types/app'
import { exportBackup, parseBackup, resetLearningProgress, restoreBackup, emptyAppData } from '../../services/backupService'
import { mediaService } from '../../services/mediaService'
import { storageService } from '../../services/storageService'
import { useGameStore } from '../../store/useGameStore'

export function BackupPanel() {
  const data = useGameStore(state => state.data)
  const updateData = useGameStore(state => state.updateData)
  const hydrate = useGameStore(state => state.hydrate)
  const [candidate, setCandidate] = useState<ReturnType<typeof parseBackup> | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function download() {
    if (!data) return
    setBusy(true); setError(''); setMessage('')
    try {
      const raw = await exportBackup(data)
      const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `英语小岛-备份-${new Date().toLocaleDateString('sv-SE')}.json`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage('备份文件已生成')
    } catch (cause) { setError(cause instanceof Error ? cause.message : '导出失败') }
    finally { setBusy(false) }
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    setCandidate(null); setError(''); setMessage('')
    const file = event.target.files?.[0]
    if (!file) return
    try { setCandidate(parseBackup(await file.text())) }
    catch (cause) { setError(cause instanceof Error ? cause.message : '备份读取失败') }
  }

  async function restore() {
    if (!candidate || !window.confirm('确定用此备份覆盖当前全部教材和学习进度吗？')) return
    setBusy(true); setError('')
    try { await restoreBackup(candidate); hydrate(); setCandidate(null); setMessage('备份已恢复') }
    catch (cause) { setError(cause instanceof Error ? cause.message : '恢复失败') }
    finally { setBusy(false) }
  }

  async function clearAll() {
    if (!window.confirm('这会删除所有教材、进度、设置和图片。请先导出备份。继续吗？')) return
    if (!window.confirm('再次确认：永久删除这台设备上的全部英语小岛数据？')) return
    try { updateData(() => emptyAppData()); await mediaService.clear(); setMessage('全部数据已删除') }
    catch (cause) { setError(cause instanceof Error ? cause.message : '删除失败') }
  }

  if (!data) return null
  return <>
    <section className="admin-section"><h2>备份学习数据</h2><p>把教材、进度、设置、奖励和已上传的图片保存为 JSON 文件。文件由你自己保管。</p><button disabled={busy} onClick={download}>导出学习数据</button></section>
    <section className="admin-section"><h2>恢复学习数据</h2><p>选择之前导出的备份，检查预览后再覆盖当前数据。</p><input className="backup-file" type="file" accept="application/json,.json" onChange={chooseFile} />
      {candidate && <div className="import-preview"><h3>备份预览</h3><p>备份日期：{new Date(candidate.exportedAt).toLocaleString('zh-CN')}</p><p>课程：{candidate.appData.courses.length} · 单词：{candidate.appData.words.length} · 已学习：{Object.keys(candidate.appData.wordProgress).length}</p><button disabled={busy} onClick={restore}>确认覆盖并恢复</button></div>}
    </section>
    <section className="admin-section"><h2>重新开始</h2><p>“仅重置学习进度”会保留教材和图片；“删除全部数据”会一并清除。</p><div className="form-actions"><button className="secondary" onClick={() => { if (window.confirm('清除学习记录、奖励和宠物状态，但保留教材内容？')) { try { updateData(resetLearningProgress); setMessage('学习进度已重置') } catch (cause) { setError(cause instanceof Error ? cause.message : '重置失败') } } }}>仅重置学习进度</button><button className="danger" onClick={clearAll}>删除全部数据</button></div></section>
    {error && <p className="admin-alert error" role="alert">{error}</p>}{message && <p className="admin-alert" role="status">{message}</p>}
  </>
}

function change(data: AppData, transform: (copy: AppData) => void): AppData { const copy = structuredClone(data); transform(copy); return copy }

export function DeveloperPanel() {
  const data = useGameStore(state => state.data)
  const updateData = useGameStore(state => state.updateData)
  const [error, setError] = useState('')
  if (!import.meta.env.DEV || !data) return null
  const run = (transform: (copy: AppData) => void) => { try { updateData(current => change(current, transform)); setError('') } catch (cause) { setError(cause instanceof Error ? cause.message : '操作失败') } }
  return <section className="admin-section developer-panel"><h2>开发测试工具</h2><p>仅开发环境显示。</p><div className="dev-grid">
    <button onClick={() => run(copy => { copy.petState.egg.progress = Math.min(copy.petState.egg.target, copy.petState.egg.progress + 1); if (copy.petState.egg.progress === copy.petState.egg.target) copy.petState.egg.status = 'ready' })}>+1 宠物蛋进度</button>
    <button onClick={() => run(copy => { copy.userProgress.coins += 100 })}>+100 金币</button>
    <button onClick={() => run(copy => { copy.userProgress.stars += 10 })}>+10 星星</button>
    <button onClick={() => run(copy => { copy.petState.egg.progress = copy.petState.egg.target; copy.petState.egg.status = 'hatched'; copy.petState.unlockedPetIds = ['xiaobai']; copy.petState.activePetId = 'xiaobai' })}>立即孵化</button>
    <button onClick={() => run(copy => { if (copy.activeSession) { copy.activeSession.stage = 'reward'; copy.activeSession.currentQuestionIndex = copy.activeSession.questionPlan.length } })}>完成当前 Lesson</button>
    <button onClick={() => run(copy => { copy.userProgress.completedUnitIds = copy.units.map(unit => unit.id) })}>解锁全部 Unit</button>
    <button onClick={() => run(copy => { if (copy.activeSession?.stage === 'completed') copy.activeSession.date = '2000-01-01'; Object.values(copy.wordProgress).forEach(progress => { if (progress.firstLearnedAt) progress.nextReviewAt = '2000-01-01' }) })}>模拟第二天</button>
    <button onClick={() => run(copy => { delete copy.activeSession })}>重置 LearningSession</button>
    <button onClick={() => { if (window.confirm('重置全部学习数据？')) updateData(() => resetLearningProgress(data)) }}>重置全部学习数据</button>
    <button onClick={() => { if (window.confirm('清空本地存储？页面会重新载入示范课程。')) { storageService.clear(); useGameStore.getState().hydrate() } }}>清空 LocalStorage</button>
  </div>{error && <p className="form-error" role="alert">{error}</p>}<details><summary>查看当前 Store</summary><pre>{JSON.stringify(data, null, 2)}</pre></details></section>
}
