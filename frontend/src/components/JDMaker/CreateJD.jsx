import { useRef, useState } from 'react'
import { createJD } from '../../api.js'

const styles = {
  card: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 'calc(var(--radius) * 1.5)',
    boxShadow: 'var(--shadow)',
    padding: '2rem',
    maxWidth: '680px',
  },
  cardTitle: {
    fontSize: '1rem',
    fontWeight: 700,
    color: 'var(--text)',
    marginBottom: '1.5rem',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '1rem 1.25rem',
  },
  fieldFull: { gridColumn: '1 / -1' },
  field: {},
  textarea: { resize: 'vertical', minHeight: '90px' },
  fileLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    background: 'var(--bg)',
    border: '1px dashed var(--border)',
    borderRadius: 'var(--radius)',
    padding: '0.6rem 0.9rem',
    cursor: 'pointer',
    transition: 'border-color 0.15s',
  },
  fileLabelActive: { borderColor: 'var(--primary)', color: 'var(--primary)' },
  fileInput: { display: 'none' },
  footer: { display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' },
  error: {
    marginTop: '1rem',
    padding: '0.7rem 1rem',
    background: 'var(--error-light)',
    color: 'var(--error)',
    borderRadius: 'var(--radius)',
    fontSize: '0.88rem',
    border: '1px solid #FECACA',
  },

  // Loading overlay
  overlay: {
    position: 'fixed', inset: 0,
    background: 'rgba(15,23,42,0.55)',
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center',
    zIndex: 999,
    backdropFilter: 'blur(3px)',
    gap: '1rem',
  },
  spinner: {
    width: 44, height: 44,
    border: '4px solid rgba(255,255,255,0.25)',
    borderTopColor: '#fff',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  overlayText: {
    color: '#fff',
    fontSize: '1rem',
    fontWeight: 500,
    textAlign: 'center',
    maxWidth: 300,
  },
  overlayHint: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: '0.82rem',
    textAlign: 'center',
  },
}

const INITIAL = {
  role_name: '',
  designation: '',
  department: '',
  years_experience: '',
  ideal_candidate: '',
}

export default function CreateJD({ onCreated }) {
  const [fields, setFields] = useState(INITIAL)
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const fileInputRef = useRef()

  const set = (key) => (e) => setFields(f => ({ ...f, [key]: e.target.value }))

  const handleFileChange = (e) => {
    const f = e.target.files[0]
    setFile(f || null)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    // Basic validation
    const required = ['role_name', 'designation', 'department', 'years_experience', 'ideal_candidate']
    for (const k of required) {
      if (!fields[k].trim()) {
        setError(`Please fill in: ${k.replace(/_/g, ' ')}`)
        return
      }
    }

    const fd = new FormData()
    Object.entries(fields).forEach(([k, v]) => fd.append(k, v))
    if (file) fd.append('jd_format_file', file)

    setLoading(true)
    try {
      await createJD(fd)
      setFields(INITIAL)
      setFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      onCreated()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {/* Spinner keyframe — injected once */}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {loading && (
        <div style={styles.overlay}>
          <div style={styles.spinner} />
          <p style={styles.overlayText}>Generating your JD…</p>
          <p style={styles.overlayHint}>This may take up to 30 seconds</p>
        </div>
      )}

      <div style={styles.card}>
        <h2 style={styles.cardTitle}>Create New Job Description</h2>
        <form onSubmit={handleSubmit}>
          <div style={styles.grid}>
            <div style={styles.field}>
              <label htmlFor="role_name">Role Name</label>
              <input
                id="role_name"
                type="text"
                value={fields.role_name}
                onChange={set('role_name')}
                placeholder="e.g. Senior Software Engineer"
              />
            </div>

            <div style={styles.field}>
              <label htmlFor="designation">Designation</label>
              <input
                id="designation"
                type="text"
                value={fields.designation}
                onChange={set('designation')}
                placeholder="e.g. L5 / Staff"
              />
            </div>

            <div style={styles.field}>
              <label htmlFor="department">Department</label>
              <input
                id="department"
                type="text"
                value={fields.department}
                onChange={set('department')}
                placeholder="e.g. Engineering"
              />
            </div>

            <div style={styles.field}>
              <label htmlFor="years_experience">Years of Experience</label>
              <input
                id="years_experience"
                type="text"
                value={fields.years_experience}
                onChange={set('years_experience')}
                placeholder="e.g. 5-8"
              />
            </div>

            <div style={{ ...styles.field, ...styles.fieldFull }}>
              <label htmlFor="ideal_candidate">Ideal Candidate Profile</label>
              <textarea
                id="ideal_candidate"
                style={styles.textarea}
                value={fields.ideal_candidate}
                onChange={set('ideal_candidate')}
                placeholder="Describe the ideal candidate — skills, background, personality, domain expertise…"
              />
            </div>

            <div style={{ ...styles.field, ...styles.fieldFull }}>
              <label>JD Format Reference (optional)</label>
              <label
                htmlFor="jd-file"
                style={{
                  ...styles.fileLabel,
                  ...(file ? styles.fileLabelActive : {}),
                }}
              >
                <span>📎</span>
                <span>{file ? file.name : 'Upload a PDF or DOCX to use as format reference'}</span>
                {file && (
                  <button
                    type="button"
                    onClick={(e) => { e.preventDefault(); setFile(null); if (fileInputRef.current) fileInputRef.current.value = '' }}
                    style={{ marginLeft: 'auto', background: 'none', fontSize: '0.9rem', color: 'var(--error)', border: 'none', cursor: 'pointer' }}
                  >
                    ✕
                  </button>
                )}
              </label>
              <input
                id="jd-file"
                type="file"
                accept=".pdf,.docx,.doc"
                onChange={handleFileChange}
                ref={fileInputRef}
                style={styles.fileInput}
              />
            </div>
          </div>

          {error && <div style={styles.error}>{error}</div>}

          <div style={styles.footer}>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Generating…' : 'Create JD'}
            </button>
          </div>
        </form>
      </div>
    </>
  )
}
