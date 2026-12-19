import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Award,
  Check,
  CheckCircle2,
  Coffee,
  Copy,
  Flame,
  Flag,
  IndianRupee,
  Lock,
  Moon,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrainFront,
  Trash2,
  Trees,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { useRewards } from '../context/RewardsContext';
import {
  LEVELS,
  POINTS_PER_RUPEE,
  REWARD_CATALOG,
  REWARD_LADDER,
  formatDateTime,
  pointsToRupees,
} from '../utils/rewards';

const BADGE_ICONS = {
  Flag,
  Award,
  AlertTriangle,
  Trash2,
  Moon,
};

const REWARD_ICONS = {
  Trees,
  TrainFront,
  Coffee,
  Smartphone,
  Receipt,
};

function AnimatedPoints({ value, duration = 600 }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    let frameId;
    const startVal = display;
    const startTime = performance.now();

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (value - startVal) * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration]);

  return <span>{display.toLocaleString('en-IN')}</span>;
}

export default function RewardsView() {
  const {
    points,
    rupeeBalance,
    redemptions,
    transactions,
    levelInfo,
    nextLadderInfo,
    badges,
    streakDays,
    leaderboard,
    rewardedTodayCount,
    isRewardsPaused,
    rewardsPausedUntil,
    duplicateAttemptsToday,
    redeemReward,
    withdrawToUpi,
  } = useRewards();

  const [redeemSuccess, setRedeemSuccess] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [upiId, setUpiId] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('50');
  const [upiError, setUpiError] = useState('');
  const [upiSuccess, setUpiSuccess] = useState(null);
  const [txFilter, setTxFilter] = useState('all');

  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const maxWithdrawableRupees = Math.floor(points / POINTS_PER_RUPEE);

  const filteredTransactions =
    txFilter === 'all'
      ? transactions
      : transactions.filter((t) => t.type === txFilter);

  const handleRedeem = (reward) => {
    if (points < reward.cost) return;
    const result = redeemReward(reward);
    if (result) {
      setCopiedCode(false);
      setRedeemSuccess(result);
    }
  };

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const openUpiModal = () => {
    setUpiError('');
    setUpiSuccess(null);
    setWithdrawAmount(String(Math.max(50, Math.min(100, maxWithdrawableRupees || 50))));
    setUpiModalOpen(true);
  };

  const handleWithdrawSubmit = (e) => {
    e.preventDefault();
    setUpiError('');
    try {
      const result = withdrawToUpi({
        upiId,
        amountRupees: Number(withdrawAmount),
      });
      setUpiSuccess(result);
      setUpiId('');
    } catch (err) {
      setUpiError(err?.message || 'Unable to process withdrawal.');
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Page Title */}
      <div className="animate-fade-up flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
            Civic Impact Program · 10 pts = Rs 1
          </p>
          <h1 className="font-display mt-1.5 text-3xl font-extrabold tracking-[-0.03em] text-[#0F172A] sm:text-4xl">
            Citizen Rewards &amp; Wallet
          </h1>
          <p className="mt-1.5 text-sm text-[#475569]">
            Turn verified Hyderabad civic reports into real UPI payouts, Metro credits, and partner vouchers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-semibold text-[#B45309]">
            <Flame className="h-3.5 w-3.5 text-[#F59E0B]" strokeWidth={1.9} />
            <span>{streakDays}-day streak (+20 pts at 3d)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#475569]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" strokeWidth={1.85} />
            <span>Today: {rewardedTodayCount} / 5 rewarded</span>
          </span>
        </div>
      </div>

      {isRewardsPaused && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3.5 text-xs text-[#991B1B]"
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
              Point awards are paused until {formatDateTime(rewardsPausedUntil)}. Existing wallet balances remain spendable.
            </p>
          </div>
        </div>
      )}

      {/* Header Card: Points + Rupee Value, Level, Progress Bar */}
      <div className="animate-fade-up-delay-1 mt-8 rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_10px_28px_rgba(15,23,42,0.03)] sm:p-8">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#047857]">
                <Award className="h-3.5 w-3.5" strokeWidth={1.85} />
                <span>{levelInfo.level}</span>
              </span>
              <span className="rounded-full border border-[#E5E7EB] bg-[#FAFAF7] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A]">
                GREESHMA
              </span>
              <span className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#64748B]">
                10 pts = Rs 1
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-3">
              <span className="font-display text-4xl font-extrabold tracking-tight text-[#0F172A] sm:text-5xl">
                <AnimatedPoints value={points} />
              </span>
              <span className="text-sm font-semibold text-[#64748B]">pts</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-3 py-1 text-sm font-bold text-[#047857]">
                = Rs {rupeeBalance}
              </span>
            </div>

            <p className="mt-2 text-xs text-[#64748B]">
              +50 verified report · +25 High / +10 Medium · +20 3-day streak · +100 resolved
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
              <span className="text-[#0F172A]">
                {levelInfo.nextLevel ? (
                  <>
                    <strong className="font-semibold text-[#047857]">
                      {levelInfo.pointsToNext} pts (Rs {pointsToRupees(levelInfo.pointsToNext)})
                    </strong>{' '}
                    to reach {levelInfo.nextLevel}
                  </>
                ) : (
                  <span className="font-semibold text-[#047857]">
                    Top tier unlocked — Hyderabad Hero
                  </span>
                )}
              </span>
              <span className="font-mono text-[#64748B]">{levelInfo.progressPct}%</span>
            </div>

            <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
              <div
                className="h-full rounded-full bg-[#047857] transition-all duration-500 ease-out"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {LEVELS.map((tier) => {
                const reached = points >= tier.minPoints;
                return (
                  <div
                    key={tier.name}
                    className={`rounded-xl border px-3 py-2 text-xs transition-colors ${
                      reached
                        ? 'border-[#A7F3D0] bg-[#ECFDF5]/60 text-[#047857]'
                        : 'border-[#E5E7EB] bg-[#FAFAF7] text-[#64748B]'
                    }`}
                  >
                    <p className="font-semibold">{tier.name}</p>
                    <p className="mt-0.5 text-[11px] opacity-80">
                      {tier.minPoints} pts · Rs {pointsToRupees(tier.minPoints)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Wallet Card + Transaction History */}
      <div className="animate-fade-up-delay-2 mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Wallet Card */}
        <div className="flex flex-col justify-between rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#047857]">
                  <Wallet className="h-4 w-4" strokeWidth={1.85} />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold tracking-tight text-[#0F172A]">
                    Civic Wallet
                  </h2>
                  <p className="text-[11px] text-[#64748B]">
                    Demo mode: payouts are simulated
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[10px] font-semibold text-[#B45309]">
                Min Rs 50
              </span>
            </div>

            <div className="mt-5 rounded-2xl border border-[#E5E7EB] bg-[#FAFAF7] p-5">
              <p className="text-xs font-medium text-[#64748B]">Available Balance</p>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-display text-3xl font-extrabold text-[#0F172A]">
                  Rs {rupeeBalance}
                </span>
                <span className="text-xs font-semibold text-[#047857]">
                  ({points.toLocaleString('en-IN')} pts)
                </span>
              </div>
              <p className="mt-2 text-xs text-[#64748B]">
                {maxWithdrawableRupees >= 50
                  ? `Eligible to withdraw up to Rs ${maxWithdrawableRupees} via UPI.`
                  : `Earn ${Math.max(0, 500 - points)} more pts (Rs ${pointsToRupees(
                      Math.max(0, 500 - points)
                    )}) to unlock minimum Rs 50 UPI withdrawal.`}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={openUpiModal}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#047857] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#065F46]"
            >
              <IndianRupee className="h-4 w-4" strokeWidth={1.9} />
              <span>Withdraw to UPI</span>
            </button>
            <p className="text-center text-[11px] font-medium text-[#64748B]">
              Demo mode: payouts are simulated · 10 points = Rs 1
            </p>
          </div>
        </div>

        {/* Transaction History */}
        <div className="rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-7">
          <div className="flex flex-col justify-between gap-3 border-b border-[#E5E7EB] pb-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-base font-bold tracking-tight text-[#0F172A]">
                Transaction History
              </h2>
              <p className="text-xs text-[#64748B]">
                Earned, redeemed, and withdrawn activity
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'earned', label: 'Earned' },
                { id: 'redeemed', label: 'Redeemed' },
                { id: 'withdrawn', label: 'Withdrawn' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTxFilter(tab.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    txFilter === tab.id
                      ? 'bg-[#0F172A] text-white'
                      : 'border border-[#E5E7EB] bg-[#FAFAF7] text-[#475569] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#64748B]">
              No {txFilter === 'all' ? '' : `${txFilter} `}transactions yet. Submit a verified report to start earning!
            </p>
          ) : (
            <div className="mt-2 max-h-64 divide-y divide-[#F1F5F9] overflow-y-auto pr-1">
              {filteredTransactions.map((tx) => {
                const isCredit = tx.deltaPoints >= 0;
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          isCredit
                            ? 'bg-[#ECFDF5] text-[#047857]'
                            : tx.type === 'withdrawn'
                            ? 'bg-[#FFFBEB] text-[#B45309]'
                            : 'bg-[#F1F5F9] text-[#334155]'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-4 w-4" strokeWidth={1.85} />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" strokeWidth={1.85} />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#0F172A] sm:text-sm">
                          {tx.title}
                        </p>
                        <p className="truncate text-[11px] text-[#64748B]">
                          {tx.detail} · {formatDateTime(tx.timestamp)}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`font-display text-xs font-bold sm:text-sm ${
                          isCredit ? 'text-[#047857]' : 'text-[#0F172A]'
                        }`}
                      >
                        {isCredit ? '+' : ''}
                        {tx.deltaPoints} pts
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {isCredit ? '+' : '-'}Rs {pointsToRupees(Math.abs(tx.deltaPoints))}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Visual Reward Ladder Step Path */}
      <div className="mt-6 rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:p-7">
        <div className="flex flex-col justify-between gap-3 border-b border-[#E5E7EB] pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-[#0F172A]">
              Reward Ladder
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {nextLadderInfo.nextStep
                ? `You need ${nextLadderInfo.pointsNeeded} more points to unlock ${nextLadderInfo.nextStep.title}`
                : 'All Reward Ladder milestones unlocked!'}
            </p>
          </div>
          {nextLadderInfo.nextStep && (
            <span className="self-start rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#047857] sm:self-auto">
              Next: {nextLadderInfo.nextStep.points} pts (Rs{' '}
              {pointsToRupees(nextLadderInfo.nextStep.points)})
            </span>
          )}
        </div>

        {/* Ladder Progress Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
            <span>
              {nextLadderInfo.nextStep
                ? `You need ${nextLadderInfo.pointsNeeded} more points to unlock ${nextLadderInfo.nextStep.shortTitle}`
                : 'Hyderabad Hero milestone achieved'}
            </span>
            <span className="font-mono text-[#047857]">
              {nextLadderInfo.nextStep
                ? `${points} / ${nextLadderInfo.nextStep.points} pts`
                : `${points} pts`}
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
            <div
              className="h-full rounded-full bg-[#047857] transition-all duration-500"
              style={{
                width: `${
                  nextLadderInfo.nextStep ? nextLadderInfo.overallPct : 100
                }%`,
              }}
            />
          </div>
        </div>

        {/* Visual Step Path */}
        <div className="relative mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {REWARD_LADDER.map((step, index) => {
            const unlocked = points >= step.points;
            const isNext = nextLadderInfo.nextStep?.id === step.id;

            return (
              <div
                key={step.id}
                className={`relative flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                  unlocked
                    ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                    : isNext
                    ? 'border-[#F59E0B] bg-[#FFFBEB]/55'
                    : 'border-[#E5E7EB] bg-[#FAFAF7] opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-bold ${
                        unlocked
                          ? 'bg-[#047857] text-white'
                          : isNext
                          ? 'bg-[#F59E0B] text-white'
                          : 'bg-[#E2E8F0] text-[#64748B]'
                      }`}
                    >
                      {unlocked ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        unlocked
                          ? 'bg-white text-[#047857]'
                          : 'bg-white text-[#64748B]'
                      }`}
                    >
                      {unlocked ? (
                        <span>Unlocked</span>
                      ) : (
                        <>
                          <Lock className="h-2.5 w-2.5" strokeWidth={2} />
                          <span>Locked</span>
                        </>
                      )}
                    </span>
                  </div>

                  <p className="font-display mt-3 text-base font-extrabold text-[#0F172A]">
                    {step.points} pts
                  </p>
                  <p className="mt-1 text-xs font-medium leading-snug text-[#334155]">
                    {step.title}
                  </p>
                </div>

                <p className="mt-3 border-t border-[#E5E7EB]/70 pt-2 text-[11px] font-medium text-[#64748B]">
                  {step.partner}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Badges Section */}
      <div className="mt-6 rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-[#0F172A]">
              Citizen Badges
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Unlock milestones automatically as your verified reports help Hyderabad
            </p>
          </div>
          <span className="rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#047857]">
            {unlockedCount} / {badges.length} unlocked
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {badges.map((badge) => {
            const Icon = BADGE_ICONS[badge.icon] || Award;
            return (
              <div
                key={badge.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-all duration-150 ${
                  badge.unlocked
                    ? 'border-[#A7F3D0] bg-[#ECFDF5]/45'
                    : 'border-[#E5E7EB] bg-[#FAFAF7] opacity-60 grayscale'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                        badge.unlocked
                          ? 'bg-[#047857] text-white'
                          : 'bg-[#E2E8F0] text-[#64748B]'
                      }`}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.85} />
                    </span>
                    {badge.unlocked ? (
                      <CheckCircle2
                        className="h-4 w-4 text-[#047857]"
                        strokeWidth={2}
                      />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-[#94A3B8]" strokeWidth={1.85} />
                    )}
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-[#0F172A]">
                    {badge.title}
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
                    {badge.description}
                  </p>
                </div>

                <div className="mt-3 border-t border-[#E5E7EB]/70 pt-2.5 text-[11px] font-semibold">
                  <span className={badge.unlocked ? 'text-[#047857]' : 'text-[#64748B]'}>
                    {badge.unlocked ? 'Unlocked' : `Progress: ${badge.progress}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Leaderboard + Redeem Vouchers & My Redemptions */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Leaderboard */}
        <div className="rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#D97706]">
                <Trophy className="h-4 w-4" strokeWidth={1.85} />
              </span>
              <div>
                <h2 className="font-display text-base font-bold tracking-tight text-[#0F172A]">
                  Hyderabad Leaderboard
                </h2>
                <p className="text-xs text-[#64748B]">Top 10 civic contributors</p>
              </div>
            </div>
          </div>

          <div className="mt-3 divide-y divide-[#F1F5F9]">
            {leaderboard.map((entry) => (
              <div
                key={entry.id}
                className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors ${
                  entry.isCurrentUser
                    ? 'my-1 border border-[#A7F3D0] bg-[#ECFDF5]'
                    : 'hover:bg-[#FAFAF7]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                      entry.rank === 1
                        ? 'bg-[#FFFBEB] text-[#B45309]'
                        : entry.rank <= 3
                        ? 'bg-[#ECFDF5] text-[#047857]'
                        : 'bg-[#F1F5F9] text-[#475569]'
                    }`}
                  >
                    #{entry.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">
                        {entry.name}
                      </p>
                      {entry.isCurrentUser && (
                        <span className="rounded-full bg-[#047857] px-2 py-0.2 text-[10px] font-semibold text-white">
                          You
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#64748B]">{entry.level}</p>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="font-display text-sm font-bold text-[#0F172A]">
                    {entry.points.toLocaleString('en-IN')}{' '}
                    <span className="text-[11px] font-medium text-[#64748B]">pts</span>
                  </p>
                  <p className="text-[10px] font-medium text-[#047857]">
                    Rs {pointsToRupees(entry.points)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Redeem Section + My Redemptions with QR codes */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-4">
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight text-[#0F172A]">
                  Redeem Discount Coupons &amp; Vouchers
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Available balance:{' '}
                  <strong className="font-semibold text-[#047857]">
                    {points.toLocaleString('en-IN')} pts (Rs {rupeeBalance})
                  </strong>
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {REWARD_CATALOG.map((reward) => {
                const Icon = REWARD_ICONS[reward.icon] || Award;
                const canAfford = points >= reward.cost;

                return (
                  <div
                    key={reward.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-[#FAFAF7]/70 p-4 transition-all duration-150 hover:border-[#CBD5E1] hover:bg-white"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#047857]">
                          <Icon className="h-4 w-4" strokeWidth={1.85} />
                        </span>
                        <span className="rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-semibold text-[#B45309]">
                          {reward.cost} pts · Rs {pointsToRupees(reward.cost)}
                        </span>
                      </div>
                      <h3 className="mt-3 text-sm font-semibold text-[#0F172A]">
                        {reward.title}
                      </h3>
                      <p className="mt-0.5 text-[11px] font-medium text-[#047857]">
                        {reward.partner}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                        {reward.subtitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => handleRedeem(reward)}
                      className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#047857] px-4 py-2 text-xs font-semibold text-white transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#065F46] disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#94A3B8]"
                    >
                      <span>{canAfford ? 'Redeem' : `Need ${reward.cost - points} more pts`}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* My Redemptions List with Partner, Expiry & QR Code */}
          <div className="rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
              <div>
                <h2 className="font-display text-base font-bold tracking-tight text-[#0F172A]">
                  My Redemptions
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Active discount coupons, partner info, expiry dates, and scannable QR codes
                </p>
              </div>
              <span className="rounded-full border border-[#E5E7EB] bg-[#FAFAF7] px-2.5 py-0.5 text-xs font-semibold text-[#334155]">
                {redemptions.length}
              </span>
            </div>

            {redemptions.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#64748B]">
                No coupons redeemed yet. Earn points by reporting verified civic issues!
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {redemptions.map((item) => {
                  const qrPayload = JSON.stringify({
                    code: item.couponCode,
                    partner: item.partner || 'GHMC Partner',
                    title: item.title,
                    expires: item.expiryDate || 'Valid 90 days',
                  });

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5E7EB] bg-[#FAFAF7]/70 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-4">
                        <div className="shrink-0 rounded-xl border border-[#E5E7EB] bg-white p-2">
                          <QRCodeSVG
                            value={qrPayload}
                            size={68}
                            fgColor="#0F172A"
                            bgColor="#FFFFFF"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0F172A]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-[#047857]">
                            {item.partner || 'GHMC Rewards Partner'}
                          </p>
                          <p className="mt-1 text-[11px] text-[#64748B]">
                            Expires: {item.expiryDate || 'Valid 90 days'} · -{item.cost} pts (Rs{' '}
                            {pointsToRupees(item.cost)})
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-center">
                        <span className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 font-mono text-xs font-semibold text-[#047857]">
                          {item.couponCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(item.couponCode)}
                          aria-label={`Copy code ${item.couponCode}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                        >
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.85} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Redemption Success Modal with QR Code */}
      {redeemSuccess && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="redeem-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRedeemSuccess(null);
          }}
        >
          <div className="animate-fade-up w-full max-w-md rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,0.16)] sm:p-7">
            <div className="flex items-start justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#047857]">
                <Sparkles className="h-5 w-5" strokeWidth={1.85} />
              </span>
              <button
                type="button"
                onClick={() => setRedeemSuccess(null)}
                aria-label="Close redemption modal"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" strokeWidth={1.85} />
              </button>
            </div>

            <h3
              id="redeem-modal-title"
              className="font-display mt-4 text-xl font-bold tracking-tight text-[#0F172A]"
            >
              Voucher Unlocked
            </h3>
            <p className="mt-1 text-sm font-medium text-[#334155]">
              {redeemSuccess.title}
            </p>
            <p className="text-xs font-medium text-[#047857]">
              Partner: {redeemSuccess.partner} · Expires {redeemSuccess.expiryDate}
            </p>

            <div className="mt-5 flex flex-col items-center rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5]/55 p-4 text-center">
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-2.5 shadow-xs">
                <QRCodeSVG
                  value={JSON.stringify({
                    code: redeemSuccess.couponCode,
                    partner: redeemSuccess.partner,
                    title: redeemSuccess.title,
                    expires: redeemSuccess.expiryDate,
                  })}
                  size={104}
                  fgColor="#0F172A"
                  bgColor="#FFFFFF"
                />
              </div>
              <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-[#047857]">
                Coupon Code
              </p>
              <p className="mt-0.5 font-mono text-lg font-bold tracking-wider text-[#0F172A]">
                {redeemSuccess.couponCode}
              </p>
              <button
                type="button"
                onClick={() => handleCopyCode(redeemSuccess.couponCode)}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-[#A7F3D0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#047857] transition-colors hover:bg-[#ECFDF5]"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.85} />
                    <span>Copy code</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-[#64748B]">
              <span>Deducted: -{redeemSuccess.cost} pts</span>
              <span>
                Remaining: {points.toLocaleString('en-IN')} pts (Rs {rupeeBalance})
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRedeemSuccess(null)}
              className="mt-5 w-full rounded-xl bg-[#047857] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#065F46]"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Withdraw to UPI Modal */}
      {upiModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upi-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setUpiModalOpen(false);
          }}
        >
          <div className="animate-fade-up w-full max-w-md rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,0.16)] sm:p-7">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#047857]">
                  <IndianRupee className="h-5 w-5" strokeWidth={1.85} />
                </span>
                <div>
                  <h3
                    id="upi-modal-title"
                    className="font-display text-lg font-bold tracking-tight text-[#0F172A]"
                  >
                    Withdraw to UPI
                  </h3>
                  <p className="text-[11px] font-medium text-[#B45309]">
                    Demo mode: payouts are simulated
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUpiModalOpen(false)}
                aria-label="Close UPI withdrawal modal"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" strokeWidth={1.85} />
              </button>
            </div>

            {upiSuccess ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5]/65 p-5 text-center">
                  <CheckCircle2
                    className="mx-auto h-9 w-9 text-[#047857]"
                    strokeWidth={1.85}
                  />
                  <p className="font-display mt-3 text-lg font-bold text-[#0F172A]">
                    Rs {upiSuccess.amountRupees.toFixed(2)} Initiated
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#047857]">
                    {upiSuccess.statusText}
                  </p>
                  <div className="mt-4 rounded-xl border border-[#A7F3D0] bg-white px-3 py-2 text-xs">
                    <p className="text-[#64748B]">Reference Number</p>
                    <p className="mt-0.5 font-mono font-bold text-[#0F172A]">
                      {upiSuccess.referenceNumber}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span>UPI ID: {upiSuccess.upiId}</span>
                  <span>Deducted: -{upiSuccess.pointsDeducted} pts</span>
                </div>

                <button
                  type="button"
                  onClick={() => setUpiModalOpen(false)}
                  className="w-full rounded-xl bg-[#047857] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#065F46]"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleWithdrawSubmit} className="mt-5 space-y-4">
                <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAF7] px-3.5 py-2.5 text-xs text-[#475569]">
                  Available:{' '}
                  <strong className="font-semibold text-[#0F172A]">
                    Rs {rupeeBalance} ({points} pts)
                  </strong>{' '}
                  · Minimum withdrawal: Rs 50
                </div>

                <div>
                  <label
                    htmlFor="upi-id-input"
                    className="mb-1.5 block text-xs font-medium text-[#334155]"
                  >
                    UPI ID
                  </label>
                  <input
                    id="upi-id-input"
                    type="text"
                    required
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="greeshma@oksbi"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAF7]/60 px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#047857] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="upi-amount-input"
                    className="mb-1.5 block text-xs font-medium text-[#334155]"
                  >
                    Amount (Rs)
                  </label>
                  <div className="mb-2 flex gap-2">
                    {[50, 100, 200, 500].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        disabled={maxWithdrawableRupees < amt}
                        onClick={() => setWithdrawAmount(String(amt))}
                        className={`flex-1 rounded-xl border py-1.5 text-xs font-semibold transition-colors ${
                          Number(withdrawAmount) === amt
                            ? 'border-[#047857] bg-[#ECFDF5] text-[#047857]'
                            : 'border-[#E5E7EB] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                        } disabled:cursor-not-allowed disabled:opacity-45`}
                      >
                        Rs {amt}
                      </button>
                    ))}
                  </div>
                  <input
                    id="upi-amount-input"
                    type="number"
                    min={50}
                    step={1}
                    required
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAF7]/60 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#047857] focus:bg-white focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Points to deduct:{' '}
                    <strong className="font-semibold text-[#0F172A]">
                      {Math.max(0, Math.round(Number(withdrawAmount || 0) * POINTS_PER_RUPEE))} pts
                    </strong>
                  </p>
                </div>

                {upiError && (
                  <p className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-medium text-[#DC2626]">
                    {upiError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#047857] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#065F46]"
                >
                  Confirm Simulated Payout
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
