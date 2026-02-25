import { useEffect, useState } from 'react'
import './App.css'
import { getSettings } from './api.js'
import JDMaker from './components/JDMaker/index.jsx'
import Settings from './components/Settings.jsx'

export default function App() {
  const [showSettings, setShowSettings] = useState(false)
  const [hasApiKey, setHasApiKey] = useState(true)

  const checkSettings = async () => {
    try {
      const s = await getSettings()
      setHasApiKey(s.has_api_key)
    } catch (_) {
      setHasApiKey(false)
    }
  }

  useEffect(() => {
    checkSettings()
  }, [])

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-logo">
            <span className="app-logo-icon">🏢</span>
            <span>Hiring Help</span>
            <span className="app-logo-sub">/ JD Maker</span>
          </div>
          <button className="settings-btn" onClick={() => setShowSettings(true)}>
            ⚙ Settings
            {!hasApiKey && <span className="settings-badge" title="API key not configured" />}
          </button>
        </div>
      </header>

      <main className="app-main">
        <JDMaker />
      </main>

      {showSettings && (
        <Settings
          onClose={() => {
            setShowSettings(false)
            checkSettings()
          }}
        />
      )}
    </div>
  )
}
