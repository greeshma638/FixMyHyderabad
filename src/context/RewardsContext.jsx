import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  POINTS_PER_RUPEE,
  buildLeaderboard,
  computeBadges,
  computeExpiryDate,
  computeReportingStreak,
  evaluateReportPoints,
  formatDateTime,
  generateCouponCode,
  generateReferenceNumber,
  getLevelInfo,
  getNextLadderStep,
  isSameLocalDay,
  pointsToRupees,
} from '../utils/rewards';

const STORAGE_KEY = 'fmh_rewards_state_v1';
const PAUSE_DURATION_MS = 24 * 60 * 60 * 1000;

const DEFAULT_STATE = {
  points: 0,
  submittedReports: [],
  resolvedBonusIds: [],
  streakClaimedDates: [],
  redemptions: [],
  transactions: [],
  duplicateAttempts: [],
  rewardsPausedUntil: null,
  upvotedReportIds: [],
  upvoteBonusTimestamps: [],
};

function loadInitialState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    const legacyLogs = Array.isArray(parsed.activityLog) ? parsed.activityLog : [];
    const transactions = Array.isArray(parsed.transactions)
      ? parsed.transactions
      : legacyLogs.map((l) => ({
          id: l.id,
          type: (l.delta ?? 0) < 0 ? 'redeemed' : 'earned',
          title: l.title,
          detail: l.detail,
          deltaPoints: l.delta ?? 0,
          timestamp: l.timestamp,
        }));

    return {
      points: Number.isFinite(Number(parsed.points)) ? Math.max(0, Number(parsed.points)) : 0,
      submittedReports: Array.isArray(parsed.submittedReports) ? parsed.submittedReports : [],
      resolvedBonusIds: Array.isArray(parsed.resolvedBonusIds) ? parsed.resolvedBonusIds : [],
      streakClaimedDates: Array.isArray(parsed.streakClaimedDates)
        ? parsed.streakClaimedDates
        : [],
      redemptions: Array.isArray(parsed.redemptions) ? parsed.redemptions : [],
      transactions,
      duplicateAttempts: Array.isArray(parsed.duplicateAttempts)
        ? parsed.duplicateAttempts
        : [],
      rewardsPausedUntil: Number.isFinite(Number(parsed.rewardsPausedUntil))
        ? Number(parsed.rewardsPausedUntil)
        : null,
      upvotedReportIds: Array.isArray(parsed.upvotedReportIds)
        ? parsed.upvotedReportIds
        : [],
      upvoteBonusTimestamps: Array.isArray(parsed.upvoteBonusTimestamps)
        ? parsed.upvoteBonusTimestamps
        : [],
    };
  } catch {
    return DEFAULT_STATE;
  }
}

const RewardsContext = createContext(null);

export function RewardsProvider({ children }) {
  const [state, setState] = useState(loadInitialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('localStorage quota exceeded while saving rewards state:', err);
    }
  }, [state]);

  const recordDuplicateAttempt = useCallback((matchedReportId = '') => {
    const prev = stateRef.current;
    const now = Date.now();
    const nextAttempts = [now, ...prev.duplicateAttempts].slice(0, 40);
    const todayCount = nextAttempts.filter((ts) => isSameLocalDay(ts, now)).length;
    const shouldPause = todayCount >= 3;
    const nextPausedUntil = shouldPause
      ? Math.max(prev.rewardsPausedUntil || 0, now + PAUSE_DURATION_MS)
      : prev.rewardsPausedUntil;

    const txEntry = {
      id: `tx-dup-${now}`,
      type: 'earned',
      title: matchedReportId
        ? `Duplicate attempt blocked (${matchedReportId})`
        : 'Duplicate attempt blocked',
      detail: shouldPause
        ? '3 duplicate attempts today — rewards paused for 24 hours'
        : `Duplicate attempt ${todayCount}/3 today · 0 pts`,
      deltaPoints: 0,
      timestamp: now,
    };

    const nextState = {
      ...prev,
      duplicateAttempts: nextAttempts,
      rewardsPausedUntil: nextPausedUntil,
      transactions: [txEntry, ...prev.transactions].slice(0, 50),
    };
    stateRef.current = nextState;
    setState(nextState);

    return {
      todayCount,
      isPaused: Boolean(nextPausedUntil && now < nextPausedUntil),
      pausedUntil: nextPausedUntil,
    };
  }, []);

  const supportExistingReport = useCallback((report, currentUser = null) => {
    const prev = stateRef.current;
    if (!report?.id) return { alreadySupported: false, pointsAwarded: 0 };
    if (prev.upvotedReportIds.includes(report.id)) {
      return {
        alreadySupported: true,
        pointsAwarded: 0,
        message: 'You already supported this report.',
      };
    }

    const now = Date.now();
    const todayUpvotesAwarded = prev.upvoteBonusTimestamps.filter((ts) =>
      isSameLocalDay(ts, now)
    ).length;

    const isPaused = Boolean(prev.rewardsPausedUntil && now < prev.rewardsPausedUntil);
    const canAwardUpvotePoints = !isPaused && todayUpvotesAwarded < 3;
    const reporterIsCurrentUser =
      prev.submittedReports.some((r) => r.id === report.id) ||
      (currentUser?.id && report.userId === currentUser.id) ||
      report.reporterName === 'GREESHMA';

    const pointsToWallet = canAwardUpvotePoints && reporterIsCurrentUser ? 5 : 0;
    const pointsToReporter = canAwardUpvotePoints ? 5 : 0;

    const nextTransactions = [...prev.transactions];
    if (pointsToWallet > 0) {
      nextTransactions.unshift({
        id: `tx-upv-${now}-${report.id}`,
        type: 'earned',
        title: `Community upvote on ${report.id}`,
        detail: `Upvote bonus (${todayUpvotesAwarded + 1}/3 today)`,
        deltaPoints: 5,
        timestamp: now,
      });
    }

    const nextState = {
      ...prev,
      points: prev.points + pointsToWallet,
      upvotedReportIds: [...prev.upvotedReportIds, report.id],
      upvoteBonusTimestamps: canAwardUpvotePoints
        ? [...prev.upvoteBonusTimestamps, now]
        : prev.upvoteBonusTimestamps,
      transactions: nextTransactions.slice(0, 50),
    };
    stateRef.current = nextState;
    setState(nextState);

    return {
      alreadySupported: false,
      pointsAwarded: pointsToReporter,
      pointsToWallet,
      capReached: todayUpvotesAwarded >= 3,
      message: isPaused
        ? 'Report upvoted (+1). Reward points are paused for 24h.'
        : canAwardUpvotePoints
        ? `Report upvoted (+1). +5 pts credited to ${
            reporterIsCurrentUser ? 'your wallet' : report.reporterName || 'the original reporter'
          } (${todayUpvotesAwarded + 1}/3 today).`
        : 'Report upvoted (+1). Daily limit of 3 upvote point bonuses reached.',
    };
  }, []);

  const awardForSubmission = useCallback((newReport, existingReports = []) => {
    const prev = stateRef.current;
    const now = Date.now();
    const isPaused = Boolean(prev.rewardsPausedUntil && now < prev.rewardsPausedUntil);

    const outcome = isPaused
      ? {
          points: 0,
          baseAndSeverityPoints: 0,
          streakBonus: 0,
          streakDays: computeReportingStreak(prev.submittedReports, now),
          streakClaimedDateKey: null,
          isDuplicate: false,
          dailyLimitReached: false,
          isPaused: true,
          reason: `0 points awarded — rewards are paused until ${formatDateTime(
            prev.rewardsPausedUntil
          )} due to 3 duplicate attempts in one day.`,
        }
      : {
          ...evaluateReportPoints({
            newReport,
            existingReports,
            rewardedHistory: prev.submittedReports,
            streakClaimedDates: prev.streakClaimedDates,
            now,
          }),
          isPaused: false,
        };

    const record = {
      id: newReport.id,
      category: newReport.category,
      severity: newReport.severity,
      confidence: newReport.confidence ?? null,
      coords: newReport.coords,
      imageHash: newReport.imageHash || null,
      dHash: newReport.dHash || null,
      createdAt: newReport.createdAt || now,
      points: outcome.points,
      isDuplicate: outcome.isDuplicate,
    };

    const newTransactions = [...prev.transactions];
    if (outcome.baseAndSeverityPoints > 0) {
      newTransactions.unshift({
        id: `tx-sub-${now}-${newReport.id}`,
        type: 'earned',
        title: `Report ${newReport.id} verified (${newReport.category})`,
        detail: `${newReport.severity} severity`,
        deltaPoints: outcome.baseAndSeverityPoints,
        timestamp: now,
      });
    } else {
      newTransactions.unshift({
        id: `tx-sub-${now}-${newReport.id}`,
        type: 'earned',
        title: `Report ${newReport.id} submitted`,
        detail: outcome.reason,
        deltaPoints: 0,
        timestamp: now,
      });
    }

    if (outcome.streakBonus > 0) {
      newTransactions.unshift({
        id: `tx-streak-${now}-${newReport.id}`,
        type: 'earned',
        title: `${outcome.streakDays}-day reporting streak bonus`,
        detail: '3 consecutive days reporting reward',
        deltaPoints: outcome.streakBonus,
        timestamp: now + 1,
      });
    }

    const nextStreakClaimed = outcome.streakClaimedDateKey
      ? [...prev.streakClaimedDates, outcome.streakClaimedDateKey]
      : prev.streakClaimedDates;

    const nextState = {
      ...prev,
      points: prev.points + outcome.points,
      submittedReports: [record, ...prev.submittedReports],
      streakClaimedDates: nextStreakClaimed,
      transactions: newTransactions.slice(0, 50),
    };
    stateRef.current = nextState;
    setState(nextState);

    return outcome;
  }, []);

  const awardForResolution = useCallback((report, currentUser = null) => {
    if (!report?.id) return 0;
    const prev = stateRef.current;
    const now = Date.now();
    if (prev.rewardsPausedUntil && now < prev.rewardsPausedUntil) {
      return 0;
    }
    if (prev.resolvedBonusIds.includes(report.id)) {
      return 0;
    }

    const isOwnedByUser =
      prev.submittedReports.some((r) => r.id === report.id) ||
      (currentUser?.id && report.userId === currentUser.id) ||
      report.reporterName === 'GREESHMA';

    if (!isOwnedByUser) {
      return 0;
    }

    const txEntry = {
      id: `tx-res-${now}-${report.id}`,
      type: 'earned',
      title: `Report ${report.id} resolved`,
      detail: 'Municipal resolution bonus',
      deltaPoints: 100,
      timestamp: now,
    };

    const nextState = {
      ...prev,
      points: prev.points + 100,
      resolvedBonusIds: [...prev.resolvedBonusIds, report.id],
      transactions: [txEntry, ...prev.transactions].slice(0, 50),
    };
    stateRef.current = nextState;
    setState(nextState);

    return 100;
  }, []);

  const redeemReward = useCallback((reward) => {
    if (!reward) return null;
    const prev = stateRef.current;
    if (prev.points < reward.cost) return null;

    const now = Date.now();
    const couponCode = generateCouponCode(reward.prefix);
    const expiryDate = computeExpiryDate(reward.validityDays || 90, now);

    const createdRedemption = {
      id: `red-${now}`,
      rewardId: reward.id,
      title: reward.title,
      partner: reward.partner || 'GHMC Rewards Partner',
      cost: reward.cost,
      couponCode,
      expiryDate,
      redeemedAt: now,
    };

    const txEntry = {
      id: `tx-red-${now}`,
      type: 'redeemed',
      title: `Redeemed ${reward.title}`,
      detail: `${createdRedemption.partner} · ${couponCode}`,
      deltaPoints: -reward.cost,
      timestamp: now,
    };

    const nextState = {
      ...prev,
      points: prev.points - reward.cost,
      redemptions: [createdRedemption, ...prev.redemptions],
      transactions: [txEntry, ...prev.transactions].slice(0, 50),
    };
    stateRef.current = nextState;
    setState(nextState);

    return createdRedemption;
  }, []);

  const withdrawToUpi = useCallback(({ upiId, amountRupees }) => {
    const prev = stateRef.current;
    const cleanUpi = String(upiId || '').trim();
    const amount = Number(amountRupees);

    if (!cleanUpi || !cleanUpi.includes('@')) {
      throw new Error('Please enter a valid UPI ID (e.g. greeshma@oksbi).');
    }
    if (!Number.isFinite(amount) || amount < 50) {
      throw new Error('Minimum UPI withdrawal is Rs 50 (500 points).');
    }

    const pointsCost = Math.round(amount * POINTS_PER_RUPEE);
    if (prev.points < pointsCost) {
      throw new Error(
        `Insufficient balance. You need ${pointsCost} pts for Rs ${amount.toFixed(2)}.`
      );
    }

    const now = Date.now();
    const referenceNumber = generateReferenceNumber();
    const withdrawal = {
      referenceNumber,
      upiId: cleanUpi,
      amountRupees: amount,
      pointsDeducted: pointsCost,
      statusText: 'Processing in 24 hours',
      timestamp: now,
    };

    const txEntry = {
      id: `tx-upi-${now}`,
      type: 'withdrawn',
      title: `UPI Withdrawal to ${cleanUpi}`,
      detail: `Ref ${referenceNumber} · Processing in 24 hours`,
      deltaPoints: -pointsCost,
      timestamp: now,
    };

    const nextState = {
      ...prev,
      points: prev.points - pointsCost,
      transactions: [txEntry, ...prev.transactions].slice(0, 50),
    };
    stateRef.current = nextState;
    setState(nextState);

    return withdrawal;
  }, []);

  const levelInfo = useMemo(() => getLevelInfo(state.points), [state.points]);
  const nextLadderInfo = useMemo(() => getNextLadderStep(state.points), [state.points]);
  const rupeeBalance = useMemo(() => pointsToRupees(state.points), [state.points]);

  const badges = useMemo(
    () => computeBadges(state.submittedReports),
    [state.submittedReports]
  );

  const streakDays = useMemo(
    () => computeReportingStreak(state.submittedReports),
    [state.submittedReports]
  );

  const leaderboard = useMemo(
    () => buildLeaderboard(state.points, 'GREESHMA'),
    [state.points]
  );

  const rewardedTodayCount = useMemo(() => {
    const now = Date.now();
    return state.submittedReports.filter(
      (r) => r.points > 0 && isSameLocalDay(r.createdAt, now)
    ).length;
  }, [state.submittedReports]);

  const duplicateAttemptsToday = useMemo(() => {
    const now = Date.now();
    return state.duplicateAttempts.filter((ts) => isSameLocalDay(ts, now)).length;
  }, [state.duplicateAttempts]);

  const isRewardsPaused = Boolean(
    state.rewardsPausedUntil && Date.now() < state.rewardsPausedUntil
  );

  const value = {
    points: state.points,
    rupeeBalance,
    submittedReports: state.submittedReports,
    redemptions: state.redemptions,
    transactions: state.transactions,
    upvotedReportIds: state.upvotedReportIds,
    rewardsPausedUntil: state.rewardsPausedUntil,
    isRewardsPaused,
    duplicateAttemptsToday,
    levelInfo,
    nextLadderInfo,
    badges,
    streakDays,
    leaderboard,
    rewardedTodayCount,
    recordDuplicateAttempt,
    supportExistingReport,
    awardForSubmission,
    awardForResolution,
    redeemReward,
    withdrawToUpi,
  };

  return <RewardsContext.Provider value={value}>{children}</RewardsContext.Provider>;
}

export function useRewards() {
  const ctx = useContext(RewardsContext);
  if (!ctx) {
    throw new Error('useRewards must be used inside RewardsProvider');
  }
  return ctx;
}
