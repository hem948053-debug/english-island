import { useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { FoundationPage } from '../../pages/FoundationPage'
import { ProfilePage } from '../../pages/ProfilePage'
import { StudyPage } from '../../pages/StudyPage'
import { WordbookPage } from '../../pages/WordbookPage'
import { RecoveryPage } from '../../pages/RecoveryPage'
import { ContentManagerPage } from '../../pages/admin/ContentManagerPage'
import { useGameStore } from '../../store/useGameStore'

function BootApp() {
  const hydrate = useGameStore(state => state.hydrate)
  const storageError = useGameStore(state => state.storageError)
  useEffect(() => { hydrate() }, [hydrate])
  if (storageError) return <RecoveryPage />
  return <Routes>
    <Route path="/" element={<FoundationPage />} />
    <Route path="/my" element={<ProfilePage />} />
    <Route path="/wordbook" element={<WordbookPage />} />
    <Route path="/study" element={<StudyPage />} />
    <Route path="/admin" element={<ContentManagerPage />} />
    <Route path="*" element={<FoundationPage />} />
  </Routes>
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <BootApp />
    </BrowserRouter>
  )
}
