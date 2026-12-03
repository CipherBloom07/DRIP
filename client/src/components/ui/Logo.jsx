import React, { useState } from 'react';

/**
 * Official DRIP Department Logo
 * Uses the authentic department logo assets with exact branding colors
 * (#01275f navy, #0982d8 water azure, #02502a agriculture green).
 */
export default function Logo({
  className = '',
  dark = false,
  variant = 'full', // 'full' | 'emblem'
  height = 56,
  showTagline = false,
}) {
  const [imgError, setImgError] = useState(false);

  // If dark mode (e.g. dark sidebar), use drip-logo-dark.png
  // If light mode (e.g. login form, white headers), use drip-logo.png
  const logoSrc = variant === 'emblem'
    ? '/drip-emblem.png'
    : (dark ? '/drip-logo-dark.png' : '/drip-logo.png');

  if (imgError) {
    return (
      <div className={`flex items-center gap-2.5 ${className}`}>
        <div className="w-8 h-8 rounded-lg bg-[#01275f] text-white flex items-center justify-center font-bold text-xs tracking-tight shadow-sm">
          DRIP
        </div>
        <div className="flex flex-col">
          <span className={`font-extrabold text-sm tracking-tight leading-none ${dark ? 'text-white' : 'text-[#01275f]'}`}>
            DRIP
          </span>
          {showTagline && (
            <span className={`text-[10px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              Irrigation Performance
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <img
        src={logoSrc}
        alt="DRIP — Department Reporting and Irrigation Performance"
        onError={() => setImgError(true)}
        className="object-contain w-auto max-w-full min-w-0"
        style={{ height: `${height}px`, maxWidth: '100%' }}
      />
      {showTagline && (
        <span
          className={`text-[10px] font-medium leading-tight border-l pl-2.5 hidden sm:inline-block ${
            dark ? 'text-slate-400 border-slate-700' : 'text-slate-500 border-slate-300'
          }`}
        >
          Irrigation Operations
        </span>
      )}
    </div>
  );
}
