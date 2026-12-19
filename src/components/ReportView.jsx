import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  Brain,
  Building2,
  Check,
  CheckCircle2,
  Crosshair,
  FileText,
  Layers,
  LayoutDashboard,
  MapPin,
  RotateCcw,
  ScanLine,
  Sparkles,
  ThumbsUp,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  analyzeImageWithGemini,
  compareIssuesWithGemini,
} from '../api/geminiVision';
import {
  recallMemory,
  retainDuplicateMemory,
} from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useRewards } from '../context/RewardsContext';
import {
  checkPreGeminiDuplicates,
  computeDHash,
  computeSha256,
  findLocationCategoryMatch,
  loadStoredReportHashes,
  resolveLocationCoords,
} from '../utils/duplicateDetection';
import { formatDateTime, pointsToRupees } from '../utils/rewards';
import {
  getReportImageSrc,
  getReportThumbSrc,
  handleReportImgError,
  resizeImageToJpegDataUrls,
} from '../utils/imageMedia';
import {
  HYDERABAD_AREAS,
  SEVERITY_STYLES,
  getCategoryConfig,
} from '../data/mockReports';

export default function ReportView({
  reports = [],
  memoryOnline,
  onSubmitReport,
  onSupportReport,
  onCorrectCategory,
  onMemoryStatusChange,
  onNavigate,
}) {
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const {
    nextLadderInfo,
    isRewardsPaused,
    rewardsPausedUntil,
    duplicateAttemptsToday,
    upvotedReportIds,
    recordDuplicateAttempt,
  } = useRewards();

  const fileInputRef = useRef(null);
  const submittingRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [resizedMedia, setResizedMedia] = useState({ imageUrl: null, thumbUrl: null });
  const [fileName, setFileName] = useState('');
  const [location, setLocation] = useState('Hitech City, Hyderabad');
  const [detectedCoords, setDetectedCoords] = useState(null);
  const [note, setNote] = useState('');
  const [locating, setLocating] = useState(false);
  const [locationHint, setLocationHint] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanStageText, setScanStageText] = useState('Analyzing image...');
  const [resultReport, setResultReport] = useState(null);
  const [rewardOutcome, setRewardOutcome] = useState(null);
  const [recalledMemory, setRecalledMemory] = useState(null);
  const [showFixCategory, setShowFixCategory] = useState(false);
  const [fixingCategory, setFixingCategory] = useState(false);
  const [correctionNote, setCorrectionNote] = useState('');
  const [duplicateResult, setDuplicateResult] = useState(null);
  const [supportStatus, setSupportStatus] = useState('');
  const [supporting, setSupporting] = useState(false);
  const [analysisError, setAnalysisError] = useState('');

  const handleFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAnalysisError('Please choose a JPG, PNG, or WebP image file.');
      return;
    }
    setAnalysisError('');
    setDuplicateResult(null);
    setSupportStatus('');
    setResultReport(null);
    setSelectedFile(file);
    setFileName(file.name);

    try {
      const { imageUrl, thumbUrl } = await resizeImageToJpegDataUrls(file);
      setResizedMedia({ imageUrl, thumbUrl });
      setImagePreview(imageUrl);
    } catch (err) {
      console.error('Failed to process uploaded image:', err);
      setSelectedFile(null);
      setResizedMedia({ imageUrl: null, thumbUrl: null });
      setImagePreview(null);
      setAnalysisError(err?.message || 'Unable to process uploaded image.');
    }
  };

  const handleUseMyLocation = () => {
    setLocating(true);
    setLocationHint('');
    const applyDetected = (coords) => {
      let chosen = HYDERABAD_AREAS[0];
      let pinnedCoords = null;
      if (coords) {
        let bestDist = Infinity;
        for (const area of HYDERABAD_AREAS) {
          const d = Math.hypot(
            area.coords[0] - coords.latitude,
            area.coords[1] - coords.longitude
          );
          if (d < bestDist) {
            bestDist = d;
            chosen = area;
          }
        }
        if (bestDist <= 0.45) {
          pinnedCoords = [coords.latitude, coords.longitude];
        } else {
          chosen = HYDERABAD_AREAS[0];
        }
      }
      setLocation(chosen.label);
      setDetectedCoords(pinnedCoords);
      setLocating(false);
      setLocationHint(`Pinned to ${chosen.name}`);
    };

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => applyDetected(pos.coords),
        () => {
          setTimeout(() => applyDetected(null), 400);
        },
        { timeout: 2500 }
      );
    } else {
      setTimeout(() => applyDetected(null), 400);
    }
  };

  const triggerDuplicateState = (dupMatch, coords = null) => {
    const attemptInfo = recordDuplicateAttempt(dupMatch.matchedReport.id);
    const matched = dupMatch.matchedReport;
    retainDuplicateMemory({
      matchedId: matched.id,
      category: matched.category,
      severity: matched.severity,
      area: matched.area,
      location: matched.location || location,
      lat: coords?.[0] ?? matched.coords?.[0],
      lng: coords?.[1] ?? matched.coords?.[1],
      department: matched.department,
    });
    setDuplicateResult({
      matchedReport: dupMatch.matchedReport,
      reasonType: dupMatch.reasonType,
      reasonDetail: dupMatch.reasonDetail,
      newThumbnail: imagePreview,
      attemptCountToday: attemptInfo.todayCount,
      pausedNow: attemptInfo.isPaused,
      pausedUntil: attemptInfo.pausedUntil,
    });
  };

  const runAnalysisAndSubmit = async () => {
    if (!selectedFile || isAnalyzing || submittingRef.current) return;

    if (!isAuthenticated) {
      openAuthModal('Sign in as a Citizen or Admin to submit and track this report.');
      return;
    }

    submittingRef.current = true;
    setAnalysisError('');
    setIsAnalyzing(true);
    setScanStageText('Running duplicate checks...');
    setResultReport(null);
    setRewardOutcome(null);
    setRecalledMemory(null);
    setShowFixCategory(false);
    setCorrectionNote('');
    setDuplicateResult(null);
    setSupportStatus('');

    try {
      const resolvedLocation = location.trim() || 'Hitech City, Hyderabad';
      const resolvedArea = resolvedLocation.split(',')[0].trim();
      const resolvedCoords = resolveLocationCoords(resolvedLocation, detectedCoords);
      const storedHashes = loadStoredReportHashes();

      // Checks 1 & 2 (and Check 3 fast path if note names a category) BEFORE calling Gemini
      const [imageHash, dHash] = await Promise.all([
        computeSha256(selectedFile),
        computeDHash(selectedFile),
      ]);

      const storedHashSummary = Object.values(storedHashes).map((h) => ({
        id: h.id,
        imageHash: h.imageHash,
        dHash: h.dHash,
        category: h.category,
      }));
      console.log('[DuplicateCheck] New image SHA-256:', imageHash, '| dHash:', dHash);
      console.log('[DuplicateCheck] Stored hashes:', storedHashSummary);

      const preDup = checkPreGeminiDuplicates({
        imageHash,
        dHash,
        coords: resolvedCoords,
        note,
        reports,
        storedHashes,
      });

      console.log('[DuplicateCheck] Pre-Gemini duplicate result:', preDup);

      if (preDup) {
        triggerDuplicateState(preDup, resolvedCoords);
        return;
      }

      // Recall Hindsight memories for this area and past corrections BEFORE calling Gemini
      setScanStageText('Recalling area memory...');
      const recalled = await recallMemory({
        area: resolvedArea,
        location: resolvedLocation,
        lat: resolvedCoords[0],
        lng: resolvedCoords[1],
      });
      onMemoryStatusChange?.(Boolean(recalled?.online));
      setRecalledMemory(recalled);

      // Checks 1-3 pre-checks passed -> call Gemini Vision with recalled context
      setScanStageText('Analyzing image...');
      const geminiResult = await analyzeImageWithGemini(
        selectedFile,
        recalled?.promptContext || ''
      );

      // Check 3: Same Location + Same Category (within 100m in last 7 days)
      const locMatch = findLocationCategoryMatch({
        category: geminiResult.category,
        coords: resolvedCoords,
        reports,
        storedHashes,
        maxMeters: 100,
        maxAgeMs: 7 * 24 * 60 * 60 * 1000,
      });

      console.log('[DuplicateCheck] Location+Category (100m/7d) check result:', locMatch);

      if (locMatch) {
        triggerDuplicateState(
          {
            matchedReport: locMatch.report,
            reasonType: 'same location',
            reasonDetail: `Same category (${geminiResult.category}) reported ${Math.round(
              locMatch.distanceMeters
            )}m away within the last 7 days.`,
          },
          resolvedCoords
        );
        return;
      }

      // Check 4: AI Check for Near-Matches (within 150m, same category)
      const nearMatch = findLocationCategoryMatch({
        category: geminiResult.category,
        coords: resolvedCoords,
        reports,
        storedHashes,
        maxMeters: 150,
        maxAgeMs: null,
      });

      if (nearMatch) {
        setScanStageText('Checking nearby matches...');
        const aiComparison = await compareIssuesWithGemini(
          selectedFile,
          nearMatch.report.thumbnail
        );
        console.log('[DuplicateCheck] AI near-match check result:', aiComparison);
        if (aiComparison.same_issue) {
          triggerDuplicateState(
            {
              matchedReport: nearMatch.report,
              reasonType: 'AI match',
              reasonDetail:
                aiComparison.reason ||
                `Gemini Vision confirmed this matches ${nearMatch.report.id} (${Math.round(
                  nearMatch.distanceMeters
                )}m away).`,
            },
            resolvedCoords
          );
          return;
        }
      }

      // All 4 checks passed -> Persist report with hashes + resized JPEG data URLs and award points
      const media =
        resizedMedia.imageUrl && resizedMedia.thumbUrl
          ? resizedMedia
          : await resizeImageToJpegDataUrls(selectedFile);

      const { report: created, rewardOutcome: outcome } = await onSubmitReport({
        file: selectedFile,
        location: resolvedLocation,
        note,
        coords: resolvedCoords,
        category: geminiResult.category,
        severity: geminiResult.severity,
        description: geminiResult.description,
        department: geminiResult.department,
        confidence: geminiResult.confidence,
        imageHash,
        dHash,
        imageUrl: media.imageUrl,
        thumbUrl: media.thumbUrl,
      });

      setResultReport({
        ...created,
        imageUrl: media.imageUrl,
        thumbUrl: media.thumbUrl,
        thumbnail: media.imageUrl,
        confidence: created.confidence ?? geminiResult.confidence,
      });
      setRewardOutcome(outcome || null);
    } catch (err) {
      console.error('Photo analysis/duplicate check error:', err);
      setAnalysisError(
        err?.message || 'Duplicate check or image analysis failed. No points awarded.'
      );
    } finally {
      submittingRef.current = false;
      setIsAnalyzing(false);
    }
  };

  const handleAnalyzeAndSubmit = (e) => {
    e.preventDefault();
    runAnalysisAndSubmit();
  };

  const handleSupportExisting = async () => {
    if (!duplicateResult?.matchedReport || supporting || !onSupportReport) return;
    setSupporting(true);
    try {
      const res = await onSupportReport(duplicateResult.matchedReport);
      setSupportStatus(res?.message || 'Supported existing report (+1 upvote).');
    } finally {
      setSupporting(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setImagePreview(null);
    setResizedMedia({ imageUrl: null, thumbUrl: null });
    setFileName('');
    setNote('');
    setLocation('Hitech City, Hyderabad');
    setDetectedCoords(null);
    setLocationHint('');
    setResultReport(null);
    setRewardOutcome(null);
    setRecalledMemory(null);
    setShowFixCategory(false);
    setCorrectionNote('');
    setDuplicateResult(null);
    setSupportStatus('');
    setAnalysisError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const resultCat = resultReport ? getCategoryConfig(resultReport.category) : null;
  const resultSev = resultReport
    ? SEVERITY_STYLES[resultReport.severity] || SEVERITY_STYLES.Medium
    : null;

  const alreadySupported = duplicateResult?.matchedReport
    ? upvotedReportIds.includes(duplicateResult.matchedReport.id)
    : false;

  const formatReportDate = (ts) =>
    new Date(ts || Date.now()).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  return (
    <section className="relative overflow-hidden">
      {/* Subtle, airy gradient blobs behind hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_30%_40%,rgba(4,120,87,0.09),transparent_58%),radial-gradient(circle_at_75%_55%,rgba(245,158,11,0.08),transparent_52%)] blur-3xl"
      />

      <div className="mx-auto max-w-7xl px-4 pt-6 pb-10 sm:px-6 sm:pt-10 sm:pb-16 lg:px-8 lg:pt-12 lg:pb-20">
        {/* Motivation Banner */}
        <div className="animate-fade-up mb-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5]/70 px-4 py-3 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[#065F46] sm:text-sm">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#047857] text-white">
              <Award className="h-4 w-4" strokeWidth={1.85} />
            </span>
            <span>
              Report issues. Earn points. Turn them into cash and vouchers.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('rewards')}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#047857] hover:underline"
          >
            <span>Explore Rewards (10 pts = Rs 1)</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.9} />
          </button>
        </div>

        {/* 24h Pause Warning Banner when 3 duplicate attempts occurred */}
        {isRewardsPaused && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]"
              strokeWidth={1.9}
            />
            <div>
              <p className="font-semibold text-[#DC2626]">
                Rewards paused for 24 hours ({duplicateAttemptsToday} duplicate attempts today)
              </p>
              <p className="mt-0.5">
                You can still submit genuine new reports, and point rewards will resume on{' '}
                {formatDateTime(rewardsPausedUntil)}.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left Hero Copy */}
          <div className="animate-fade-up lg:col-span-6 lg:pt-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-1.5 text-xs font-medium text-[#047857]">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.85} />
              <span>AI Civic Triage · Greater Hyderabad</span>
            </div>

            <h1 className="font-display mt-6 text-[42px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[#0F172A] sm:text-[54px] lg:text-[64px]">
              Snap it.
              <br />
              Report it.
              <br />
              <span className="text-[#047857]">Fix it.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#475569] sm:text-lg">
              Spot a pothole, overflowing bin, water leak, or dark streetlamp? Upload one photo and
              Gemini Vision inspects the image, checks for duplicates, and dispatches it to the
              exact Hyderabad municipal wing in seconds.
            </p>

            {/* Thin divider + quiet proof strip */}
            <div className="mt-10 border-t border-[#E5E7EB] pt-7">
              <div className="grid grid-cols-3 gap-3 sm:gap-6">
                <div>
                  <p className="font-display text-lg font-bold tracking-tight text-[#0F172A] sm:text-2xl">
                    4 Wings
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-[#64748B] sm:text-[13px]">
                    GHMC Roads, Sanitation, HMWSSB &amp; Lighting
                  </p>
                </div>
                <div>
                  <p className="font-display text-lg font-bold tracking-tight text-[#0F172A] sm:text-2xl">
                    Gemini Flash
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-[#64748B] sm:text-[13px]">
                    Real multimodal visual inspection
                  </p>
                </div>
                <div>
                  <p className="font-display text-lg font-bold tracking-tight text-[#0F172A] sm:text-2xl">
                    4-Layer Guard
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-[#64748B] sm:text-[13px]">
                    SHA-256, dHash, GPS &amp; AI deduplication
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Upload / Result / Duplicate Card */}
          <div className="animate-fade-up-delay-1 lg:col-span-6">
            <div className="rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.04)] sm:p-8">
              {duplicateResult ? (
                /* Amber Duplicate Result Card */
                <div className="animate-fade-up space-y-5">
                  <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#B45309]">
                          <AlertTriangle className="h-5 w-5" strokeWidth={1.9} />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-[#92400E]">
                            Duplicate report detected
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#78350F]">
                            Duplicate report detected. This issue was already reported on{' '}
                            <strong className="font-semibold">
                              {formatReportDate(duplicateResult.matchedReport.createdAt)}
                            </strong>{' '}
                            (ID{' '}
                            <span className="font-mono font-semibold">
                              {duplicateResult.matchedReport.id}
                            </span>
                            ). No reward for duplicates.
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#FCD34D] bg-white px-2.5 py-1 text-[11px] font-bold text-[#B45309]">
                        0 pts
                      </span>
                    </div>
                  </div>

                  {/* Reason pill */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#FAFAF7] px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#B45309]">
                        Reason: {duplicateResult.reasonType}
                      </span>
                      <span className="text-[#475569]">
                        {duplicateResult.reasonDetail}
                      </span>
                    </div>
                  </div>

                  {/* Original Thumbnail next to New Thumbnail */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#FAFAF7]">
                      <div className="border-b border-[#E5E7EB] px-3 py-1.5 text-[11px] font-semibold text-[#334155]">
                        Original ({duplicateResult.matchedReport.id})
                      </div>
                      <img
                        src={getReportThumbSrc(duplicateResult.matchedReport)}
                        alt="Existing report"
                        onError={(e) =>
                          handleReportImgError(e, duplicateResult.matchedReport)
                        }
                        className="h-32 w-full object-cover"
                      />
                      <div className="px-3 py-2 text-[11px] text-[#64748B]">
                        {duplicateResult.matchedReport.category} ·{' '}
                        {duplicateResult.matchedReport.area}
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#FAFAF7]">
                      <div className="border-b border-[#E5E7EB] px-3 py-1.5 text-[11px] font-semibold text-[#334155]">
                        Your Photo (Not added)
                      </div>
                      <img
                        src={duplicateResult.newThumbnail}
                        alt="Uploaded duplicate"
                        onError={(e) =>
                          handleReportImgError(e, duplicateResult.matchedReport)
                        }
                        className="h-32 w-full object-cover"
                      />
                      <div className="px-3 py-2 text-[11px] text-[#64748B]">
                        Excluded from Dashboard &amp; Map
                      </div>
                    </div>
                  </div>

                  {/* 3-duplicate daily warning */}
                  {(duplicateResult.pausedNow || duplicateResult.attemptCountToday >= 3) && (
                    <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                      <strong className="font-semibold text-[#DC2626]">
                        Warning: 3 duplicate attempts today.
                      </strong>{' '}
                      Your point rewards are paused for 24 hours.
                    </div>
                  )}

                  {supportStatus && (
                    <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2 text-xs font-medium text-[#047857]">
                      {supportStatus}
                    </div>
                  )}

                  {/* Support existing report + Secondary Actions */}
                  <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                    <button
                      type="button"
                      disabled={alreadySupported || supporting}
                      onClick={handleSupportExisting}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#047857] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#065F46] disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-[#94A3B8]/70"
                    >
                      {alreadySupported ? (
                        <>
                          <Check className="h-4 w-4" strokeWidth={2} />
                          <span>Supported (+1)</span>
                        </>
                      ) : (
                        <>
                          <ThumbsUp className="h-4 w-4" strokeWidth={1.85} />
                          <span>
                            {supporting ? 'Supporting...' : 'Support existing report'}
                          </span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('map', duplicateResult.matchedReport.id)
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      <MapPin className="h-4 w-4 text-[#047857]" strokeWidth={1.85} />
                      <span>View Pin</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                    >
                      <RotateCcw className="h-4 w-4" strokeWidth={1.85} />
                      <span>New</span>
                    </button>
                  </div>
                </div>
              ) : resultReport ? (
                /* AI Result Card */
                <div className="animate-fade-up space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ECFDF5] text-[#047857]">
                        <CheckCircle2 className="h-5 w-5" strokeWidth={1.85} />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-[#0F172A]">
                          Issue Classified &amp; Dispatched
                        </p>
                        <p className="text-xs text-[#64748B]">
                          Saved to database · Live on Dashboard and Map
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#047857]">
                        <Sparkles className="h-3 w-3" strokeWidth={1.85} />
                        <span>Analyzed by Gemini</span>
                        {resultReport.confidence !== null &&
                          resultReport.confidence !== undefined && (
                            <span className="text-[#065F46]">
                              · {resultReport.confidence}%
                            </span>
                          )}
                      </span>
                      <span className="rounded-full border border-[#E5E7EB] bg-[#FAFAF7] px-3 py-1 font-mono text-xs font-semibold text-[#0F172A]">
                        {resultReport.id}
                      </span>
                    </div>
                  </div>

                  {/* Preview + Key Classification */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <img
                      src={getReportImageSrc(resultReport)}
                      alt={resultReport.category}
                      onError={(e) => handleReportImgError(e, resultReport)}
                      className="h-28 w-full shrink-0 rounded-2xl border border-[#E5E7EB] object-cover sm:w-32"
                    />
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${resultCat.bgClass} ${resultCat.textClass} ${resultCat.borderClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${resultCat.dotClass}`}
                          />
                          {resultReport.category}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${resultSev.bg} ${resultSev.text} ${resultSev.border}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${resultSev.dot}`}
                          />
                          {resultReport.severity} Severity
                        </span>
                      </div>

                      <p className="text-sm leading-relaxed text-[#334155]">
                        {resultReport.description}
                      </p>

                      {/* Wrong category? Fix it control */}
                      <div className="pt-1">
                        {!showFixCategory ? (
                          <button
                            type="button"
                            onClick={() => setShowFixCategory(true)}
                            className="text-xs font-medium text-[#64748B] underline decoration-[#CBD5E1] underline-offset-4 transition-colors hover:text-[#047857]"
                          >
                            Wrong category? Fix it
                          </button>
                        ) : (
                          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAF7] p-2.5">
                            <p className="mb-1.5 text-[11px] font-medium text-[#475569]">
                              Select the correct category (saved to Hindsight memory):
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {['Garbage', 'Pothole', 'Water Leakage', 'Streetlight', 'Other']
                                .filter((c) => c !== resultReport.category)
                                .map((catOption) => (
                                  <button
                                    key={catOption}
                                    type="button"
                                    disabled={fixingCategory}
                                    onClick={async () => {
                                      if (!onCorrectCategory || fixingCategory) return;
                                      setFixingCategory(true);
                                      const oldCategory = resultReport.category;
                                      try {
                                        const res = await onCorrectCategory({
                                          reportId: resultReport.id,
                                          oldCategory,
                                          newCategory: catOption,
                                        });
                                        if (res?.report) {
                                          setResultReport((prev) => ({
                                            ...prev,
                                            category: res.report.category,
                                            department: res.report.department,
                                          }));
                                        }
                                        setCorrectionNote(
                                          `Correction saved: AI labeled ${oldCategory}, updated to ${catOption}.`
                                        );
                                        setShowFixCategory(false);
                                      } catch (err) {
                                        setCorrectionNote(
                                          err?.message || 'Unable to save category correction.'
                                        );
                                      } finally {
                                        setFixingCategory(false);
                                      }
                                    }}
                                    className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#334155] transition-colors hover:border-[#047857]/40 hover:bg-[#ECFDF5] hover:text-[#047857] disabled:opacity-50"
                                  >
                                    {catOption}
                                  </button>
                                ))}
                              <button
                                type="button"
                                onClick={() => setShowFixCategory(false)}
                                className="px-2 py-1 text-[11px] text-[#64748B] hover:text-[#0F172A]"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                        {correctionNote && (
                          <p className="mt-1.5 text-[11px] font-medium text-[#047857]">
                            {correctionNote}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Hindsight Memory Panel */}
                  <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAF7] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Brain className="h-4 w-4 text-[#047857]" strokeWidth={1.85} />
                        <span className="text-xs font-semibold text-[#0F172A]">
                          Memory
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          recalledMemory?.online ?? memoryOnline
                            ? 'bg-[#ECFDF5] text-[#047857]'
                            : 'bg-[#FFFBEB] text-[#B45309]'
                        }`}
                      >
                        {recalledMemory?.online ?? memoryOnline
                          ? 'city-hyderabad'
                          : 'Memory offline'}
                      </span>
                    </div>
                    {recalledMemory?.online ? (
                      recalledMemory.highlights?.length > 0 ? (
                        <ul className="mt-2 space-y-1 text-xs text-[#334155]">
                          {recalledMemory.highlights.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#047857]" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1.5 text-xs text-[#64748B]">
                          No earlier incidents or corrections recalled for this spot yet.
                        </p>
                      )
                    ) : (
                      <p className="mt-1.5 text-xs text-[#64748B]">
                        Memory offline — classified directly via Gemini Vision without historical recall.
                      </p>
                    )}
                  </div>

                  {/* Rewards Earned Banner */}
                  {rewardOutcome && (
                    rewardOutcome.points > 0 ? (
                      <div className="animate-reward-pop relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3">
                        <span
                          aria-hidden="true"
                          className="confetti-dot pointer-events-none absolute top-2 left-6 h-1.5 w-1.5 rounded-full bg-[#047857]"
                          style={{ '--tx': '-14px', '--ty': '-14px' }}
                        />
                        <span
                          aria-hidden="true"
                          className="confetti-dot pointer-events-none absolute top-3 left-14 h-1.5 w-1.5 rounded-full bg-[#F59E0B]"
                          style={{ '--tx': '12px', '--ty': '-18px' }}
                        />
                        <span
                          aria-hidden="true"
                          className="confetti-dot pointer-events-none absolute bottom-2 left-20 h-1.5 w-1.5 rounded-full bg-[#10B981]"
                          style={{ '--tx': '18px', '--ty': '12px' }}
                        />
                        <span
                          aria-hidden="true"
                          className="confetti-dot pointer-events-none absolute top-2 right-14 h-1.5 w-1.5 rounded-full bg-[#F59E0B]"
                          style={{ '--tx': '-12px', '--ty': '-15px' }}
                        />

                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#047857] text-white shadow-xs">
                            <Award className="h-4 w-4" strokeWidth={1.9} />
                          </span>
                          <div>
                            <p className="inline-flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#047857]">
                              <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" strokeWidth={2} />
                              <span>
                                +{rewardOutcome.points} pts = Rs {pointsToRupees(rewardOutcome.points)}
                              </span>
                            </p>
                            <p className="text-[11px] font-medium text-[#065F46]">
                              {rewardOutcome.reason}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#047857]">
                              {nextLadderInfo.nextStep
                                ? `${nextLadderInfo.pointsNeeded} pts away from ${nextLadderInfo.nextStep.title}`
                                : 'All reward ladder milestones unlocked!'}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onNavigate('rewards')}
                          className="rounded-xl border border-[#A7F3D0] bg-white px-3 py-1.5 text-xs font-semibold text-[#047857] transition-colors hover:bg-[#D1FAE5]"
                        >
                          View Rewards
                        </button>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
                        <p className="font-semibold text-[#B45309]">
                          0 points earned for this submission
                        </p>
                        <p className="mt-0.5 leading-relaxed">{rewardOutcome.reason}</p>
                      </div>
                    )
                  )}

                  {/* Routed Department + Location Meta */}
                  <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E5E7EB] bg-[#FAFAF7] p-4 sm:grid-cols-2">
                    <div className="flex items-start gap-2.5">
                      <Building2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]"
                        strokeWidth={1.8}
                      />
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                          Routed Department
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                          {resultReport.department}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]"
                        strokeWidth={1.8}
                      />
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                          Pinned Location
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                          {resultReport.location}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Next Actions */}
                  <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => onNavigate('map', resultReport.id)}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#047857] px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#065F46]"
                    >
                      <MapPin className="h-4 w-4" strokeWidth={1.85} />
                      <span>View on Map</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('dashboard')}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-sm font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F8FAFC]"
                    >
                      <LayoutDashboard className="h-4 w-4 text-[#475569]" strokeWidth={1.85} />
                      <span>Dashboard</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#64748B] transition-colors duration-150 hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                    >
                      <RotateCcw className="h-4 w-4" strokeWidth={1.85} />
                      <span>New</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Upload & Intake Form */
                <form onSubmit={handleAnalyzeAndSubmit} className="space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-lg font-bold tracking-tight text-[#0F172A]">
                        Submit a Civic Report
                      </h2>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        Checked for duplicates before Gemini Vision classification.
                      </p>
                    </div>
                    <span className="rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#047857]">
                      Gemini Vision
                    </span>
                  </div>

                  {/* Drop Zone / Image Preview */}
                  {!imagePreview ? (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => fileInputRef.current?.click()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        const file = e.dataTransfer.files?.[0];
                        handleFile(file);
                      }}
                      className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all duration-150 ${
                        isDragging
                          ? 'border-[#047857] bg-[#ECFDF5]/60'
                          : 'border-[#CBD5E1] bg-[#FAFAF7]/70 hover:border-[#047857]/60 hover:bg-[#ECFDF5]/30'
                      }`}
                    >
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E5E7EB] bg-white text-[#047857] shadow-xs transition-transform duration-200 group-hover:-translate-y-0.5">
                        <UploadCloud className="h-5 w-5" strokeWidth={1.8} />
                      </div>
                      <p className="mt-3.5 text-sm font-medium text-[#0F172A]">
                        Drop a photo here, or{' '}
                        <span className="text-[#047857] underline decoration-[#047857]/40 underline-offset-4">
                          browse device
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-[#64748B]">
                        PNG, JPG or WebP · Potholes, garbage, leaks, or streetlights
                      </p>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleFile(e.target.files?.[0])}
                      />
                    </div>
                  ) : (
                    /* Image Preview + Animated Scanning Overlay */
                    <div className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#0F172A]/5">
                      <img
                        src={imagePreview}
                        alt="Uploaded civic issue preview"
                        onError={(e) => handleReportImgError(e, { id: 'preview', category: 'Other' })}
                        className={`h-52 w-full object-cover transition-all duration-300 sm:h-56 ${
                          isAnalyzing ? 'scale-[1.01] brightness-90' : ''
                        }`}
                      />

                      {!isAnalyzing && (
                        <button
                          type="button"
                          onClick={handleReset}
                          aria-label="Remove uploaded photo"
                          className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#0F172A] shadow-sm backdrop-blur-xs transition-colors hover:bg-white"
                        >
                          <X className="h-4 w-4" strokeWidth={1.85} />
                        </button>
                      )}

                      {!isAnalyzing && fileName && (
                        <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#0F172A]/75 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
                          <Layers className="h-3 w-3" strokeWidth={1.8} />
                          <span className="max-w-[200px] truncate">{fileName}</span>
                        </div>
                      )}

                      {isAnalyzing && (
                        <div className="absolute inset-0 bg-[#0F172A]/25 backdrop-blur-[1px]">
                          <div className="animate-scan-line absolute right-0 left-0 h-0.5 bg-[#10B981] shadow-[0_0_14px_3px_rgba(16,185,129,0.75)]" />
                          <div className="flex h-full flex-col items-center justify-center gap-2.5 px-4">
                            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#0F172A]/85 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md">
                              <ScanLine
                                className="h-4 w-4 animate-pulse text-[#34D399]"
                                strokeWidth={1.85}
                              />
                              <span>{scanStageText}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Visible Red Error Alert with Real Error Text & Retry Button */}
                  {analysisError && (
                    <div
                      role="alert"
                      className="flex flex-col gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#DC2626] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]"
                          strokeWidth={1.9}
                        />
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#991B1B]">
                            Image Analysis Error
                          </p>
                          <p className="leading-relaxed text-[#B91C1C]">
                            {analysisError}
                          </p>
                        </div>
                      </div>
                      {selectedFile && !isAnalyzing && (
                        <button
                          type="button"
                          onClick={runAnalysisAndSubmit}
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-[#FCA5A5] bg-white px-3 py-1.5 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#FEF2F2] sm:self-center"
                        >
                          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.85} />
                          <span>Retry</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Skeleton Shimmer preview strip while analyzing */}
                  {isAnalyzing && (
                    <div className="space-y-2 rounded-2xl border border-[#E5E7EB] bg-[#FAFAF7] p-3.5">
                      <div className="skeleton-shimmer h-3 w-2/5 rounded-full" />
                      <div className="skeleton-shimmer h-3 w-4/5 rounded-full" />
                    </div>
                  )}

                  {/* Location Field */}
                  <div>
                    <label
                      htmlFor="fmh-location"
                      className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#334155]"
                    >
                      <span>Location</span>
                      {locationHint && (
                        <span className="text-[11px] font-medium text-[#047857]">
                          {locationHint}
                        </span>
                      )}
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <div className="relative flex-1">
                        <MapPin
                          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                          strokeWidth={1.8}
                        />
                        <input
                          id="fmh-location"
                          type="text"
                          list="hyderabad-areas"
                          value={location}
                          disabled={isAnalyzing}
                          onChange={(e) => {
                            setLocation(e.target.value);
                            setDetectedCoords(null);
                          }}
                          placeholder="Enter street or area in Hyderabad"
                          className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAF7]/60 py-2.5 pr-3.5 pl-10 text-sm text-[#0F172A] transition-colors placeholder:text-[#94A3B8] focus:border-[#047857] focus:bg-white focus:outline-none disabled:opacity-60"
                        />
                        <datalist id="hyderabad-areas">
                          {HYDERABAD_AREAS.map((a) => (
                            <option key={a.name} value={a.label} />
                          ))}
                        </datalist>
                      </div>
                      <button
                        type="button"
                        disabled={locating || isAnalyzing}
                        onClick={handleUseMyLocation}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs font-medium text-[#334155] transition-colors duration-150 hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:opacity-60"
                      >
                        <Crosshair
                          className={`h-3.5 w-3.5 text-[#047857] ${
                            locating ? 'animate-spin' : ''
                          }`}
                          strokeWidth={1.85}
                        />
                        <span>{locating ? 'Locating...' : 'Use my location'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Optional Note */}
                  <div>
                    <label
                      htmlFor="fmh-note"
                      className="mb-1.5 block text-xs font-medium text-[#334155]"
                    >
                      Optional note
                    </label>
                    <div className="relative">
                      <FileText
                        className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#64748B]"
                        strokeWidth={1.8}
                      />
                      <textarea
                        id="fmh-note"
                        rows={2}
                        value={note}
                        disabled={isAnalyzing}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Nearest landmark, traffic impact, or hazard details..."
                        className="w-full resize-none rounded-xl border border-[#E5E7EB] bg-[#FAFAF7]/60 py-2.5 pr-3.5 pl-10 text-sm text-[#0F172A] transition-colors placeholder:text-[#94A3B8] focus:border-[#047857] focus:bg-white focus:outline-none disabled:opacity-60"
                      />
                    </div>
                  </div>

                  {/* Analyze & Submit */}
                  <button
                    type="submit"
                    disabled={!selectedFile || isAnalyzing}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#047857] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#065F46] disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-[#94A3B8]/60"
                  >
                    {isAnalyzing ? (
                      <>
                        <ScanLine className="h-4 w-4 animate-pulse" strokeWidth={1.85} />
                        <span>{scanStageText}</span>
                      </>
                    ) : (
                      <>
                        <span>
                          {isAuthenticated ? 'Analyze & Submit' : 'Sign in & Submit'}
                        </span>
                        <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                    {isAuthenticated ? (
                      <span>
                        Reporting as{' '}
                        <strong className="font-medium text-[#334155]">
                          {user.name}
                        </strong>{' '}
                        ({user.role === 'admin' ? 'Admin' : 'Citizen'})
                      </span>
                    ) : (
                      <span>Account required to dispatch reports</span>
                    )}
                    {!isAuthenticated && (
                      <button
                        type="button"
                        onClick={() => openAuthModal()}
                        className="font-semibold text-[#047857] hover:underline"
                      >
                        Sign in
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
