import { HYDERABAD_AREAS } from '../data/mockReports.js';
import { sanitizeReportMedia } from './imageMedia.js';
import { haversineMeters } from './rewards.js';

export const REPORT_HASHES_STORAGE_KEY = 'fmh_report_hashes_v1';
export const SAVED_REPORTS_STORAGE_KEY = 'fmh_saved_reports_v1';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export async function computeSha256(file) {
  if (!file) {
    throw new Error('No image file provided for SHA-256 hashing.');
  }
  if (!globalThis.crypto?.subtle) {
    throw new Error(
      'SHA-256 hashing requires crypto.subtle (use http://localhost or HTTPS).'
    );
  }
  const buffer = await file.arrayBuffer();
  const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(digest);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  if (typeof hex !== 'string' || hex.length !== 64) {
    throw new Error('Failed to generate valid SHA-256 hex string.');
  }
  return hex.toLowerCase();
}

export function computeDHash(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No image file provided for dHash computation.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 9;
          canvas.height = 8;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) {
            reject(new Error('Canvas 2D context unavailable for dHash.'));
            return;
          }
          ctx.drawImage(img, 0, 0, 9, 8);
          const { data } = ctx.getImageData(0, 0, 9, 8);

          const gray = [];
          for (let i = 0; i < 9 * 8; i += 1) {
            const r = data[i * 4];
            const g = data[i * 4 + 1];
            const b = data[i * 4 + 2];
            gray.push(0.299 * r + 0.587 * g + 0.114 * b);
          }

          let bits = 0n;
          for (let y = 0; y < 8; y += 1) {
            for (let x = 0; x < 8; x += 1) {
              const left = gray[y * 9 + x];
              const right = gray[y * 9 + x + 1];
              bits = (bits << 1n) | (left > right ? 1n : 0n);
            }
          }
          resolve(bits.toString(16).padStart(16, '0').toLowerCase());
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => {
        reject(new Error('Failed to decode image for perceptual hashing.'));
      };
      img.src = String(reader.result || '');
    };
    reader.onerror = () => {
      reject(new Error('Failed to read image for perceptual hashing.'));
    };
    reader.readAsDataURL(file);
  });
}

export function hammingDistanceHex(hexA, hexB) {
  if (
    typeof hexA !== 'string' ||
    typeof hexB !== 'string' ||
    hexA.length !== 16 ||
    hexB.length !== 16
  ) {
    return Infinity;
  }
  let x = BigInt(`0x${hexA}`) ^ BigInt(`0x${hexB}`);
  let dist = 0;
  while (x > 0n) {
    dist += Number(x & 1n);
    x >>= 1n;
  }
  return dist;
}

export function resolveLocationCoords(locationText, providedCoords = null) {
  if (
    Array.isArray(providedCoords) &&
    providedCoords.length === 2 &&
    Number.isFinite(Number(providedCoords[0])) &&
    Number.isFinite(Number(providedCoords[1]))
  ) {
    return [
      Number(Number(providedCoords[0]).toFixed(4)),
      Number(Number(providedCoords[1]).toFixed(4)),
    ];
  }

  const normalized = (locationText || '').toLowerCase();
  const matched = HYDERABAD_AREAS.find((a) =>
    normalized.includes(a.name.toLowerCase())
  );
  const base = matched || HYDERABAD_AREAS[0];
  return [
    Number(base.coords[0].toFixed(4)),
    Number(base.coords[1].toFixed(4)),
  ];
}

function deterministicSeedSha256(seedStr) {
  let h1 = 0x811c9dc5;
  let out = '';
  for (let round = 0; round < 8; round += 1) {
    const s = `${seedStr}:${round}`;
    for (let i = 0; i < s.length; i += 1) {
      h1 ^= s.charCodeAt(i);
      h1 = Math.imul(h1, 0x01000193);
    }
    out += (h1 >>> 0).toString(16).padStart(8, '0');
  }
  return out.slice(0, 64).toLowerCase();
}

function deterministicSeedDHash(seedStr) {
  let h1 = 0x243f6a88;
  let h2 = 0x85a308d3;
  for (let i = 0; i < seedStr.length; i += 1) {
    const c = seedStr.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x45d9f3b);
    h2 = Math.imul(h2 ^ (c + i), 0x27d4eb2d);
  }
  const hi = (h1 >>> 0).toString(16).padStart(8, '0');
  const lo = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${hi}${lo}`.toLowerCase();
}

export function loadStoredReportHashes() {
  try {
    const raw = window.localStorage.getItem(REPORT_HASHES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveStoredReportHashes(map) {
  try {
    window.localStorage.setItem(REPORT_HASHES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function loadSavedReportsFromStorage() {
  try {
    const raw = window.localStorage.getItem(SAVED_REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(sanitizeReportMedia) : [];
  } catch {
    return [];
  }
}

export function saveReportsToStorage(reports = []) {
  let working = reports.map(sanitizeReportMedia);

  for (let attempt = 0; attempt <= working.length; attempt += 1) {
    try {
      window.localStorage.setItem(SAVED_REPORTS_STORAGE_KEY, JSON.stringify(working));
      return;
    } catch (err) {
      // Find oldest user-submitted report that still holds a full-size imageUrl
      let oldestIdx = -1;
      let oldestTime = Infinity;
      for (let i = 0; i < working.length; i += 1) {
        const r = working[i];
        const isUserReport = r?.analysisSource !== 'seed';
        const hasFullImage =
          (typeof r?.imageUrl === 'string' && r.imageUrl.length > 0) ||
          (typeof r?.thumbnail === 'string' && r.thumbnail.startsWith('data:'));
        if (isUserReport && hasFullImage) {
          const ts = Number(r.createdAt || 0);
          if (ts <= oldestTime) {
            oldestTime = ts;
            oldestIdx = i;
          }
        }
      }

      if (oldestIdx === -1) {
        console.warn(
          'localStorage quota exceeded while saving reports and no further full-size images could be evicted:',
          err
        );
        return;
      }

      const target = working[oldestIdx];
      console.warn(
        `localStorage quota exceeded; removing full-size imageUrl from oldest report ${target.id} (keeping thumbUrl).`
      );
      working = working.map((item, idx) =>
        idx === oldestIdx
          ? {
              ...item,
              imageUrl: null,
              thumbnail: item.thumbUrl || null,
            }
          : item
      );
    }
  }
}

export function syncReportHashes(reports = []) {
  const hashMap = loadStoredReportHashes();
  const savedList = loadSavedReportsFromStorage();
  const savedById = Object.fromEntries(savedList.map((r) => [r.id, r]));
  let mapChanged = false;

  const enrichedReports = reports.map((rawReport) => {
    const report = sanitizeReportMedia(rawReport);
    if (!report?.id) return report;
    const lat = Number(
      Array.isArray(report.coords) ? report.coords[0] : report.lat
    );
    const lng = Number(
      Array.isArray(report.coords) ? report.coords[1] : report.lng
    );

    const existingMapEntry = hashMap[report.id];
    const existingSavedEntry = savedById[report.id];
    const seedKey = `${report.id}|${report.thumbnail || ''}|${report.category}`;

    const imageHash = String(
      report.imageHash ||
        existingSavedEntry?.imageHash ||
        existingMapEntry?.imageHash ||
        deterministicSeedSha256(seedKey)
    ).toLowerCase();

    const dHash = String(
      report.dHash ||
        existingSavedEntry?.dHash ||
        existingMapEntry?.dHash ||
        deterministicSeedDHash(seedKey)
    ).toLowerCase();

    const imageUrl = report.imageUrl || existingSavedEntry?.imageUrl || null;
    const thumbUrl = report.thumbUrl || existingSavedEntry?.thumbUrl || null;
    const shortThumb =
      typeof report.thumbnail === 'string' && !report.thumbnail.startsWith('data:')
        ? report.thumbnail
        : '';

    if (
      !existingMapEntry ||
      existingMapEntry.imageHash !== imageHash ||
      existingMapEntry.dHash !== dHash ||
      existingMapEntry.category !== report.category ||
      existingMapEntry.lat !== lat ||
      existingMapEntry.lng !== lng
    ) {
      hashMap[report.id] = {
        id: report.id,
        imageHash,
        dHash,
        lat,
        lng,
        category: report.category,
        thumbnail: shortThumb,
        createdAt: report.createdAt,
      };
      mapChanged = true;
    }

    return {
      ...report,
      lat,
      lng,
      imageUrl,
      thumbUrl,
      imageHash,
      dHash,
    };
  });

  if (mapChanged) {
    saveStoredReportHashes(hashMap);
  }
  saveReportsToStorage(enrichedReports);
  return { enrichedReports, hashMap };
}

export function storeReportHashRecord({
  report,
  imageHash,
  dHash,
  imageUrl,
  thumbUrl,
}) {
  const clean = sanitizeReportMedia(report);
  const hashMap = loadStoredReportHashes();
  const lat = Number(
    Array.isArray(clean.coords) ? clean.coords[0] : clean.lat
  );
  const lng = Number(
    Array.isArray(clean.coords) ? clean.coords[1] : clean.lng
  );
  const normalizedSha = String(imageHash || clean.imageHash || '').toLowerCase();
  const normalizedDHash = String(dHash || clean.dHash || '').toLowerCase();
  const finalImageUrl = imageUrl || clean.imageUrl || null;
  const finalThumbUrl = thumbUrl || clean.thumbUrl || null;
  const shortThumb =
    typeof clean.thumbnail === 'string' && !clean.thumbnail.startsWith('data:')
      ? clean.thumbnail
      : '';

  hashMap[clean.id] = {
    id: clean.id,
    imageHash: normalizedSha,
    dHash: normalizedDHash,
    lat,
    lng,
    category: clean.category,
    thumbnail: shortThumb,
    createdAt: clean.createdAt,
  };
  saveStoredReportHashes(hashMap);

  const enrichedReport = {
    ...clean,
    lat,
    lng,
    imageUrl: finalImageUrl,
    thumbUrl: finalThumbUrl,
    thumbnail: finalImageUrl || clean.thumbnail || finalThumbUrl,
    imageHash: normalizedSha,
    dHash: normalizedDHash,
  };
  const saved = loadSavedReportsFromStorage().filter((r) => r.id !== clean.id);
  saveReportsToStorage([enrichedReport, ...saved]);

  return enrichedReport;
}

export function checkPreGeminiDuplicates({
  imageHash,
  dHash,
  coords,
  note = '',
  reports = [],
  storedHashes = {},
  now = Date.now(),
}) {
  const targetSha = String(imageHash || '').toLowerCase();
  const targetDHash = String(dHash || '').toLowerCase();

  // Merge reports from state + localStorage hash map so nothing is ever missed
  const candidateMap = new Map();
  for (const report of reports) {
    if (!report?.id) continue;
    const rec = storedHashes[report.id];
    candidateMap.set(report.id, {
      report,
      imageHash: String(report.imageHash || rec?.imageHash || '').toLowerCase(),
      dHash: String(report.dHash || rec?.dHash || '').toLowerCase(),
    });
  }
  for (const [id, rec] of Object.entries(storedHashes)) {
    if (!candidateMap.has(id) && rec) {
      candidateMap.set(id, {
        report: {
          id,
          category: rec.category,
          coords: [rec.lat, rec.lng],
          thumbnail: rec.thumbnail || '',
          createdAt: rec.createdAt || now,
        },
        imageHash: String(rec.imageHash || '').toLowerCase(),
        dHash: String(rec.dHash || '').toLowerCase(),
      });
    }
  }

  const candidates = Array.from(candidateMap.values());

  // Check 1: Exact SHA-256 hex string match
  for (const entry of candidates) {
    if (entry.imageHash && entry.imageHash === targetSha) {
      return {
        isDuplicate: true,
        checkNumber: 1,
        reasonType: 'same photo',
        reasonDetail: 'Exact SHA-256 photo match with a previously submitted image.',
        matchedReport: entry.report,
      };
    }
  }

  // Check 2: Similar photo (dHash Hamming distance <= 10)
  for (const entry of candidates) {
    if (entry.dHash) {
      const dist = hammingDistanceHex(targetDHash, entry.dHash);
      if (dist <= 10) {
        return {
          isDuplicate: true,
          checkNumber: 2,
          reasonType: 'similar photo',
          reasonDetail: `Perceptual image match (dHash Hamming distance ${dist} <= 10).`,
          matchedReport: entry.report,
        };
      }
    }
  }

  // Check 3 (Pre-Gemini fast path if note explicitly hints category)
  const noteLower = note.toLowerCase();
  let hintedCategory = null;
  if (/(pothole|crater|asphalt)/.test(noteLower)) hintedCategory = 'Pothole';
  else if (/(garbage|trash|waste|dump)/.test(noteLower)) hintedCategory = 'Garbage';
  else if (/(water\s?leak|pipe\s?leak|burst\s?pipe)/.test(noteLower)) {
    hintedCategory = 'Water Leakage';
  } else if (/(street\s?light|lamp\s?post)/.test(noteLower)) {
    hintedCategory = 'Streetlight';
  }

  if (hintedCategory && Array.isArray(coords)) {
    const match = findLocationCategoryMatch({
      category: hintedCategory,
      coords,
      reports,
      storedHashes,
      maxMeters: 100,
      maxAgeMs: SEVEN_DAYS_MS,
      now,
    });
    if (match) {
      return {
        isDuplicate: true,
        checkNumber: 3,
        reasonType: 'same location',
        reasonDetail: `Same category (${hintedCategory}) reported ${Math.round(
          match.distanceMeters
        )}m away within the last 7 days.`,
        matchedReport: match.report,
      };
    }
  }

  return null;
}

export function findLocationCategoryMatch({
  category,
  coords,
  reports = [],
  storedHashes = {},
  maxMeters = 100,
  maxAgeMs = SEVEN_DAYS_MS,
  now = Date.now(),
}) {
  if (!Array.isArray(coords) || !category || category === 'Other') return null;

  for (const report of reports) {
    const rec = storedHashes[report.id];
    const rCat = report.category || rec?.category;
    if (rCat !== category) continue;

    const rCreated = report.createdAt || rec?.createdAt || 0;
    if (maxAgeMs && now - rCreated > maxAgeMs) continue;

    const rCoords = Array.isArray(report.coords)
      ? report.coords
      : rec && Number.isFinite(rec.lat) && Number.isFinite(rec.lng)
      ? [rec.lat, rec.lng]
      : null;

    if (!Array.isArray(rCoords)) continue;
    const distanceMeters = haversineMeters(coords, rCoords);
    if (distanceMeters <= maxMeters) {
      return { report, distanceMeters };
    }
  }

  return null;
}
