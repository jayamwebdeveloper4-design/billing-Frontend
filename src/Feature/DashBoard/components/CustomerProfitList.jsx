import React from 'react';
import { formatINR } from './profitAnalyticsData';

export default function CustomerProfitList({
  customers = [],
  activeCustomerId,
  onToggleCustomer,
}) {
  const topFive = [...customers].sort((a, b) => b.p - a.p).slice(0, 5);
  const maxProfit = Math.max(1, topFive[0]?.p || 0);

  return (
    <div className="rounded-xl border border-gray-200/90 bg-white p-4 sm:p-5 shadow-xs">
      <p className="text-sm font-semibold text-gray-900 mb-3">
        Profit by customer{' '}
        <span className="text-xs font-normal text-gray-400">click a row to filter</span>
      </p>

      {topFive.length === 0 ? (
        <p className="py-8 text-center text-xs text-gray-400">No customer data for this range.</p>
      ) : (
        <div className="divide-y divide-gray-100">
          {topFive.map((item, idx) => {
            const key = item.customerId || item.name;
            const isSelected = activeCustomerId === item.customerId;
            const isDimmed = activeCustomerId !== 'all' && !isSelected;
            const pct = Math.max(2, Math.round((Math.max(0, item.p) / maxProfit) * 100));

            return (
              <button
                key={key}
                type="button"
                onClick={() => item.customerId && onToggleCustomer(item.customerId)}
                style={{ animationDelay: `${idx * 45}ms` }}
                className={`animate-row-enter w-full grid grid-cols-[110px_minmax(0,1fr)_82px] items-center gap-3 py-2.5 text-left transition-all duration-200 cursor-pointer hover:bg-gray-50 px-1.5 rounded-md ${
                  isDimmed ? 'opacity-45' : 'opacity-100'
                }`}
              >
                <span className="text-xs font-medium text-gray-700 truncate">{item.name}</span>
                <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1baf7a] animate-bar-grow-x transition-all duration-300"
                    style={{ width: `${pct}%`, animationDelay: `${idx * 55 + 80}ms` }}
                  />
                </div>
                <span className="text-xs font-semibold text-gray-900 text-right tabular-nums">
                  {formatINR(item.p)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
