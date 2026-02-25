import { useEffect, useState } from 'react'
import { deleteJD, getDownloadUrl, listJDs } from '../../api.js'

const styles = {
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
    gap: '1.25rem',
  },
  card: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 'calc(var(--radius) * 1.5)',
    boxShadow: 'var(--shadow)',
    padding: '1.25rem 1.4rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  title: {
    fontSize: '0.97rem',
    fontWeight: 700,
    color: 'var(--text)',
    lineHeight: 1.4,
  },
  meta: {
    fontSize: '0.8rem',
    color: 'var(--text-secondary)',
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.4rem 0.75rem',
  },
  metaItem: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  divider: { borderTop: '1px solid var(--border)', margin: '0.5rem 0' },
  actions: { display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' },
  date: {
    fontSize: '0.75rem',
    color: 'var(--text-secondary)',
    marginTop: '0.15rem',
  },

  emptyState: {
    textAlign: 'center',
    padding: '4rem 2rem',
    color: 'var(--text-secondary)',
  },
  emptyIcon: { fontSize: '2.5rem', marginBottom: '0.75rem' },
  emptyTitle: { fontSize: '1.05rem', fontWeight: 600, color: 'var(--text)', marginBottom: '0.4rem' },
  emptyHint: { fontSize: '0.88rem' },

  error: {
    padding: '0.75rem 1rem',
    background: 'var(--error-light)',
    color: 'var(--error)',
    borderRadius: 'var(--radius)',
    fontSize: '0.88rem',
    marginBottom: '1rem',
  },
  loading: { color: 'var(--text-secondary)', fontSize: '0.9rem', padding: '2rem 0' },

  downloadBtn: {
    background: 'var(--primary-light)',
    color: 'var(--primary)',
    padding: '0.4rem 0.8rem',
    borderRadius: 'var(--radius)',
    fontSize: '0.82rem',
    fontWeight: 600,
    textDecoration: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    border: '1px solid rgba(37,99,235,0.2)',
    cursor: 'pointer',
    transition: 'background 0.15s',
  },
}

function formatDate(iso) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function ReviewJDs() {
  const [jds, setJDs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

  const fetchJDs = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await listJDs()
      setJDs(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchJDs()
  }, [])

  const handleDelete = async (id) => {
    if (!confirm('Delete this JD? This cannot be undone.')) return
    setDeletingId(id)
    try {
      await deleteJD(id)
      setJDs(prev => prev.filter(j => j.id !== id))
    } catch (e) {
      setError(e.message)
    } finally {
      setDeletingId(null)
    }
  }

  if (loading) {
    return <p style={styles.loading}>Loading JDs…</p>
  }

  return (
    <div>
      {error && <div style={styles.error}>{error}</div>}

      {jds.length === 0 ? (
        <div style={styles.emptyState}>
          <div style={styles.emptyIcon}>📄</div>
          <p style={styles.emptyTitle}>No job descriptions yet</p>
          <p style={styles.emptyHint}>Create your first JD in the "Create New JD" tab.</p>
        </div>
      ) : (
        <div style={styles.grid}>
          {jds.map(jd => (
            <div key={jd.id} style={styles.card}>
              <p style={styles.title}>{jd.title}</p>
              <div style={styles.meta}>
                <span style={styles.metaItem}>🏢 {jd.department}</span>
                <span style={styles.metaItem}>⏱ {jd.years_experience} yrs</span>
              </div>
              <p style={styles.date}>{formatDate(jd.created_at)}</p>
              <div style={styles.divider} />
              <div style={styles.actions}>
                <button
                  className="btn-danger"
                  onClick={() => handleDelete(jd.id)}
                  disabled={deletingId === jd.id}
                >
                  {deletingId === jd.id ? 'Deleting…' : 'Delete'}
                </button>
                <a
                  href={getDownloadUrl(jd.id)}
                  download
                  style={styles.downloadBtn}
                >
                  ⬇ Download
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
