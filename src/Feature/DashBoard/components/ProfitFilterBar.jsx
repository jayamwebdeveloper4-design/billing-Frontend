import React from 'react';
import { RotateCcw } from 'lucide-react';
import InputFeild from '../../../UI/Components/InputFeild';
import SearchBar from '../../../UI/Components/SearchBar';
import Button from '../../../UI/Components/Button';

const PERIOD_OPTIONS = [
  { value: '3', label: 'Last 3 months' },
  { value: '6', label: 'Last 6 months' },
  { value: '12', label: 'Last 12 months' },
];

export default function ProfitFilterBar({
  filters,
  filterOptions = {},
  onChange,
  onReset,
}) {
  const productOptions = [
    { value: 'all', label: 'All products' },
    ...(filterOptions.products || []).map((name) => ({ value: name, label: name })),
  ];

  const customerOptions = [
    { value: 'all', label: 'All customers' },
    ...(filterOptions.customers || []).map((c) => ({ value: c.id, label: c.name })),
  ];

  const categoryOptions = [
    { value: 'all', label: 'All expenses' },
    ...(filterOptions.expenseTypes || []).map((t) => ({ value: t.value, label: t.label })),
  ];

  const activeChips = [];
  if (filters.product !== 'all') activeChips.push(filters.product);
  if (filters.customerId !== 'all') {
    const matched = (filterOptions.customers || []).find((c) => c.id === filters.customerId);
    activeChips.push(matched ? matched.name : 'Selected customer');
  }
  if (filters.expenseType !== 'all') {
    const matched = (filterOptions.expenseTypes || []).find((t) => t.value === filters.expenseType);
    activeChips.push(matched ? matched.label : filters.expenseType);
  }
  if (filters.search) {
    activeChips.push(`Search: "${filters.search}"`);
  }

  return (
    <div className="rounded-xl border border-gray-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-3">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="flex-1 min-w-0">
          <SearchBar
            value={filters.search}
            onSearch={(val) => onChange('search', val)}
            placeholder="Search customer, product, domain or expense..."
            className="max-w-none! w-full"
          />
        </div>
        <Button
          variant="outline"
          icon={RotateCcw}
          onClick={onReset}
          className="h-[40px] shrink-0 sm:w-auto w-full"
        >
          Reset
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
        <InputFeild
          as="select"
          label="Period"
          name="period"
          value={filters.period}
          onChange={(e) => onChange('period', e.target.value)}
          options={PERIOD_OPTIONS}
          inputClassName="h-[38px] py-1.5"
        />
        <InputFeild
          as="select"
          label="Product"
          name="product"
          value={filters.product}
          onChange={(e) => onChange('product', e.target.value)}
          options={productOptions}
          inputClassName="h-[38px] py-1.5"
        />
        <InputFeild
          as="select"
          label="Customer"
          name="customerId"
          value={filters.customerId}
          onChange={(e) => onChange('customerId', e.target.value)}
          options={customerOptions}
          inputClassName="h-[38px] py-1.5"
        />
        <InputFeild
          as="select"
          label="Expense type"
          name="expenseType"
          value={filters.expenseType}
          onChange={(e) => onChange('expenseType', e.target.value)}
          options={categoryOptions}
          inputClassName="h-[38px] py-1.5"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="text-xs text-gray-400">Showing:</span>
        <span className="inline-flex items-center rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 border border-blue-200/70">
          Last {filters.period} months
        </span>
        {activeChips.length > 0 ? (
          activeChips.map((chip) => (
            <span
              key={chip}
              className="inline-flex items-center rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 border border-blue-200/70"
            >
              {chip}
            </span>
          ))
        ) : (
          <span className="inline-flex items-center rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 border border-blue-200/70">
            All data
          </span>
        )}
      </div>

      <p className="text-xs text-gray-400">
        With a product or customer filter on, shared expenses are split by revenue share.
      </p>
    </div>
  );
}
