'use strict';
const $ = s => document.querySelector(s);
const FALLBACK_MODELS = ['Chatgpt', 'Deepseek', 'GLM'];
const DEFAULT_SYS = 'Kamu adalah Ell, asisten AI di Ell - ChtBot. Jawab dalam bahasa yang dipakai pengguna, jelas, ramah, dan jujur kalau tidak tahu.';

/* ---------- penyimpanan ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('ell.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ell.' + k, JSON.stringify(v)); return true; } catch { return false; } }
};
const prefs = Object.assign({
  theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  sound: true, vol: 60, name: '', sys: DEFAULT_SYS, key: '', model: ''
}, store.get('prefs', {}));
let chats = store.get('chats', []);
let current = null;          // obrolan yang sedang dibuka
let run = null;              // jawaban yang sedang dibuat
let files = [];
let models = [];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const savePrefs = () => store.set('prefs', prefs);
const saveChats = () => { if (!store.set('chats', chats)) toast('Penyimpanan browser penuh. Hapus obrolan lama.'); };

/* ---------- ikon dan logo ---------- */
const ICONS = {
  menu: 'M4 7h16M4 12h16M4 17h10', x: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4',
  gear: 'M4 7h9M18 7h2M4 17h3M12 17h8M15.5 4.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM9.5 14.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
  down: 'M6 9l6 6 6-6', download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  sound: 'M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11', mute: 'M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5',
  moon: 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.500 10.500z', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19',
  clip: 'M20 11l-8.500 8.500a5 5 0 01-7-7L13 4a3.500 3.500 0 015 5l-8.500 8.500a2 2 0 01-3-3L14 7',
  mic: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM5.500 11a6.500 6.500 0 0013 0M12 17.500V21',
  send: 'M12 19V5M6 11l6-6 6 6', stop: 'M8 8h8v8H8z',
  copy: 'M9 9h10v11H9zM5 15V4h10', check: 'M5 13l4 4L19 7', redo: 'M20 11a8 8 0 10-2.300 6.300M20 5v6h-6',
  pen: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', speak: 'M5 10v4M9 6v12M13 8v8M17 4v16M21 10v4',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5', bulb: 'M9 18h6M10 21h4M12 3a6 6 0 00-3.500 11c.600.500.800 1.200.900 2h5.200c.100-.800.300-1.500.900-2A6 6 0 0012 3z',
  book: 'M12 6c-2-2-5-2-8-1v13c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1zM12 6v13'
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const MARK = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect class="tile" width="64" height="64" rx="20"/><g class="eyes"><path class="l" d="M18 19v24h8"/><path class="l" d="M37 19v24h8"/></g><circle class="bud" cx="55" cy="9" r="7"/></svg>';
const mark = (cls = '') => `<span class="mark ${cls}">${MARK}</span>`;

/* ---------- efek suara (dibuat langsung, tanpa file) ---------- */
let ac;
function audio() {
  if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) ac = new C(); }
  if (ac && ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(from, to, dur, gain, delay = 0, type = 'sine') {
  const c = audio(); if (!c || !prefs.sound || !prefs.vol) return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  f.type = 'lowpass'; f.frequency.value = 2200;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain * prefs.vol / 100, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function thock() {               // klik "creamy": badan rendah bulat + ketukan halus
  const c = audio(); if (!c || !prefs.sound || !prefs.vol) return;
  const r = 0.94 + Math.random() * 0.12;
  tone(330 * r, 118 * r, 0.085, 0.5);
  const n = c.createBuffer(1, Math.floor(c.sampleRate * 0.018), c.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = n; f.type = 'bandpass'; f.frequency.value = 1700 * r; f.Q.value = 0.9; g.gain.value = 0.22 * prefs.vol / 100;
  s.connect(f).connect(g).connect(c.destination); s.start();
}
const sfx = {
  send: () => { tone(260, 620, 0.16, 0.3); tone(520, 940, 0.12, 0.14, 0.06); },
  done: () => { tone(587, 587, 0.16, 0.18); tone(880, 880, 0.26, 0.16, 0.1); },
  error: () => { tone(210, 130, 0.18, 0.35, 0, 'triangle'); tone(180, 100, 0.2, 0.3, 0.13, 'triangle'); },
  poke: () => tone(300, 780, 0.22, 0.3)
};
document.addEventListener('click', e => { const b = e.target.closest('button,summary'); if (b && b.id !== 'send') thock(); }, true);

/* ---------- util ---------- */
let toastTimer;
function toast(t) {
  const el = $('#toast'); el.textContent = t; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function copy(text) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    if (!ok) return toast('Browser menolak menyalin.');
  }
  toast('Disalin');
}

/* ---------- markdown aman (semua teks di-escape dulu) ---------- */
function inline(s) {
  const keep = [];
  const hold = h => '\u0000' + (keep.push(h) - 1) + '\u0000';
  s = esc(s.replace(/\u0000/g, ''))
    .replace(/`([^`\n]+)`/g, (_, c) => hold(`<code>${c}</code>`))
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t, u) => hold(`<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`))
    .replace(/\*\*([^\n]+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[i]);
}
function markdown(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  let out = '', i = 0;
  const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()));
  const special = /^(\s*```|#{1,4}\s|\s*[-*+]\s|\s*\d+[.)]\s|>|\s*(-{3,}|\*{3,})\s*$)/;
  while (i < lines.length) {
    const l = lines[i];
    let m;
    if ((m = l.match(/^\s*```\s*([\w+#.-]*)/))) {
      const code = []; i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) code.push(lines[i++]);
      i++;
      out += `<div class="code"><div class="code-head"><span>${esc(m[1] || 'kode')}</span><button type="button" data-act="copycode">${icon('copy')}Salin</button></div><pre><code>${esc(code.join('\n'))}</code></pre></div>`;
    } else if ((m = l.match(/^(#{1,4})\s+(.*)/))) {
      const h = Math.min(4, m[1].length + 1); out += `<h${h}>${inline(m[2])}</h${h}>`; i++;
    } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { out += '<hr>'; i++; }
    else if (l.includes('|') && /^\s*\|?\s*:?-{2,}[-:| ]*$/.test(lines[i + 1] || '')) {
      let t = '<tr>' + cells(l).map(c => `<th>${c}</th>`).join('') + '</tr>'; i += 2;
      while (i < lines.length && lines[i].includes('|')) t += '<tr>' + cells(lines[i++]).map(c => `<td>${c}</td>`).join('') + '</tr>';
      out += `<div class="table"><table>${t}</table></div>`;
    } else if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
      const ol = /^\s*\d/.test(l), re = ol ? /^\s*(\d+)[.)]\s+(.*)/ : /^\s*([-*+])\s+(.*)/;
      let items = ''; const start = ol ? l.match(re)[1] : null;
      while (i < lines.length && (m = lines[i].match(re))) { items += `<li>${inline(m[2])}</li>`; i++; }
      out += ol ? `<ol start="${start}">${items}</ol>` : `<ul>${items}</ul>`;
    } else if (/^>/.test(l)) {
      const q = []; while (i < lines.length && /^>/.test(lines[i])) q.push(inline(lines[i++].replace(/^>\s?/, '')));
      out += `<blockquote>${q.join('<br>')}</blockquote>`;
    } else if (!l.trim()) i++;
    else {
      const p = [inline(l)]; i++;
      while (i < lines.length && lines[i].trim() && !special.test(lines[i])) p.push(inline(lines[i++]));
      out += `<p>${p.join('<br>')}</p>`;
    }
  }
  return out;
}

/* ---------- tampilan ---------- */
const act = (a, ic, label) => `<button class="icon" data-act="${a}" aria-label="${label}" title="${label}">${icon(ic)}</button>`;
function msgHTML(m, fresh) {
  const live = run && run.msg === m;
  if (m.role === 'user') {
    const f = (m.files || []).map(x => `<span class="chip">${icon('clip')}${esc(x.name)}</span>`).join('');
    return `<article class="msg user${fresh ? ' fresh' : ''}" data-id="${m.id}">${f ? `<div class="files">${f}</div>` : ''}${m.content ? `<div class="body">${esc(m.content)}</div>` : ''}<div class="acts">${act('copy', 'copy', 'Salin')}${act('edit', 'pen', 'Ubah dan kirim ulang')}</div></article>`;
  }
  const state = live ? (m.content ? 'talk' : 'think') : '';
  const body = live && !m.content
    ? '<div class="thinking"><span class="wave"><i></i><i></i><i></i><i></i></span><span class="shimmer">Ell lagi mikir</span></div>'
    : markdown(m.content);
  return `<article class="msg bot${fresh ? ' fresh' : ''}" data-id="${m.id}"><div class="who">${mark('sm ' + state)}Ell<small>${esc(m.model || '')}</small></div><div class="body${live && m.content ? ' streaming' : ''}">${body}</div>${m.error ? `<div class="error">${esc(m.error)}</div>` : ''}${live ? '' : `<div class="acts">${m.content ? act('copy', 'copy', 'Salin') + act('speak', 'speak', 'Bacakan') : ''}${act('redo', 'redo', 'Buat ulang')}</div>`}</article>`;
}
function renderMsgs() {
  const list = current ? current.msgs : [];
  $('#empty').hidden = list.length > 0;
  $('#msgs').innerHTML = list.map(m => msgHTML(m)).join('');
}
function addMsg(m) { $('#empty').hidden = true; $('#msgs').insertAdjacentHTML('beforeend', msgHTML(m, true)); }
function refreshMsg(m) {
  const el = document.querySelector(`.msg[data-id="${m.id}"]`);
  if (el) el.outerHTML = msgHTML(m);
}
function renderList() {
  const q = $('#q').value.trim().toLowerCase();
  const found = chats.filter(c => !q || c.title.toLowerCase().includes(q) || c.msgs.some(m => m.content.toLowerCase().includes(q)))
    .sort((a, b) => b.updated - a.updated);
  const today = new Date().setHours(0, 0, 0, 0);
  let html = '', group = '';
  for (const c of found) {
    const g = c.updated >= today ? 'Hari ini' : c.updated >= today - 6 * 864e5 ? 'Minggu ini' : 'Lebih lama';
    if (g !== group) { group = g; html += `<h3>${g}</h3>`; }
    html += `<div class="item${c === current ? ' active' : ''}" data-chat="${c.id}"><button class="open" data-act="open">${esc(c.title)}</button>${act('rename', 'pen', 'Ganti judul')}${act('del', 'trash', 'Hapus')}</div>`;
  }
  $('#list').innerHTML = html || `<p class="none">${q ? 'Tidak ada obrolan yang cocok.' : 'Obrolan kamu muncul di sini.'}</p>`;
}
const scroller = $('#scroll');
let stick = true;
scroller.addEventListener('scroll', () => {
  stick = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 90;
  $('#down').hidden = stick || !current;
});
const toBottom = () => { scroller.scrollTop = scroller.scrollHeight; };

function setSendState() {
  const b = $('#send'), busy = !!run;
  b.classList.toggle('stop', busy);
  b.innerHTML = icon(busy ? 'stop' : 'send');
  b.setAttribute('aria-label', busy ? 'Hentikan jawaban' : 'Kirim');
  b.disabled = !busy && !$('#input').value.trim() && !files.length;
}
function renderModels() {
  $('#modelName').textContent = prefs.model;
  $('#modelMenu').innerHTML = models.map(m => `<li role="presentation"><button role="option" data-act="model" data-model="${esc(m)}" aria-selected="${m === prefs.model}">${esc(m)}${m === prefs.model ? icon('check') : ''}</button></li>`).join('');
}
function renderTheme() {
  document.documentElement.dataset.theme = prefs.theme;
  $('#themeBtn').innerHTML = icon(prefs.theme === 'dark' ? 'sun' : 'moon');
  $('meta[name="theme-color"]').content = prefs.theme === 'dark' ? '#12141c' : '#ffffff';
}
const renderSound = () => { $('#soundBtn').innerHTML = icon(prefs.sound ? 'sound' : 'mute'); $('#soundBtn').setAttribute('aria-pressed', prefs.sound); };
function greet() {
  const h = new Date().getHours();
  const w = h < 11 ? 'Pagi' : h < 15 ? 'Siang' : h < 18 ? 'Sore' : 'Malam';
  $('#hello').textContent = `${w}${prefs.name ? ', ' + prefs.name : ''}. Gue Ell.`;
}

/* ---------- API ---------- */
const headers = () => Object.assign({ 'Content-Type': 'application/json' }, prefs.key ? { 'x-enrai-key': prefs.key } : {});
const NO_SERVER = 'Server perantara tidak ditemukan. Jalankan "node server.js" lalu buka http://localhost:3000, atau deploy ke Vercel.';

async function loadModels() {
  let ids = [];
  try {
    const r = await fetch('api/models', { headers: headers(), signal: AbortSignal.timeout(8000) });
    const d = await r.json();
    if (r.ok) ids = (d.data || []).map(x => x.id).filter(Boolean);
    else toast(d.error?.message || 'Daftar model gagal dimuat.');
  } catch { toast('Daftar model gagal dimuat. Pakai daftar bawaan.'); }
  models = ids.length ? ids : FALLBACK_MODELS;
  if (!models.includes(prefs.model)) prefs.model = models[0];
  renderModels();
}

function explain(status, msg) {
  if (status === 401) return 'API key ditolak. Cek key di Pengaturan atau di server.';
  if (status === 429) return 'Kena batas Enrai (20 pesan per menit). Tunggu sebentar lalu tekan buat ulang.';
  if (status === 404) return NO_SERVER;
  if (status === 502) return msg || 'Model ini lagi gangguan. Coba lagi atau ganti model.';
  return msg || `Permintaan gagal (kode ${status}).`;
}

async function ask(history, model, signal, onText, withSys) {
  const sys = withSys && prefs.sys.trim() ? [{ role: 'system', content: prefs.sys.trim() }] : [];
  let r;
  try {
    r = await fetch('api/chat', { method: 'POST', headers: headers(), signal, body: JSON.stringify({ model, messages: sys.concat(history) }) });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error(location.protocol === 'file:' ? NO_SERVER : 'Koneksi terputus. Cek internet dan server, lalu coba lagi.');
  }
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    if (r.status === 400 && sys.length) return ask(history, model, signal, onText, false);
    throw new Error(explain(r.status, d.error?.message));
  }
  let got = false;
  const take = d => {
    if (d.error) throw new Error(d.error.message || 'Enrai mengirim error.');
    const c = d.choices?.[0];
    const t = c?.delta?.content ?? c?.message?.content;
    if (t) { got = true; onText(t); }
  };
  if ((r.headers.get('content-type') || '').includes('application/json')) take(await r.json());
  else {
    const reader = r.body.getReader(), dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      buf += done ? dec.decode() + '\n' : dec.decode(value, { stream: true });
      const lines = buf.split('\n'); buf = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const p = line.slice(5).trim();
        if (!p || p === '[DONE]') continue;
        let d; try { d = JSON.parse(p); } catch { continue; }
        take(d);
      }
      if (done) break;
    }
  }
  return got;
}

const apiContent = m => (m.files || []).map(f => `File "${f.name}":\n\`\`\`\n${f.text}\n\`\`\``).concat(m.content ? [m.content] : []).join('\n\n');

async function generate(chat) {
  const history = chat.msgs.filter(m => m.role === 'user' || m.content).slice(-24).map(m => ({ role: m.role, content: apiContent(m) }));
  const msg = { id: uid(), role: 'assistant', content: '', model: prefs.model };
  const ctrl = new AbortController();
  chat.msgs.push(msg);
  run = { msg, chat, ctrl };
  if (current === chat) { addMsg(msg); toBottom(); }
  setSendState();
  let queued = false;
  const paint = () => { queued = false; if (run?.msg !== msg) return; refreshMsg(msg); if (stick && current === chat) toBottom(); };
  const onText = t => { msg.content += t; if (!queued) { queued = true; setTimeout(paint, 60); } };
  try {
    let ok = await ask(history, msg.model, ctrl.signal, onText, true);
    if (!ok) ok = await ask(history, msg.model, ctrl.signal, onText, true);   // jawaban kosong: ulang sekali
    if (!ok) throw new Error('Model tidak mengirim jawaban. Coba lagi atau ganti model.');
    sfx.done();
  } catch (e) {
    if (e.name === 'AbortError') { if (!msg.content) msg.content = '_Dihentikan._'; }
    else { msg.error = e.message; sfx.error(); }
  }
  run = null;
  chat.updated = Date.now();
  if (chats.includes(chat)) saveChats();
  refreshMsg(msg); setSendState(); renderList();
  if (stick && current === chat) toBottom();
}

function send() {
  const text = $('#input').value.trim();
  if (run || (!text && !files.length)) return;
  if (!current) {
    current = { id: uid(), title: (text || files[0].name).replace(/\s+/g, ' ').slice(0, 42), msgs: [], updated: Date.now() };
    chats.push(current);
    $('#msgs').innerHTML = '';
  }
  const m = { id: uid(), role: 'user', content: text, files };
  current.msgs.push(m); current.updated = Date.now();
  files = []; $('#input').value = ''; grow(); renderChips();
  addMsg(m); saveChats(); renderList(); sfx.send();
  const b = $('#send'); b.classList.remove('fly'); void b.offsetWidth; b.classList.add('fly');
  stick = true; generate(current);
}

/* ---------- komposer ---------- */
const input = $('#input');
function grow() {
  input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 180) + 'px';
  $('#count').textContent = input.value.length > 200 ? input.value.length + ' huruf' : '';
  setSendState();
}
input.addEventListener('input', grow);
input.addEventListener('keydown', e => {
  const touch = matchMedia('(pointer: coarse)').matches;
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !touch) { e.preventDefault(); send(); }
});
$('#form').addEventListener('submit', e => {
  e.preventDefault();
  if (run) { thock(); run.ctrl.abort(); } else send();
});
const renderChips = () => {
  $('#chips').innerHTML = files.map((f, i) => `<span class="chip">${icon('clip')}${esc(f.name)}<button type="button" data-act="unfile" data-i="${i}" aria-label="Buang ${esc(f.name)}">${icon('x')}</button></span>`).join('');
  setSendState();
};
$('#file').addEventListener('change', async e => {
  for (const f of e.target.files) {
    if (files.length >= 3) { toast('Maksimal 3 file.'); break; }
    if (f.size > 100000) { toast(`${f.name} lebih dari 100 KB.`); continue; }
    const text = await f.text();
    if (text.includes('\u0000')) { toast(`${f.name} bukan file teks.`); continue; }
    files.push({ name: f.name, text });
  }
  e.target.value = ''; renderChips();
});

/* suara ke teks */
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
if (!Speech) $('#micBtn').hidden = true;
function mic() {
  if (rec) return rec.stop();
  const base = input.value ? input.value + ' ' : '';
  rec = new Speech(); rec.lang = 'id-ID'; rec.interimResults = true; rec.continuous = true;
  rec.onresult = e => { input.value = base + [...e.results].map(r => r[0].transcript).join(''); grow(); };
  rec.onerror = e => toast(e.error === 'not-allowed' ? 'Izin mikrofon ditolak.' : 'Mikrofon tidak bisa dipakai sekarang.');
  rec.onend = () => { rec = null; $('#micBtn').classList.remove('on'); };
  rec.start(); $('#micBtn').classList.add('on');
}

/* ---------- aksi tombol ---------- */
const closeMenu = () => { $('#modelMenu').hidden = true; $('#modelBtn').setAttribute('aria-expanded', 'false'); };
const closeSide = () => document.body.classList.remove('side-open');
function openChat(c) {
  current = c; renderMsgs(); renderList(); closeSide(); stick = true; $('#down').hidden = true;
  c ? toBottom() : (scroller.scrollTop = 0);
}
const msgOf = el => current.msgs.find(m => m.id === el.closest('.msg').dataset.id);
const chatOf = el => chats.find(c => c.id === el.closest('.item').dataset.chat);

const actions = {
  new() { openChat(null); input.focus(); },
  side() { document.body.classList.toggle('side-open'); },
  open(el) { openChat(chatOf(el)); },
  rename(el) {
    const c = chatOf(el), t = prompt('Judul obrolan', c.title)?.trim();
    if (t) { c.title = t.slice(0, 60); saveChats(); renderList(); }
  },
  del(el) {
    const c = chatOf(el);
    if (!confirm(`Hapus obrolan "${c.title}"?`)) return;
    if (run?.chat === c) run.ctrl.abort();
    chats = chats.filter(x => x !== c); saveChats();
    c === current ? openChat(null) : renderList();
  },
  settings() {
    closeSide();
    $('#sName').value = prefs.name; $('#sSys').value = prefs.sys; $('#sKey').value = prefs.key; $('#sVol').value = prefs.vol;
    $('#settings').returnValue = ''; $('#settings').showModal();
  },
  wipe() {
    if (!confirm('Hapus semua obrolan? Tidak bisa dikembalikan.')) return;
    run?.ctrl.abort(); chats = []; saveChats(); openChat(null); $('#settings').close(); toast('Semua obrolan dihapus');
  },
  model(el) { prefs.model = el.dataset.model; savePrefs(); renderModels(); closeMenu(); toast('Model: ' + prefs.model); },
  theme(el, e) {
    const swap = () => { prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark'; savePrefs(); renderTheme(); };
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return swap();
    const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    document.startViewTransition(swap).ready.then(() => document.documentElement.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)`] },
      { duration: 600, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  },
  sound() { prefs.sound = !prefs.sound; savePrefs(); renderSound(); thock(); toast(prefs.sound ? 'Efek suara nyala' : 'Efek suara mati'); },
  export() {
    if (!current) return toast('Belum ada obrolan untuk diunduh.');
    const md = `# ${current.title}\n\n` + current.msgs.map(m => `## ${m.role === 'user' ? prefs.name || 'Kamu' : 'Ell (' + m.model + ')'}\n\n${apiContent(m) || m.error || ''}`).join('\n\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
    a.download = (current.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'obrolan') + '.md';
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast('Obrolan diunduh');
  },
  poke(el) { el.classList.remove('poke'); void el.offsetWidth; el.classList.add('poke'); sfx.poke(); },
  down() { stick = true; scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' }); },
  attach() { $('#file').click(); },
  unfile(el) { files.splice(+el.dataset.i, 1); renderChips(); },
  mic,
  copy(el) { copy(apiContent(msgOf(el))); },
  copycode(el) { copy(el.closest('.code').querySelector('code').textContent); },
  speak(el) {
    if (!window.speechSynthesis) return toast('Browser ini belum bisa membacakan.');
    if (speechSynthesis.speaking) return speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(msgOf(el).content.replace(/```[\s\S]*?```/g, ' kode. ').replace(/[*#`>|_]/g, ''));
    u.lang = 'id-ID'; speechSynthesis.speak(u);
  },
  edit(el) {
    if (run) return toast('Hentikan jawaban dulu.');
    const m = msgOf(el), i = current.msgs.indexOf(m);
    if (i < current.msgs.length - 2 && !confirm('Pesan setelah ini akan dihapus. Lanjut?')) return;
    current.msgs.splice(i); input.value = m.content; files = (m.files || []).slice();
    saveChats(); renderMsgs(); renderChips(); grow(); input.focus();
  },
  redo(el) {
    if (run) return toast('Tunggu jawaban yang sekarang selesai.');
    const i = current.msgs.indexOf(msgOf(el));
    if (i < current.msgs.length - 1 && !confirm('Pesan setelah ini akan dihapus. Lanjut?')) return;
    current.msgs.splice(i); renderMsgs(); stick = true; generate(current);
  }
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el) actions[el.dataset.act]?.(el, e);
  if (e.target.closest('#modelBtn')) {
    const menu = $('#modelMenu'); menu.hidden = !menu.hidden;
    $('#modelBtn').setAttribute('aria-expanded', !menu.hidden);
  } else if (!e.target.closest('#modelMenu')) closeMenu();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeMenu(); closeSide(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); actions.new(); }
});
$('#settings').addEventListener('close', () => {
  if ($('#settings').returnValue !== 'save') return;
  const keyChanged = prefs.key !== $('#sKey').value.trim();
  prefs.name = $('#sName').value.trim().slice(0, 30); prefs.sys = $('#sSys').value;
  prefs.key = $('#sKey').value.trim(); prefs.vol = +$('#sVol').value;
  savePrefs(); greet(); toast('Tersimpan');
  if (keyChanged) loadModels();
});
$('#q').addEventListener('input', renderList);

/* mata logo mengikuti kursor / jari */
addEventListener('pointermove', e => {
  const m = $('#empty .mark'); if (!m || $('#empty').hidden) return;
  const r = m.getBoundingClientRect();
  const dx = e.clientX - r.x - r.width / 2, dy = e.clientY - r.y - r.height / 2, d = Math.hypot(dx, dy) || 1;
  const k = Math.min(1, d / 200) * 5;
  m.querySelector('.eyes').style.transform = `translate(${dx / d * k}px,${dy / d * k}px)`;
}, { passive: true });

/* ---------- mulai ---------- */
(function init() {
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
  document.querySelectorAll('.mark').forEach(el => { el.innerHTML = MARK; });
  $('.boot-mark').innerHTML = mark();
  $('.boot-name').innerHTML = [...'Ell - ChtBot'].map((c, i) => `<b style="animation-delay:${0.5 + i * 0.05}s">${c}</b>`).join('');
  const starters = [
    ['code', 'Bantu gue benerin kode yang error'],
    ['bulb', 'Kasih 10 ide konten yang belum pasaran'],
    ['book', 'Jelasin cara kerja internet pakai bahasa santai'],
    ['pen', 'Bikinin caption Instagram buat foto nongkrong']
  ];
  $('#starters').innerHTML = starters.map(([ic, t], i) => `<li style="animation-delay:${i * 0.08}s"><button data-act="starter">${icon(ic)}<span>${t}</span></button></li>`).join('');
  actions.starter = el => { input.value = el.textContent; send(); };
  renderTheme(); renderSound(); greet(); renderList(); renderMsgs(); setSendState();
  const minimum = new Promise(r => setTimeout(r, 1900));
  Promise.all([minimum, loadModels()]).then(() => $('#boot').classList.add('done'));
})();
$('#send').addEventListener('animationend', e => e.currentTarget.classList.remove('fly'));
