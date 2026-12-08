'use strict';
/* SIPANDA backend - Node.js >= 22.5, tanpa dependensi.
   REST API + SQLite (node:sqlite) + sandi di-hash (scrypt) + token bertanda tangan (HMAC)
   + pengecekan role di server + chat/notifikasi real-time (SSE) + unggah berkas + asisten AI opsional. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const SL = ['Diajukan', 'Dalam Verifikasi', 'Menunggu Teknisi', 'Sedang Dikerjakan', 'Menunggu Konfirmasi Pengguna', 'Selesai', 'Ditutup', 'Ditolak'];
const PHONE = /^[0-9+ \-]{6,}$/;
const EXT = { png: [0x89, 0x50, 0x4e, 0x47], jpg: [0xff, 0xd8, 0xff], jpeg: [0xff, 0xd8, 0xff], pdf: [0x25, 0x50, 0x44, 0x46] };

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const bad = (m) => new HttpError(400, m);
const b64u = (b) => Buffer.from(b).toString('base64url');

/* ---------- util keamanan ---------- */
function hashPassword(pw) { const salt = crypto.randomBytes(16); return `scrypt$${salt.toString('hex')}$${crypto.scryptSync(pw, salt, 64).toString('hex')}`; }
function checkPassword(pw, stored) {
  const [alg, salt, hash] = String(stored).split('$'); if (alg !== 'scrypt') return false;
  const h = crypto.scryptSync(pw, Buffer.from(salt, 'hex'), 64), k = Buffer.from(hash, 'hex');
  return h.length === k.length && crypto.timingSafeEqual(h, k);
}
function sign(secret, payload, ttl) {
  const body = b64u(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttl }));
  return `${body}.${crypto.createHmac('sha256', secret).update(body).digest('base64url')}`;
}
function verify(secret, token) {
  const [body, sig] = String(token || '').split('.'); if (!body || !sig) return null;
  const exp = crypto.createHmac('sha256', secret).update(body).digest();
  const got = Buffer.from(sig, 'base64url'); if (got.length !== exp.length || !crypto.timingSafeEqual(got, exp)) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url')); return p.exp > Date.now() / 1000 ? p : null; } catch { return null; }
}
function limiter(max, windowMs) {
  const m = new Map();
  return {
    hit(k) { const now = Date.now(), e = m.get(k); if (!e || e.reset < now) { m.set(k, { n: 1, reset: now + windowMs }); return true; } return ++e.n <= max; },
    over(k) { const e = m.get(k); return !!e && e.reset > Date.now() && e.n >= max; },
    clear(k) { m.delete(k); }
  };
}

/* ---------- asisten troubleshooting (aturan kata kunci; AI bila ada API key) ---------- */
const TOP = [
  { c: 1, n: 'Komputer / Laptop', k: ['komputer', 'laptop', 'pc', 'nyala', 'booting', 'blank', 'layar', 'hang'], s: ['Pastikan kabel daya dan adaptor terpasang kencang.', 'Cabut baterai/periferal lalu tahan tombol power 15 detik, nyalakan kembali.', 'Coba monitor atau kabel video lain.', 'Jika masih gagal, catat pesan error yang muncul.'] },
  { c: 2, n: 'Printer', k: ['printer', 'cetak', 'print', 'tinta', 'toner', 'macet'], s: ['Cek lampu printer, kertas macet, dan tinta/toner.', 'Matikan printer 30 detik, lalu hidupkan lagi.', 'Pastikan printer terpilih sebagai default dan antrean cetak kosong.', 'Coba kabel USB/jaringan lain.'] },
  { c: 3, n: 'Koneksi Internet', k: ['internet', 'wifi', 'lambat', 'koneksi', 'browser', 'website'], s: ['Cek apakah perangkat lain juga bermasalah.', 'Matikan lalu hidupkan Wi-Fi atau cabut-colok kabel jaringan.', 'Restart router/access point bila Anda berwenang.', 'Catat nama jaringan dan waktu mulai gangguan.'] },
  { c: 4, n: 'LAN / Jaringan', k: ['lan', 'switch', 'kabel', 'jaringan', 'ip', 'rj45'], s: ['Periksa lampu port pada switch dan kartu jaringan.', 'Ganti kabel LAN dengan yang pasti baik.', 'Coba port switch lain.', 'Catat lokasi switch dan jumlah perangkat yang terdampak.'] },
  { c: 5, n: 'Perangkat Komunikasi', k: ['radio', 'ht', 'telepon', 'telpon', 'pabx', 'komunikasi'], s: ['Pastikan baterai terisi dan antena terpasang.', 'Cek frekuensi/kanal dan volume.', 'Coba perangkat lain di lokasi sama untuk membandingkan.'] },
  { c: 7, n: 'Aplikasi / Perangkat Lunak', k: ['aplikasi', 'login', 'error', 'sistem', 'software', 'update'], s: ['Tutup lalu buka ulang aplikasi.', 'Catat pesan error persis dan langkah sebelum error.', 'Coba dari komputer atau akun lain.'] }
];
function aiMatch(text) {
  const l = String(text).toLowerCase(), w = l.split(/[^a-z0-9]+/).filter(Boolean);
  let best = null, bs = 0;
  for (const t of TOP) { const n = t.k.filter((k) => (k.length <= 3 ? w.includes(k) : l.includes(k))).length; if (n > bs) { bs = n; best = t; } }
  return best;
}

/* ============================================================ */
function createApp(o = {}) {
  const cfg = {
    secret: o.secret || process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex'),
    dbPath: o.dbPath || process.env.DB_PATH || path.join(__dirname, 'data', 'sipanda.db'),
    uploads: o.uploads || process.env.UPLOAD_DIR || path.join(__dirname, 'data', 'uploads'),
    cors: o.cors ?? process.env.CORS_ORIGIN ?? '',
    seedPassword: o.seedPassword || process.env.SEED_PASSWORD || 'demo123',
    apiKey: o.apiKey ?? process.env.ANTHROPIC_API_KEY ?? '',
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    loginMax: o.loginMax || 5, tokenTtl: o.tokenTtl || 8 * 3600
  };
  if (!o.secret && !process.env.JWT_SECRET) console.warn('[peringatan] JWT_SECRET belum diatur: sesi akan hilang tiap server restart.');
  if (cfg.dbPath !== ':memory:') fs.mkdirSync(path.dirname(cfg.dbPath), { recursive: true });
  fs.mkdirSync(cfg.uploads, { recursive: true });

  const db = new DatabaseSync(cfg.dbPath);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  const tx = (fn) => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const one = (sql, ...a) => db.prepare(sql).get(...a);
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);

  function seed() {
    if (one('SELECT 1 x FROM users LIMIT 1')) return;
    tx(() => {
      for (const n of ['Bid TIK', 'Ditreskrimum', 'Ditlantas', 'Ditintelkam']) run('INSERT INTO satkers(name,contact) VALUES(?,?)', n, '0274-000');
      for (const n of ['Komputer / Laptop', 'Printer', 'Koneksi Internet', 'LAN / Jaringan', 'Perangkat Komunikasi', 'CCTV / Pengawasan', 'Aplikasi / Perangkat Lunak', 'Server / Infrastruktur', 'Lainnya']) run('INSERT INTO complaint_categories(name) VALUES(?)', n);
      const h = hashPassword(cfg.seedPassword), u = (n, e, r, s) => run('INSERT INTO users(name,email,password_hash,phone,role,satker_id) VALUES(?,?,?,?,?,?)', n, e, h, '08120000000', r, s);
      u('Admin Bid TIK', 'admin@nyobaaja.test', 'ADMIN', 1); u('Budi Santoso', 'satker@nyobaaja.test', 'SATKER', 2);
      u('Teknisi Andi', 'teknisi@nyobaaja.test', 'TEKNISI', 1); u('Teknisi Sari', 'teknisi2@nyobaaja.test', 'TEKNISI', 1);
    });
  }
  seed();

  /* ---------- SSE ---------- */
  const streams = new Map();
  function push(uid, event, data) { for (const r of streams.get(uid) || []) r.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); }
  function notify(uid, cid, message) {
    if (!uid) return;
    const id = run('INSERT INTO notifications(user_id,complaint_id,message) VALUES(?,?,?)', uid, cid, message).lastInsertRowid;
    push(uid, 'notification', { id: Number(id), complaint_id: cid, message });
  }
  const admins = () => all("SELECT id FROM users WHERE role='ADMIN'").map((x) => x.id);

  /* ---------- helper domain ---------- */
  const canSee = (u, c) => u.role === 'ADMIN' || (u.role === 'SATKER' && c.satker_id === u.satker_id) || (u.role === 'TEKNISI' && c.technician_id === u.id);
  const getComplaint = (id, u) => { const c = one('SELECT * FROM complaints WHERE id=?', id); if (!c || !canSee(u, c)) throw new HttpError(404, 'Tiket tidak ditemukan'); return c; };
  const str = (v, max, name, req = true) => {
    v = typeof v === 'string' ? v.trim() : ''; if (req && !v) throw bad(`${name} wajib diisi`);
    if (v.length > max) throw bad(`${name} maksimal ${max} karakter`); return v;
  };
  const intIn = (v, a, b, name) => { v = Number(v); if (!Number.isInteger(v) || v < a || v > b) throw bad(`${name} tidak valid`); return v; };
  const pub = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, satker_id: u.satker_id });
  function history(cid, status, uid, note) { run('INSERT INTO complaint_status_history(complaint_id,status,changed_by,note) VALUES(?,?,?,?)', cid, status, uid, note || null); run('UPDATE complaints SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?', status, cid); }

  function saveFile(att) {
    if (!att) return null;
    const name = str(att.name, 120, 'Nama berkas'), ext = path.extname(name).slice(1).toLowerCase();
    if (!EXT[ext]) throw bad('Jenis berkas tidak diizinkan (png, jpg, pdf)');
    const raw = String(att.data || '').replace(/^data:[^;]+;base64,/, ''), buf = Buffer.from(raw, 'base64');
    if (!buf.length || buf.length > 2 * 1024 * 1024) throw bad('Ukuran berkas maksimal 2 MB');
    if (!EXT[ext].every((b, i) => buf[i] === b)) throw bad('Isi berkas tidak sesuai ekstensinya');
    const file = crypto.randomBytes(16).toString('hex') + '.' + ext; fs.writeFileSync(path.join(cfg.uploads, file), buf); return { name: path.basename(name), file };
  }

  /* ---------- daftar rute ---------- */
  const routes = [];
  const R = (method, re, roles, fn) => routes.push({ method, re: new RegExp(`^${re}$`), roles, fn });
  const A = ['ADMIN', 'SATKER', 'TEKNISI'];

  R('POST', '/api/login', null, (ctx) => {
    const email = str(ctx.body.email, 120, 'Email').toLowerCase(), key = ctx.ip + '|' + email;
    if (loginLimit.over(key)) throw new HttpError(429, 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
    const u = one('SELECT * FROM users WHERE email=?', email);
    const ok = u ? checkPassword(String(ctx.body.password || ''), u.password_hash) : (checkPassword('x', hashPassword('y')), false); // waktu respons relatif seragam
    if (!ok) { loginLimit.hit(key); throw new HttpError(401, 'Email atau sandi salah'); }
    loginLimit.clear(key); return { token: sign(cfg.secret, { sub: u.id }, cfg.tokenTtl), user: pub(u) };
  });
  R('GET', '/api/me', A, (c) => pub(c.user));
  R('PATCH', '/api/me', A, (c) => {
    const name = c.body.name === undefined ? c.user.name : str(c.body.name, 80, 'Nama'), phone = c.body.phone === undefined ? c.user.phone : str(c.body.phone, 30, 'Telepon', false);
    if (phone && !PHONE.test(phone)) throw bad('Telepon tidak valid');
    let hash = c.user.password_hash;
    if (c.body.password) { if (!checkPassword(String(c.body.current_password || ''), hash)) throw new HttpError(403, 'Sandi saat ini salah'); if (String(c.body.password).length < 8) throw bad('Sandi baru minimal 8 karakter'); hash = hashPassword(c.body.password); }
    run('UPDATE users SET name=?,phone=?,password_hash=? WHERE id=?', name, phone, hash, c.user.id); return pub(one('SELECT * FROM users WHERE id=?', c.user.id));
  });

  R('GET', '/api/categories', A, () => all('SELECT id,name FROM complaint_categories ORDER BY id'));
  R('POST', '/api/categories', ['ADMIN'], (c) => ({ id: Number(run('INSERT INTO complaint_categories(name) VALUES(?)', str(c.body.name, 80, 'Nama kategori')).lastInsertRowid) }));
  R('DELETE', '/api/categories/(\\d+)', ['ADMIN'], (c, id) => { run('DELETE FROM complaint_categories WHERE id=?', id); return { ok: true }; });

  R('GET', '/api/satkers', A, () => all('SELECT id,name,contact FROM satkers ORDER BY name'));
  R('POST', '/api/satkers', ['ADMIN'], (c) => ({ id: Number(run('INSERT INTO satkers(name,contact) VALUES(?,?)', str(c.body.name, 80, 'Nama satker'), str(c.body.contact, 60, 'Kontak', false)).lastInsertRowid) }));
  R('DELETE', '/api/satkers/(\\d+)', ['ADMIN'], (c, id) => { run('DELETE FROM satkers WHERE id=?', id); return { ok: true }; });

  R('GET', '/api/users', ['ADMIN'], (c) => { const r = c.query.get('role'); return all(`SELECT id,name,email,phone,role,satker_id FROM users ${r ? 'WHERE role=?' : ''} ORDER BY name`, ...(r ? [r] : [])); });
  R('POST', '/api/users', ['ADMIN'], (c) => {
    const role = c.body.role; if (!['SATKER', 'TEKNISI'].includes(role)) throw bad('Role harus SATKER atau TEKNISI');
    const email = str(c.body.email, 120, 'Email').toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw bad('Format email tidak valid');
    if (String(c.body.password || '').length < 8) throw bad('Sandi minimal 8 karakter');
    const phone = str(c.body.phone, 30, 'Telepon', false); if (phone && !PHONE.test(phone)) throw bad('Telepon tidak valid');
    let sat = null; if (role === 'SATKER') { sat = intIn(c.body.satker_id, 1, 1e9, 'Satker'); if (!one('SELECT 1 x FROM satkers WHERE id=?', sat)) throw bad('Satker tidak ditemukan'); }
    return { id: Number(run('INSERT INTO users(name,email,password_hash,phone,role,satker_id) VALUES(?,?,?,?,?,?)', str(c.body.name, 80, 'Nama'), email, hashPassword(c.body.password), phone, role, sat).lastInsertRowid) };
  });
  R('DELETE', '/api/users/(\\d+)', ['ADMIN'], (c, id) => {
    const u = one('SELECT role FROM users WHERE id=?', id); if (!u) throw new HttpError(404, 'Akun tidak ditemukan'); if (u.role === 'ADMIN') throw new HttpError(403, 'Akun admin tidak dapat dihapus');
    run('DELETE FROM users WHERE id=?', id); return { ok: true };
  });

  const SELECT_C = `SELECT c.*, s.name satker, COALESCE(k.name, 'Belum dikategorikan') category, t.name technician FROM complaints c JOIN satkers s ON s.id=c.satker_id LEFT JOIN complaint_categories k ON k.id=c.category_id LEFT JOIN users t ON t.id=c.technician_id`;
  R('GET', '/api/complaints', A, (c) => {
    const w = [], a = [], u = c.user, q = c.query;
    if (u.role === 'SATKER') { w.push('c.satker_id=?'); a.push(u.satker_id); } else if (u.role === 'TEKNISI') { w.push('c.technician_id=?'); a.push(u.id); }
    if (q.get('status') !== null && q.get('status') !== '') { w.push('c.status=?'); a.push(intIn(q.get('status'), 0, 7, 'Status')); }
    if (q.get('priority') !== null && q.get('priority') !== '') { w.push('c.priority=?'); a.push(intIn(q.get('priority'), 0, 3, 'Prioritas')); }
    const s = (q.get('q') || '').trim().toLowerCase();
    if (s) { w.push('(instr(lower(c.ticket_no),?)>0 OR instr(lower(c.device),?)>0 OR instr(lower(c.location),?)>0 OR instr(lower(c.description),?)>0)'); a.push(s, s, s, s); }
    const order = { old: 'c.created_at ASC,c.id ASC', pr: 'c.priority DESC,c.created_at DESC' }[q.get('sort')] || 'c.created_at DESC,c.id DESC';
    const limit = Math.min(Math.max(+q.get('limit') || 50, 1), 200), offset = Math.max(+q.get('offset') || 0, 0);
    const where = w.length ? 'WHERE ' + w.join(' AND ') : '';
    return { total: one(`SELECT COUNT(*) n FROM complaints c ${where}`, ...a).n, items: all(`${SELECT_C} ${where} ORDER BY ${order} LIMIT ? OFFSET ?`, ...a, limit, offset) };
  });
  R('POST', '/api/complaints', ['SATKER'], (c) => {
    const b = c.body;
    if (!c.user.satker_id) throw bad('Satker wajib diisi');
    const hasCat = b.category_id !== undefined && b.category_id !== null && b.category_id !== '';
    const cat = hasCat ? intIn(b.category_id, 1, 1e9, 'Kategori') : null;
    if (cat !== null && !one('SELECT 1 x FROM complaint_categories WHERE id=?', cat)) throw bad('Kategori tidak ditemukan');
    const contact = str(b.contact === undefined ? c.user.phone : b.contact, 40, 'Nomor HP'); if (!PHONE.test(contact)) throw bad('Nomor HP tidak valid');
    const f = {
      reporter: str(b.reporter_name === undefined ? c.user.name : b.reporter_name, 80, 'Nama pelapor'),
      device: str(b.device, 120, 'Nama perangkat', false),
      location: str(b.location, 120, 'Lokasi'),
      description: str(b.description, 2000, 'Uraian masalah', false),
      priority: b.priority === undefined || b.priority === null || b.priority === '' ? 1 : intIn(b.priority, 0, 3, 'Prioritas')
    };
    const files = (Array.isArray(b.attachments) ? b.attachments.slice(0, 3) : []).map(saveFile);
    const created = tx(() => {
      const d = new Date(), ymd = '' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
      const seq = one('SELECT COUNT(*) n FROM complaints WHERE ticket_no LIKE ?', `SPD-${ymd}-%`).n + 1, no = `SPD-${ymd}-${String(seq).padStart(3, '0')}`;
      const id = Number(run(`INSERT INTO complaints(ticket_no,satker_id,created_by,reporter_name,contact,category_id,device,location,description,priority,status) VALUES(?,?,?,?,?,?,?,?,?,?,0)`,
        no, c.user.satker_id, c.user.id, f.reporter, contact, cat, f.device, f.location, f.description, f.priority).lastInsertRowid);
      for (const x of files) run('INSERT INTO complaint_attachments(complaint_id,file_name,file_path) VALUES(?,?,?)', id, x.name, x.file);
      history(id, 0, c.user.id, 'Pengaduan diajukan'); return { id, ticket_no: no };
    });
    admins().forEach((a) => notify(a, created.id, `Pengaduan baru ${created.ticket_no}`)); return created;
  });
  R('GET', '/api/complaints/(\\d+)', A, (c, id) => {
    const k = getComplaint(id, c.user);
    return {
      ...one(`${SELECT_C} WHERE c.id=?`, id),
      attachments: all('SELECT id,file_name,file_path FROM complaint_attachments WHERE complaint_id=?', id).map((x) => ({ id: x.id, name: x.file_name, url: '/api/files/' + x.file_path })),
      history: all('SELECT h.status,h.note,h.created_at,u.name by_name FROM complaint_status_history h JOIN users u ON u.id=h.changed_by WHERE complaint_id=? ORDER BY h.id', id),
      notes: all('SELECT n.id,n.note,n.created_at,u.name technician,n.attachment_path FROM technical_notes n JOIN users u ON u.id=n.technician_id WHERE complaint_id=? ORDER BY n.id', id),
      messages: all('SELECT m.id,m.sender_id,u.name sender,u.role,m.message,m.attachment_path,m.created_at FROM chat_messages m JOIN users u ON u.id=m.sender_id WHERE complaint_id=? ORDER BY m.id', id)
    };
  });
  R('PATCH', '/api/complaints/(\\d+)/status', ['ADMIN', 'TEKNISI'], (c, id) => {
    const k = getComplaint(id, c.user), s = intIn(c.body.status, 0, 7, 'Status'), note = str(c.body.note, 500, 'Catatan', false);
    let tech = c.body.technician_id ? intIn(c.body.technician_id, 1, 1e9, 'Teknisi') : k.technician_id, st = s, n = note;
    if (c.user.role === 'TEKNISI' && (k.status >= 6 || ![3, 4, 5].includes(s))) throw new HttpError(403, 'Status tidak dapat diubah');
    if (c.user.role === 'TEKNISI' && c.body.technician_id && tech !== k.technician_id) throw new HttpError(403, 'Teknisi tidak boleh mengalihkan tugas');
    if (tech && !one("SELECT 1 x FROM users WHERE id=? AND role='TEKNISI'", tech)) throw bad('Teknisi tidak ditemukan');
    if (s >= 2 && s <= 5 && !tech) throw bad('Pilih teknisi terlebih dahulu');
    tx(() => {
      if (tech && tech !== k.technician_id) {
        if (k.technician_id) notify(k.technician_id, k.id, `Tugas ${k.ticket_no} dialihkan ke teknisi lain`);
        run('UPDATE complaints SET technician_id=? WHERE id=?', tech, k.id); notify(tech, k.id, `Anda ditugaskan pada ${k.ticket_no}`);
        if (st < 2) st = 2; n = (note ? note + '. ' : '') + 'Ditugaskan ke ' + one('SELECT name FROM users WHERE id=?', tech).name;
      } else if (st === k.status && !note) throw bad('Tidak ada perubahan');
      history(k.id, st, c.user.id, n || 'Status diperbarui'); notify(k.created_by, k.id, `Status ${k.ticket_no}: ${SL[st]}`);
      if (c.user.role === 'TEKNISI') admins().forEach((a) => notify(a, k.id, `Status ${k.ticket_no}: ${SL[st]}`));
    });
    return { status: st };
  });
  R('POST', '/api/complaints/(\\d+)/confirm', ['SATKER'], (c, id) => {
    const k = getComplaint(id, c.user); if (![4, 5].includes(k.status)) throw bad('Tiket belum menunggu konfirmasi');
    const done = c.body.resolved !== false;
    tx(() => { history(k.id, done ? 6 : 3, c.user.id, done ? 'Pengguna mengonfirmasi masalah selesai' : 'Pengguna menyatakan masalah belum selesai'); notify(k.technician_id, k.id, `Konfirmasi pengguna untuk ${k.ticket_no}`); });
    return { status: done ? 6 : 3 };
  });
  R('POST', '/api/complaints/(\\d+)/notes', ['TEKNISI'], (c, id) => {
    const k = getComplaint(id, c.user), f = saveFile(c.body.attachment);
    return { id: Number(run('INSERT INTO technical_notes(complaint_id,technician_id,note,attachment_path) VALUES(?,?,?,?)', k.id, c.user.id, str(c.body.note, 2000, 'Catatan'), f && f.file).lastInsertRowid) };
  });
  R('POST', '/api/complaints/(\\d+)/messages', A, (c, id) => {
    const k = getComplaint(id, c.user), f = saveFile(c.body.attachment), text = str(c.body.message, 1000, 'Pesan');
    const mid = Number(run('INSERT INTO chat_messages(complaint_id,sender_id,message,attachment_path) VALUES(?,?,?,?)', k.id, c.user.id, text, f && f.file).lastInsertRowid);
    const msg = { id: mid, complaint_id: k.id, sender_id: c.user.id, sender: c.user.name, role: c.user.role, message: text, created_at: new Date().toISOString() };
    for (const uid of new Set([k.created_by, k.technician_id, ...admins()])) if (uid && uid !== c.user.id) { push(uid, 'message', msg); notify(uid, k.id, `Pesan baru di ${k.ticket_no}`); }
    return msg;
  });

  R('GET', '/api/notifications', A, (c) => ({ unread: one('SELECT COUNT(*) n FROM notifications WHERE user_id=? AND is_read=0', c.user.id).n, items: all('SELECT id,complaint_id,message,is_read,created_at FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100', c.user.id) }));
  R('POST', '/api/notifications/read', A, (c) => { run('UPDATE notifications SET is_read=1 WHERE user_id=?' + (c.body.id ? ' AND id=?' : ''), ...[c.user.id, ...(c.body.id ? [c.body.id] : [])]); return { ok: true }; });

  const TECH_ACTIONS = {
    'komputer': 'Jadwalkan pemeliharaan berkala (pembersihan debu, cek SSD/RAM, update OS) dan siapkan unit cadangan.',
    'laptop': 'Jadwalkan pemeliharaan berkala (pembersihan debu, cek SSD/RAM, update OS) dan siapkan unit cadangan.',
    'printer': 'Siapkan stok tinta/toner dan roller cadangan, serta berikan panduan pencegahan paper jam ke satker.',
    'internet': 'Audit stabilitas router/access point dan kapasitas bandwidth pada jam sibuk; siapkan jalur cadangan.',
    'lan': 'Periksa kualitas kabel UTP/RJ45 dan port switch secara menyeluruh; siapkan kabel patch & switch cadangan.',
    'jaringan': 'Periksa kualitas kabel UTP/RJ45 dan port switch secara menyeluruh; siapkan kabel patch & switch cadangan.',
    'komunikasi': 'Lakukan pengecekan rutin baterai, antena HT/radio, dan kondisi repeater serta sediakan baterai cadangan.',
    'cctv': 'Periksa berkala adaptor daya, konektor kamera, serta kapasitas penyimpanan NVR/DVR.',
    'aplikasi': 'Catat pola error yang berulang untuk patch permanen bersama pengembang dan susun panduan cepat pengguna.',
    'server': 'Pantau beban CPU/RAM/disk, uji UPS dan jadwal backup secara rutin untuk mencegah downtime.'
  };
  function techAdvice(name) {
    const l = String(name || '').toLowerCase();
    for (const [k, v] of Object.entries(TECH_ACTIONS)) if (l.includes(k)) return v;
    return 'Dokumentasikan akar masalah dan solusi yang berhasil agar penanganan kasus serupa ke depan lebih cepat.';
  }

  R('GET', '/api/stats', ['ADMIN'], () => ({
    total: one('SELECT COUNT(*) n FROM complaints').n,
    by_status: SL.map((label, s) => ({ status: s, label, count: one('SELECT COUNT(*) n FROM complaints WHERE status=?', s).n })),
    by_category: all('SELECT k.name,COUNT(c.id) count FROM complaint_categories k LEFT JOIN complaints c ON c.category_id=k.id GROUP BY k.id ORDER BY k.id'),
    critical_open: one('SELECT COUNT(*) n FROM complaints WHERE priority=3 AND status<5').n
  }));
  R('GET', '/api/analysis', ['ADMIN', 'TEKNISI'], () => {
    const total = one('SELECT COUNT(*) n FROM complaints').n;
    const open = one('SELECT COUNT(*) n FROM complaints WHERE status<5').n;
    const topCategories = all(`SELECT COALESCE(k.name,'Belum dikategorikan') name, COUNT(*) count, SUM(CASE WHEN c.status<5 THEN 1 ELSE 0 END) active_count, SUM(CASE WHEN c.priority>=2 AND c.status<5 THEN 1 ELSE 0 END) urgent_count FROM complaints c LEFT JOIN complaint_categories k ON k.id=c.category_id GROUP BY COALESCE(k.id,0) ORDER BY count DESC, active_count DESC`);
    const topDevices = all(`SELECT TRIM(device) name, COUNT(*) count, SUM(CASE WHEN status<5 THEN 1 ELSE 0 END) active_count FROM complaints WHERE TRIM(device)<>'' GROUP BY LOWER(TRIM(device)) ORDER BY count DESC, active_count DESC LIMIT 8`);
    const topLocations = all(`SELECT TRIM(location) name, COUNT(*) count, SUM(CASE WHEN status<5 THEN 1 ELSE 0 END) active_count FROM complaints WHERE TRIM(location)<>'' GROUP BY LOWER(TRIM(location)) ORDER BY count DESC, active_count DESC LIMIT 8`);
    const topSatkers = all(`SELECT s.name, COUNT(c.id) count, SUM(CASE WHEN c.status<5 THEN 1 ELSE 0 END) active_count FROM satkers s JOIN complaints c ON c.satker_id=s.id GROUP BY s.id ORDER BY count DESC, active_count DESC LIMIT 8`);
    const recommendations = [];
    if (topCategories[0]) recommendations.push({ title: `Prioritaskan pencegahan di kategori "${topCategories[0].name}"`, detail: `${topCategories[0].count} dari ${total} tiket (${Math.round(topCategories[0].count * 100 / Math.max(1, total))}%). ${techAdvice(topCategories[0].name)}` });
    if (topLocations[0] && topLocations[0].count >= 2) recommendations.push({ title: `Audit lokasi "${topLocations[0].name}"`, detail: `Lokasi ini tercatat ${topLocations[0].count} kali bermasalah. Lakukan pemeriksaan menyeluruh (daya, jaringan, perangkat sekitar) agar tidak berulang.` });
    if (topDevices[0] && topDevices[0].count >= 2) recommendations.push({ title: `Evaluasi unit "${topDevices[0].name}"`, detail: `Perangkat dilaporkan ${topDevices[0].count} kali. Pertimbangkan perbaikan tuntas atau peremajaan unit.` });
    const backlog = topCategories.find((x) => x.active_count >= 2);
    if (backlog) recommendations.push({ title: `Urai antrean aktif "${backlog.name}"`, detail: `Masih ada ${backlog.active_count} tiket aktif (${backlog.urgent_count} prioritas tinggi/kritis). Alokasikan fokus penanganan lebih dulu.` });
    if (!recommendations.length && total > 0) recommendations.push({ title: 'Lanjutkan pemantauan preventif', detail: techAdvice(topCategories[0]?.name) });
    return { total, open, resolved: total - open, top_categories: topCategories, top_devices: topDevices, top_locations: topLocations, top_satkers: topSatkers, recommendations };
  });
  R('GET', '/api/export.csv', ['ADMIN'], () => {
    const cell = (v) => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    const rows = all(`${SELECT_C} ORDER BY c.id`), head = ['Tiket', 'Tanggal', 'Satker', 'Kategori', 'Perangkat', 'Lokasi', 'Prioritas', 'Status', 'Teknisi'];
    return { csv: [head, ...rows.map((r) => [r.ticket_no, r.created_at, r.satker, r.category, r.device, r.location, ['Rendah', 'Sedang', 'Tinggi', 'Kritis'][r.priority], SL[r.status], r.technician || ''])].map((r) => r.map(cell).join(',')).join('\r\n') };
  });

  R('POST', '/api/assistant', A, async (c) => {
    if (!assistLimit.hit('u' + c.user.id)) throw new HttpError(429, 'Terlalu banyak permintaan asisten. Tunggu sebentar.');
    const text = str(c.body.message, 1000, 'Pesan'), topic = aiMatch(text);
    if (cfg.apiKey) {
      try {
        const r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST', signal: AbortSignal.timeout(20000),
          headers: { 'content-type': 'application/json', 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ model: cfg.model, max_tokens: 600, system: 'Anda asisten helpdesk TIK. Jawab singkat dalam Bahasa Indonesia dengan 3-5 langkah troubleshooting aman yang bisa dilakukan pengguna awam. Jangan minta kata sandi. Bila perlu keahlian teknisi, sarankan membuat pengaduan.', messages: [{ role: 'user', content: text }] })
        });
        if (r.ok) { const j = await r.json(); const reply = (j.content || []).map((x) => x.text || '').join('').trim(); if (reply) return { source: 'ai', reply, category_id: topic ? topic.c : null }; }
      } catch { /* jatuh ke aturan kata kunci */ }
    }
    return topic ? { source: 'rules', category_id: topic.c, topic: topic.n, reply: topic.s.map((x, i) => `${i + 1}. ${x}`).join('\n') }
      : { source: 'rules', category_id: null, topic: null, reply: 'Saya belum mengenali masalahnya. Coba jelaskan perangkat dan gejalanya, atau buat pengaduan agar ditangani teknisi.' };
  });

  R('GET', '/api/files/([a-f0-9]{32}\\.[a-z]{3,4})', A, (c, name) => {
    const r = one('SELECT complaint_id FROM complaint_attachments WHERE file_path=? UNION SELECT complaint_id FROM chat_messages WHERE attachment_path=? UNION SELECT complaint_id FROM technical_notes WHERE attachment_path=?', name, name, name);
    if (!r) throw new HttpError(404, 'Berkas tidak ditemukan'); getComplaint(r.complaint_id, c.user);
    const ext = path.extname(name).slice(1); return { file: path.join(cfg.uploads, name), type: { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', pdf: 'application/pdf' }[ext] };
  });

  /* ---------- file statis (frontend di folder public/) ---------- */
  const PUB = path.join(__dirname, 'public'), MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
  function serveStatic(pathname, res) {
    let rel; try { rel = decodeURIComponent(pathname); } catch { rel = ''; }
    const file = path.normalize(path.join(PUB, rel === '/' ? 'index.html' : rel));
    if (!file.startsWith(PUB + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Tidak ditemukan'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
  }

  /* ---------- server ---------- */
  const loginLimit = limiter(cfg.loginMax, 15 * 60e3), assistLimit = limiter(20, 60e3);
  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (cfg.cors && origin === cfg.cors) { res.setHeader('access-control-allow-origin', origin); res.setHeader('vary', 'origin'); res.setHeader('access-control-allow-headers', 'authorization,content-type'); res.setHeader('access-control-allow-methods', 'GET,POST,PATCH,DELETE,OPTIONS'); }
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('cache-control', 'no-store');
    const send = (code, obj, type = 'application/json') => { res.writeHead(code, { 'content-type': type + '; charset=utf-8' }); res.end(type === 'application/json' ? JSON.stringify(obj) : obj); };
    try {
      if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
      const url = new URL(req.url, 'http://x');
      if (!url.pathname.startsWith('/api/') && req.method === 'GET') return serveStatic(url.pathname, res);
      const route = routes.find((r) => r.method === req.method && r.re.test(url.pathname));
      if (url.pathname === '/api/health') return send(200, { ok: true });
      if (url.pathname === '/api/events' && req.method === 'GET') return sseRoute(req, res);
      if (!route) throw new HttpError(404, 'Endpoint tidak ditemukan');
      const ctx = { query: url.searchParams, ip: req.socket.remoteAddress || '', body: {}, user: null };
      if (route.roles) {
        const h = req.headers.authorization || '', tok = h.startsWith('Bearer ') ? h.slice(7) : '';
        const p = verify(cfg.secret, tok), u = p && one('SELECT * FROM users WHERE id=?', p.sub);
        if (!u) throw new HttpError(401, 'Silakan login terlebih dahulu');
        if (!route.roles.includes(u.role)) throw new HttpError(403, 'Anda tidak memiliki akses');
        ctx.user = u;
      }
      if (['POST', 'PATCH'].includes(req.method)) {
        const chunks = []; let n = 0;
        for await (const ch of req) { n += ch.length; if (n > 4 * 1024 * 1024) throw new HttpError(413, 'Permintaan terlalu besar'); chunks.push(ch); }
        try { ctx.body = n ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}; } catch { throw bad('JSON tidak valid'); }
        if (typeof ctx.body !== 'object' || ctx.body === null || Array.isArray(ctx.body)) throw bad('Body harus berupa objek JSON');
      }
      const m = url.pathname.match(route.re), out = await route.fn(ctx, ...m.slice(1).map((x) => (/^\d+$/.test(x) ? Number(x) : x)));
      if (out && out.file) { const st = fs.statSync(out.file); res.writeHead(200, { 'content-type': out.type, 'content-length': st.size, 'content-disposition': 'inline' }); return fs.createReadStream(out.file).pipe(res); }
      if (out && typeof out.csv === 'string') { res.setHeader('content-disposition', 'attachment; filename="pengaduan.csv"'); return send(200, '\ufeff' + out.csv, 'text/csv'); }
      send(200, out);
    } catch (e) {
      if (e instanceof HttpError) return send(e.status, { error: e.message });
      const msg = String(e && e.message);
      if (/UNIQUE/.test(msg)) return send(409, { error: 'Data sudah ada' });
      if (/FOREIGN KEY/.test(msg)) return send(409, { error: 'Data masih dipakai oleh data lain' });
      console.error(e); send(500, { error: 'Terjadi kesalahan pada server' });
    }
  });
  /* SSE: EventSource tidak bisa mengirim header, jadi token diterima lewat query khusus endpoint ini */
  const sseRoute = (req, res) => {
    const url = new URL(req.url, 'http://x'), p = verify(cfg.secret, url.searchParams.get('token')), u = p && one('SELECT id FROM users WHERE id=?', p.sub);
    if (!u) { res.writeHead(401, { 'content-type': 'application/json' }); return res.end('{"error":"Silakan login terlebih dahulu"}'); }
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' }); res.write('retry: 3000\n\n');
    if (!streams.has(u.id)) streams.set(u.id, new Set()); streams.get(u.id).add(res);
    const ka = setInterval(() => res.write(': ping\n\n'), 25000); req.on('close', () => { clearInterval(ka); streams.get(u.id).delete(res); });
  };
  return { server, db, cfg };
}

module.exports = { createApp, hashPassword, checkPassword };
if (require.main === module) {
  const port = +process.env.PORT || 3000, { server } = createApp();
  server.listen(port, () => console.log(`SIPANDA API berjalan di http://localhost:${port}`));
}
