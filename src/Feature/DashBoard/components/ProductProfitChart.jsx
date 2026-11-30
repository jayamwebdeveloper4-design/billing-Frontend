import React from 'react';
import { formatINR } from './profitAnalyticsData';

export default function ProductProfitChart({
  products = [],
  activeProduct,
  onToggleProduct,
}) {
  const visibleProducts = products.slice(0, 6);
  const maxProfit = Math.max(1, ...visibleProducts.map((item) => Math.abs(item.p)));

  return (
    <div className="rounded-xl border border-gray-200/90 bg-white p-4 sm:p-5 shadow-xs">
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <p className="text-sm font-semibold text-gray-900">
          Profit by product{' '}
          <span className="text-xs font-normal text-gray-400">click a bar to filter</span>
        </p>
      </div>

      {visibleProducts.length === 0 ? (
        <p className="py-8 text-center text-xs text-gray-400">No product data for this range.</p>
      ) : (
        <div className="space-y-3 pt-1">
          {visibleProducts.map((item, idx) => {
            const isSelected = activeProduct === item.name;
            const isDimmed = activeProduct !== 'all' && !isSelected;
            const pct = Math.max(2, Math.round((Math.max(0, item.p) / maxProfit) * 100));

            return (
              <button
                key={item.name}
                type="button"
                onClick={() => onToggleProduct(item.name)}
                style={{ animationDelay: `${idx * 45}ms` }}
                className={`animate-row-enter w-full text-left grid grid-cols-[110px_minmax(0,1fr)_82px] items-center gap-3 py-1 rounded-lg transition-all duration-200 cursor-pointer hover:bg-gray-50 px-1.5 ${
                  isDimmed ? 'opacity-45' : 'opacity-100'
                }`}
              >
                <span className="text-xs font-medium text-gray-700 truncate">{item.name}</span>
                <div className="h-5 rounded-md bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-md animate-bar-grow-x transition-all duration-300"
                    style={{
                      width: `${pct}%`,
                      animationDelay: `${idx * 55 + 80}ms`,
                      backgroundColor: isSelected || activeProduct === 'all' ? '#2a78d6' : '#b4b2a9',
                    }}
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
