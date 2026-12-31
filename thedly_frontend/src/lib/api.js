const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');
export const TOKEN_KEY = 'thedly_token';

const OFFLINE = 'Cannot reach thedly servers. Check your connection.';

async function request(path, { method = 'GET', body, signal } = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const file = body instanceof Blob; // sent as it is; everything else goes as JSON
  // No Content-Type without a body: it would make the browser ask the server for permission before every guest request.
  const type = file ? body.type : body && 'application/json';
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      signal,
      headers: { ...(type && { 'Content-Type': type }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: file || body === undefined ? body : JSON.stringify(body),
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error(OFFLINE);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && token) window.dispatchEvent(new Event('thedly:logout'));
    const detail = Array.isArray(data.detail) ? data.detail[0]?.msg : data.detail;
    const error = new Error(detail || (res.status === 429 ? 'Too many requests. Please wait a moment.' : 'Something went wrong. Please try again.'));
    error.status = res.status;
    throw error;
  }
  return res;
}

export async function api(path, options) {
  const res = await request(path, options);
  return res.json().catch(() => ({}));
}

/**
 * POST and read a newline-delimited JSON stream, calling `onEvent(event)` for each line.
 * Pass an AbortSignal to stop it.
 */
export async function streamApi(path, body, { onEvent, signal }) {
  const res = await request(path, { method: 'POST', body, signal });
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    lines.filter(Boolean).forEach((line) => onEvent(JSON.parse(line)));
  }
  if (buffer.trim()) onEvent(JSON.parse(buffer));
}
