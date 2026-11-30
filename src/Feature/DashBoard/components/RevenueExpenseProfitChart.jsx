import React, { useState } from 'react';
import { formatINR } from './profitAnalyticsData';

export default function RevenueExpenseProfitChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const width = 760;
  const height = 250;
  const pad = { top: 18, right: 20, bottom: 32, left: 68 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allValues = data.flatMap((d) => [d.rev, d.e, d.p, 0]);
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues, 1);
  const minVal = rawMin < 0 ? rawMin * 1.1 : 0;
  const maxVal = rawMax * 1.1;
  const range = maxVal - minVal || 1;

  const yPos = (val) => pad.top + ((maxVal - val) / range) * plotH;
  const zeroY = yPos(0);

  const gridTicks = 4;
  const yTicks = Array.from({ length: gridTicks + 1 }, (_, i) => minVal + (range * i) / gridTicks);

  const slotW = data.length ? plotW / data.length : plotW;
  const barW = Math.min(18, Math.max(8, slotW * 0.28));

  const linePoints = data
    .map((d, i) => {
      const cx = pad.left + slotW * i + slotW / 2;
      const cy = yPos(d.p);
      return `${cx},${cy}`;
    })
    .join(' ');

  const hoveredItem = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="rounded-xl border border-gray-200/90 bg-white p-4 sm:p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="text-sm font-semibold text-gray-900">
          Revenue, expenses and profit by month
        </p>
        <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#2a78d6]" />
            Revenue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#eb6834]" />
            Expenses
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#1baf7a]" />
            Profit
          </span>
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[250px] overflow-visible"
          role="img"
          aria-label="Monthly revenue and expenses bars with a profit line"
        >
          {yTicks.map((tickVal, idx) => {
            const y = yPos(tickVal);
            return (
              <g key={idx}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke="#e5e7eb"
                  strokeWidth="1"
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-gray-400 text-[11px]"
                >
                  {formatINR(tickVal)}
                </text>
              </g>
            );
          })}

          {data.map((d, i) => {
            const centerX = pad.left + slotW * i + slotW / 2;
            const revH = Math.abs(yPos(d.rev) - zeroY);
            const expH = Math.abs(yPos(d.e) - zeroY);

            return (
              <g
                key={d.month}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={pad.left + slotW * i}
                  y={pad.top}
                  width={slotW}
                  height={plotH}
                  fill={hoveredIdx === i ? 'rgba(59, 130, 246, 0.05)' : 'transparent'}
                />
                <rect
                  x={centerX - barW - 2}
                  y={Math.min(yPos(d.rev), zeroY)}
                  width={barW}
                  height={Math.max(1, revH)}
                  rx="3"
                  fill="#2a78d6"
                  style={{ animationDelay: `${i * 35}ms` }}
                  className="animate-bar-grow-y"
                />
                <rect
                  x={centerX + 2}
                  y={Math.min(yPos(d.e), zeroY)}
                  width={barW}
                  height={Math.max(1, expH)}
                  rx="3"
                  fill="#eb6834"
                  style={{ animationDelay: `${i * 35 + 60}ms` }}
                  className="animate-bar-grow-y"
                />
                <text
                  x={centerX}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-gray-500 text-[11px]"
                >
                  {d.month}
                </text>
              </g>
            );
          })}

          {data.length > 1 && (
            <polyline
              key={`line-${data.map((d) => d.month).join('-')}`}
              fill="none"
              stroke="#1baf7a"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={linePoints}
              className="animate-line-draw"
            />
          )}

          {data.map((d, i) => {
            const cx = pad.left + slotW * i + slotW / 2;
            const cy = yPos(d.p);
            return (
              <circle
                key={`pt-${d.month}`}
                cx={cx}
                cy={cy}
                r={hoveredIdx === i ? 5.5 : 4}
                fill="#1baf7a"
                stroke="#ffffff"
                strokeWidth="1.5"
                pointerEvents="none"
                style={{ animationDelay: `${i * 40 + 140}ms` }}
                className="animate-row-enter transition-all duration-150"
              />
            );
          })}
        </svg>

        {hoveredItem && (
          <div className="pointer-events-none absolute top-2 right-2 rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur-xs">
            <div className="font-semibold text-gray-900 mb-1">{hoveredItem.month}</div>
            <div className="text-[#2a78d6]">Revenue: {formatINR(hoveredItem.rev)}</div>
            <div className="text-[#eb6834]">Expenses: {formatINR(hoveredItem.e)}</div>
            <div className="text-[#1baf7a] font-medium">Profit: {formatINR(hoveredItem.p)}</div>
          </div>
        )}
      </div>
    </div>
  );
}

