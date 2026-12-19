import { getFallbackSvgDataUrl } from '../data/mockReports.js';

export function isBrokenBlobUrl(url) {
  return typeof url === 'string' && url.trim().toLowerCase().startsWith('blob:');
}

function renderScaledJpeg(img, maxWidth, quality = 0.7) {
  const origW = img.naturalWidth || img.width || maxWidth;
  const origH = img.naturalHeight || img.height || maxWidth;
  const scale = origW > maxWidth ? maxWidth / origW : 1;
  const targetW = Math.max(1, Math.round(origW * scale));
  const targetH = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for image resizing.');
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', quality);
}

export function resizeImageToJpegDataUrls(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No image file provided.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        try {
          const imageUrl = renderScaledJpeg(img, 800, 0.7);
          const thumbUrl = renderScaledJpeg(img, 200, 0.7);
          resolve({ imageUrl, thumbUrl });
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('Failed to decode uploaded image.'));
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('Failed to read uploaded image file.'));
    reader.readAsDataURL(file);
  });
}

export function sanitizeReportMedia(report) {
  if (!report || typeof report !== 'object') return report;
  const cleanImageUrl = isBrokenBlobUrl(report.imageUrl) ? null : report.imageUrl || null;
  const cleanThumbUrl = isBrokenBlobUrl(report.thumbUrl) ? null : report.thumbUrl || null;
  const cleanThumbnail = isBrokenBlobUrl(report.thumbnail)
    ? cleanImageUrl || cleanThumbUrl || null
    : report.thumbnail || null;

  return {
    ...report,
    imageUrl: cleanImageUrl,
    thumbUrl: cleanThumbUrl,
    thumbnail: cleanThumbnail,
  };
}

export function getReportImageSrc(report) {
  const candidates = [report?.imageUrl, report?.thumbnail, report?.thumbUrl];
  for (const src of candidates) {
    if (typeof src === 'string' && src.trim() && !isBrokenBlobUrl(src)) {
      return src;
    }
  }
  return getFallbackSvgDataUrl(report?.category);
}

export function getReportThumbSrc(report) {
  const candidates = [report?.thumbUrl, report?.imageUrl, report?.thumbnail];
  for (const src of candidates) {
    if (typeof src === 'string' && src.trim() && !isBrokenBlobUrl(src)) {
      return src;
    }
  }
  return getFallbackSvgDataUrl(report?.category);
}

export function handleReportImgError(event, report) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === '1') return;
  img.dataset.fallbackApplied = '1';
  console.error('Report thumbnail failed to load:', {
    reportId: report?.id || 'unknown',
    src: img.currentSrc || img.src,
  });
  img.src = getFallbackSvgDataUrl(report?.category);
}
