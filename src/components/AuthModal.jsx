import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Lock,
  Mail,
  Shield,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthModal() {
  const { authModalOpen, authPrompt, closeAuthModal, login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authModalOpen) return;
    setError('');
  }, [authModalOpen, mode]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({ name, email, password });
      }
      setName('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoEmail, demoPassword) => {
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await login({ email: demoEmail, password: demoPassword });
    } catch (err) {
      setError(err?.message || 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div className="animate-fade-up w-full max-w-md rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,0.16)] sm:p-8">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#047857] text-white">
              <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.85} />
            </span>
            <div>
              <h2
                id="auth-modal-title"
                className="font-display text-lg font-bold tracking-tight text-[#0F172A]"
              >
                {mode === 'login' ? 'Sign in to FixMyHyderabad' : 'Create Citizen Account'}
              </h2>
              <p className="text-xs text-[#64748B]">
                {mode === 'login'
                  ? 'Access citizen reporting or GHMC admin controls'
                  : 'Track your civic submissions across Hyderabad'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close authentication modal"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </div>

        {authPrompt && (
          <div className="mt-4 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-medium text-[#047857]">
            {authPrompt}
          </div>
        )}

        {/* Mode Switcher */}
        <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-[#E5E7EB] bg-[#FAFAF7] p-1">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`rounded-lg py-2 text-xs font-semibold transition-all ${
              mode === 'login'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`rounded-lg py-2 text-xs font-semibold transition-all ${
              mode === 'register'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Create account
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1.5 block text-xs font-medium text-[#334155]"
              >
                Full name
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  strokeWidth={1.8}
                />
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAF7]/60 py-2.5 pr-3.5 pl-10 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#047857] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-medium text-[#334155]"
            >
              Email address
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                strokeWidth={1.8}
              />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAF7]/60 py-2.5 pr-3.5 pl-10 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#047857] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-medium text-[#334155]"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                strokeWidth={1.8}
              />
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAF7]/60 py-2.5 pr-3.5 pl-10 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#047857] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#047857] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#065F46] disabled:translate-y-0 disabled:opacity-60"
          >
            <span>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign in'
                : 'Create Citizen Account'}
            </span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </form>

        {/* Quick Hackathon Demo Logins */}
        {mode === 'login' && (
          <div className="mt-6 border-t border-[#E5E7EB] pt-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              One-Click Demo Logins
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin('citizen@fixmyhyderabad.in', 'citizen123')}
                className="flex items-start gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#FAFAF7] p-3 text-left transition-colors hover:border-[#047857]/40 hover:bg-[#ECFDF5]/40 disabled:opacity-60"
              >
                <User className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" strokeWidth={1.85} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F172A]">Citizen Login</p>
                  <p className="truncate text-[11px] text-[#64748B]">
                    citizen@fixmyhyderabad.in
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin('admin@fixmyhyderabad.in', 'admin123')}
                className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/70 p-3 text-left transition-colors hover:border-[#F59E0B] hover:bg-[#FFFBEB] disabled:opacity-60"
              >
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" strokeWidth={1.85} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F172A]">Admin Login</p>
                  <p className="truncate text-[11px] text-[#64748B]">
                    admin@fixmyhyderabad.in
                  </p>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
