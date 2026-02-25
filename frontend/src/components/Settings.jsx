import { useEffect, useState } from 'react'
import { getSettings, saveSettings } from '../api.js'

const styles = {
  overlay: {
    position: 'fixed', inset: 0,
    background: 'rgba(15,23,42,0.45)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 1000,
    backdropFilter: 'blur(2px)',
  },
  modal: {
    background: 'var(--surface)',
    borderRadius: 'calc(var(--radius) * 1.5)',
    boxShadow: '0 20px 60px rgba(0,0,0,0.18)',
    padding: '2rem',
    width: '100%',
    maxWidth: '440px',
    margin: '1rem',
  },
  header: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: '1.5rem',
  },
  title: { fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' },
  closeBtn: {
    background: 'none', border: 'none', fontSize: '1.2rem',
    color: 'var(--text-secondary)', cursor: 'pointer', padding: '0.25rem 0.5rem',
    borderRadius: 'var(--radius)',
  },
  field: { marginBottom: '1.2rem' },
  hint: { fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.35rem' },
  footer: { display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.75rem' },
  success: {
    fontSize: '0.85rem', color: 'var(--success)',
    background: 'var(--success-light)', padding: '0.5rem 0.75rem',
    borderRadius: 'var(--radius)', marginTop: '1rem',
  },
  error: {
    fontSize: '0.85rem', color: 'var(--error)',
    background: 'var(--error-light)', padding: '0.5rem 0.75rem',
    borderRadius: 'var(--radius)', marginTop: '1rem',
  },
}

export default function Settings({ onClose }) {
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('anthropic/claude-3.5-sonnet')
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState(null) // { type: 'success'|'error', msg }

  useEffect(() => {
    getSettings().then(s => {
      setModel(s.model || 'anthropic/claude-3.5-sonnet')
    }).catch(() => {})
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setStatus(null)
    try {
      await saveSettings({ api_key: apiKey, model })
      setStatus({ type: 'success', msg: 'Settings saved successfully.' })
      setApiKey('')
      setTimeout(onClose, 900)
    } catch (e) {
      setStatus({ type: 'error', msg: e.message })
    } finally {
      setSaving(false)
    }
  }

  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) onClose()
  }

  return (
    <div style={styles.overlay} onClick={handleOverlayClick}>
      <div style={styles.modal}>
        <div style={styles.header}>
          <h2 style={styles.title}>⚙ Settings</h2>
          <button style={styles.closeBtn} onClick={onClose}>✕</button>
        </div>

        <div style={styles.field}>
          <label htmlFor="api-key">OpenRouter API Key</label>
          <input
            id="api-key"
            type="password"
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
            placeholder="sk-or-..."
            autoComplete="off"
          />
          <p style={styles.hint}>
            Your key is saved locally and never sent anywhere except OpenRouter.
            Leave blank to keep existing key.
          </p>
        </div>

        <div style={styles.field}>
          <label htmlFor="model">Model</label>
          <input
            id="model"
            type="text"
            value={model}
            onChange={e => setModel(e.target.value)}
            placeholder="anthropic/claude-3.5-sonnet"
          />
          <p style={styles.hint}>
            Any model available on OpenRouter. Default: anthropic/claude-3.5-sonnet
          </p>
        </div>

        {status && (
          <div style={status.type === 'success' ? styles.success : styles.error}>
            {status.msg}
          </div>
        )}

        <div style={styles.footer}>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  )
}
