import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Filter,
  Inbox,
  MapPin,
  Shield,
  ThumbsUp,
  Trash2,
  TrendingUp,
  Trophy,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRewards } from '../context/RewardsContext';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CATEGORY_CONFIG,
  SEVERITY_STYLES,
  STATUS_STYLES,
  buildSevenDaySeries,
  formatRelativeTime,
  getCategoryConfig,
  getFallbackSvgDataUrl,
} from '../data/mockReports';

function AnimatedCounter({ value, duration = 650 }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let frameId;
    const startVal = 0;
    const startTime = performance.now();

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (value - startVal) * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, duration]);

  return <span>{display}</span>;
}

function CustomDonutTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs shadow-md">
      <div className="flex items-center gap-2">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: item.color }}
        />
        <span className="font-semibold text-[#0F172A]">{item.name}</span>
      </div>
      <p className="mt-1 text-[#475569]">
        <span className="font-semibold text-[#0F172A]">{item.value}</span> reports
      </p>
    </div>
  );
}

function CustomBarTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-[#0F172A]">{label}</p>
      <p className="mt-0.5 text-[#475569]">
        <span className="font-semibold text-[#047857]">{payload[0].value}</span>{' '}
        {payload[0].value === 1 ? 'report' : 'reports'}
      </p>
    </div>
  );
}

const CATEGORY_FILTERS = ['All', 'Pothole', 'Garbage', 'Water Leakage', 'Streetlight', 'Other'];
const STATUS_FILTERS = ['All', 'Pending', 'In Progress', 'Resolved'];

export default function DashboardView({
  reports,
  isLoading,
  onUpdateStatus,
  onDeleteReport,
  onOpenOnMap,
  onOpenReport,
  onOpenRewards,
}) {
  const { user, isAuthenticated, isAdmin, openAuthModal } = useAuth();
  const { leaderboard } = useRewards();
  const topThree = useMemo(() => leaderboard.slice(0, 3), [leaderboard]);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [onlyMine, setOnlyMine] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const stats = useMemo(() => {
    const total = reports.length;
    const resolved = reports.filter((r) => r.status === 'Resolved').length;
    const pending = reports.filter((r) => r.status === 'Pending').length;
    const highSeverity = reports.filter((r) => r.severity === 'High').length;
    return { total, resolved, pending, highSeverity };
  }, [reports]);

  const categoryData = useMemo(() => {
    return Object.keys(CATEGORY_CONFIG).map((key) => ({
      name: CATEGORY_CONFIG[key].label,
      value: reports.filter((r) => getCategoryConfig(r.category).label === key).length,
      color: CATEGORY_CONFIG[key].color,
    }));
  }, [reports]);

  const sevenDayData = useMemo(() => buildSevenDaySeries(reports), [reports]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const normalizedCategory = getCategoryConfig(r.category).label;
      const catOk = categoryFilter === 'All' || normalizedCategory === categoryFilter;
      const statusOk = statusFilter === 'All' || r.status === statusFilter;
      const mineOk = !onlyMine || !user || r.userId === user.id;
      return catOk && statusOk && mineOk;
    });
  }, [reports, categoryFilter, statusFilter, onlyMine, user]);

  const statCards = [
    {
      label: 'Total Reports',
      value: stats.total,
      trend: '+14% this week',
      icon: Inbox,
      iconBg: 'bg-[#ECFDF5]',
      iconColor: 'text-[#047857]',
      trendColor: 'text-[#047857]',
    },
    {
      label: 'Resolved',
      value: stats.resolved,
      trend: `${Math.round((stats.resolved / Math.max(1, stats.total)) * 100)}% closure rate`,
      icon: CheckCircle2,
      iconBg: 'bg-[#ECFDF5]',
      iconColor: 'text-[#047857]',
      trendColor: 'text-[#047857]',
    },
    {
      label: 'Pending',
      value: stats.pending,
      trend: 'Avg 6h triage',
      icon: Clock,
      iconBg: 'bg-[#FFFBEB]',
      iconColor: 'text-[#D97706]',
      trendColor: 'text-[#B45309]',
    },
    {
      label: 'High Severity',
      value: stats.highSeverity,
      trend: 'Priority dispatch',
      icon: AlertTriangle,
      iconBg: 'bg-[#FEF2F2]',
      iconColor: 'text-[#DC2626]',
      trendColor: 'text-[#DC2626]',
    },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Header */}
      <div className="animate-fade-up flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
            Greater Hyderabad Operations
          </p>
          <h1 className="font-display mt-1.5 text-3xl font-extrabold tracking-[-0.03em] text-[#0F172A] sm:text-4xl">
            Civic Intelligence Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-[#475569]">
            Live triage telemetry across GHMC Sanitation, GHMC Roads, HMWSSB, and Street Lighting.
          </p>
        </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            {isAdmin && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-semibold text-[#B45309]">
                <Shield className="h-3.5 w-3.5" strokeWidth={1.85} />
                <span>Admin Officer Controls</span>
              </span>
            )}
            <button
              type="button"
              onClick={onOpenReport}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#047857] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#065F46]"
            >
              <span>New Report</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>
      </div>

      {/* Four Stat Cards */}
      <div className="animate-fade-up-delay-1 mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(15,23,42,0.05)] sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#64748B] sm:text-[13px]">
                  {card.label}
                </span>
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${card.iconBg} ${card.iconColor}`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.85} />
                </span>
              </div>
              <p className="font-display mt-3 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl">
                <AnimatedCounter value={card.value} />
              </p>
              <div className="mt-2.5 flex items-center gap-1 text-[11px] font-medium">
                <TrendingUp className={`h-3 w-3 shrink-0 ${card.trendColor}`} strokeWidth={1.85} />
                <span className={`truncate ${card.trendColor}`}>{card.trend}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="animate-fade-up-delay-2 mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Donut Chart: Reports by Category */}
        <div className="min-w-0 rounded-[20px] border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold tracking-tight text-[#0F172A]">
                Reports by Category
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Distribution across municipal departments
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="relative h-52 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={80}
                    paddingAngle={3}
                    strokeWidth={0}
                  >
                    {categoryData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomDonutTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              {/* Center Count */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-2xl font-extrabold text-[#0F172A]">
                  {stats.total}
                </span>
                <span className="text-[11px] font-medium text-[#64748B]">Total</span>
              </div>
            </div>

            <div className="space-y-2.5">
              {categoryData.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl border border-[#F1F5F9] bg-[#FAFAF7] px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-xs font-medium text-[#334155]">
                      {item.name}
                    </span>
                  </div>
                  <span className="font-display text-xs font-bold text-[#0F172A]">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 7-Day Bar Chart */}
        <div className="min-w-0 rounded-[20px] border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold tracking-tight text-[#0F172A]">
                Reports Over Last 7 Days
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Daily verified citizen submissions across Hyderabad
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAFAF7] px-2.5 py-1 text-[11px] font-medium text-[#475569]">
              <span className="h-2 w-2 rounded-full bg-[#047857]" />
              Daily Volume
            </span>
          </div>

          <div className="mt-5 h-52 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={sevenDayData}
                margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#94A3B8', fontSize: 12 }}
                />
                <Tooltip
                  content={<CustomBarTooltip />}
                  cursor={{ fill: '#ECFDF5', opacity: 0.6 }}
                />
                <Bar
                  dataKey="reports"
                  fill="#047857"
                  radius={[8, 8, 2, 2]}
                  maxBarSize={42}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Contributors Mini Card */}
      <div className="mt-6 rounded-[20px] border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#D97706]">
              <Trophy className="h-4 w-4" strokeWidth={1.85} />
            </span>
            <div>
              <h2 className="font-display text-base font-bold tracking-tight text-[#0F172A]">
                Top Contributors
              </h2>
              <p className="text-xs text-[#64748B]">
                Leading Hyderabad citizens by verified civic points
              </p>
            </div>
          </div>
          {onOpenRewards && (
            <button
              type="button"
              onClick={onOpenRewards}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-[#FAFAF7] px-3 py-1.5 text-xs font-semibold text-[#047857] transition-colors hover:border-[#A7F3D0] hover:bg-[#ECFDF5]"
            >
              <span>View Rewards</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.85} />
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {topThree.map((contributor) => (
            <div
              key={contributor.id}
              className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                contributor.isCurrentUser
                  ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                  : 'border-[#E5E7EB] bg-[#FAFAF7]/70'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                    contributor.rank === 1
                      ? 'bg-[#FFFBEB] text-[#B45309]'
                      : 'bg-[#ECFDF5] text-[#047857]'
                  }`}
                >
                  #{contributor.rank}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-semibold text-[#0F172A]">
                      {contributor.name}
                    </p>
                    {contributor.isCurrentUser && (
                      <span className="rounded-full bg-[#047857] px-1.5 py-0.2 text-[10px] font-semibold text-white">
                        You
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#64748B]">{contributor.level}</p>
                </div>
              </div>
              <span className="font-display shrink-0 text-sm font-bold text-[#0F172A]">
                {contributor.points.toLocaleString('en-IN')}{' '}
                <span className="text-[11px] font-medium text-[#64748B]">pts</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Reports List + Filters */}
      <div className="mt-6 rounded-[20px] border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:p-7">
        <div className="flex flex-col gap-4 border-b border-[#E5E7EB] pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-[#0F172A]">
              Recent Reports
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Showing {filteredReports.length} of {reports.length} civic incidents
            </p>
          </div>

          {/* Filter Controls */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            {/* Category Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORY_FILTERS.map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                      active
                        ? 'bg-[#0F172A] text-white'
                        : 'border border-[#E5E7EB] bg-[#FAFAF7] text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Status Filter */}
            <div className="relative inline-flex items-center">
              <Filter
                className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#64748B]"
                strokeWidth={1.85}
              />
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-full border border-[#E5E7EB] bg-white py-1.5 pr-7 pl-8 text-xs font-medium text-[#334155] transition-colors hover:border-[#CBD5E1] focus:border-[#047857] focus:outline-none"
              >
                {STATUS_FILTERS.map((st) => (
                  <option key={st} value={st}>
                    {st === 'All' ? 'All Statuses' : st}
                  </option>
                ))}
              </select>
            </div>

            {/* Citizen / User "My Reports" Filter */}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => setOnlyMine((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  onlyMine
                    ? 'bg-[#047857] text-white'
                    : 'border border-[#E5E7EB] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                }`}
              >
                <User className="h-3 w-3" strokeWidth={1.85} />
                <span>My Reports</span>
              </button>
            )}
          </div>
        </div>

        {/* Reports List */}
        {isLoading ? (
          <div className="divide-y divide-[#F1F5F9]">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center gap-4 py-4">
                <div className="skeleton-shimmer h-16 w-20 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton-shimmer h-3 w-44 rounded-full" />
                  <div className="skeleton-shimmer h-4 w-3/4 rounded-full" />
                  <div className="skeleton-shimmer h-3 w-1/2 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="py-14 text-center">
            <p className="text-sm font-medium text-[#0F172A]">
              No reports match those filters
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Try clearing the category or status filter to see all reports.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('All');
                setStatusFilter('All');
                setOnlyMine(false);
              }}
              className="mt-4 rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#047857] hover:bg-[#ECFDF5]"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {filteredReports.map((report) => {
              const cat = getCategoryConfig(report.category);
              const sev = SEVERITY_STYLES[report.severity] || SEVERITY_STYLES.Medium;
              const stat = STATUS_STYLES[report.status] || STATUS_STYLES.Pending;

              return (
                <div
                  key={report.id}
                  className="group flex flex-col justify-between gap-4 py-4 transition-colors duration-150 hover:bg-[#FAFAF7]/80 sm:flex-row sm:items-center sm:rounded-xl sm:px-3"
                >
                  <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
                    <img
                      src={report.thumbnail}
                      alt={report.category}
                      onError={(e) => {
                        e.currentTarget.src = getFallbackSvgDataUrl(report.category);
                      }}
                      className="h-16 w-20 shrink-0 rounded-xl border border-[#E5E7EB] object-cover"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#64748B]">
                          {report.id}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${cat.bgClass} ${cat.textClass} ${cat.borderClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${cat.dotClass}`} />
                          {report.category}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#475569]">
                          <MapPin className="h-3 w-3 text-[#94A3B8]" strokeWidth={1.8} />
                          {report.area}
                        </span>
                        {(report.upvotes || 0) > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#047857]">
                            <ThumbsUp className="h-2.5 w-2.5" strokeWidth={2} />
                            <span>{report.upvotes}</span>
                          </span>
                        )}
                      </div>

                      <p className="mt-1 line-clamp-1 text-sm font-medium text-[#0F172A]">
                        {report.description}
                      </p>

                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {report.department} · {report.location}
                        {report.reporterName ? ` · By ${report.reporterName}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Right Pills & Time */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 sm:shrink-0 sm:justify-end">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${sev.bg} ${sev.text} ${sev.border}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${sev.dot}`} />
                      {report.severity}
                    </span>

                    {isAdmin ? (
                      <div className="relative inline-flex items-center">
                        <span
                          className={`pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full ${stat.dot}`}
                        />
                        <select
                          aria-label={`Change status for ${report.id}`}
                          value={report.status}
                          disabled={updatingId === report.id || !onUpdateStatus}
                          onChange={async (e) => {
                            const nextStatus = e.target.value;
                            setUpdatingId(report.id);
                            try {
                              await onUpdateStatus(report.id, nextStatus);
                            } finally {
                              setUpdatingId(null);
                            }
                          }}
                          className={`cursor-pointer rounded-full border py-1 pr-6 pl-5 text-[11px] font-semibold transition-colors focus:outline-none disabled:opacity-60 ${stat.bg} ${stat.text} ${stat.border}`}
                        >
                          <option value="Pending">Pending</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Resolved">Resolved</option>
                        </select>
                      </div>
                    ) : (
                      <span
                        title={
                          isAuthenticated
                            ? 'Only GHMC Admins can update resolution status'
                            : 'Sign in as Admin to manage status'
                        }
                        onClick={() => {
                          if (!isAuthenticated) {
                            openAuthModal('Sign in as Admin to update issue resolution status.');
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                          !isAuthenticated ? 'cursor-pointer' : ''
                        } ${stat.bg} ${stat.text} ${stat.border}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${stat.dot}`} />
                        {report.status}
                      </span>
                    )}

                    <span className="min-w-[54px] text-right text-xs font-medium text-[#64748B]">
                      {formatRelativeTime(report.createdAt)}
                    </span>

                    <button
                      type="button"
                      onClick={() => onOpenOnMap(report.id)}
                      title="View pin on map"
                      className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2 py-1 text-xs font-medium text-[#047857] transition-colors hover:border-[#A7F3D0] hover:bg-[#ECFDF5]"
                    >
                      <span>Map</span>
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.85} />
                    </button>

                    {isAdmin && onDeleteReport && (
                      <button
                        type="button"
                        disabled={updatingId === report.id}
                        onClick={async () => {
                          setUpdatingId(report.id);
                          try {
                            await onDeleteReport(report.id);
                          } finally {
                            setUpdatingId(null);
                          }
                        }}
                        title={`Delete ${report.id}`}
                        aria-label={`Delete ${report.id}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626] disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.85} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

