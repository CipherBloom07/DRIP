import React from 'react';

export default function Select({
  label,
  error,
  helperText,
  id,
  required = false,
  children,
  className = '',
  ...props
}) {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-semibold text-slate-800 tracking-tight mb-1">
          <span>{label}</span>
          {required && <span className="text-rose-600 ml-1 font-bold">*</span>}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          required={required}
          className={`w-full bg-white border rounded-md text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f] transition-colors px-3 py-2 appearance-none disabled:bg-slate-50 disabled:cursor-not-allowed cursor-pointer ${
            error ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500' : 'border-slate-300'
          } ${className}`}
          {...props}
        >
          {children}
        </select>
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-500">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>
      {error && <p className="mt-1 text-xs text-rose-600 font-medium">{error}</p>}
      {helperText && !error && <p className="mt-1 text-[11px] text-slate-500">{helperText}</p>}
    </div>
  );
}
