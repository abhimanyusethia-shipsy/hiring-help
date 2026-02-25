const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, options)
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const body = await res.json()
      detail = body.detail || detail
    } catch (_) {}
    throw new Error(detail)
  }
  return res
}

export async function getSettings() {
  const res = await request('/api/settings')
  return res.json()
}

export async function saveSettings(data) {
  const res = await request('/api/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  return res.json()
}

export async function createJD(formData) {
  const res = await request('/api/jd/create', {
    method: 'POST',
    body: formData,
  })
  return res.json()
}

export async function listJDs() {
  const res = await request('/api/jd/list')
  return res.json()
}

export function getDownloadUrl(id) {
  return `${BASE_URL}/api/jd/${id}/download`
}

export async function deleteJD(id) {
  const res = await request(`/api/jd/${id}`, { method: 'DELETE' })
  return res.json()
}
