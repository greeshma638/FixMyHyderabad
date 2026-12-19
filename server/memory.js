import { HindsightClient } from '@vectorize-io/hindsight-client';

export const HINDSIGHT_BANK_ID = 'city-hyderabad';
const HEALTH_TIMEOUT_MS = 2500;
const OP_TIMEOUT_MS = 15000;
const SEED_TIMEOUT_MS = 45000;

function getHindsightUrl() {
  return process.env.HINDSIGHT_URL || 'http://localhost:8888';
}

function isOfflineError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  const code = String(err?.cause?.code || err?.code || '').toLowerCase();
  return (
    code === 'econnrefused' ||
    msg.includes('fetch failed') ||
    msg.includes('econnrefused') ||
    msg.includes('aborted') ||
    msg.includes('timeout')
  );
}

let cachedClient = null;
let cachedUrl = null;
let bankInitialized = false;

function getClient() {
  const url = getHindsightUrl();
  if (!cachedClient || cachedUrl !== url) {
    cachedClient = new HindsightClient({ baseUrl: url });
    cachedUrl = url;
    bankInitialized = false;
  }
  return cachedClient;
}

function formatDateIso(ts) {
  return new Date(ts || Date.now()).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function checkMemoryStatus() {
  const url = getHindsightUrl();
  const client = getClient();
  try {
    const version = await client.getVersion({
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    return {
      online: true,
      bankId: HINDSIGHT_BANK_ID,
      url,
      version: version?.api_version || 'unknown',
    };
  } catch (err) {
    return {
      online: false,
      bankId: HINDSIGHT_BANK_ID,
      url,
      error: err?.message || 'Hindsight unreachable',
    };
  }
}

async function ensureBank() {
  if (bankInitialized) return;
  const client = getClient();
  await client.createBank(HINDSIGHT_BANK_ID, {
    name: 'Hyderabad Civic Memory',
    mission:
      'Persistent civic memory for FixMyHyderabad tracking potholes, garbage, water leaks, streetlights, recurring hotspots, municipal resolutions, and AI classification corrections across Hyderabad, India.',
  });
  bankInitialized = true;
}

export function buildReportFactText(report, eventType = 'verified') {
  const lat = Array.isArray(report.coords) ? report.coords[0] : report.lat;
  const lng = Array.isArray(report.coords) ? report.coords[1] : report.lng;
  const coordText =
    Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
      ? `${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`
      : 'Hyderabad';
  const dateText = formatDateIso(report.createdAt || Date.now());
  const statusText =
    eventType === 'resolved'
      ? 'Resolved'
      : eventType === 'duplicate'
      ? 'Duplicate blocked'
      : report.status || 'Pending';

  if (eventType === 'duplicate') {
    return `Blocked duplicate ${report.category} report attempt (${report.severity || 'Medium'} severity) in ${
      report.area || 'Hyderabad'
    } (${report.location || ''}) at coordinates ${coordText} on ${dateText}. Routed department: ${
      report.department || 'GHMC'
    }. Status: ${statusText}. Matched existing report ${report.matchedId || report.id || ''}.`;
  }

  return `${eventType === 'resolved' ? 'Resolved' : 'Verified'} civic report ${
    report.id
  }: ${report.category} issue (${report.severity} severity) in ${report.area} (${
    report.location
  }) at coordinates ${coordText} on ${dateText}. Department: ${
    report.department
  }. Status: ${statusText}. Summary: ${report.description || ''}`;
}

export async function retainReportFact(report, eventType = 'verified') {
  const content = buildReportFactText(report, eventType);
  const lat = Array.isArray(report.coords) ? report.coords[0] : report.lat;
  const lng = Array.isArray(report.coords) ? report.coords[1] : report.lng;
  const client = getClient();

  try {
    await ensureBank();
    const result = await client.retain(HINDSIGHT_BANK_ID, content, {
      timestamp: new Date(report.createdAt || Date.now()),
      context: `civic-report-${eventType}`,
      documentId: `${report.id || 'dup'}-${eventType}-${Date.now()}`,
      metadata: {
        reportId: String(report.id || ''),
        category: String(report.category || ''),
        severity: String(report.severity || ''),
        area: String(report.area || ''),
        lat: String(lat ?? ''),
        lng: String(lng ?? ''),
        department: String(report.department || ''),
        status: String(report.status || eventType),
        eventType,
      },
      tags: [
        String(report.category || 'Civic'),
        String(report.area || 'Hyderabad'),
        eventType,
      ],
      signal: AbortSignal.timeout(OP_TIMEOUT_MS),
    });

    console.log('[Hindsight retain]', {
      bankId: HINDSIGHT_BANK_ID,
      eventType,
      content,
      result,
    });
    return { ok: true, online: true, result };
  } catch (err) {
    const offline = isOfflineError(err);
    console.log('[Hindsight retain offline/error]', {
      bankId: HINDSIGHT_BANK_ID,
      eventType,
      content,
      error: err?.message || String(err),
    });
    return {
      ok: false,
      online: !offline,
      error: err?.message || 'Hindsight unreachable',
    };
  }
}

export async function retainCorrectionFact({
  reportId,
  oldCategory,
  newCategory,
  area,
  location,
  department,
}) {
  const content = `Correction: AI labeled ${oldCategory} but it was ${newCategory} (Report ${reportId} in ${
    area || 'Hyderabad'
  }${location ? `, ${location}` : ''}; routed to ${department || 'GHMC'}).`;
  const client = getClient();

  try {
    await ensureBank();
    const result = await client.retain(HINDSIGHT_BANK_ID, content, {
      timestamp: new Date(),
      context: 'ai-category-correction',
      documentId: `correction-${reportId}-${Date.now()}`,
      metadata: {
        reportId: String(reportId || ''),
        oldCategory: String(oldCategory || ''),
        newCategory: String(newCategory || ''),
        area: String(area || ''),
      },
      tags: ['correction', String(oldCategory), String(newCategory), String(area || 'Hyderabad')],
      signal: AbortSignal.timeout(OP_TIMEOUT_MS),
    });

    console.log('[Hindsight retain correction]', {
      bankId: HINDSIGHT_BANK_ID,
      content,
      result,
    });
    return { ok: true, online: true, content, result };
  } catch (err) {
    const offline = isOfflineError(err);
    console.log('[Hindsight retain correction offline/error]', {
      bankId: HINDSIGHT_BANK_ID,
      content,
      error: err?.message || String(err),
    });
    return {
      ok: false,
      online: !offline,
      content,
      error: err?.message || 'Hindsight unreachable',
    };
  }
}

export async function recallAreaAndCorrections({
  area,
  location,
  lat,
  lng,
  existingReports = [],
}) {
  const client = getClient();
  const areaQuery = `Civic issue reports and recurring hotspots in ${area || 'Hyderabad'} ${
    location || ''
  }`;
  const correctionQuery = `Correction: AI labeled category mistakes in ${
    area || 'Hyderabad'
  } and across Hyderabad`;

  try {
    await ensureBank();
    const [areaResponse, correctionResponse] = await Promise.all([
      client.recall(HINDSIGHT_BANK_ID, areaQuery, {
        budget: 'mid',
        maxTokens: 1024,
        signal: AbortSignal.timeout(OP_TIMEOUT_MS),
      }),
      client.recall(HINDSIGHT_BANK_ID, correctionQuery, {
        budget: 'mid',
        maxTokens: 768,
        tags: ['correction'],
        tagsMatch: 'any_strict',
        signal: AbortSignal.timeout(OP_TIMEOUT_MS),
      }),
    ]);

    const areaMemories = (areaResponse?.results || []).map((r) => r.text).filter(Boolean);
    const correctionMemories = (correctionResponse?.results || [])
      .map((r) => r.text)
      .filter(Boolean);

    console.log('[Hindsight recall]', {
      bankId: HINDSIGHT_BANK_ID,
      areaQuery,
      areaCount: areaMemories.length,
      areaMemories,
      correctionQuery,
      correctionCount: correctionMemories.length,
      correctionMemories,
    });

    // Build concise highlights for the Result Card "Memory" panel
    const highlights = [];

    // Summarize nearby category counts from recalled area memories or coordinates
    if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
      const nearby = existingReports.filter((r) => {
        const rLat = Array.isArray(r.coords) ? r.coords[0] : r.lat;
        const rLng = Array.isArray(r.coords) ? r.coords[1] : r.lng;
        if (!Number.isFinite(Number(rLat)) || !Number.isFinite(Number(rLng))) return false;
        return haversineMeters(Number(lat), Number(lng), Number(rLat), Number(rLng)) <= 200;
      });
      if (nearby.length > 0 && areaMemories.length > 0) {
        const byCat = {};
        for (const item of nearby) {
          byCat[item.category] = (byCat[item.category] || 0) + 1;
        }
        for (const [cat, count] of Object.entries(byCat)) {
          highlights.push(
            `${count} earlier ${cat.toLowerCase()} ${
              count === 1 ? 'report' : 'reports'
            } within 200 m`
          );
        }
      }
    }

    if (highlights.length === 0 && areaMemories.length > 0) {
      highlights.push(
        `Recalled ${areaMemories.length} prior civic ${
          areaMemories.length === 1 ? 'memory' : 'memories'
        } in ${area || 'this area'}`
      );
    }

    if (correctionMemories.length > 0) {
      highlights.push(
        `Applied ${correctionMemories.length} past AI ${
          correctionMemories.length === 1 ? 'correction' : 'corrections'
        }`
      );
    }

    const contextSections = [];
    if (areaMemories.length > 0) {
      contextSections.push(
        `Area history (${area || 'Hyderabad'}):\n- ${areaMemories.slice(0, 6).join('\n- ')}`
      );
    }
    if (correctionMemories.length > 0) {
      contextSections.push(
        `Past classification corrections to avoid repeating:\n- ${correctionMemories
          .slice(0, 5)
          .join('\n- ')}`
      );
    }

    return {
      online: true,
      bankId: HINDSIGHT_BANK_ID,
      areaMemories: areaMemories.slice(0, 6),
      correctionMemories: correctionMemories.slice(0, 5),
      highlights,
      promptContext: contextSections.join('\n\n'),
    };
  } catch (err) {
    const offline = isOfflineError(err);
    console.log('[Hindsight recall offline/error]', {
      bankId: HINDSIGHT_BANK_ID,
      areaQuery,
      error: err?.message || String(err),
    });
    return {
      online: !offline,
      bankId: HINDSIGHT_BANK_ID,
      areaMemories: [],
      correctionMemories: [],
      highlights: [],
      promptContext: '',
      error: err?.message || 'Hindsight unreachable',
    };
  }
}

export async function seedMockReportsToMemory(reports = []) {
  const client = getClient();
  const items = reports.map((report) => {
    const lat = Array.isArray(report.coords) ? report.coords[0] : report.lat;
    const lng = Array.isArray(report.coords) ? report.coords[1] : report.lng;
    return {
      content: buildReportFactText(report, report.status === 'Resolved' ? 'resolved' : 'verified'),
      timestamp: new Date(report.createdAt || Date.now()).toISOString(),
      context: 'seed-history',
      document_id: `seed-${report.id}`,
      metadata: {
        reportId: String(report.id),
        category: String(report.category),
        severity: String(report.severity),
        area: String(report.area),
        lat: String(lat ?? ''),
        lng: String(lng ?? ''),
        department: String(report.department),
        status: String(report.status),
      },
      tags: [String(report.category), String(report.area), 'seed'],
    };
  });

  try {
    await ensureBank();
    const result = await client.retainBatch(HINDSIGHT_BANK_ID, items, {
      async: true,
      signal: AbortSignal.timeout(SEED_TIMEOUT_MS),
    });
    console.log('[Hindsight seed retainBatch]', {
      bankId: HINDSIGHT_BANK_ID,
      count: items.length,
      result,
    });
    return {
      ok: true,
      online: true,
      seededCount: items.length,
      result,
    };
  } catch (err) {
    const offline = isOfflineError(err);
    console.log('[Hindsight seed offline/error]', {
      bankId: HINDSIGHT_BANK_ID,
      count: items.length,
      error: err?.message || String(err),
    });
    return {
      ok: false,
      online: !offline,
      seededCount: 0,
      error: err?.message || 'Hindsight unreachable',
    };
  }
}
