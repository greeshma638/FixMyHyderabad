import React, { useState } from 'react';
import { Brain, Database, ShieldCheck } from 'lucide-react';

export default function Footer({ memoryOnline, onSeedMemory }) {
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState('');

  const handleSeed = async () => {
    if (seeding || !onSeedMemory) return;
    setSeeding(true);
    setSeedMessage('');
    try {
      const res = await onSeedMemory();
      if (res?.ok) {
        setSeedMessage(`Queued ${res.seededCount} reports`);
      } else if (res?.online) {
        setSeedMessage('Seed failed (rate limit)');
      } else {
        setSeedMessage('Memory offline');
      }
    } catch {
      setSeedMessage('Memory offline');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <footer className="border-t border-[#E5E7EB] bg-[#FAFAF7]">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-[#64748B] sm:flex-row sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#047857]" strokeWidth={1.85} />
          <span className="font-medium text-[#334155]">FixMyHyderabad</span>
          <span className="text-[#CBD5E1]">|</span>
          <span>GHMC · HMWSSB Civic Routing Prototype</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {memoryOnline === false ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-medium text-[#B45309]">
              <Brain className="h-3 w-3" strokeWidth={1.85} />
              <span>Memory offline</span>
            </span>
          ) : memoryOnline === true ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-medium text-[#047857]">
              <Brain className="h-3 w-3" strokeWidth={1.85} />
              <span>Memory active</span>
            </span>
          ) : null}

          {onSeedMemory && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-[11px] font-medium text-[#334155] transition-colors hover:border-[#047857]/40 hover:bg-[#ECFDF5]/60 hover:text-[#047857] disabled:opacity-60"
            >
              <Database className="h-3 w-3" strokeWidth={1.85} />
              <span>{seeding ? 'Seeding...' : 'Seed memory'}</span>
            </button>
          )}

          {seedMessage && (
            <span className="text-[11px] font-medium text-[#475569]">
              {seedMessage}
            </span>
          )}

          <span className="hidden text-[#CBD5E1] sm:inline">|</span>

          <p className="font-medium text-[#475569]">
            Built for Hack with Hyderabad 4.0
          </p>
        </div>
      </div>
    </footer>
  );
}
