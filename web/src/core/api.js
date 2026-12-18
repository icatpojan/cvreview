const API_BASE = '/api';

async function postJSON(path, body, signal) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const err = new Error(errBody.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = errBody.code || 'API_ERROR';
    throw err;
  }
  return res.json();
}

export async function apiExtractCV(payload, signal) {
  return postJSON('/extract', payload, signal);
}

export async function apiParseJob(payload, signal) {
  return postJSON('/job', payload, signal);
}

export async function apiRefineBullet(payload, signal) {
  return postJSON('/refine', payload, signal);
}

export async function apiGeneratePrep(payload, signal) {
  return postJSON('/prep', payload, signal);
}

export async function apiTailorStream(payload, onEvent, signal) {
  const res = await fetch(`${API_BASE}/tailor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const err = new Error(errBody.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = errBody.code || 'API_ERROR';
    throw err;
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json') && !contentType.includes('ndjson')) {
    const data = await res.json();
    onEvent?.({ type: 'patch', data });
    onEvent?.({ type: 'done' });
    return data;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalPatch = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const evt = JSON.parse(trimmed);
        if (evt.type === 'patch' || evt.type === 'result') finalPatch = evt.data;
        if (evt.type === 'error') throw new Error(evt.message || 'AI error');
        onEvent?.(evt);
      } catch (e) {
        if (e.message && !e.message.includes('JSON')) throw e;
      }
    }
  }
  if (buffer.trim()) {
    try {
      const evt = JSON.parse(buffer.trim());
      if (evt.type === 'patch' || evt.type === 'result') finalPatch = evt.data;
      onEvent?.(evt);
    } catch {
      // ignore
    }
  }
  return finalPatch;
}
