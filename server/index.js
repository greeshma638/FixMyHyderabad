import './env.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import {
  extractBearerToken,
  signToken,
  verifyPassword,
  verifyToken,
} from './auth.js';
import {
  CATEGORY_CONFIG,
  VALID_CATEGORIES,
  VALID_SEVERITIES,
  VALID_STATUSES,
} from './constants.js';
import {
  createReport,
  createUser,
  deleteReport,
  findUserByEmail,
  findUserById,
  getReportById,
  getStats,
  incrementReportUpvote,
  listReports,
  sanitizeUser,
  updateReport,
} from './db.js';
import {
  checkMemoryStatus,
  recallAreaAndCorrections,
  retainCorrectionFact,
  retainReportFact,
  seedMockReportsToMemory,
} from './memory.js';
import { classifyCivicIssue, resolveAreaAndCoords } from './triage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)
      ? ext
      : '.jpg';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `civic-${unique}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, fieldSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('Only image uploads (JPG, PNG, WebP) are supported.'));
      return;
    }
    cb(null, true);
  },
});

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

function attachUser(req, _res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    req.user = null;
    next();
    return;
  }
  const decoded = verifyToken(token);
  if (!decoded?.sub) {
    req.user = null;
    next();
    return;
  }
  const dbUser = findUserById(decoded.sub);
  req.user = dbUser ? sanitizeUser(dbUser) : null;
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    res.status(401).json({
      error: 'Authentication required. Please sign in to continue.',
    });
    return;
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({
      error: 'Admin privileges required for this action.',
    });
    return;
  }
  next();
}

app.use(attachUser);

app.get('/api/health', (_req, res) => {
  const stats = getStats();
  res.json({
    ok: true,
    service: 'fixmyhyderabad-api',
    database: 'sqlite',
    aiMode: process.env.GEMINI_API_KEY ? 'gemini-vision' : 'heuristic-triage',
    reportCount: stats.total,
  });
});

/* ---------------- Hindsight Memory Routes ---------------- */

app.get('/api/memory/status', async (_req, res) => {
  const status = await checkMemoryStatus();
  res.json(status);
});

app.post('/api/memory/recall', requireAuth, async (req, res) => {
  const { area, location, lat, lng } = req.body || {};
  const existingReports = listReports();
  const recalled = await recallAreaAndCorrections({
    area: area || (location || 'Hitech City').split(',')[0].trim(),
    location: location || 'Hitech City, Hyderabad',
    lat,
    lng,
    existingReports,
  });
  res.json(recalled);
});

app.post('/api/memory/retain-duplicate', requireAuth, async (req, res) => {
  const payload = req.body || {};
  const outcome = await retainReportFact(
    {
      id: payload.matchedId || 'DUP',
      matchedId: payload.matchedId || '',
      category: payload.category || 'Civic Issue',
      severity: payload.severity || 'Medium',
      area: payload.area || 'Hyderabad',
      location: payload.location || 'Hyderabad',
      lat: payload.lat,
      lng: payload.lng,
      department: payload.department || 'GHMC',
      status: 'Duplicate blocked',
      createdAt: Date.now(),
    },
    'duplicate'
  );
  res.json(outcome);
});

app.post('/api/memory/correction', requireAuth, async (req, res) => {
  const { reportId, oldCategory, newCategory } = req.body || {};
  if (!reportId || !VALID_CATEGORIES.includes(newCategory)) {
    res.status(400).json({
      error: `Valid reportId and newCategory (${VALID_CATEGORIES.join(', ')}) are required.`,
    });
    return;
  }

  const existing = getReportById(reportId);
  if (!existing) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }

  const nextDepartment = CATEGORY_CONFIG[newCategory].department;
  const updated = updateReport(reportId, {
    category: newCategory,
    department: nextDepartment,
  });

  const memoryResult = await retainCorrectionFact({
    reportId,
    oldCategory: oldCategory || existing.category,
    newCategory,
    area: updated.area,
    location: updated.location,
    department: nextDepartment,
  });

  res.json({
    report: updated,
    memory: memoryResult,
  });
});

app.post('/api/memory/seed', async (_req, res) => {
  const allReports = listReports();
  const seeded = await seedMockReportsToMemory(allReports);
  res.json(seeded);
});

/* ---------------- Auth Routes ---------------- */

app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body || {};

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    res.status(400).json({ error: 'Please enter your full name (min 2 chars).' });
    return;
  }
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const existing = findUserByEmail(email);
  if (existing) {
    res.status(409).json({
      error: 'An account with this email already exists. Please sign in.',
    });
    return;
  }

  // Always enforce 'user' role on public self-registration
  const user = createUser({
    name,
    email,
    password,
    role: 'user',
    department: null,
  });
  const token = signToken(user);

  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const userRow = findUserByEmail(email);
  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const user = sanitizeUser(userRow);
  const token = signToken(user);

  res.json({ token, user });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

/* ---------------- Reports & Stats Routes ---------------- */

app.get('/api/reports', (req, res) => {
  const { category, status, search, mine } = req.query;
  const userId = mine === 'true' && req.user ? req.user.id : undefined;
  const reports = listReports({ category, status, search, userId });
  res.json({
    reports,
    total: reports.length,
  });
});

app.get('/api/stats', (_req, res) => {
  res.json(getStats());
});

app.get('/api/reports/:id', (req, res) => {
  const report = getReportById(req.params.id);
  if (!report) {
    res.status(404).json({ error: 'Report not found' });
    return;
  }
  res.json({ report });
});

app.post('/api/reports', requireAuth, upload.single('image'), async (req, res, next) => {
  try {
    const locationText =
      typeof req.body.location === 'string' && req.body.location.trim()
        ? req.body.location.trim()
        : 'Hitech City, Hyderabad';
    const note = typeof req.body.note === 'string' ? req.body.note.trim() : '';

    if (!req.file) {
      res.status(400).json({
        error: 'Please upload an image file for your report.',
      });
      return;
    }

    const thumbnail = `/uploads/${req.file.filename}`;

    // Use client-side Gemini Vision classification when provided & valid; otherwise run server-side Gemini Vision
    let classification;
    const reqCat = typeof req.body.category === 'string' ? req.body.category.trim() : '';
    const reqSev = typeof req.body.severity === 'string' ? req.body.severity.trim() : '';
    const reqDesc = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const reqDept = typeof req.body.department === 'string' ? req.body.department.trim() : '';
    const reqConf = Number(req.body.confidence);
    const reqImageHash =
      typeof req.body.imageHash === 'string' && req.body.imageHash.trim()
        ? req.body.imageHash.trim().toLowerCase()
        : null;
    const reqDHash =
      typeof req.body.dHash === 'string' && req.body.dHash.trim()
        ? req.body.dHash.trim().toLowerCase()
        : null;
    const reqImageUrl =
      typeof req.body.imageUrl === 'string' && req.body.imageUrl.trim()
        ? req.body.imageUrl.trim()
        : null;
    const reqThumbUrl =
      typeof req.body.thumbUrl === 'string' && req.body.thumbUrl.trim()
        ? req.body.thumbUrl.trim()
        : null;

    if (reqCat && VALID_CATEGORIES.includes(reqCat) && reqDesc) {
      classification = {
        category: reqCat,
        severity: VALID_SEVERITIES.includes(reqSev) ? reqSev : 'Medium',
        description: reqDesc,
        department: reqDept || CATEGORY_CONFIG[reqCat].department,
        confidence: Number.isFinite(reqConf)
          ? Math.max(0, Math.min(100, Math.round(reqConf)))
          : null,
        analysisSource: 'gemini-vision',
      };
    } else {
      classification = await classifyCivicIssue({
        filePath: req.file.path,
        mimeType: req.file.mimetype,
        note,
      });
    }

    const { area, lat, lng } = resolveAreaAndCoords(
      locationText,
      req.body.lat,
      req.body.lng
    );

    const created = createReport({
      category: classification.category,
      severity: classification.severity,
      status: 'Pending',
      area,
      location: locationText,
      lat,
      lng,
      description: classification.description,
      department: classification.department,
      thumbnail: reqImageUrl || thumbnail,
      imageUrl: reqImageUrl || thumbnail,
      thumbUrl: reqThumbUrl || reqImageUrl || thumbnail,
      note,
      analysisSource: classification.analysisSource,
      confidence: classification.confidence,
      imageHash: reqImageHash,
      dHash: reqDHash,
      userId: req.user.id,
      reporterName: req.user.name,
    });

    const memoryRetain = await retainReportFact(created, 'verified');

    res.status(201).json({
      report: created,
      stats: getStats(),
      memory: memoryRetain,
    });
  } catch (err) {
    next(err);
  }
});

app.patch('/api/reports/:id', requireAuth, requireAdmin, async (req, res) => {
  const { status, severity } = req.body || {};

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    res.status(400).json({
      error: `Invalid status. Expected one of: ${VALID_STATUSES.join(', ')}`,
    });
    return;
  }

  if (severity !== undefined && !VALID_SEVERITIES.includes(severity)) {
    res.status(400).json({
      error: `Invalid severity. Expected one of: ${VALID_SEVERITIES.join(', ')}`,
    });
    return;
  }

  const updated = updateReport(req.params.id, { status, severity });
  if (!updated) {
    res.status(404).json({ error: 'Report not found' });
    return;
  }

  let memoryRetain = null;
  if (status === 'Resolved') {
    memoryRetain = await retainReportFact(updated, 'resolved');
  }

  res.json({
    report: updated,
    stats: getStats(),
    memory: memoryRetain,
  });
});

app.post('/api/reports/:id/upvote', requireAuth, (req, res) => {
  const updated = incrementReportUpvote(req.params.id);
  if (!updated) {
    res.status(404).json({ error: 'Report not found' });
    return;
  }
  res.json({ report: updated });
});

app.delete('/api/reports/:id', requireAuth, requireAdmin, (req, res) => {
  const removed = deleteReport(req.params.id);
  if (!removed) {
    res.status(404).json({ error: 'Report not found' });
    return;
  }

  if (removed.thumbnail?.startsWith('/uploads/')) {
    const filePath = path.join(UPLOADS_DIR, path.basename(removed.thumbnail));
    fs.unlink(filePath, () => {});
  }

  res.json({ deleted: removed.id, stats: getStats() });
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (
      req.method !== 'GET' ||
      req.path.startsWith('/api/') ||
      req.path.startsWith('/uploads/')
    ) {
      next();
      return;
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  const status = err instanceof multer.MulterError ? 400 : 400;
  res.status(status).json({
    error: err.message || 'Unexpected server error',
  });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`FixMyHyderabad API listening on http://127.0.0.1:${PORT}`);
});
