export const POINTS_PER_RUPEE = 10;

export function pointsToRupees(points = 0) {
  return (Number(points) / POINTS_PER_RUPEE).toFixed(2);
}

export function formatRupees(points = 0) {
  return `Rs ${pointsToRupees(points)}`;
}

export const LEVELS = [
  { name: 'Newcomer', minPoints: 0 },
  { name: 'Active Citizen', minPoints: 200 },
  { name: 'City Guardian', minPoints: 500 },
  { name: 'Hyderabad Hero', minPoints: 1000 },
];

export const REWARD_LADDER = [
  {
    id: 'ladder-200',
    points: 200,
    title: 'Rs 20 mobile recharge',
    shortTitle: 'Rs 20 mobile recharge',
    partner: 'Airtel / Jio / Vi',
  },
  {
    id: 'ladder-300',
    points: 300,
    title: 'Rs 50 Metro/TSRTC travel credit',
    shortTitle: 'Rs 50 Metro/TSRTC credit',
    partner: 'Hyderabad Metro & TSRTC',
  },
  {
    id: 'ladder-400',
    points: 400,
    title: 'Rs 50 food or coffee voucher',
    shortTitle: 'Rs 50 food/coffee voucher',
    partner: 'Hyderabad Partner Cafes',
  },
  {
    id: 'ladder-500',
    points: 500,
    title: 'Rs 100 cash to UPI',
    shortTitle: 'Rs 100 cash to UPI',
    partner: 'UPI Instant Payout',
  },
  {
    id: 'ladder-1000',
    points: 1000,
    title: 'Rs 250 cash to UPI or a property tax rebate coupon',
    shortTitle: 'Rs 250 UPI / Tax Rebate',
    partner: 'GHMC Citizen Desk',
  },
  {
    id: 'ladder-2000',
    points: 2000,
    title: 'Rs 500 cash to UPI plus a "Hyderabad Hero" certificate',
    shortTitle: 'Rs 500 UPI + Hero Cert',
    partner: 'GHMC Commissioner Office',
  },
];

export function getNextLadderStep(points = 0) {
  const next = REWARD_LADDER.find((step) => points < step.points) || null;
  if (!next) {
    return {
      nextStep: null,
      pointsNeeded: 0,
      progressPct: 100,
    };
  }
  const idx = REWARD_LADDER.indexOf(next);
  const prevPoints = idx > 0 ? REWARD_LADDER[idx - 1].points : 0;
  const span = Math.max(1, next.points - prevPoints);
  const gained = Math.max(0, points - prevPoints);
  const overallPct = Math.min(100, Math.round((points / next.points) * 100));

  return {
    nextStep: next,
    pointsNeeded: Math.max(0, next.points - points),
    stepProgressPct: Math.min(100, Math.round((gained / span) * 100)),
    overallPct,
  };
}

export const REWARD_CATALOG = [
  {
    id: 'mobile-20',
    title: 'Rs 20 mobile recharge',
    subtitle: 'Instant prepaid recharge pack across major Indian telecom networks',
    partner: 'Airtel / Jio / Vi',
    cost: 200,
    prefix: 'FMH-MOB20',
    icon: 'Smartphone',
    validityDays: 90,
  },
  {
    id: 'tree-plant',
    title: 'Tree planted in your name',
    subtitle: 'GHMC Urban Forestry sapling geo-tagged in Hyderabad parks',
    partner: 'GHMC Urban Forestry',
    cost: 250,
    prefix: 'FMH-TREE',
    icon: 'Trees',
    validityDays: 180,
  },
  {
    id: 'metro-credit',
    title: 'Metro/TSRTC travel credit worth Rs 50',
    subtitle: 'QR transit pass valid across Hyderabad Metro Rail & TSRTC buses',
    partner: 'Hyderabad Metro & TSRTC',
    cost: 300,
    prefix: 'FMH-MTR50',
    icon: 'TrainFront',
    validityDays: 90,
  },
  {
    id: 'food-voucher',
    title: 'Rs 50 food or coffee voucher',
    subtitle: 'Redeemable at participating Hyderabad cafes and food outlets',
    partner: 'Third Wave & Cafe Partners',
    cost: 400,
    prefix: 'FMH-CAFE',
    icon: 'Coffee',
    validityDays: 60,
  },
  {
    id: 'mobile-recharge',
    title: 'Mobile recharge Rs 100',
    subtitle: 'Prepaid top-up or postpaid bill credit across major carriers',
    partner: 'Airtel / Jio / Vi',
    cost: 500,
    prefix: 'FMH-MOB100',
    icon: 'Smartphone',
    validityDays: 90,
  },
  {
    id: 'tax-rebate',
    title: 'Property tax rebate coupon',
    subtitle: 'GHMC municipal assessment rebate on your next billing cycle',
    partner: 'GHMC Tax Desk',
    cost: 1000,
    prefix: 'FMH-TAX',
    icon: 'Receipt',
    validityDays: 180,
  },
];

export const MOCK_LEADERBOARD_USERS = [
  { id: 'mock-1', name: 'Ananya Rao', points: 1240 },
  { id: 'mock-2', name: 'Vikram Reddy', points: 960 },
  { id: 'mock-3', name: 'Sneha Kulkarni', points: 785 },
  { id: 'mock-4', name: 'Rohan Deshmukh', points: 610 },
  { id: 'mock-5', name: 'Meera Nair', points: 455 },
  { id: 'mock-6', name: 'Karthik Varma', points: 340 },
  { id: 'mock-7', name: 'Divya Menon', points: 215 },
  { id: 'mock-8', name: 'Siddharth Joshi', points: 110 },
];

export function getLevelInfo(points = 0) {
  let current = LEVELS[0];
  let next = LEVELS[1] || null;

  for (let i = 0; i < LEVELS.length; i += 1) {
    if (points >= LEVELS[i].minPoints) {
      current = LEVELS[i];
      next = LEVELS[i + 1] || null;
    }
  }

  if (!next) {
    return {
      level: current.name,
      currentMin: current.minPoints,
      nextLevel: null,
      nextMin: null,
      pointsToNext: 0,
      progressPct: 100,
    };
  }

  const span = next.minPoints - current.minPoints;
  const gained = Math.max(0, points - current.minPoints);
  const progressPct = Math.min(100, Math.round((gained / span) * 100));

  return {
    level: current.name,
    currentMin: current.minPoints,
    nextLevel: next.name,
    nextMin: next.minPoints,
    pointsToNext: Math.max(0, next.minPoints - points),
    progressPct,
  };
}

export function haversineMeters([lat1, lon1], [lat2, lon2]) {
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
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function toLocalDateKey(ts) {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isSameLocalDay(tsA, tsB) {
  return toLocalDateKey(tsA) === toLocalDateKey(tsB);
}

export function computeReportingStreak(submittedReports = [], now = Date.now()) {
  const daySet = new Set(
    submittedReports
      .filter((r) => !r.isDuplicate && (r.points ?? 0) > 0)
      .map((r) => toLocalDateKey(r.createdAt))
  );

  let streak = 0;
  const cursor = new Date(now);
  // If user hasn't reported today yet, check starting from yesterday so active streak stays visible
  if (!daySet.has(toLocalDateKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (daySet.has(toLocalDateKey(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function evaluateReportPoints({
  newReport,
  existingReports,
  rewardedHistory = [],
  streakClaimedDates = [],
  now = Date.now(),
}) {
  const confidence = Number(newReport.confidence ?? 0);
  const category = newReport.category;

  // 1. Category / confidence eligibility
  if (category === 'Other' || confidence < 60) {
    return {
      points: 0,
      baseAndSeverityPoints: 0,
      streakBonus: 0,
      streakDays: computeReportingStreak(rewardedHistory, now),
      isDuplicate: false,
      dailyLimitReached: false,
      reason:
        category === 'Other'
          ? '0 points awarded — photo was classified as "Other" rather than a tracked civic issue.'
          : `0 points awarded — Gemini confidence (${confidence}%) was below the 60% verification threshold.`,
    };
  }

  // 2. Anti-abuse: duplicate within 100m & 24h for same category
  const twentyFourHoursAgo = now - 24 * 60 * 60 * 1000;
  const duplicate = existingReports.find((existing) => {
    if (existing.id === newReport.id) return false;
    if (existing.category !== category) return false;
    if ((existing.createdAt || 0) < twentyFourHoursAgo) return false;
    if (!Array.isArray(existing.coords) || !Array.isArray(newReport.coords)) {
      return false;
    }
    return haversineMeters(existing.coords, newReport.coords) <= 100;
  });

  if (duplicate) {
    return {
      points: 0,
      baseAndSeverityPoints: 0,
      streakBonus: 0,
      streakDays: computeReportingStreak(rewardedHistory, now),
      isDuplicate: true,
      dailyLimitReached: false,
      reason: `0 points awarded — duplicate ${category} report detected within 100m of ${duplicate.id} in the last 24 hours.`,
    };
  }

  // 3. Anti-abuse: max 5 rewarded reports per day per user
  const rewardedToday = rewardedHistory.filter(
    (entry) => entry.points > 0 && isSameLocalDay(entry.createdAt, now)
  ).length;

  if (rewardedToday >= 5) {
    return {
      points: 0,
      baseAndSeverityPoints: 0,
      streakBonus: 0,
      streakDays: computeReportingStreak(rewardedHistory, now),
      isDuplicate: false,
      dailyLimitReached: true,
      reason:
        '0 points awarded — daily cap of 5 rewarded reports reached. Thank you for continuing to report!',
    };
  }

  // 4. Calculate valid report points + severity bonus
  const basePoints = 50;
  const severityBonus =
    newReport.severity === 'High'
      ? 25
      : newReport.severity === 'Medium'
      ? 10
      : 0;
  const baseAndSeverityPoints = basePoints + severityBonus;

  // 5. Streak bonus: +20 points for reporting 3 days in a row (awarded once per 3-day milestone)
  const projectedHistory = [
    ...rewardedHistory,
    { id: newReport.id, points: baseAndSeverityPoints, isDuplicate: false, createdAt: now },
  ];
  const streakDays = computeReportingStreak(projectedHistory, now);
  const todayKey = toLocalDateKey(now);
  const qualifiesForStreak =
    streakDays >= 3 &&
    streakDays % 3 === 0 &&
    !streakClaimedDates.includes(todayKey);
  const streakBonus = qualifiesForStreak ? 20 : 0;

  const total = baseAndSeverityPoints + streakBonus;
  const parts = [`+${basePoints} verified report`];
  if (severityBonus > 0) parts.push(`+${severityBonus} ${newReport.severity} severity`);
  if (streakBonus > 0) parts.push(`+${streakBonus} (${streakDays}-day streak bonus)`);

  return {
    points: total,
    baseAndSeverityPoints,
    streakBonus,
    streakDays,
    streakClaimedDateKey: qualifiesForStreak ? todayKey : null,
    isDuplicate: false,
    dailyLimitReached: false,
    reason: parts.join(' '),
  };
}

export function computeBadges(userReports = []) {
  const count = userReports.length;
  const potholeCount = userReports.filter((r) => r.category === 'Pothole').length;
  const garbageCount = userReports.filter((r) => r.category === 'Garbage').length;
  const hasNightOwl = userReports.some((r) => {
    const hour = new Date(r.createdAt).getHours();
    return hour >= 20;
  });

  return [
    {
      id: 'first-report',
      title: 'First Report',
      description: 'Submit your first civic report',
      unlocked: count >= 1,
      progress: `${Math.min(count, 1)}/1`,
      icon: 'Flag',
    },
    {
      id: 'five-reports',
      title: '5 Reports',
      description: 'File 5 civic issue reports',
      unlocked: count >= 5,
      progress: `${Math.min(count, 5)}/5`,
      icon: 'Award',
    },
    {
      id: 'pothole-hunter',
      title: 'Pothole Hunter',
      description: 'Report 3 road potholes',
      unlocked: potholeCount >= 3,
      progress: `${Math.min(potholeCount, 3)}/3`,
      icon: 'AlertTriangle',
    },
    {
      id: 'clean-city',
      title: 'Clean City',
      description: 'Report 3 garbage issues',
      unlocked: garbageCount >= 3,
      progress: `${Math.min(garbageCount, 3)}/3`,
      icon: 'Trash2',
    },
    {
      id: 'night-owl',
      title: 'Night Owl',
      description: 'Submit a report after 8 PM',
      unlocked: hasNightOwl,
      progress: hasNightOwl ? 'Unlocked' : 'After 8 PM',
      icon: 'Moon',
    },
  ];
}

export function buildLeaderboard(currentPoints = 0, currentUserName = 'GREESHMA') {
  const combined = [
    ...MOCK_LEADERBOARD_USERS.map((u) => ({
      ...u,
      isCurrentUser: false,
      level: getLevelInfo(u.points).level,
    })),
    {
      id: 'current-user',
      name: currentUserName,
      points: currentPoints,
      isCurrentUser: true,
      level: getLevelInfo(currentPoints).level,
    },
  ];

  return combined
    .sort((a, b) => b.points - a.points || (a.isCurrentUser ? -1 : 1))
    .slice(0, 10)
    .map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));
}

export function generateCouponCode(prefix = 'FMH-RWD') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

export function generateReferenceNumber() {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `FMH-UPI-${digits}`;
}

export function computeExpiryDate(days = 90, now = Date.now()) {
  const d = new Date(now + days * 24 * 60 * 60 * 1000);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(ts) {
  return new Date(ts).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
