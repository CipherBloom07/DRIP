import React from 'react';
import { Loader2 } from 'lucide-react';

const variants = {
  primary: 'bg-[#01275f] text-white hover:bg-[#07387c] border border-[#00173b] focus-visible:ring-[#01275f] shadow-xs active:bg-[#00173b]',
  secondary: 'bg-white text-slate-800 hover:bg-slate-50 border border-slate-300 focus-visible:ring-[#01275f] shadow-xs hover:border-slate-400',
  outline: 'bg-transparent text-slate-700 hover:bg-slate-100 border border-slate-300 focus-visible:ring-[#01275f]',
  ghost: 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-slate-400',
  destructive: 'bg-[#991b1b] text-white hover:bg-[#7f1d1d] border border-[#7f1d1d] focus-visible:ring-rose-500 shadow-xs',
  success: 'bg-[#02502a] text-white hover:bg-[#036435] border border-[#01381d] focus-visible:ring-emerald-600 shadow-xs',
};

const sizes = {
  xs: 'px-2.5 py-1 text-xs rounded-md gap-1.5',
  sm: 'px-3 py-1.5 text-xs font-semibold rounded-md gap-1.5',
  md: 'px-4 py-2 text-xs sm:text-sm font-semibold rounded-md gap-2',
  lg: 'px-5 py-2.5 text-sm sm:text-base font-semibold rounded-md gap-2.5',
  icon: 'p-2 rounded-md',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon: Icon,
  iconRight: IconRight,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none select-none cursor-pointer ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin text-current" />
      ) : Icon ? (
        <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
      ) : null}
      {children}
      {!loading && IconRight ? (
        <IconRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
      ) : null}
    </button>
  );
}
