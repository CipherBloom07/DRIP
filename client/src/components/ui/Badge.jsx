import React from 'react';

/**
 * Standard Government Status Tag / Badge
 * Follows public sector design standards (high contrast ratios, crisp borders,
 * clear semantic status indicators).
 */
const toneClasses = {
  // Agricultural & Operational Statuses
  functional: 'bg-[#ecfdf5] text-[#02502a] border-[#a7f3d0] font-semibold',
  'partially functional': 'bg-[#fffbeb] text-[#92400e] border-[#fde68a] font-semibold',
  'non-functional': 'bg-[#fef2f2] text-[#991b1b] border-[#fecaca] font-semibold',

  // Equipment & Inspection Ratings
  good: 'bg-[#ecfdf5] text-[#02502a] border-[#a7f3d0] font-semibold',
  fair: 'bg-[#fffbeb] text-[#92400e] border-[#fde68a] font-semibold',
  poor: 'bg-[#fef2f2] text-[#991b1b] border-[#fecaca] font-semibold',

  // Administrative Statuses
  active: 'bg-[#ecfdf5] text-[#02502a] border-[#a7f3d0] font-semibold',
  suspended: 'bg-[#f1f5f9] text-[#334155] border-[#cbd5e1] font-semibold',
  critical: 'bg-[#7f1d1d] text-white border-[#991b1b] font-bold',
  high: 'bg-[#fff7ed] text-[#9a3412] border-[#fed7aa] font-semibold',
  medium: 'bg-[#fffbeb] text-[#92400e] border-[#fde68a] font-semibold',
  low: 'bg-[#f0f9ff] text-[#0369a1] border-[#bae6fd] font-semibold',

  // Department Tones
  blue: 'bg-[#eff6ff] text-[#01275f] border-[#bfdbfe] font-semibold',
  navy: 'bg-[#01275f] text-white border-[#00173b] font-semibold',
  slate: 'bg-[#f8fafc] text-[#334155] border-[#cbd5e1] font-semibold',
  agri: 'bg-[#ecfdf5] text-[#02502a] border-[#a7f3d0] font-semibold',
};

const dotColors = {
  functional: 'bg-[#02502a]',
  'partially functional': 'bg-[#d97706]',
  'non-functional': 'bg-[#dc2626]',
  good: 'bg-[#02502a]',
  fair: 'bg-[#d97706]',
  poor: 'bg-[#dc2626]',
  active: 'bg-[#02502a]',
  suspended: 'bg-[#64748b]',
  critical: 'bg-white',
  high: 'bg-[#ea580c]',
  medium: 'bg-[#d97706]',
  low: 'bg-[#0284c7]',
};

export default function Badge({
  children,
  tone,
  withDot = true,
  className = '',
  size = 'md',
  uppercase = false,
}) {
  const normalizedTone = String(tone || children || 'slate').toLowerCase();
  const toneStyle = toneClasses[normalizedTone] || toneClasses.slate;
  const dotColor = dotColors[normalizedTone] || 'bg-slate-400';
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border tracking-tight ${sizeClasses} ${toneStyle} ${
        uppercase ? 'uppercase text-[10px] tracking-wider' : ''
      } ${className}`}
    >
      {withDot && (
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
      )}
      <span>{children}</span>
    </span>
  );
}
