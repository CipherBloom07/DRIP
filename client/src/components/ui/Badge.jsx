import React from 'react';

const toneClasses = {
  functional: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  'partially functional': 'bg-amber-50 text-amber-700 border-amber-200/80',
  'non-functional': 'bg-rose-50 text-rose-700 border-rose-200/80',
  good: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  fair: 'bg-amber-50 text-amber-700 border-amber-200/80',
  poor: 'bg-rose-50 text-rose-700 border-rose-200/80',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  suspended: 'bg-slate-100 text-slate-700 border-slate-200',
  critical: 'bg-rose-100 text-rose-800 border-rose-200 font-semibold',
  high: 'bg-orange-100 text-orange-800 border-orange-200 font-semibold',
  medium: 'bg-amber-100 text-amber-800 border-amber-200',
  low: 'bg-blue-50 text-blue-700 border-blue-200',
  blue: 'bg-brand-50 text-brand-700 border-brand-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
};

const dotColors = {
  functional: 'bg-emerald-500',
  'partially functional': 'bg-amber-500',
  'non-functional': 'bg-rose-500',
  good: 'bg-emerald-500',
  fair: 'bg-amber-500',
  poor: 'bg-rose-500',
  active: 'bg-emerald-500',
  suspended: 'bg-slate-400',
  critical: 'bg-rose-500 animate-pulse',
  high: 'bg-orange-500',
  medium: 'bg-amber-500',
  low: 'bg-blue-500',
};

export default function Badge({
  children,
  tone,
  withDot = true,
  className = '',
  size = 'md',
}) {
  const normalizedTone = String(tone || children || 'slate').toLowerCase();
  const toneStyle = toneClasses[normalizedTone] || toneClasses.slate;
  const dotColor = dotColors[normalizedTone] || 'bg-slate-400';
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-full border ${sizeClasses} ${toneStyle} ${className}`}
    >
      {withDot && (
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
      )}
      <span>{children}</span>
    </span>
  );
}
