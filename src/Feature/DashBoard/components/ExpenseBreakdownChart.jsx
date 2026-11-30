import React, { useState } from 'react';
import { EXPENSE_COLORS, formatINR } from './profitAnalyticsData';

export default function ExpenseBreakdownChart({ expenseBreakdown = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const total = expenseBreakdown.reduce((acc, item) => acc + (item.amount || 0), 0);

  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const segments = expenseBreakdown.map((item, idx) => {
    const value = Math.max(0, Math.round(item.amount || 0));
    const percent = total > 0 ? value / total : 0;
    const strokeDasharray = `${percent * circumference} ${circumference}`;
    const strokeDashoffset = -cumulativePercent * circumference;
    cumulativePercent += percent;

    return {
      idx,
      label: item.label || item.type,
      value,
      percentPct: total > 0 ? Math.round(percent * 100) : 0,
      color: EXPENSE_COLORS[idx % EXPENSE_COLORS.length],
      strokeDasharray,
      strokeDashoffset,
    };
  });

  return (
    <div className="rounded-xl border border-gray-200/90 bg-white p-4 sm:p-5 shadow-xs">
      <p className="text-sm font-semibold text-gray-900 mb-2">Expense breakdown</p>

      <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-gray-600 mb-3">
        {segments.map((seg) => (
          <span key={seg.label} className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-xs shrink-0"
              style={{ backgroundColor: seg.color }}
            />
            <span>
              {seg.label} {seg.percentPct}%
            </span>
          </span>
        ))}
      </div>

      <div className="relative flex items-center justify-center h-[170px]">
        <svg
          viewBox="0 0 160 160"
          className="w-[160px] h-[160px] -rotate-90 animate-ring-pop"
          role="img"
          aria-label="Doughnut chart of expense categories"
        >
          {total === 0 ? (
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="#e5e7eb"
              strokeWidth="22"
            />
          ) : (
            segments.map((seg) => (
              <circle
                key={seg.label}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={hoveredIdx === seg.idx ? 25 : 22}
                strokeDasharray={seg.strokeDasharray}
                strokeDashoffset={seg.strokeDashoffset}
                onMouseEnter={() => setHoveredIdx(seg.idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer transition-all duration-150"
              />
            ))
          )}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] text-gray-400">
            {hoveredIdx !== null ? segments[hoveredIdx]?.label : 'Total'}
          </span>
          <span className="text-sm font-semibold text-gray-900 tabular-nums">
            {hoveredIdx !== null ? formatINR(segments[hoveredIdx]?.value || 0) : formatINR(total)}
          </span>
        </div>
      </div>
    </div>
  );
}
