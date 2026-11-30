import React, { useState } from 'react';

export default function ProfitMarginTrendChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const width = 460;
  const height = 210;
  const pad = { top: 18, right: 16, bottom: 30, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const margins = data.map((d) => (d.rev ? Number(((d.p / d.rev) * 100).toFixed(1)) : 0));
  const minVal = Math.min(...margins, 0);
  const maxVal = Math.max(...margins, 10);
  const padRange = (maxVal - minVal) * 0.15 || 5;
  const yMin = Math.floor(minVal - (minVal < 0 ? padRange : 0));
  const yMax = Math.ceil(maxVal + padRange);
  const range = yMax - yMin || 1;

  const xPos = (i) =>
    data.length <= 1
      ? pad.left + plotW / 2
      : pad.left + (i / (data.length - 1)) * plotW;
  const yPos = (val) => pad.top + ((yMax - val) / range) * plotH;

  const points = margins.map((m, i) => `${xPos(i)},${yPos(m)}`).join(' ');
  const areaPath = data.length
    ? `M ${xPos(0)},${yPos(yMin)} L ${margins.map((m, i) => `${xPos(i)},${yPos(m)}`).join(' L ')} L ${xPos(data.length - 1)},${yPos(yMin)} Z`
    : '';

  const yTicks = Array.from({ length: 4 }, (_, i) => yMin + (range * i) / 3);

  return (
    <div className="rounded-xl border border-gray-200/90 bg-white p-4 sm:p-5 shadow-xs">
      <p className="text-sm font-semibold text-gray-900 mb-3">Profit margin trend</p>
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[210px] overflow-visible"
          role="img"
          aria-label="Line chart of monthly profit margin"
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
                  {Math.round(tickVal)}%
                </text>
              </g>
            );
          })}

          {areaPath && (
            <path d={areaPath} fill="rgba(98, 80, 214, 0.10)" className="animate-page-enter" />
          )}

          {margins.length > 1 && (
            <polyline
              key={`margin-${data.map((d) => d.month).join('-')}`}
              fill="none"
              stroke="#6250d6"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={points}
              className="animate-line-draw"
            />
          )}

          {data.map((d, i) => {
            const cx = xPos(i);
            const cy = yPos(margins[i]);
            return (
              <g
                key={d.month}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={hoveredIdx === i ? 6 : 4}
                  fill="#6250d6"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                  style={{ animationDelay: `${i * 40 + 120}ms` }}
                  className="animate-row-enter transition-all duration-150"
                />
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-gray-500 text-[11px]"
                >
                  {d.month}
                </text>
              </g>
            );
          })}
        </svg>

        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="pointer-events-none absolute top-2 right-2 rounded-lg border border-gray-200 bg-white/95 px-3 py-1.5 text-xs shadow-md">
            <span className="font-semibold text-gray-900">{data[hoveredIdx].month}: </span>
            <span className="text-[#6250d6] font-medium">Margin {margins[hoveredIdx]}%</span>
          </div>
        )}
      </div>
    </div>
  );
}

