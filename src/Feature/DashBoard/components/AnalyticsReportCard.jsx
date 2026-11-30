import React from 'react';
import {
  AlertTriangle,
  Coins,
  Package,
  Receipt,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';

const ICON_MAP = {
  coins: Coins,
  trendingUp: TrendingUp,
  alert: AlertTriangle,
  trophy: Trophy,
  package: Package,
  users: Users,
  receipt: Receipt,
};

const TONE_CLASS_MAP = {
  accent: 'text-blue-600',
  success: 'text-emerald-700',
  warning: 'text-amber-600',
  danger: 'text-rose-700',
};

export default function AnalyticsReportCard({ insights = [] }) {
  return (
    <div className="rounded-xl border border-gray-200/90 bg-white p-4 sm:p-5 shadow-xs">
      <p className="text-sm font-semibold text-gray-900 mb-3">Analytics report</p>
      <div className="divide-y divide-gray-100">
        {insights.map((item, idx) => {
          const Icon = ICON_MAP[item.icon] || Coins;
          const colorClass = TONE_CLASS_MAP[item.tone] || 'text-blue-600';
          return (
            <div
              key={item.id}
              style={{ animationDelay: `${idx * 50}ms` }}
              className="animate-row-enter flex items-start gap-2.5 py-2.5 text-sm text-gray-700"
            >
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${colorClass}`} />
              <span>{item.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

