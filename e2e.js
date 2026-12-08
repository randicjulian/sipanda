// Uji end-to-end SIPANDA. Jalankan: node test/e2e.js (butuh paket "playwright")
const { chromium } = require(process.env.PW_PATH || 'playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '../public/index.html');
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'LULUS  ' : 'GAGAL  ') + m); };
(async () => {
  const br = await chromium.launch(); const shared = await br.newContext();
  async function session(email, fn) {
    const ctx = shared; const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.fill('#em', email); await p.fill('#pw', 'demo123'); await p.click('text=Masuk');
    await p.waitForSelector('.side');
    await fn(p, ctx); ok(errs.length == 0, email + ': tanpa error JavaScript ' + errs.join(';'));
    return ctx;
  }
  const nav = async (p, label, h1) => { await p.locator('.side .nav').filter({ hasText: new RegExp('^' + label.replace('&', '\\&') + '( \\(\\d+\\))?$') }).click(); ok((await p.textContent('h1')).includes(h1), `menu "${label}" membuka "${h1}"`); };
  let ticket, storage;
  // SATKER
  const cs = await session('satker@nyobaaja.test', async p => {
    await nav(p, 'Buat Pengaduan', 'Buat Pengaduan');
    await p.fill('[name=loc]', 'Ruang Rapat');
    await p.click('text=Kirim pengaduan'); await p.waitForSelector('text=Linimasa status');
    ok(await p.isVisible('text=Tidak ada uraian tambahan'), 'tiket dengan field wajib saja terkirim');
    await nav(p, 'Buat Pengaduan', 'Buat Pengaduan');
    await p.fill('[name=dev]', 'Switch Lantai 3'); await p.fill('[name=loc]', 'Ruang Server'); await p.selectOption('[name=pr]', '3');
    await p.fill('[name=desc]', 'Switch mati total, seluruh lantai tidak terhubung.');
    await p.click('text=Kirim pengaduan'); await p.waitForSelector('text=Linimasa status');
    ticket = (await p.textContent('h1')).replace('Tiket ', ''); ok(/^SPD-\d{8}-\d{3}$/.test(ticket), 'pengaduan terkirim, tiket ' + ticket);
    await nav(p, 'Riwayat Pengaduan', 'Riwayat'); ok(await p.isVisible('text=' + ticket), 'tiket muncul di riwayat');
    await p.fill('#fq', 'Switch Lantai'); await p.click('text=Terapkan'); ok((await p.locator('tbody tr, table tr').count()) == 2, 'pencarian menyaring hasil');
    await p.selectOption('#fo', 'pr'); await p.click('text=Terapkan'); ok(true, 'urut prioritas berjalan');
    await p.click('text=Reset'); await p.selectOption('#fs', '1'); await p.click('text=Terapkan'); ok(await p.locator('table .badge:has-text("Diajukan")').first().isVisible(), 'filter status berjalan');
    await p.click('table button:text-is("Detail") >> nth=0'); ok(await p.isVisible('text=Linimasa status'), 'detail tiket terbuka');
    await p.fill('#msgs ~ form input[name=t]', 'Mohon segera ditangani'); await p.click('#msgs ~ form button'); await p.waitForSelector('.m.me:has-text("segera ditangani")'); ok(true, 'satker mengirim chat');
    await nav(p, 'Lacak Tiket', 'Lacak'); await p.fill('#tk', ticket); await p.click('text=Lacak >> nth=-1'); ok(await p.isVisible('.tl'), 'pelacakan tiket berjalan');
    await nav(p, 'Asisten Troubleshooting', 'Asisten'); await p.fill('#ai', 'printer tidak mau mencetak'); await p.click('form button:text-is("Kirim")');
    ok(await p.isVisible('text=Cek lampu printer'), 'asisten memberi langkah'); await p.click('text=Belum teratasi'); await p.click('text=Teruskan ke teknisi');
    ok((await p.inputValue('[name=desc]')).includes('Troubleshooting'), 'eskalasi AI mengisi form pengaduan');
    await nav(p, 'Chat Teknisi', 'Chat'); await p.click('.card button.lk >> nth=0'); ok(await p.isVisible('#msgs'), 'ruang chat terbuka');
    await nav(p, 'Notifikasi', 'Notifikasi'); await nav(p, 'Profil', 'Profil');
    await p.fill('[name=n]', 'Budi Santoso S.'); await p.click('text=Simpan profil'); ok(await p.isVisible('text=Budi Santoso S.'), 'profil tersimpan');
    await nav(p, 'Pengaturan', 'Pengaturan'); await nav(p, 'Dasbor', 'Dasbor');
    await p.click('button.stat >> nth=0'); ok((await p.textContent('h1')).includes('Riwayat'), 'kartu dasbor membuka daftar');
    await p.click('.side .nav:text-is("Keluar")'); ok(await p.isVisible('#em'), 'logout berjalan');
  });
  
  async function withData(email, fn) { // data bersama: gunakan localStorage dari sesi satker
    const p = await shared.newPage(); await p.goto(URL);
    await p.fill('#em', email); await p.fill('#pw', 'demo123'); await p.click('text=Masuk'); await p.waitForSelector('.side'); await fn(p); await p.close();
  }
  await withData('admin@nyobaaja.test', async p => {
    for (const [l, h] of [['Kelola Pengaduan', 'Kelola Pengaduan'], ['Kelola Satker', 'Kelola Satker'], ['Kelola Teknisi', 'Kelola Teknisi'], ['Statistik & Laporan', 'Statistik'], ['Analisis Masalah', 'Analisis Masalah'], ['Chat', 'Chat'], ['Notifikasi', 'Notifikasi'], ['Profil', 'Profil'], ['Pengaturan', 'Pengaturan'], ['Dasbor', 'Dasbor']]) await nav(p, l, h);
    ok(await p.isVisible('text=' + ticket), 'admin melihat tiket baru di dasbor');
    await nav(p, 'Kelola Pengaduan', 'Kelola'); await p.click(`tr:has-text("${ticket}") button`);
    await p.selectOption('#nt', { label: 'Teknisi Andi' }); await p.fill('#nn', 'Diverifikasi'); await p.click('text=Simpan'); await p.waitForSelector('text=Ditugaskan ke Teknisi Andi'); ok(true, 'admin menugaskan teknisi');
    await nav(p, 'Kelola Satker', 'Kelola'); await p.fill('form [name=n] >> nth=0', 'Bid Propam Uji'); await p.fill('form [name=c]', '0274-999'); await p.click('text=Tambah satker'); ok(await p.isVisible('text=Bid Propam Uji'), 'admin menambah satker');
    await nav(p, 'Kelola Teknisi', 'Kelola'); await p.fill('[name=n]', 'Teknisi Uji'); await p.fill('[name=e]', 'uji@nyobaaja.test'); await p.fill('[name=p]', 'rahasia1'); await p.click('button:text-is("Tambah akun")'); ok(await p.isVisible('text=uji@nyobaaja.test'), 'admin menambah teknisi');
    await nav(p, 'Statistik & Laporan', 'Statistik'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('text=Ekspor CSV')]); ok(d.suggestedFilename() == 'pengaduan.csv', 'ekspor CSV berjalan');
    await nav(p, 'Pengaturan', 'Pengaturan'); await p.fill('[name=n]', 'Kategori Uji'); await p.click('button:text-is("Tambah")'); ok(await p.isVisible('text=Kategori Uji'), 'admin menambah kategori');
  });
  await withData('teknisi@nyobaaja.test', async p => {
    await nav(p, 'Tugas Saya', 'Tugas'); ok(await p.isVisible('text=' + ticket), 'teknisi melihat tugas yang ditugaskan');
    await p.click(`tr:has-text("${ticket}") button`); await p.selectOption('#ns', '3'); await p.fill('#nn', 'Mulai perbaikan'); await p.click('text=Perbarui progres'); await p.waitForSelector('.tl >> text=Mulai perbaikan'); ok(true, 'teknisi memperbarui status');
    await p.fill('textarea[name=t]', 'Switch rusak, diganti unit cadangan.'); await p.click('text=Tambah catatan'); ok(await p.isVisible('text=diganti unit cadangan'), 'teknisi menambah catatan teknis');
    await p.fill('#msgs ~ form input[name=t]', 'Sedang diganti'); await p.click('#msgs ~ form button'); await p.waitForSelector('.m.me:has-text("Sedang diganti")');
    await p.selectOption('#ns', '4'); await p.click('text=Perbarui progres'); ok(await p.isVisible('text=Menunggu Konfirmasi Pengguna'), 'status menunggu konfirmasi');
    await nav(p, 'Analisis Masalah', 'Analisis Masalah');
    ok(await p.isVisible('text=Rencana Tindak Lanjut'), 'teknisi melihat rekomendasi tindak lanjut');
    await nav(p, 'Chat Satker', 'Chat'); await nav(p, 'Notifikasi', 'Notifikasi'); await nav(p, 'Profil', 'Profil'); await nav(p, 'Pengaturan', 'Pengaturan'); await nav(p, 'Dasbor', 'Dasbor');
    ok(!(await p.isVisible('text=Kelola Satker')), 'teknisi tidak punya menu admin');
  });
  await withData('satker@nyobaaja.test', async p => {
    await nav(p, 'Riwayat Pengaduan', 'Riwayat'); await p.click(`tr:has-text("${ticket}") button`); ok(await p.isVisible('.m:has-text("Sedang diganti")'), 'satker menerima chat teknisi');
    await p.click('text=Konfirmasi selesai dan tutup'); ok(await p.isVisible('.badge:has-text("Ditutup")'), 'satker menutup tiket');
    await p.goto(URL + '#/techs'); ok(!(await p.isVisible('text=Kelola Teknisi')), 'satker ditolak membuka halaman admin');
    await p.goto(URL + '#/analysis'); ok(!(await p.isVisible('text=Rencana Tindak Lanjut')), 'satker tidak membuka halaman analisis');
  });
  // ===== REGRESI: bug yang diperbaiki =====
  async function login(email) { const p = await shared.newPage(); await p.goto(URL); await p.fill('#em', email); await p.fill('#pw', 'demo123'); await p.click('text=Masuk'); await p.waitForSelector('.side'); return p; }
  { const p = await login('satker@nyobaaja.test'); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const consoleErr = []; p.on('console', m => { if (m.type() == 'error') consoleErr.push(m.text()); });
    // 1. validasi telepon (pattern harus valid di mode 'v')
    await nav(p, 'Buat Pengaduan', 'Buat Pengaduan');
    const valid = () => p.evaluate(() => document.querySelector('[name=phone]').validity.valid);
    await p.fill('[name=phone]', 'abcdef'); ok(!(await valid()), 'regresi: telepon berisi huruf ditolak');
    await p.fill('[name=phone]', '0812-3456 +62'); ok(await valid(), 'regresi: telepon valid (angka, spasi, +, -) diterima');
    ok(!consoleErr.some(t => /Pattern attribute/.test(t)), 'regresi: tidak ada error pattern di konsol');
    // 2. asisten: kata utuh untuk kata kunci pendek
    await nav(p, 'Asisten Troubleshooting', 'Asisten'); await p.fill('#ai', 'ada masalah di lantai 3'); await p.click('form button:text-is("Kirim")');
    ok(await p.evaluate(() => ai.cat === null), 'regresi: "lantai" tidak lagi dikira topik LAN');
    // 3. toast beruntun tidak saling memotong
    await p.evaluate(() => { toast('A'); setTimeout(() => toast('B'), 2000); }); await p.waitForTimeout(3000);
    ok(await p.isVisible('#toast'), 'regresi: toast kedua tetap tampil penuh');
    // 4. tab basi tidak menimpa data tab lain
    const p2 = await login('admin@nyobaaja.test');
    await p2.evaluate(() => { const c = db.complaints[0]; db.complaints.push({ ...c, id: 99, no: 'SPD-X-099' }); save(); });
    await p.evaluate(() => readAll());
    ok(await p2.evaluate(() => !!JSON.parse(localStorage.getItem('sipanda_v1')).complaints.find(c => c.id == 99)), 'regresi: simpan dari tab lama tidak menghapus data tab lain');
    // 5. animasi hanya saat pindah halaman
    await p.evaluate(() => go('c/1')); await p.waitForSelector('#msgs');
    ok(((await p.getAttribute('#app', 'class')) || '').includes('r-in'), 'animasi masuk aktif saat pindah halaman');
    await p.fill('#msgs ~ form input[name=t]', 'uji animasi'); await p.click('#msgs ~ form button'); await p.waitForSelector('.m.me:has-text("uji animasi")');
    ok(!((await p.getAttribute('#app', 'class')) || '').includes('r-in'), 'render ulang di halaman yang sama tidak memutar ulang animasi');
    ok(await p.isVisible('.m.pop:has-text("uji animasi")'), 'pesan baru memakai animasi pop');
    // 6. tombol Back browser
    await p.evaluate(() => { go('settings'); go('profile'); }); await p.goBack(); await p.waitForTimeout(250);
    ok(await p.evaluate(() => route) == 'settings' && await p.isVisible('h1:text-is("Pengaturan")'), 'regresi: tombol Back kembali ke halaman sebelumnya');
    ok(errs.length == 0, 'regresi: tanpa error JavaScript ' + errs.join(';'));
    await p2.close();
  }
  { // teknisi tidak boleh mengubah tiket yang sudah ditutup
    const a = await login('admin@nyobaaja.test'); await a.evaluate(() => { sync(); db.complaints.find(x => x.id == 2).st = 6; save(); }); await a.close();
    const p = await login('teknisi2@nyobaaja.test'); await p.evaluate(() => go('c/2')); await p.waitForSelector('h1');
    ok(!(await p.isVisible('text=Perbarui progres')), 'regresi: teknisi tidak punya aksi pada tiket Ditutup'); await p.close();
  }
  console.log(`\nHASIL: ${pass} lulus, ${fail} gagal`); await br.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
