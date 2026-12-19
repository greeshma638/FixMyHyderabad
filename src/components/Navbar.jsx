import React from 'react';
import {
  Award,
  Brain,
  Camera,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Shield,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRewards } from '../context/RewardsContext';

const NAV_ITEMS = [
  { id: 'report', label: 'Report', icon: Camera },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'map', label: 'Map', icon: MapPin },
  { id: 'rewards', label: 'Rewards', icon: Award },
];

export default function Navbar({
  activePage,
  onNavigate,
  reportCount,
  memoryOnline,
}) {
  const { user, isAuthenticated, isAdmin, openAuthModal, logout } = useAuth();
  const { points, rupeeBalance } = useRewards();
  const firstName = user?.name?.split(' ')[0] || 'User';

  return (
    <header className="sticky top-0 z-50 border-b border-[#E5E7EB]/80 bg-[#FAFAF7]/85 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 items-center justify-between gap-2 sm:h-16">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="group flex items-center gap-2 text-left focus:outline-none sm:gap-2.5"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#047857] text-white shadow-xs transition-transform duration-200 group-hover:-translate-y-0.5">
              <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.85} />
            </span>
            <div className="flex flex-col">
              <span className="font-display text-[15px] font-bold tracking-tight text-[#0F172A] sm:text-base">
                FixMyHyderabad
              </span>
              <span className="hidden text-[11px] font-medium text-[#64748B] lg:block">
                Civic Triage &amp; Routing
              </span>
            </div>
          </button>

          {/* Desktop Navigation Pills */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-1 rounded-full border border-[#E5E7EB] bg-white/90 p-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)] md:flex"
          >
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activePage === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(id)}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all duration-150 lg:px-4 ${
                    isActive
                      ? 'bg-[#047857] text-white shadow-xs'
                      : 'text-[#475569] hover:bg-[#F1F5F9]/70 hover:text-[#0F172A]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.85} />
                  <span>{label}</span>
                  {id === 'dashboard' && (
                    <span
                      className={`ml-0.5 inline-flex rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#ECFDF5] text-[#047857]'
                      }`}
                    >
                      {reportCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Points Pill + Memory Status + Auth Controls */}
          <div className="flex items-center gap-1.5">
            {memoryOnline === false && (
              <span
                title="Hindsight memory server at HINDSIGHT_URL is offline"
                className="hidden items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-medium text-[#B45309] lg:inline-flex"
              >
                <Brain className="h-3 w-3" strokeWidth={1.85} />
                <span>Memory offline</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => onNavigate('rewards')}
              title="View your Rewards & Wallet"
              className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-1 text-[10px] font-semibold text-[#047857] transition-colors hover:bg-[#D1FAE5] sm:gap-1.5 sm:px-3 sm:text-xs"
            >
              <Award className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" strokeWidth={1.9} />
              <span>{points.toLocaleString('en-IN')} pts</span>
              <span className="text-[#065F46]/50">·</span>
              <span>Rs {rupeeBalance}</span>
            </button>

            {isAuthenticated ? (
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white py-1 pr-2 pl-2 text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:gap-2 sm:pl-2.5">
                  {isAdmin ? (
                    <Shield className="h-3.5 w-3.5 text-[#D97706]" strokeWidth={1.9} />
                  ) : (
                    <User className="h-3.5 w-3.5 text-[#047857]" strokeWidth={1.9} />
                  )}
                  <span className="hidden max-w-[90px] truncate font-medium text-[#0F172A] sm:inline lg:max-w-[120px]">
                    {firstName}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold sm:px-2 ${
                      isAdmin
                        ? 'bg-[#FFFBEB] text-[#B45309]'
                        : 'bg-[#ECFDF5] text-[#047857]'
                    }`}
                  >
                    {isAdmin ? 'Admin' : 'Citizen'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#475569] transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.85} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#047857]/40 hover:bg-[#ECFDF5]/60 hover:text-[#047857]"
              >
                <LogIn className="h-3.5 w-3.5" strokeWidth={1.85} />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile / Tablet Segmented Navigation (375px friendly, zero overflow) */}
        <nav
          aria-label="Mobile Navigation"
          className="grid grid-cols-4 gap-1 pb-2.5 md:hidden"
        >
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-all duration-150 sm:flex-row sm:gap-1.5 sm:py-2 sm:text-xs ${
                  isActive
                    ? 'bg-[#047857] text-white shadow-xs'
                    : 'border border-[#E5E7EB] bg-white text-[#475569]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.85} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
