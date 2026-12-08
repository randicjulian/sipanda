-- Skema acuan SIPANDA (SQLite/PostgreSQL). Aplikasi saat ini memakai localStorage dengan struktur setara.
CREATE TABLE IF NOT EXISTS satkers(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, contact TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, phone TEXT,
  role TEXT NOT NULL CHECK(role IN ('ADMIN','SATKER','TEKNISI')), satker_id INTEGER REFERENCES satkers(id), created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS complaint_categories(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS complaints(id INTEGER PRIMARY KEY, ticket_no TEXT NOT NULL UNIQUE, satker_id INTEGER NOT NULL REFERENCES satkers(id),
  created_by INTEGER NOT NULL REFERENCES users(id), reporter_name TEXT NOT NULL, contact TEXT NOT NULL,
  category_id INTEGER REFERENCES complaint_categories(id), device TEXT NOT NULL DEFAULT '', location TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  priority INTEGER NOT NULL DEFAULT 1 CHECK(priority BETWEEN 0 AND 3), status INTEGER NOT NULL DEFAULT 0 CHECK(status BETWEEN 0 AND 7),
  technician_id INTEGER REFERENCES users(id), created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS complaint_attachments(id INTEGER PRIMARY KEY, complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE, file_name TEXT NOT NULL, file_path TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS complaint_status_history(id INTEGER PRIMARY KEY, complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  status INTEGER NOT NULL, changed_by INTEGER NOT NULL REFERENCES users(id), note TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS chat_messages(id INTEGER PRIMARY KEY, complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id), message TEXT NOT NULL, attachment_path TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), complaint_id INTEGER REFERENCES complaints(id),
  message TEXT NOT NULL, is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS technical_notes(id INTEGER PRIMARY KEY, complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  technician_id INTEGER NOT NULL REFERENCES users(id), note TEXT NOT NULL, attachment_path TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
-- Status: 0 Diajukan,1 Dalam Verifikasi,2 Menunggu Teknisi,3 Sedang Dikerjakan,4 Menunggu Konfirmasi,5 Selesai,6 Ditutup,7 Ditolak
-- Prioritas: 0 Rendah,1 Sedang,2 Tinggi,3 Kritis
CREATE INDEX IF NOT EXISTS idx_complaints_satker ON complaints(satker_id);
CREATE INDEX IF NOT EXISTS idx_complaints_tech ON complaints(technician_id);
CREATE INDEX IF NOT EXISTS idx_chat_complaint ON chat_messages(complaint_id);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read);
