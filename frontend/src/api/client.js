const API_BASE = '/api';

export async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    let error = {};
    try {
      if (errorText) error = JSON.parse(errorText);
    } catch (e) {}
    throw new Error(error.message || `API error: ${response.status}`);
  }

  const text = await response.text();
  return text ? JSON.parse(text) : {};
}
