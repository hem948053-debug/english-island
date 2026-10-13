import React from 'react'
import ReactDOM from 'react-dom/client'
import { AppRouter } from '../app/router/AppRouter'
import { useGameStore } from '../store/useGameStore'
import { STORAGE_KEY } from '../services/storageService'
import { multiSessionFixture } from './multiSessionFixture'
import '../style.css'

if (!import.meta.env.DEV || location.hostname !== 'localhost' || location.port !== '4193') throw new Error('验收入口只能在 localhost:4193 开发服务器使用')
if (!localStorage.getItem(STORAGE_KEY)) localStorage.setItem(STORAGE_KEY, JSON.stringify(multiSessionFixture()))

function Diagnostics() {
  const data = useGameStore(state => state.data)
  const active = data?.activeSession
  const question = active?.questionPlan[active.currentQuestionIndex]
  return <aside hidden aria-label="验收数据（测试专用）"><pre id="qa-readout">{JSON.stringify({ active, question, history: data?.sessionHistory, stats: data?.dailyStats, rewards: data?.rewardLedger, progress: data?.userProgress, egg: data?.petState.egg }, null, 2)}</pre></aside>
}
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><AppRouter /><Diagnostics /></React.StrictMode>)
