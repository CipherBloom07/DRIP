import React from 'react';

export default function Input({
  label,
  error,
  helperText,
  icon: Icon,
  id,
  required = false,
  className = '',
  ...props
}) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-slate-800 tracking-tight mb-1">
          <span>{label}</span>
          {required && <span className="text-rose-600 ml-1 font-bold">*</span>}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Icon className="w-4 h-4" strokeWidth={1.75} />
          </div>
        )}
        <input
          id={inputId}
          required={required}
          className={`w-full bg-white border rounded-md text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f] transition-colors disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed ${
            Icon ? 'pl-9 pr-3.5 py-2' : 'px-3 py-2'
          } ${error ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500' : 'border-slate-300'} ${className}`}
          {...props}
        />
      </div>
      {error && <p className="mt-1 text-xs text-rose-600 font-medium">{error}</p>}
      {helperText && !error && <p className="mt-1 text-[11px] text-slate-500">{helperText}</p>}
    </div>
  );
}
