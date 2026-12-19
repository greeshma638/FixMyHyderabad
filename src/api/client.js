const TOKEN_STORAGE_KEY = 'fmh_auth_token';

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function authHeaders(extra = {}) {
  const token = getStoredToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
}

export async function loginUser({ email, password }) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Invalid email or password.');
  }
  return data;
}

export async function registerUser({ name, email, password }) {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Unable to create account.');
  }
  return data;
}

export async function fetchCurrentUser() {
  const token = getStoredToken();
  if (!token) return null;
  const res = await fetch('/api/auth/me', {
    headers: authHeaders(),
  });
  if (!res.ok) {
    setStoredToken(null);
    return null;
  }
  const data = await res.json().catch(() => ({}));
  return data.user || null;
}

export async function fetchReports({ category, status, search, mine } = {}) {
  const params = new URLSearchParams();
  if (category && category !== 'All') params.set('category', category);
  if (status && status !== 'All') params.set('status', status);
  if (search && search.trim()) params.set('search', search.trim());
  if (mine) params.set('mine', 'true');

  const query = params.toString();
  const res = await fetch(`/api/reports${query ? `?${query}` : ''}`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error('Failed to load civic reports from server.');
  }
  return res.json();
}

export async function createReport({
  file,
  location,
  note,
  coords,
  category,
  severity,
  description,
  department,
  confidence,
  imageHash,
  dHash,
  imageUrl,
  thumbUrl,
}) {
  const formData = new FormData();
  if (file) {
    formData.append('image', file);
  }
  formData.append('location', location || 'Hitech City, Hyderabad');
  if (note) formData.append('note', note);
  if (category) formData.append('category', category);
  if (severity) formData.append('severity', severity);
  if (description) formData.append('description', description);
  if (department) formData.append('department', department);
  if (confidence !== null && confidence !== undefined) {
    formData.append('confidence', String(confidence));
  }
  if (imageHash) formData.append('imageHash', String(imageHash));
  if (dHash) formData.append('dHash', String(dHash));
  if (imageUrl) formData.append('imageUrl', String(imageUrl));
  if (thumbUrl) formData.append('thumbUrl', String(thumbUrl));
  formData.append('analysisSource', 'gemini-vision');
  if (Array.isArray(coords) && coords.length === 2) {
    formData.append('lat', String(coords[0]));
    formData.append('lng', String(coords[1]));
  }

  const res = await fetch('/api/reports', {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to save report.');
  }
  return data;
}

export async function updateReportStatus(id, status) {
  const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ status }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to update report status.');
  }
  return data;
}

export async function deleteReportById(id) {
  const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to delete report.');
  }
  return data;
}

export async function upvoteReportById(id) {
  const res = await fetch(`/api/reports/${encodeURIComponent(id)}/upvote`, {
    method: 'POST',
    headers: authHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to upvote report.');
  }
  return data;
}

export async function fetchHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error('API unreachable');
  return res.json();
}

export async function fetchMemoryStatus() {
  try {
    const res = await fetch('/api/memory/status');
    if (!res.ok) return { online: false };
    return res.json();
  } catch {
    return { online: false };
  }
}

export async function recallMemory({ area, location, lat, lng }) {
  try {
    const res = await fetch('/api/memory/recall', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ area, location, lat, lng }),
    });
    if (!res.ok) {
      return { online: false, highlights: [], promptContext: '' };
    }
    const data = await res.json();
    console.log('[Hindsight recall client]', data);
    return data;
  } catch {
    return { online: false, highlights: [], promptContext: '' };
  }
}

export async function retainDuplicateMemory(payload) {
  try {
    const res = await fetch('/api/memory/retain-duplicate', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({ ok: false }));
    console.log('[Hindsight retain duplicate client]', data);
    return data;
  } catch {
    return { ok: false, online: false };
  }
}

export async function submitCategoryCorrection({ reportId, oldCategory, newCategory }) {
  const res = await fetch('/api/memory/correction', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ reportId, oldCategory, newCategory }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to save category correction.');
  }
  console.log('[Hindsight retain correction client]', data);
  return data;
}

export async function seedMemory() {
  const res = await fetch('/api/memory/seed', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
  });
  const data = await res.json().catch(() => ({ ok: false, online: false }));
  console.log('[Hindsight seed client]', data);
  return data;
}
