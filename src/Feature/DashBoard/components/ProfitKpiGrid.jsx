import React from 'react';
import {
  Calculator,
  Coins,
  Percent,
  Receipt,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { formatINR } from './profitAnalyticsData';

function getDeltaInfo(cur, prev, goodUp, unit) {
  if (prev === null || prev === undefined) {
    return { text: 'No prior period', colorClass: 'text-gray-500' };
  }

  const change = unit === 'pt'
    ? cur - prev
    : prev
      ? ((cur - prev) / Math.abs(prev)) * 100
      : 0;
  const isUp = change >= 0;
  const isPositiveOutcome = isUp === goodUp;

  return {
    text: `${isUp ? '▲' : '▼'} ${Math.abs(change).toFixed(1)}${unit === 'pt' ? ' pts' : '%'} vs prior`,
    colorClass: isPositiveOutcome ? 'text-emerald-700' : 'text-rose-700',
  };
}

export default function ProfitKpiGrid({ current, prior }) {
  const cards = [
    {
      label: 'Revenue',
      icon: TrendingUp,
      value: formatINR(current.rev),
      delta: getDeltaInfo(current.rev, prior?.rev ?? null, true),
    },
    {
      label: 'Expenses',
      icon: Receipt,
      value: formatINR(current.e),
      delta: getDeltaInfo(current.e, prior?.e ?? null, false),
    },
    {
      label: 'Net profit',
      icon: Coins,
      value: formatINR(current.p),
      delta: getDeltaInfo(current.p, prior?.p ?? null, true),
    },
    {
      label: 'Profit margin',
      icon: Percent,
      value: `${current.mg.toFixed(1)}%`,
      delta: getDeltaInfo(current.mg, prior?.mg ?? null, true, 'pt'),
    },
    {
      label: 'Orders',
      icon: ShoppingCart,
      value: current.ord.toLocaleString('en-IN'),
      delta: getDeltaInfo(current.ord, prior?.ord ?? null, true),
    },
    {
      label: 'Avg order value',
      icon: Calculator,
      value: formatINR(current.aov),
      delta: getDeltaInfo(current.aov, prior?.aov ?? null, true),
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            style={{ animationDelay: `${idx * 45}ms` }}
            className="animate-row-enter rounded-xl border border-gray-200/80 bg-gray-50/80 p-3.5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm hover:bg-white"
          >
            <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
              <Icon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <span>{card.label}</span>
            </div>
            <div className="mt-1.5 text-lg sm:text-xl font-semibold text-gray-900 tabular-nums">
              {card.value}
            </div>
            <div className={`mt-1 text-xs font-medium ${card.delta.colorClass}`}>
              {card.delta.text}
            </div>
          </div>
        );
      })}
    </div>
  );
}

