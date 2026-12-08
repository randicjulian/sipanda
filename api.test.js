'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('../server');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sipanda-'));
const app = createApp({ dbPath: ':memory:', uploads: path.join(tmp, 'up'), secret: 'test-secret', seedPassword: 'demo12345', apiKey: '', loginMax: 3 });
let base;
test.before(() => new Promise((r) => app.server.listen(0, () => { base = 'http://127.0.0.1:' + app.server.address().port; r(); })));
test.after(() => { app.server.closeAllConnections?.(); app.server.close(); });

async function call(method, url, body, token) {
  const r = await fetch(base + url, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const ct = r.headers.get('content-type') || ''; return { status: r.status, body: ct.includes('json') ? await r.json() : await r.text(), headers: r.headers };
}
const login = async (email, password = 'demo12345') => (await call('POST', '/api/login', { email, password })).body.token;
const PNG = 'data:image/png;base64,' + Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]).toString('base64');
const form = { device: 'Switch Lt3', location: 'Server', description: 'Mati total', priority: 3, category_id: 4, contact: '0812345678' };
let T = {};

test('login: sandi di-hash, salah ditolak, token valid', async () => {
  const row = app.db.prepare("SELECT password_hash FROM users WHERE email='admin@nyobaaja.test'").get();
  assert.match(row.password_hash, /^scrypt\$/); assert.ok(!row.password_hash.includes('demo12345'));
  assert.equal((await call('POST', '/api/login', { email: 'admin@nyobaaja.test', password: 'salah' })).status, 401);
  T.admin = await login('admin@nyobaaja.test'); T.satker = await login('satker@nyobaaja.test'); T.tek = await login('teknisi@nyobaaja.test'); T.tek2 = await login('teknisi2@nyobaaja.test');
  const me = await call('GET', '/api/me', null, T.satker); assert.equal(me.body.role, 'SATKER'); assert.equal(me.body.password_hash, undefined);
});

test('tanpa token / token palsu / token dimodifikasi ditolak', async () => {
  assert.equal((await call('GET', '/api/complaints')).status, 401);
  assert.equal((await call('GET', '/api/complaints', null, 'abc.def')).status, 401);
  const [b, s] = T.satker.split('.'); const forged = Buffer.from(JSON.stringify({ sub: 1, exp: 9999999999 })).toString('base64url') + '.' + s;
  assert.equal((await call('GET', '/api/me', null, forged)).status, 401, 'payload diubah jadi admin harus gagal');
});

test('role ditegakkan di server', async () => {
  assert.equal((await call('GET', '/api/users', null, T.satker)).status, 403);
  assert.equal((await call('GET', '/api/stats', null, T.tek)).status, 403);
  assert.equal((await call('POST', '/api/satkers', { name: 'X' }, T.satker)).status, 403);
  assert.equal((await call('POST', '/api/complaints', form, T.admin)).status, 403, 'admin tidak boleh membuat pengaduan');
});

test('satker membuat pengaduan + validasi wajib & opsional', async () => {
  assert.equal((await call('POST', '/api/complaints', { ...form, location: '' }, T.satker)).status, 400);
  assert.equal((await call('POST', '/api/complaints', { ...form, reporter_name: '' }, T.satker)).status, 400);
  assert.equal((await call('POST', '/api/complaints', { ...form, priority: 9 }, T.satker)).status, 400);
  assert.equal((await call('POST', '/api/complaints', { ...form, contact: 'abc' }, T.satker)).status, 400);
  assert.equal((await call('POST', '/api/complaints', { ...form, attachments: [{ name: 'x.exe', data: PNG }] }, T.satker)).status, 400);
  assert.equal((await call('POST', '/api/complaints', { ...form, attachments: [{ name: 'x.png', data: 'data:image/png;base64,AAAA' }] }, T.satker)).status, 400, 'isi tak sesuai ekstensi');
  const min = await call('POST', '/api/complaints', { reporter_name: 'Pelapor Minimal', location: 'Pos Jaga', contact: '08123456789' }, T.satker);
  assert.equal(min.status, 200, 'field opsional boleh dikosongkan');
  const r = await call('POST', '/api/complaints', { ...form, attachments: [{ name: 'foto.png', data: PNG }] }, T.satker);
  assert.equal(r.status, 200); assert.match(r.body.ticket_no, /^SPD-\d{8}-\d{3}$/); T.id = r.body.id;
  assert.equal((await call('GET', '/api/notifications', null, T.admin)).body.unread, 2, 'admin dinotifikasi');
});

test('isolasi data: satker lain & teknisi belum ditugaskan tidak bisa melihat', async () => {
  const other = app.db.prepare("INSERT INTO users(name,email,password_hash,role,satker_id) VALUES('Lain','lain@x.test',?,'SATKER',3)");
  other.run(require('../server').hashPassword('demo12345')); T.other = await login('lain@x.test');
  assert.equal((await call('GET', '/api/complaints/' + T.id, null, T.other)).status, 404);
  assert.equal((await call('GET', '/api/complaints', null, T.other)).body.total, 0);
  assert.equal((await call('GET', '/api/complaints/' + T.id, null, T.tek)).status, 404);
  assert.equal((await call('GET', '/api/complaints/' + T.id, null, T.satker)).status, 200);
});

test('admin menugaskan teknisi, alur status sampai ditutup', async () => {
  const tid = app.db.prepare("SELECT id FROM users WHERE email='teknisi@nyobaaja.test'").get().id;
  assert.equal((await call('PATCH', `/api/complaints/${T.id}/status`, { status: 3 }, T.admin)).status, 400, 'status 3 tanpa teknisi ditolak');
  assert.equal((await call('PATCH', `/api/complaints/${T.id}/status`, { status: 0, technician_id: tid, note: 'Diverifikasi' }, T.admin)).body.status, 2);
  assert.equal((await call('GET', '/api/complaints/' + T.id, null, T.tek2)).status, 404, 'teknisi lain tetap tidak bisa');
  assert.equal((await call('PATCH', `/api/complaints/${T.id}/status`, { status: 7 }, T.tek)).status, 403, 'teknisi tidak boleh menolak');
  assert.equal((await call('PATCH', `/api/complaints/${T.id}/status`, { status: 3, note: 'Mulai' }, T.tek)).status, 200);
  assert.equal((await call('POST', `/api/complaints/${T.id}/notes`, { note: 'Switch diganti' }, T.tek)).status, 200);
  assert.equal((await call('POST', `/api/complaints/${T.id}/messages`, { message: 'Sedang diganti' }, T.tek)).status, 200);
  assert.equal((await call('POST', `/api/complaints/${T.id}/confirm`, {}, T.satker)).status, 400, 'belum menunggu konfirmasi');
  assert.equal((await call('PATCH', `/api/complaints/${T.id}/status`, { status: 4 }, T.tek)).status, 200);
  assert.equal((await call('POST', `/api/complaints/${T.id}/confirm`, { resolved: true }, T.satker)).body.status, 6);
  assert.equal((await call('PATCH', `/api/complaints/${T.id}/status`, { status: 3 }, T.tek)).status, 403, 'teknisi tidak bisa membuka tiket Ditutup');
  const d = (await call('GET', '/api/complaints/' + T.id, null, T.satker)).body;
  assert.equal(d.history.length, 5); assert.equal(d.messages[0].message, 'Sedang diganti'); assert.equal(d.notes.length, 1);
  assert.equal((await call('GET', '/api/notifications', null, T.satker)).body.unread > 0, true, 'satker dinotifikasi');
});

test('berkas hanya bisa diunduh oleh yang berhak', async () => {
  const d = (await call('GET', '/api/complaints/' + T.id, null, T.satker)).body, url = d.attachments[0].url;
  assert.equal((await call('GET', url)).status, 401); assert.equal((await call('GET', url, null, T.other)).status, 404);
  const r = await fetch(base + url, { headers: { authorization: 'Bearer ' + T.satker } }); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/png');
});

test('filter, pencarian, urutan; pencarian aman dari karakter khusus', async () => {
  const q = async (s) => (await call('GET', '/api/complaints?' + s, null, T.admin)).body;
  assert.equal((await q('q=switch')).total, 1); assert.equal((await q("q=%25'; DROP TABLE complaints;--")).total, 0);
  assert.equal((await q('status=6')).total, 1); assert.equal((await q('status=1')).total, 0);
  assert.equal((await call('GET', '/api/complaints?status=99', null, T.admin)).status, 400);
  assert.equal((await call('GET', '/api/stats', null, T.admin)).body.total, 2);
  assert.equal((await call('GET', '/api/analysis', null, T.satker)).status, 403);
  const an = await call('GET', '/api/analysis', null, T.tek);
  assert.equal(an.status, 200); assert.equal(an.body.total, 2);
  assert.ok(an.body.top_categories.length > 0 && an.body.recommendations.length > 0);
});

test('admin kelola akun/satker/kategori + duplikat & FK', async () => {
  const u = { name: 'Teknisi Uji', email: 'uji@x.test', password: 'rahasia123', role: 'TEKNISI' };
  assert.equal((await call('POST', '/api/users', { ...u, password: '123' }, T.admin)).status, 400);
  assert.equal((await call('POST', '/api/users', u, T.admin)).status, 200); assert.equal((await call('POST', '/api/users', u, T.admin)).status, 409);
  assert.equal((await call('POST', '/api/users', { ...u, email: 'a@x.test', role: 'ADMIN' }, T.admin)).status, 400, 'tidak bisa membuat admin lewat API');
  assert.equal((await call('POST', '/api/satkers', { name: 'Bid TIK' }, T.admin)).status, 409);
  assert.equal((await call('DELETE', '/api/satkers/2', null, T.admin)).status, 409, 'satker masih punya pengguna');
  assert.equal((await call('DELETE', '/api/users/1', null, T.admin)).status, 403, 'admin tidak bisa dihapus');
  assert.equal((await call('POST', '/api/categories', { name: 'Kategori Uji' }, T.admin)).status, 200);
});

test('ekspor CSV kebal injeksi rumus', async () => {
  await call('POST', '/api/complaints', { ...form, device: '=HYPERLINK("http://evil")' }, T.satker);
  const r = await fetch(base + '/api/export.csv', { headers: { authorization: 'Bearer ' + T.admin } }); const t = await r.text();
  assert.equal(r.headers.get('content-disposition').includes('pengaduan.csv'), true); assert.ok(t.includes(`"'=HYPERLINK`)); assert.ok(!t.includes(',"=HYPERLINK'));
});

test('asisten: aturan kata kunci (tanpa API key), kata utuh untuk kata pendek', async () => {
  const a = (m) => call('POST', '/api/assistant', { message: m }, T.satker);
  const p = (await a('printer tidak mau mencetak')).body; assert.equal(p.source, 'rules'); assert.equal(p.category_id, 2);
  assert.equal((await a('masalah di lantai 3')).body.category_id, null, '"lantai" bukan LAN');
  assert.equal((await call('POST', '/api/assistant', { message: 'x' })).status, 401);
});

test('SSE: pesan chat sampai real-time ke pihak lain', async () => {
  const id = (await call('POST', '/api/complaints', form, T.satker)).body.id;
  const r = await fetch(`${base}/api/events?token=${T.admin}`); assert.equal(r.status, 200);
  const reader = r.body.getReader(), dec = new TextDecoder(); let got = '';
  await call('POST', `/api/complaints/${id}/messages`, { message: 'halo realtime' }, T.satker);
  const t0 = Date.now(); while (!got.includes('halo realtime') && Date.now() - t0 < 3000) { const { value } = await Promise.race([reader.read(), new Promise((res) => setTimeout(() => res({}), 500))]); if (value) got += dec.decode(value); }
  await reader.cancel(); assert.ok(got.includes('event: message') && got.includes('halo realtime'));
  assert.equal((await fetch(`${base}/api/events?token=salah`)).status, 401);
});

test('pembatasan percobaan login (brute force)', async () => {
  for (let i = 0; i < 3; i++) await call('POST', '/api/login', { email: 'brute@x.test', password: 'a' });
  const r = await call('POST', '/api/login', { email: 'brute@x.test', password: 'a' }); assert.equal(r.status, 429);
});

test('ganti sandi memerlukan sandi lama; body tidak valid', async () => {
  assert.equal((await call('PATCH', '/api/me', { password: 'barubaru123', current_password: 'salah' }, T.satker)).status, 403);
  assert.equal((await call('PATCH', '/api/me', { password: 'barubaru123', current_password: 'demo12345' }, T.satker)).status, 200);
  assert.ok(await login('satker@nyobaaja.test', 'barubaru123'));
  const r = await fetch(base + '/api/login', { method: 'POST', body: '{rusak' }); assert.equal(r.status, 400);
  assert.equal((await call('GET', '/api/nope', null, T.admin)).status, 404);
});

test('menyajikan frontend dan menolak path traversal', async () => {
  const r = await fetch(base + '/'); assert.equal(r.status, 200); assert.match(await r.text(), /SIPANDA/);
  assert.equal((await fetch(base + '/js/app.js')).status, 200); assert.equal((await fetch(base + '/css/style.css')).status, 200);
  assert.equal((await fetch(base + '/..%2fserver.js')).status, 404); assert.equal((await fetch(base + '/%2e%2e/schema.sql')).status, 404);
  assert.equal((await fetch(base + '/nope.html')).status, 404);
});
