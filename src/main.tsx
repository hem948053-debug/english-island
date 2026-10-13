import React from 'react'
import ReactDOM from 'react-dom/client'
import { AppRouter } from './app/router/AppRouter'
import './style.css'

if (import.meta.env.DEV && location.hostname === 'localhost' && location.port === '4193') {
  void import('./testing/qaEntry')
} else ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppRouter />
  </React.StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
