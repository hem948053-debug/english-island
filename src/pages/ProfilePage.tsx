import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Coins, Settings, Star } from 'lucide-react'
import { useGameStore } from '../store/useGameStore'
import { PetEgg, WhitePet } from '../components/rewards/PetArt'
import { BottomNav } from '../components/BottomNav'
import '../island.css'

export function ProfilePage() {
  const data = useGameStore(state => state.data)
  const updateData = useGameStore(state => state.updateData)
  const navigate = useNavigate()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [parentOpen, setParentOpen] = useState(false)
  const [settingError, setSettingError] = useState('')
  const changeSetting = (key: 'showPhonetic' | 'soundEnabled', value: boolean) => {
    try { updateData(current => ({ ...current, settings: { ...current.settings, [key]: value } })); setSettingError('') }
    catch (cause) { setSettingError(cause instanceof Error ? cause.message : '设置无法保存') }
  }
  const startHold = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => { timer.current = null; navigate('/admin') }, 2000)
  }
  const stopHold = () => { if (timer.current) clearTimeout(timer.current); timer.current = null }

  return <main className="island-page island-profile">
    <header className="island-section-header"><button onClick={() => navigate('/')} aria-label="返回首页"><ChevronLeft size={24} /></button><h1>我的小岛</h1></header>
    <section className="island-profile-hero"><div className="island-profile-pet">{data?.petState.egg.status === 'hatched' ? <WhitePet large /> : <PetEgg progress={data?.petState.egg.progress ?? 0} target={data?.petState.egg.target ?? 7} large />}</div><h2>{data?.petState.egg.status === 'hatched' ? '我的伙伴 · 小白' : '我的伙伴快要出生啦'}</h2><p>{data?.petState.egg.status === 'hatched' ? '一起在小岛上学英语' : `宠物蛋成长 ${data?.petState.egg.progress ?? 0}/${data?.petState.egg.target ?? 7}`}</p></section>
    <div className="island-profile-stats"><div><Star size={22} fill="currentColor" /><strong>{data?.userProgress.stars ?? 0}</strong><span>星星</span></div><div><Coins size={22} /><strong>{data?.userProgress.coins ?? 0}</strong><span>金币</span></div><div><span className="island-stat-number">{data ? Object.values(data.dailyStats).reduce((total, stats) => total + stats.sessionsCompleted, 0) : 0}</span><strong>次</strong><span>完成探险</span></div></div>
    <section className="island-settings"><div className="island-settings-title"><Settings size={21} /><h2>学习设置</h2></div>
      <label className="island-setting-row"><span>显示音标</span><input type="checkbox" role="switch" checked={data?.settings.showPhonetic ?? false} onChange={event => changeSetting('showPhonetic', event.target.checked)} /><i aria-hidden="true" /></label>
      <label className="island-setting-row"><span>播放声音</span><input type="checkbox" role="switch" checked={data?.settings.soundEnabled ?? true} onChange={event => changeSetting('soundEnabled', event.target.checked)} /><i aria-hidden="true" /></label>
      {settingError && <p className="form-error" role="alert">{settingError}</p>}
      <button className="island-parent-entry" onClick={() => setParentOpen(true)}>家长设置 <ChevronRight size={19} /></button>
    </section>
    {parentOpen && <div className="dialog-backdrop" role="presentation"><div className="dialog" role="dialog" aria-modal="true" aria-label="家长设置"><h2>家长设置</h2><p>长按下方按钮 2 秒进入内容管理。</p><div className="dialog-actions"><button onClick={() => setParentOpen(false)}>返回</button><button className="accent" onPointerDown={startHold} onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold} onKeyDown={event => { if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) startHold() }} onKeyUp={stopHold}>长按进入</button></div></div></div>}
    <BottomNav active="profile" />
  </main>
}
