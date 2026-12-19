const GEMINI_PROMPT =
  'You are a civic issue classifier for Hyderabad, India. Look at this photo and return ONLY valid JSON, no markdown, with: category (one of Garbage, Pothole, Water Leakage, Streetlight, Other), severity (Low, Medium, High), description (one sentence describing what is ACTUALLY visible in this image), department (GHMC Sanitation for garbage, GHMC Roads for potholes, HMWSSB Water Board for water leakage, Street Lighting Dept for streetlights), confidence (0-100). If the image is not a civic issue, set category to Other and say so in the description.';

const VALID_CATEGORIES = [
  'Garbage',
  'Pothole',
  'Water Leakage',
  'Streetlight',
  'Other',
];
const VALID_SEVERITIES = ['Low', 'Medium', 'High'];

const DEFAULT_DEPARTMENTS = {
  Garbage: 'GHMC Sanitation',
  Pothole: 'GHMC Roads',
  'Water Leakage': 'HMWSSB Water Board',
  Streetlight: 'Street Lighting Dept',
  Other: 'GHMC General Desk',
};

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Failed to encode uploaded image as base64.'));
        return;
      }
      resolve({
        base64: result.slice(commaIdx + 1),
        mimeType: file.type || 'image/jpeg',
      });
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function stripCodeFences(raw) {
  return String(raw || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

export async function analyzeImageWithGemini(file, memoryContext = '') {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error(
      'Missing VITE_GEMINI_API_KEY. Add VITE_GEMINI_API_KEY to .env and restart the dev server.'
    );
    console.error('Gemini Vision config error:', err);
    throw err;
  }

  if (!file) {
    throw new Error('Please upload an image to analyze.');
  }

  const { base64, mimeType } = await fileToBase64(file);

  const promptText = memoryContext
    ? `${GEMINI_PROMPT}\n\nHistorical Hyderabad civic memory (consider recurring hotspots and past classification corrections):\n${memoryContext}`
    : GEMINI_PROMPT;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: promptText },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64,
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

  const rawResponseText = await response.text();
  let responseBody;
  try {
    responseBody = JSON.parse(rawResponseText);
  } catch {
    responseBody = { rawText: rawResponseText };
  }

  if (!response.ok) {
    console.error('Gemini API error response:', {
      status: response.status,
      statusText: response.statusText,
      body: responseBody,
    });
    const message =
      responseBody?.error?.message ||
      `Gemini API error (${response.status} ${response.statusText})`;
    throw new Error(message);
  }

  const candidateText =
    responseBody?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!candidateText) {
    console.error('Gemini API missing candidate text:', responseBody);
    const blockReason =
      responseBody?.promptFeedback?.blockReason ||
      responseBody?.candidates?.[0]?.finishReason;
    throw new Error(
      blockReason
        ? `Gemini returned no text (${blockReason}).`
        : 'Gemini API returned an empty response.'
    );
  }

  const cleaned = stripCodeFences(candidateText);
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (parseErr) {
    console.error('Gemini JSON parse failure:', {
      parseErr,
      rawText: candidateText,
      fullResponse: responseBody,
    });
    throw new Error(`Gemini returned invalid JSON: ${parseErr.message}`);
  }

  const category = VALID_CATEGORIES.includes(parsed.category)
    ? parsed.category
    : 'Other';
  const severity = VALID_SEVERITIES.includes(parsed.severity)
    ? parsed.severity
    : 'Medium';
  const description = String(parsed.description || '').trim();
  if (!description) {
    console.error('Gemini response missing description:', {
      parsed,
      fullResponse: responseBody,
    });
    throw new Error('Gemini response did not include a description.');
  }

  const department =
    typeof parsed.department === 'string' && parsed.department.trim()
      ? parsed.department.trim()
      : DEFAULT_DEPARTMENTS[category];
  const confNum = Number(parsed.confidence);
  const confidence = Number.isFinite(confNum)
    ? Math.max(0, Math.min(100, Math.round(confNum)))
    : null;

  return {
    category,
    severity,
    description,
    department,
    confidence,
  };
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Failed to encode comparison image.'));
        return;
      }
      resolve({
        base64: result.slice(commaIdx + 1),
        mimeType: blob.type || 'image/jpeg',
      });
    };
    reader.onerror = () => reject(new Error('Failed to read comparison image.'));
    reader.readAsDataURL(blob);
  });
}

export async function compareIssuesWithGemini(newFile, existingThumbnailUrl) {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey || !newFile || !existingThumbnailUrl) {
    return { same_issue: false, reason: 'Comparison skipped.' };
  }

  const newImg = await fileToBase64(newFile);

  let existingImg;
  try {
    const imgRes = await fetch(existingThumbnailUrl);
    if (!imgRes.ok) {
      return { same_issue: false, reason: 'Existing thumbnail unavailable for visual comparison.' };
    }
    const blob = await imgRes.blob();
    existingImg = await blobToBase64(blob);
  } catch {
    return { same_issue: false, reason: 'Existing thumbnail could not be loaded for comparison.' };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: 'Do these two photos show the same physical issue at the same spot? Return ONLY JSON: {same_issue: boolean, reason: string}',
            },
            {
              inline_data: {
                mime_type: existingImg.mimeType,
                data: existingImg.base64,
              },
            },
            {
              inline_data: {
                mime_type: newImg.mimeType,
                data: newImg.base64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  const rawText = await response.text();
  let responseBody;
  try {
    responseBody = JSON.parse(rawText);
  } catch {
    responseBody = { rawText };
  }

  if (!response.ok) {
    console.error('Gemini duplicate-comparison error:', responseBody);
    return { same_issue: false, reason: 'Visual comparison inconclusive.' };
  }

  const candidateText =
    responseBody?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!candidateText) {
    return { same_issue: false, reason: 'Visual comparison returned empty output.' };
  }

  try {
    const parsed = JSON.parse(stripCodeFences(candidateText));
    return {
      same_issue: Boolean(parsed.same_issue),
      reason: String(parsed.reason || '').trim(),
    };
  } catch {
    return { same_issue: false, reason: 'Visual comparison JSON invalid.' };
  }
}
