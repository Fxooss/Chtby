'use strict';
// Perantara ke API Enrai. API key hanya dipakai di sisi server.
const BASE = () => (process.env.ENRAI_BASE_URL || 'https://enrai.web.id/v1').replace(/\/$/, '');
const keyFrom = req => String(req.headers['x-enrai-key'] || process.env.ENRAI_API_KEY || '').trim();

function json(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}
const fail = (res, status, message) => json(res, status, { error: { message } });

async function readBody(req) {
  if (req.body) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 1e6) throw new Error('too large');
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

async function models(req, res) {
  const key = keyFrom(req);
  if (!key) return fail(res, 401, 'API key belum diisi.');
  try {
    const up = await fetch(BASE() + '/models', {
      headers: { Authorization: 'Bearer ' + key },
      signal: AbortSignal.timeout(15000)
    });
    const data = await up.json().catch(() => ({ error: { message: 'Jawaban Enrai bukan JSON.' } }));
    json(res, up.status, data);
  } catch (e) {
    fail(res, 502, 'Server tidak bisa menghubungi Enrai.');
  }
}

async function chat(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'Gunakan POST.');
  const key = keyFrom(req);
  if (!key) return fail(res, 401, 'API key belum diisi.');
  let body;
  try { body = await readBody(req); } catch { return fail(res, 400, 'Isi permintaan tidak valid atau terlalu besar.'); }
  if (typeof body.model !== 'string' || !Array.isArray(body.messages) || !body.messages.length) {
    return fail(res, 400, 'Model atau pesan kosong.');
  }
  const ctrl = new AbortController();
  res.on('close', () => ctrl.abort());
  try {
    const up = await fetch(BASE() + '/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ model: body.model, messages: body.messages, stream: true }),
      signal: ctrl.signal
    });
    res.statusCode = up.status;
    res.setHeader('Content-Type', up.headers.get('content-type') || 'application/json');
    res.setHeader('Cache-Control', 'no-store, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    if (up.body) for await (const chunk of up.body) res.write(chunk);
    res.end();
  } catch (e) {
    if (ctrl.signal.aborted) return;
    if (!res.headersSent) fail(res, 502, 'Server tidak bisa menghubungi Enrai.');
    else res.end();
  }
}
module.exports = { chat, models };
    
