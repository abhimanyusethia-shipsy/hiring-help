import { useState } from 'react'
import CreateJD from './CreateJD.jsx'
import ReviewJDs from './ReviewJDs.jsx'

const styles = {
  wrapper: {},
  tabs: {
    display: 'flex',
    gap: '0.25rem',
    borderBottom: '2px solid var(--border)',
    marginBottom: '1.75rem',
  },
  tab: {
    background: 'none',
    border: 'none',
    padding: '0.65rem 1.25rem',
    fontSize: '0.92rem',
    fontWeight: 600,
    color: 'var(--text-secondary)',
    cursor: 'pointer',
    borderBottom: '2px solid transparent',
    marginBottom: '-2px',
    borderRadius: '4px 4px 0 0',
    transition: 'color 0.15s',
  },
  activeTab: {
    color: 'var(--primary)',
    borderBottomColor: 'var(--primary)',
  },
}

const TABS = ['Create New JD', 'Review JDs']

export default function JDMaker() {
  const [activeTab, setActiveTab] = useState(0)

  const handleJDCreated = () => {
    setActiveTab(1)
  }

  return (
    <div style={styles.wrapper}>
      <div style={styles.tabs}>
        {TABS.map((tab, i) => (
          <button
            key={tab}
            style={{ ...styles.tab, ...(activeTab === i ? styles.activeTab : {}) }}
            onClick={() => setActiveTab(i)}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 0 && <CreateJD onCreated={handleJDCreated} />}
      {activeTab === 1 && <ReviewJDs />}
    </div>
  )
}
