import React from 'react';

export default function Logo({ className = 'h-9', showTagline = false, dark = false }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {/* Precision Irrigation & Water Drop Logo Mark */}
      <div className="relative w-8 h-8 rounded-lg bg-gradient-to-tr from-brand-700 via-brand-600 to-sky-400 p-0.5 shadow-sm shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {/* Droplet outline */}
          <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
          {/* Inner irrigation flow arc */}
          <path d="M9 13a4.5 4.5 0 0 0 6 0" strokeWidth="1.8" />
        </svg>
      </div>

      <div className="flex flex-col">
        <div className="flex items-center gap-1.5">
          <span className={`font-extrabold tracking-tight text-base leading-none ${dark ? 'text-white' : 'text-slate-900'}`}>
            DRIP
          </span>
          <span className="text-[10px] uppercase font-bold tracking-widest px-1.5 py-0.5 rounded bg-brand-500/10 text-brand-600 border border-brand-500/20">
            Gov
          </span>
        </div>
        {showTagline && (
          <span className={`text-[10px] tracking-tight font-medium mt-0.5 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
            Irrigation Performance
          </span>
        )}
      </div>
    </div>
  );
}
