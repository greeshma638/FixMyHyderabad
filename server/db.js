import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { CATEGORY_CONFIG, buildSeedReports } from './constants.js';
import { hashPassword } from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'fixmyhyderabad.db');

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'admin')),
    department TEXT DEFAULT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    seq_num INTEGER UNIQUE NOT NULL,
    category TEXT NOT NULL,
    severity TEXT NOT NULL,
    status TEXT NOT NULL,
    area TEXT NOT NULL,
    location TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    description TEXT NOT NULL,
    department TEXT NOT NULL,
    thumbnail TEXT NOT NULL,
    image_url TEXT DEFAULT NULL,
    thumb_url TEXT DEFAULT NULL,
    note TEXT DEFAULT '',
    analysis_source TEXT NOT NULL DEFAULT 'gemini-vision',
    confidence INTEGER DEFAULT NULL,
    upvotes INTEGER NOT NULL DEFAULT 0,
    image_hash TEXT DEFAULT NULL,
    d_hash TEXT DEFAULT NULL,
    user_id INTEGER REFERENCES users(id),
    reporter_name TEXT DEFAULT 'Citizen Reporter',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_reports_category ON reports(category);
  CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
`);

function ensureReportUserColumns() {
  const columns = db.prepare('PRAGMA table_info(reports)').all();
  const names = new Set(columns.map((c) => c.name));
  if (!names.has('user_id')) {
    db.exec('ALTER TABLE reports ADD COLUMN user_id INTEGER REFERENCES users(id)');
  }
  if (!names.has('reporter_name')) {
    db.exec("ALTER TABLE reports ADD COLUMN reporter_name TEXT DEFAULT 'Citizen Reporter'");
  }
  if (!names.has('confidence')) {
    db.exec('ALTER TABLE reports ADD COLUMN confidence INTEGER DEFAULT NULL');
  }
  if (!names.has('upvotes')) {
    db.exec('ALTER TABLE reports ADD COLUMN upvotes INTEGER NOT NULL DEFAULT 0');
  }
  if (!names.has('image_hash')) {
    db.exec('ALTER TABLE reports ADD COLUMN image_hash TEXT DEFAULT NULL');
  }
  if (!names.has('d_hash')) {
    db.exec('ALTER TABLE reports ADD COLUMN d_hash TEXT DEFAULT NULL');
  }
  if (!names.has('image_url')) {
    db.exec('ALTER TABLE reports ADD COLUMN image_url TEXT DEFAULT NULL');
  }
  if (!names.has('thumb_url')) {
    db.exec('ALTER TABLE reports ADD COLUMN thumb_url TEXT DEFAULT NULL');
  }
  db.exec(
    "UPDATE reports SET category = 'Streetlight' WHERE category = 'Broken Streetlight';" +
      "UPDATE reports SET department = 'HMWSSB Water Board' WHERE department = 'HMWSSB';"
  );

  // Backfill real SHA-256 hashes for any previously uploaded local files
  const unhashedUploads = db
    .prepare(
      "SELECT id, thumbnail FROM reports WHERE image_hash IS NULL AND thumbnail LIKE '/uploads/%'"
    )
    .all();
  const updateHashStmt = db.prepare(
    'UPDATE reports SET image_hash = ? WHERE id = ?'
  );
  for (const row of unhashedUploads) {
    const filePath = path.join(__dirname, 'uploads', path.basename(row.thumbnail));
    if (fs.existsSync(filePath)) {
      const bytes = fs.readFileSync(filePath);
      const sha = crypto.createHash('sha256').update(bytes).digest('hex').toLowerCase();
      updateHashStmt.run(sha, row.id);
    }
  }
}

ensureReportUserColumns();

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    department: row.department || null,
    createdAt: row.created_at,
  };
}

function seedUsersIfMissing() {
  const now = Date.now();
  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (name, email, password_hash, role, department, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertUser.run(
    'Aarav Sharma',
    'citizen@fixmyhyderabad.in',
    hashPassword('citizen123'),
    'user',
    null,
    now
  );

  insertUser.run(
    'Priya Nair',
    'admin@fixmyhyderabad.in',
    hashPassword('admin123'),
    'admin',
    'GHMC Command Center',
    now
  );
}

function mapRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    seqNum: row.seq_num,
    category: row.category,
    severity: row.severity,
    status: row.status,
    area: row.area,
    location: row.location,
    coords: [row.lat, row.lng],
    description: row.description,
    department: row.department,
    thumbnail: row.thumbnail,
    imageUrl: row.image_url || null,
    thumbUrl: row.thumb_url || null,
    note: row.note || '',
    analysisSource: row.analysis_source,
    confidence: row.confidence ?? null,
    upvotes: row.upvotes ?? 0,
    imageHash: row.image_hash || null,
    dHash: row.d_hash || null,
    userId: row.user_id ?? null,
    reporterName: row.reporter_name || 'Citizen Reporter',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function seedIfEmpty() {
  const { cnt } = db.prepare('SELECT COUNT(*) AS cnt FROM reports').get();
  if (cnt > 0) return;

  const citizen = findUserByEmail('citizen@fixmyhyderabad.in');
  const insertStmt = db.prepare(`
    INSERT INTO reports (
      id, seq_num, category, severity, status, area, location,
      lat, lng, description, department, thumbnail, note,
      analysis_source, user_id, reporter_name, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seeds = buildSeedReports();
  db.exec('BEGIN');
  try {
    seeds.forEach((item, index) => {
      // Attribute a couple of initial reports to the demo citizen for "My Reports" filtering
      const belongsToDemoCitizen = index % 4 === 0 && citizen;
      insertStmt.run(
        item.id,
        item.seqNum,
        item.category,
        item.severity,
        item.status,
        item.area,
        item.location,
        item.lat,
        item.lng,
        item.description,
        item.department,
        item.thumbnail,
        item.note,
        item.analysisSource,
        belongsToDemoCitizen ? citizen.id : null,
        belongsToDemoCitizen ? citizen.name : 'Hyderabad Citizen',
        item.createdAt,
        item.createdAt
      );
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

seedUsersIfMissing();
seedIfEmpty();

export function findUserByEmail(email) {
  if (!email) return null;
  return db
    .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)')
    .get(email.trim());
}

export function findUserById(id) {
  if (!id) return null;
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

export function createUser({ name, email, password, role = 'user', department = null }) {
  const now = Date.now();
  const normalizedEmail = email.trim().toLowerCase();
  const safeRole = role === 'admin' ? 'admin' : 'user';
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, department, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(name.trim(), normalizedEmail, hashPassword(password), safeRole, department, now);

  return sanitizeUser(findUserById(result.lastInsertRowid));
}

export function listReports({ category, status, search, userId } = {}) {
  const clauses = [];
  const params = [];

  if (category && category !== 'All') {
    clauses.push('category = ?');
    params.push(category);
  }
  if (status && status !== 'All') {
    clauses.push('status = ?');
    params.push(status);
  }
  if (userId) {
    clauses.push('user_id = ?');
    params.push(Number(userId));
  }
  if (search && search.trim()) {
    const q = `%${search.trim().toLowerCase()}%`;
    clauses.push(
      '(LOWER(id) LIKE ? OR LOWER(area) LIKE ? OR LOWER(location) LIKE ? OR LOWER(description) LIKE ?)'
    );
    params.push(q, q, q, q);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const sql = `SELECT * FROM reports ${where} ORDER BY created_at DESC, seq_num DESC`;
  const rows = db.prepare(sql).all(...params);
  return rows.map(mapRow);
}

export function getReportById(id) {
  const row = db.prepare('SELECT * FROM reports WHERE id = ?').get(id);
  return mapRow(row);
}

export function createReport(payload) {
  const maxRow = db
    .prepare('SELECT COALESCE(MAX(seq_num), 2040) AS max_seq FROM reports')
    .get();
  const nextSeq = Math.max(2041, Number(maxRow.max_seq) + 1);
  const id = `FMH-${nextSeq}`;
  const now = Date.now();

  db.prepare(`
    INSERT INTO reports (
      id, seq_num, category, severity, status, area, location,
      lat, lng, description, department, thumbnail, image_url, thumb_url, note,
      analysis_source, confidence, image_hash, d_hash, user_id, reporter_name, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    nextSeq,
    payload.category,
    payload.severity,
    payload.status || 'Pending',
    payload.area,
    payload.location,
    payload.lat,
    payload.lng,
    payload.description,
    payload.department,
    payload.thumbnail,
    payload.imageUrl || null,
    payload.thumbUrl || null,
    payload.note || '',
    payload.analysisSource || 'gemini-vision',
    payload.confidence ?? null,
    payload.imageHash || null,
    payload.dHash || null,
    payload.userId ?? null,
    payload.reporterName || 'Citizen Reporter',
    now,
    now
  );

  return getReportById(id);
}

export function updateReport(id, { status, severity, category, department } = {}) {
  const existing = getReportById(id);
  if (!existing) return null;

  const nextStatus = status ?? existing.status;
  const nextSeverity = severity ?? existing.severity;
  const nextCategory = category ?? existing.category;
  const nextDepartment = department ?? existing.department;
  const now = Date.now();

  db.prepare(
    'UPDATE reports SET status = ?, severity = ?, category = ?, department = ?, updated_at = ? WHERE id = ?'
  ).run(nextStatus, nextSeverity, nextCategory, nextDepartment, now, id);

  return getReportById(id);
}

export function deleteReport(id) {
  const existing = getReportById(id);
  if (!existing) return null;
  db.prepare('DELETE FROM reports WHERE id = ?').run(id);
  return existing;
}

export function incrementReportUpvote(id) {
  const existing = getReportById(id);
  if (!existing) return null;
  const now = Date.now();
  db.prepare(
    'UPDATE reports SET upvotes = COALESCE(upvotes, 0) + 1, updated_at = ? WHERE id = ?'
  ).run(now, id);
  return getReportById(id);
}

export function getStats() {
  const all = listReports();
  const total = all.length;
  const resolved = all.filter((r) => r.status === 'Resolved').length;
  const pending = all.filter((r) => r.status === 'Pending').length;
  const inProgress = all.filter((r) => r.status === 'In Progress').length;
  const highSeverity = all.filter((r) => r.severity === 'High').length;

  const byCategory = Object.keys(CATEGORY_CONFIG).map((key) => ({
    name: key,
    department: CATEGORY_CONFIG[key].department,
    value: all.filter((r) => r.category === key).length,
  }));

  const today = new Date();
  const last7Days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const endOfDay = startOfDay + 24 * 60 * 60 * 1000;
    const count = all.filter(
      (r) => r.createdAt >= startOfDay && r.createdAt < endOfDay
    ).length;
    last7Days.push({
      day: i === 0 ? 'Today' : label,
      reports: count,
    });
  }

  return {
    total,
    resolved,
    pending,
    inProgress,
    highSeverity,
    byCategory,
    last7Days,
  };
}
