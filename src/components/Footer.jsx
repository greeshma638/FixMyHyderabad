import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-[#E5E7EB] bg-[#FAFAF7]">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-[#64748B] sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#047857]" strokeWidth={1.85} />
          <span className="font-medium text-[#334155]">FixMyHyderabad</span>
          <span className="text-[#CBD5E1]">|</span>
          <span>GHMC · HMWSSB Civic Routing Prototype</span>
        </div>
        <p className="font-medium text-[#475569]">
          Built for Hack with Hyderabad 4.0
        </p>
      </div>
    </footer>
  );
}

