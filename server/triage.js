import fs from 'node:fs/promises';
import {
  CATEGORY_CONFIG,
  HYDERABAD_AREAS,
  VALID_CATEGORIES,
  VALID_SEVERITIES,
} from './constants.js';

export function resolveAreaAndCoords(locationText, providedLat, providedLng) {
  const latNum = Number(providedLat);
  const lngNum = Number(providedLng);
  const hasValidGps =
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum) &&
    latNum >= 17.15 &&
    latNum <= 17.65 &&
    lngNum >= 78.2 &&
    lngNum <= 78.75;

  const normalized = (locationText || '').toLowerCase();
  const matchedByText = HYDERABAD_AREAS.find((a) =>
    normalized.includes(a.name.toLowerCase())
  );

  if (hasValidGps) {
    let nearest = HYDERABAD_AREAS[0];
    let bestDist = Infinity;
    for (const area of HYDERABAD_AREAS) {
      const d = Math.hypot(area.coords[0] - latNum, area.coords[1] - lngNum);
      if (d < bestDist) {
        bestDist = d;
        nearest = area;
      }
    }
    return {
      area: matchedByText ? matchedByText.name : nearest.name,
      lat: Number(latNum.toFixed(4)),
      lng: Number(lngNum.toFixed(4)),
    };
  }

  const base = matchedByText || HYDERABAD_AREAS[0];

  return {
    area: base.name,
    lat: Number(base.coords[0].toFixed(4)),
    lng: Number(base.coords[1].toFixed(4)),
  };
}

export function stripCodeFences(raw) {
  return String(raw || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

export async function classifyCivicIssue({ filePath, mimeType, note }) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Gemini API key is not configured on the server.');
  }
  if (!filePath) {
    throw new Error('Image file is required for Gemini Vision analysis.');
  }

  const imageBytes = await fs.readFile(filePath);
  const base64Data = imageBytes.toString('base64');

  const prompt =
    'You are a civic issue classifier for Hyderabad, India. Look at this photo and return ONLY valid JSON, no markdown, with: category (one of Garbage, Pothole, Water Leakage, Streetlight, Other), severity (Low, Medium, High), description (one sentence describing what is ACTUALLY visible in this image), department (GHMC Sanitation for garbage, GHMC Roads for potholes, HMWSSB Water Board for water leakage, Street Lighting Dept for streetlights), confidence (0-100). If the image is not a civic issue, set category to Other and say so in the description.' +
    (note ? ` Citizen note: ${note}` : '');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inline_data: {
                mime_type: mimeType || 'image/jpeg',
                data: base64Data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    console.error('Server Gemini API error response:', payload);
    const errMsg =
      payload?.error?.message || `Gemini API returned HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    console.error('Server Gemini empty response:', payload);
    throw new Error('Gemini API returned an empty response.');
  }

  const cleaned = stripCodeFences(rawText);
  const parsed = JSON.parse(cleaned);
  const category = VALID_CATEGORIES.includes(parsed.category)
    ? parsed.category
    : 'Other';
  const severity = VALID_SEVERITIES.includes(parsed.severity)
    ? parsed.severity
    : 'Medium';
  const description = String(parsed.description || '').trim();
  if (!description) {
    throw new Error('Gemini API did not return an issue description.');
  }

  const department =
    typeof parsed.department === 'string' && parsed.department.trim()
      ? parsed.department.trim()
      : CATEGORY_CONFIG[category].department;
  const confidenceNum = Number(parsed.confidence);
  const confidence = Number.isFinite(confidenceNum)
    ? Math.max(0, Math.min(100, Math.round(confidenceNum)))
    : null;

  return {
    category,
    severity,
    description,
    department,
    confidence,
    analysisSource: 'gemini-vision',
  };
}
