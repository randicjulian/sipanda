# SIPANDA - Sistem Informasi Pengaduan dan Layanan Teknis

Satu proyek berisi **frontend** (`public/`) dan **backend** (`server.js`). Node.js ≥ 22.5, tanpa dependensi.

```
sipanda/
├─ server.js          API + SQLite + autentikasi + SSE, sekaligus menyajikan public/
├─ schema.sql         skema database
├─ package.json  .env.example  README.md
├─ public/            frontend: index.html, css/style.css, js/app.js
└─ test/              api.test.js (backend) · e2e.js (frontend, butuh Playwright)
```

## Status integrasi (penting)
- Buka `http://localhost:3000` → server menyajikan frontend.
- **Frontend belum memanggil API.** `public/js/app.js` masih menyimpan data di localStorage (mode demo mandiri; bisa juga dibuka langsung dari `public/index.html`).
- Backend sudah lengkap dan teruji (15 uji) dan siap dipakai. Langkah berikutnya: ubah `app.js` agar login dan semua operasi data memakai endpoint di bawah.

REST API + SQLite + autentikasi sungguhan untuk SIPANDA. **Node.js ≥ 22.5, tanpa dependensi** (tidak perlu `npm install`).

## Menjalankan
```bash
cp .env.example .env        # lalu isi JWT_SECRET (openssl rand -hex 32)
export $(grep -v '^#' .env | xargs)
npm start                   # http://localhost:3000
npm test                    # 15 uji backend
npm run test:e2e            # 73 uji frontend (butuh paket playwright; PW_PATH opsional)
```
Saat pertama jalan, database dibuat otomatis di `data/sipanda.db` beserta akun demo
(`admin@`, `satker@`, `teknisi@`, `teknisi2@nyobaaja.test`; sandi = `SEED_PASSWORD`, default `demo123`). **Ganti sebelum dipakai sungguhan.**

## Yang sudah benar-benar berjalan di server
| Aspek | Implementasi |
|---|---|
| Penyimpanan | SQLite (`schema.sql`), lampiran sebagai berkas di `data/uploads` |
| Sandi | scrypt + salt acak (tidak pernah disimpan/dikirim polos) |
| Sesi | token HMAC-SHA256 bertanda tangan, kedaluwarsa 8 jam |
| Role | ADMIN / SATKER / TEKNISI dicek **di server** pada setiap endpoint |
| Isolasi data | Satker hanya melihat tiket satkernya; Teknisi hanya tiket yang ditugaskan |
| Brute force | 5 gagal login / 15 menit per IP+email → 429 |
| Unggahan | hanya png/jpg/pdf, maks 2 MB, isi dicocokkan dengan ekstensi, diunduh lewat endpoint beraturan akses |
| Real-time | Server-Sent Events untuk chat & notifikasi |
| Asisten AI | Aturan kata kunci; **otomatis memakai Claude** bila `ANTHROPIC_API_KEY` diisi (kunci hanya di server) |
| Lain-lain | query berparameter (anti SQL injection), ekspor CSV anti injeksi rumus, batas body 4 MB |

## Endpoint
Semua (kecuali `login`, `health`) memakai header `Authorization: Bearer <token>`.

| Method & path | Role | Fungsi |
|---|---|---|
| `POST /api/login` `{email,password}` | publik | → `{token,user}` |
| `GET/PATCH /api/me` | semua | profil; ganti sandi butuh `current_password` |
| `GET /api/categories` · `POST` · `DELETE /:id` | semua · admin | kategori |
| `GET /api/satkers` · `POST` · `DELETE /:id` | semua · admin | satker |
| `GET/POST /api/users` · `DELETE /:id` | admin | akun SATKER/TEKNISI |
| `GET /api/complaints?q=&status=&priority=&sort=new\|old\|pr&limit=&offset=` | semua (terfilter role) | daftar |
| `POST /api/complaints` | satker | buat tiket (`attachments:[{name,data(base64)}]`) |
| `GET /api/complaints/:id` | berhak | detail + riwayat + catatan + chat |
| `PATCH /api/complaints/:id/status` `{status,technician_id?,note?}` | admin, teknisi | ubah status / tugaskan |
| `POST /api/complaints/:id/confirm` `{resolved}` | satker | tutup / buka kembali |
| `POST /api/complaints/:id/notes` | teknisi | catatan teknis |
| `POST /api/complaints/:id/messages` | berhak | chat |
| `GET /api/notifications` · `POST /api/notifications/read` | semua | notifikasi |
| `GET /api/events?token=` | semua | stream SSE (`message`, `notification`) |
| `POST /api/assistant` `{message}` | semua | langkah troubleshooting + `category_id` |
| `GET /api/stats` · `GET /api/export.csv` | admin | statistik & ekspor |
| `GET /api/files/:nama` | berhak | unduh lampiran |

Status: 0 Diajukan · 1 Verifikasi · 2 Menunggu Teknisi · 3 Dikerjakan · 4 Menunggu Konfirmasi · 5 Selesai · 6 Ditutup · 7 Ditolak.

## Catatan produksi
- Jalankan di belakang **HTTPS** (Nginx/Caddy). Tanpa HTTPS token dan sandi bisa disadap.
- Token SSE dikirim lewat query (batasan `EventSource`); jangan catat query string di log proxy.
- SQLite cocok untuk satu server dan beban kecil-menengah. Untuk banyak instansi/HA, pindah ke PostgreSQL.
- Pembatas laju disimpan di memori (hilang saat restart, tidak dibagi antar instance).
- `node:sqlite` masih berstatus eksperimental di Node 22.
