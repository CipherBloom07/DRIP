import React from 'react';

/**
 * Standard Government of Zimbabwe Identity Banner
 * Conforms to public sector portal standards (institutional identification,
 * ministry attribution, security classification tag).
 */
export default function GovBanner() {
  return (
    <div className="bg-[#00173b] text-slate-200 text-[11px] px-4 sm:px-6 lg:px-8 py-1.5 border-b border-[#082a5c] flex flex-wrap items-center justify-between gap-2 select-none">
      {/* Official State & Ministry Attribution */}
      <div className="flex items-center gap-2.5">
        {/* National Emblem Marker */}
        <div className="w-4 h-4 rounded-full bg-[#01275f] border border-amber-400/60 flex items-center justify-center shrink-0">
          <span className="text-[9px] font-bold text-amber-300">ZW</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-bold tracking-wider text-slate-100 uppercase text-[10px]">
            Republic of Zimbabwe
          </span>
          <span className="text-slate-500 hidden md:inline">|</span>
          <span className="text-slate-300 hidden md:inline text-[10px]">
            Ministry of Lands, Agriculture, Fisheries, Water &amp; Rural Development
          </span>
        </div>
      </div>

      {/* Security Classification & Institutional Identity */}
      <div className="flex items-center gap-3 text-[10px]">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400 hidden sm:inline">Authority:</span>
          <span className="text-slate-200 font-medium">Department of Irrigation Development (DID)</span>
        </div>
        <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-700/60 font-mono font-bold tracking-wider text-[9px] uppercase">
          OFFICIAL
        </span>
      </div>
    </div>
  );
}
